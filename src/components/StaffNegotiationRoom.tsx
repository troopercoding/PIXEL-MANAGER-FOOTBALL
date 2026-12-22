import React, { useMemo, useState } from 'react';
import {
  Handshake,
  MessageSquareText,
  ShieldAlert,
  Sparkles,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import { STAFF_ROLE_LABELS, STAFF_ROLE_PROFILES } from '../data/coachingAndRivalries';
import { evaluateStaffOfferAcceptance, StaffOfferOptions } from '../engine/staffAndRules';
import type {
  CareerState,
  ClubProfile,
  CoachingStaffMember,
  CurrencyCode,
  StaffTargetDifficulty,
} from '../types/game';
import { soundEngine } from '../utils/audio';
import { formatMoney, formatWeeklyWage } from '../utils/format';
import { CountryBadge } from './FlagIcon';

interface StaffNegotiationRoomProps {
  career: CareerState;
  candidate: CoachingStaffMember;
  club: ClubProfile;
  currency: CurrencyCode;
  maxWageAllowedEurK: number;
  onClose: () => void;
  onSubmit: (
    staffId: string,
    offeredWageEurK: number,
    contractYears: number,
    options: StaffOfferOptions
  ) => void;
}

interface DialogueEntry {
  id: string;
  sender: 'MANAGER' | 'AGENT';
  text: string;
}

const TARGET_PRESETS: Record<StaffTargetDifficulty, string[]> = {
  MUDAH: ['Finish papan tengah', 'Kembangkan pemain muda', 'Jaga kebugaran skuad'],
  SEDANG: ['Finish Top 6 Liga', 'Lolos kompetisi kontinental', 'Rasio cedera rendah'],
  TINGGI: ['Juara Liga musim ini', 'Final Piala / UCL', 'Clean sheet & trofi'],
};

const PITCH_ACTIONS = [
  {
    id: 'project',
    label: 'Janji Proyek Besar',
    points: 8,
    managerLine: 'Kami membangun proyek jangka panjang dan butuh sosok bermental juara seperti Anda.',
    getReply: (c: CoachingStaffMember) =>
      c.currentClubName
        ? `Agen ${c.name}: "Proyek ambisius terdengar menarik, tapi kami juga perlu kompensasi yang pantas untuk meninggalkan ${c.currentClubName}."`
        : `${c.name}: "Saya suka arah proyek Anda. Itu menambah keyakinan saya."`,
  },
  {
    id: 'autonomy',
    label: 'Kebebasan Taktik',
    points: 7,
    managerLine: 'Anda akan mendapat ruang penuh menerapkan metode latihan dan ide terbaik Anda.',
    getReply: (c: CoachingStaffMember) =>
      `${c.name}: "Otonomi kerja sangat penting bagi saya. Tawaran ini mulai terasa serius."`,
  },
  {
    id: 'facility',
    label: 'Dukungan Fasilitas',
    points: 6,
    managerLine: 'Klub siap meningkatkan fasilitas latihan, medis, dan dukungan data untuk staf Anda.',
    getReply: (c: CoachingStaffMember) =>
      `${c.name}: "Fasilitas modern membuat kerja kami jauh lebih efektif. Poin bagus!"`,
  },
  {
    id: 'legacy',
    label: 'Bujuk Reputasi & Trofi',
    points: 7,
    managerLine: 'Bersama kami Anda bisa menulis sejarah baru dan menambah koleksi trofi besar.',
    getReply: (c: CoachingStaffMember) =>
      `${c.name}: "Trofi dan warisan selalu memotivasi saya. Mari lihat angka kontraknya."`,
  },
];

export const StaffNegotiationRoom: React.FC<StaffNegotiationRoomProps> = ({
  career,
  candidate,
  club,
  currency,
  maxWageAllowedEurK,
  onClose,
  onSubmit,
}) => {
  const isEmployed = Boolean(candidate.currentClubName);
  const baseBuyout = isEmployed ? candidate.buyoutEurM || 0 : 0;
  const roleProfile = STAFF_ROLE_PROFILES[candidate.role];

  const [wageEurK, setWageEurK] = useState<number>(
    Math.max(1, Math.round(candidate.weeklyWageEurK * (isEmployed ? 1.1 : 1.0)))
  );
  const [contractYears, setContractYears] = useState<number>(2);
  const [buyoutEurM, setBuyoutEurM] = useState<number>(baseBuyout);
  const [signingBonusEurM, setSigningBonusEurM] = useState<number>(
    isEmployed ? Math.max(0.1, Math.round(baseBuyout * 0.1 * 10) / 10) : 0
  );
  const [targetDifficulty, setTargetDifficulty] = useState<StaffTargetDifficulty>('SEDANG');
  const [performanceTarget, setPerformanceTarget] = useState<string>(TARGET_PRESETS.SEDANG[0]);
  const [freeFireIfTargetMissed, setFreeFireIfTargetMissed] = useState<boolean>(false);
  const [useCustomSeverance, setUseCustomSeverance] = useState<boolean>(false);
  const [customSeveranceEurM, setCustomSeveranceEurM] = useState<number>(
    Math.max(0.1, Math.round(((candidate.weeklyWageEurK * 20) / 1000) * 100) / 100)
  );
  const [usedPitches, setUsedPitches] = useState<string[]>([]);
  const [pitchScore, setPitchScore] = useState<number>(0);
  const [dialogue, setDialogue] = useState<DialogueEntry[]>([
    {
      id: 'intro',
      sender: 'AGENT',
      text: isEmployed
        ? `${candidate.name} masih terikat di ${candidate.currentClubName} (loyalitas ${candidate.loyalty ?? 70}%). Anda perlu bujukan kuat, tebusan memadai, serta target yang masuk akal.`
        : `${candidate.name} saat ini berstatus Agen Bebas dan terbuka mendengar proposal proyek dari ${club.name}.`,
    },
  ]);

  const liveEval = useMemo(
    () =>
      evaluateStaffOfferAcceptance(
        career,
        {
          offeredWeeklyWageEurK: wageEurK,
          buyoutEurM,
          signingBonusEurM,
          contractYears,
          targetDifficulty,
          performanceTarget,
          freeFireIfTargetMissed,
          pitchScore,
        },
        candidate,
        club
      ),
    [
      career,
      wageEurK,
      buyoutEurM,
      signingBonusEurM,
      contractYears,
      targetDifficulty,
      performanceTarget,
      freeFireIfTargetMissed,
      pitchScore,
      candidate,
      club,
    ]
  );

  const totalUpfrontEurM = Math.round((buyoutEurM + signingBonusEurM) * 100) / 100;
  const budgetOk = totalUpfrontEurM <= club.transferBudgetEurM;
  const wageOk = wageEurK <= maxWageAllowedEurK;

  const handlePitch = (action: (typeof PITCH_ACTIONS)[number]) => {
    if (usedPitches.includes(action.id)) return;
    soundEngine.playClick();
    setUsedPitches((prev) => [...prev, action.id]);
    setPitchScore((prev) => prev + action.points);
    setDialogue((prev) => [
      ...prev,
      { id: `${action.id}-m`, sender: 'MANAGER', text: action.managerLine },
      { id: `${action.id}-a`, sender: 'AGENT', text: action.getReply(candidate) },
    ]);
  };

  const handleDifficultyChange = (diff: StaffTargetDifficulty) => {
    setTargetDifficulty(diff);
    setPerformanceTarget(TARGET_PRESETS[diff][0]);
  };

  const handleSubmit = () => {
    if (!budgetOk || !wageOk) return;
    soundEngine.playClick();
    onSubmit(candidate.id, wageEurK, contractYears, {
      buyoutEurM: isEmployed ? buyoutEurM : 0,
      signingBonusEurM,
      performanceTarget: performanceTarget.trim() || undefined,
      targetDifficulty,
      freeFireIfTargetMissed,
      customSeveranceEurM: useCustomSeverance ? customSeveranceEurM : undefined,
      pitchScore,
    });
  };

  const chanceColor =
    liveEval.score >= 70
      ? 'text-emerald-600 dark:text-emerald-400'
      : liveEval.score >= 52
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-rose-600 dark:text-rose-400';

  const barColor =
    liveEval.score >= 70
      ? 'bg-emerald-500'
      : liveEval.score >= 52
      ? 'bg-amber-500'
      : 'bg-rose-500';

  return (
    <div
      className="fixed inset-0 z-[65] bg-slate-950/80 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Negosiasi Staf ${candidate.name}`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl bg-[var(--pxf-surface-solid)] border border-[var(--pxf-border)] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[var(--pxf-border)] bg-gradient-to-r from-indigo-950/80 via-slate-900 to-emerald-950/70 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              <Handshake size={13} />
              <span>Ruang Negosiasi Staf | Keputusan 2 Hari</span>
            </div>
            <h3 className="font-display font-black text-base sm:text-lg truncate mt-0.5">
              {candidate.name}{' '}
              <span className="text-xs font-semibold text-slate-300">
                ({STAFF_ROLE_LABELS[candidate.role]})
              </span>
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup negosiasi"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-3.5 text-xs">
          {/* Candidate Snapshot */}
          <div className="rounded-xl pxf-card-alt border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <CountryBadge nationality={candidate.nationality} size={14} />
                <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-300">
                  OVR {candidate.ability} | Tier {candidate.tier}
                </span>
                <span className="text-[11px] font-semibold text-[var(--pxf-text-muted)]">
                  {candidate.licenseSubTier}
                </span>
                {(candidate.trophiesWon ?? 0) > 0 && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                    <Trophy size={12} /> {candidate.trophiesWon} Trofi
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--pxf-text-muted)]">
                Status:{' '}
                <strong className="text-[var(--pxf-text)]">
                  {isEmployed ? `Terikat di ${candidate.currentClubName}` : 'Agen Bebas'}
                </strong>
                {isEmployed && (
                  <>
                    {' '}
                    | Loyalitas <strong className="text-amber-600 dark:text-amber-400">{candidate.loyalty ?? 70}%</strong>
                  </>
                )}
              </p>
              <div className="text-[11px] space-y-0.5 pt-0.5">
                <p className="text-emerald-700 dark:text-emerald-400">
                  + {candidate.pros?.length ? candidate.pros.join(' | ') : roleProfile.pros}
                </p>
                <p className="text-rose-600 dark:text-rose-400">
                  - {candidate.cons?.length ? candidate.cons.join(' | ') : roleProfile.cons}
                </p>
              </div>
            </div>

            <div className="shrink-0 sm:text-right border-t sm:border-t-0 sm:border-l border-[var(--pxf-border)] pt-2 sm:pt-0 sm:pl-3 min-w-[130px]">
              <span className="block text-[10px] uppercase font-bold text-[var(--pxf-text-muted)]">
                Peluang Sepakat
              </span>
              <span className={`font-display font-black text-2xl font-mono-num ${chanceColor}`}>
                {liveEval.score}%
              </span>
              <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden mt-1">
                <div
                  className={`h-full transition-all duration-300 ${barColor}`}
                  style={{ width: `${liveEval.score}%` }}
                />
              </div>
            </div>
          </div>

          {/* Drama Dialogue Box */}
          <div className="rounded-xl border border-[var(--pxf-border)] bg-[var(--pxf-surface)] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-[var(--pxf-text)]">
                <MessageSquareText size={13} className="text-indigo-500" />
                Drama Negosiasi & Bujukan
              </span>
              <span className="font-mono-num text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                Bujukan +{pitchScore} poin
              </span>
            </div>
            <div className="max-h-28 overflow-y-auto space-y-1.5 pr-1">
              {dialogue.map((line) => (
                <div
                  key={line.id}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] leading-snug ${
                    line.sender === 'MANAGER'
                      ? 'bg-emerald-500/10 border border-emerald-500/20 text-[var(--pxf-text)] ml-6'
                      : 'bg-slate-500/10 border border-[var(--pxf-border)] text-[var(--pxf-text)] mr-6'
                  }`}
                >
                  <span className="font-bold mr-1">
                    {line.sender === 'MANAGER' ? 'Anda:' : ''}
                  </span>
                  {line.text}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1">
              {PITCH_ACTIONS.map((act) => {
                const used = usedPitches.includes(act.id);
                return (
                  <button
                    key={act.id}
                    type="button"
                    disabled={used}
                    onClick={() => handlePitch(act)}
                    className={`px-2 py-1.5 rounded-lg text-[10px] font-bold border transition-colors ${
                      used
                        ? 'opacity-45 cursor-not-allowed bg-[var(--pxf-surface-solid)] border-[var(--pxf-border)] text-[var(--pxf-text-muted)]'
                        : 'cursor-pointer bg-indigo-500/10 hover:bg-indigo-500/20 border-indigo-500/30 text-indigo-700 dark:text-indigo-300'
                    }`}
                  >
                    <Sparkles size={11} className="inline mr-1" />
                    {act.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Contract Terms Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl pxf-card-alt border p-3 space-y-2.5">
              <h4 className="font-bold text-[var(--pxf-text)]">Paket Gaji & Tebusan</h4>
              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="text-[var(--pxf-text-muted)]">Gaji / Minggu</span>
                  <span className={`font-mono-num font-bold ${wageOk ? 'text-[var(--pxf-text)]' : 'text-rose-500'}`}>
                    {formatWeeklyWage(wageEurK, currency)} (maks {formatWeeklyWage(maxWageAllowedEurK, currency)})
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={Math.max(maxWageAllowedEurK, candidate.weeklyWageEurK * 2, 20)}
                  value={wageEurK}
                  onChange={(e) => setWageEurK(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
                <p className="text-[10px] text-[var(--pxf-text-muted)] mt-0.5">
                  Ekspektasi min: {formatWeeklyWage(liveEval.minExpectedWageEurK, currency)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-[var(--pxf-text-muted)] mb-0.5">Durasi</label>
                  <select
                    value={contractYears}
                    onChange={(e) => setContractYears(Number(e.target.value))}
                    className="w-full px-2 py-1.5 rounded-lg pxf-input font-mono-num font-bold"
                  >
                    <option value={1}>1 Tahun</option>
                    <option value={2}>2 Tahun</option>
                    <option value={3}>3 Tahun</option>
                    <option value={4}>4 Tahun</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-[var(--pxf-text-muted)] mb-0.5">
                    Bonus Tanda Tangan (€M)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step={0.1}
                    value={signingBonusEurM}
                    onChange={(e) => setSigningBonusEurM(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2 py-1.5 rounded-lg pxf-input font-mono-num font-bold"
                  />
                </div>
              </div>

              {isEmployed && (
                <div>
                  <label className="block text-[10px] text-[var(--pxf-text-muted)] mb-0.5">
                    Tebusan ke {candidate.currentClubName} (€M | ref {liveEval.requiredBuyoutEurM.toFixed(2)}M)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.1}
                    value={buyoutEurM}
                    onChange={(e) => setBuyoutEurM(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2 py-1.5 rounded-lg pxf-input font-mono-num font-bold"
                  />
                </div>
              )}

              <div className="pt-1 border-t border-[var(--pxf-border)] flex justify-between text-[11px] font-mono-num">
                <span className="text-[var(--pxf-text-muted)]">Biaya di muka</span>
                <span className={`font-bold ${budgetOk ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                  {formatMoney(totalUpfrontEurM, currency)} / {formatMoney(club.transferBudgetEurM, currency)}
                </span>
              </div>
            </div>

            {/* Targets & Clauses */}
            <div className="rounded-xl pxf-card-alt border p-3 space-y-2.5">
              <h4 className="font-bold text-[var(--pxf-text)] flex items-center gap-1.5">
                <Target size={13} className="text-amber-500" />
                Target & Klausul Kontrak
              </h4>

              <div className="grid grid-cols-3 gap-1.5">
                {(['MUDAH', 'SEDANG', 'TINGGI'] as StaffTargetDifficulty[]).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => handleDifficultyChange(diff)}
                    className={`py-1.5 rounded-lg text-[10px] font-bold border cursor-pointer ${
                      targetDifficulty === diff
                        ? diff === 'TINGGI'
                          ? 'bg-rose-600 text-white border-rose-500'
                          : diff === 'SEDANG'
                          ? 'bg-amber-600 text-white border-amber-500'
                          : 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-[var(--pxf-surface)] border-[var(--pxf-border)] text-[var(--pxf-text-muted)]'
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-[10px] text-[var(--pxf-text-muted)] mb-0.5">
                  Target Kinerja Staf
                </label>
                <input
                  type="text"
                  value={performanceTarget}
                  onChange={(e) => setPerformanceTarget(e.target.value)}
                  placeholder="Contoh: Finish Top 4 Liga"
                  className="w-full px-2 py-1.5 rounded-lg pxf-input text-[11px]"
                />
                <div className="flex flex-wrap gap-1 mt-1">
                  {TARGET_PRESETS[targetDifficulty].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setPerformanceTarget(preset)}
                      className="px-1.5 py-0.5 rounded bg-[var(--pxf-surface)] border border-[var(--pxf-border)] text-[9.5px] text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)] cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-start gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={freeFireIfTargetMissed}
                  onChange={(e) => setFreeFireIfTargetMissed(e.target.checked)}
                  className="mt-0.5 accent-emerald-600"
                />
                <span className="text-[11px] leading-snug text-[var(--pxf-text)]">
                  <strong>Klausul Pecat Bebas Denda</strong> jika target gagal tercapai
                  <span className="block text-[10px] text-[var(--pxf-text-muted)]">
                    Pelatih lebih berhati-hati menerima klausul ini kecuali gaji/bujukan tinggi.
                  </span>
                </span>
              </label>

              <div className="pt-1 border-t border-[var(--pxf-border)] space-y-1">
                <label className="flex items-center gap-2 cursor-pointer text-[11px]">
                  <input
                    type="checkbox"
                    checked={useCustomSeverance}
                    onChange={(e) => setUseCustomSeverance(e.target.checked)}
                    className="accent-indigo-600"
                  />
                  <span className="font-semibold text-[var(--pxf-text)]">
                    Tetapkan Denda Putus Kontrak Khusus
                  </span>
                </label>
                {useCustomSeverance && (
                  <input
                    type="number"
                    min={0}
                    max={25}
                    step={0.05}
                    value={customSeveranceEurM}
                    onChange={(e) => setCustomSeveranceEurM(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-2 py-1 rounded-lg pxf-input font-mono-num text-[11px] font-bold"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Warnings */}
          {(!budgetOk || !wageOk) && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-2.5 flex items-center gap-2 text-rose-700 dark:text-rose-300 text-[11px] font-semibold">
              <ShieldAlert size={14} className="shrink-0" />
              <span>
                {!wageOk
                  ? `Gaji melebihi sisa pagu staf (${formatWeeklyWage(maxWageAllowedEurK, currency)}).`
                  : `Anggaran transfer tidak cukup untuk tebusan & bonus (${formatMoney(totalUpfrontEurM, currency)}).`}
              </span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-[var(--pxf-border)] bg-[var(--pxf-surface)] flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[var(--pxf-border)] text-xs font-bold text-[var(--pxf-text)] cursor-pointer hover:bg-slate-500/10"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!budgetOk || !wageOk}
            onClick={handleSubmit}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-bold cursor-pointer shadow-md"
          >
            Kirim Proposal (Keputusan 2 Hari)
          </button>
        </div>
      </div>
    </div>
  );
};
