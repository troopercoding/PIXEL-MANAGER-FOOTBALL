import React, { useRef, useState } from 'react';
import { computePositionalOvrMap } from '../engine/awardsAndNewspaper';
import { computePlayerChemistryBreakdown } from '../engine/chemistry';
import {
  createInitialAttributeExp,
  detectAnomalyWonderkid,
  getAgeBracketInfo,
} from '../engine/expAndMarket';
import { computeDynamicPlayerPotential } from '../engine/playerProgression';
import { CurrencyCode, KitPattern, Player, TrainingFocus } from '../types/game';
import { soundEngine } from '../utils/audio';
import { formatDateID, formatMoney, formatWeeklyWage } from '../utils/format';
import { CountryBadge } from './FlagIcon';
import { FootDisplay } from './FootDisplay';
import { PlayerPixelAvatar } from './PixelArtwork';

interface PlayerDetailModalProps {
  player: Player;
  clubName: string;
  clubColor: string;
  secondaryColor?: string;
  kitPattern?: KitPattern;
  clubReputation: number;
  currency: CurrencyCode;
  trainingFocus: TrainingFocus;
  currentYear: number;
  context?: 'CLUB' | 'NATIONAL';
  isOwnedByUser?: boolean;
  competitionStarted?: boolean;
  squad?: Player[];
  slotRoleLabel?: string;
  tacticalFamiliarity?: number;
  starterIds?: string[];
  onUpdateShirtNumber?: (playerId: string, num: number, scope: 'CLUB' | 'NATIONAL') => void;
  onUpdateNationalNumber?: (playerId: string, num: number) => void;
  onRenewContract?: (playerId: string, newWageEurK: number, extraYears: number) => void;
  onDemoteToAcademy?: (playerId: string) => void;
  onClose: () => void;
}

const SLIDE_TABS = [
  { id: 0, label: 'Ringkasan' },
  { id: 1, label: 'Atribut & EXP' },
  { id: 2, label: 'Posisi & Taktik' },
  { id: 3, label: 'Chemistry' },
  { id: 4, label: 'Kontrak & Nilai' },
] as const;

export const PlayerDetailModal: React.FC<PlayerDetailModalProps> = ({
  player,
  clubName,
  clubColor,
  secondaryColor = '#f8fafc',
  kitPattern = 'solid',
  clubReputation,
  currency,
  trainingFocus,
  currentYear,
  context = 'CLUB',
  isOwnedByUser = false,
  competitionStarted = false,
  squad = [],
  slotRoleLabel,
  tacticalFamiliarity = 78,
  starterIds,
  onUpdateShirtNumber,
  onUpdateNationalNumber,
  onRenewContract,
  onDemoteToAcademy,
  onClose,
}) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const slideTrackRef = useRef<HTMLDivElement | null>(null);
  const [renewYears, setRenewYears] = useState(3);
  const [renewedNotice, setRenewedNotice] = useState(false);
  const [clubNumInput, setClubNumInput] = useState<string>(String(player.shirtNumber ?? 19));
  const [natNumInput, setNatNumInput] = useState<string>(String(player.nationalShirtNumber ?? 10));

  const proj = computeDynamicPlayerPotential(player, trainingFocus, clubReputation);
  const posMap = computePositionalOvrMap(player);
  const chemBreakdown = computePlayerChemistryBreakdown(player, squad, {
    slotRoleLabel,
    tacticalFamiliarity,
    starterIds,
  });

  const historyPoints = [
    ...(player.marketValueHistory && player.marketValueHistory.length > 0
      ? player.marketValueHistory
      : [{ label: 'Agu 26', valueEurM: player.marketValueEurM, ovr: player.ovr }]),
    {
      label: 'Proyeksi',
      valueEurM: proj.projectedValueEurM,
      ovr: proj.projectedOvr,
    },
  ];

  // SVG Chart Geometry
  const chartW = 460;
  const chartH = 140;
  const padX = 34;
  const padY = 20;
  const values = historyPoints.map((pt) => pt.valueEurM);
  const maxVal = Math.max(...values, 1) * 1.15;
  const minVal = Math.min(...values) * 0.75;
  const span = Math.max(0.2, maxVal - minVal);

  const coords = historyPoints.map((pt, i) => {
    const x =
      historyPoints.length === 1
        ? chartW / 2
        : padX + (i / (historyPoints.length - 1)) * (chartW - padX * 2);
    const y = chartH - padY - ((pt.valueEurM - minVal) / span) * (chartH - padY * 2);
    return { ...pt, x, y, isProjection: i === historyPoints.length - 1 };
  });

  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x},${c.y}`).join(' ');
  const areaPath = `${linePath} L${coords[coords.length - 1].x},${chartH - padY} L${coords[0].x},${chartH - padY} Z`;

  const attrExpMap = createInitialAttributeExp(player);
  const isAnomaly = player.isAnomaly ?? detectAnomalyWonderkid(player);
  const ageBracket = getAgeBracketInfo(player.age, isAnomaly);
  const ovrExpPct = Math.max(0, Math.min(100, Number.isFinite(player.ovrExp) ? (player.ovrExp as number) : 25));

  const skillBars =
    player.pos === 'GK'
      ? [
          { key: 'div', label: 'Diving (DIV)', val: player.attributes.div ?? player.attributes.gkReflex, color: 'bg-sky-400', exp: attrExpMap.div ?? 0 },
          { key: 'han', label: 'Handling (HAN)', val: player.attributes.han ?? Math.max(40, player.attributes.gkReflex - 2), color: 'bg-emerald-400', exp: attrExpMap.han ?? 0 },
          { key: 'kic', label: 'Kicking (KIC)', val: player.attributes.kic ?? player.attributes.pas, color: 'bg-amber-400', exp: attrExpMap.kic ?? 0 },
          { key: 'ref', label: 'Reflexes (REF)', val: player.attributes.ref ?? player.attributes.gkReflex, color: 'bg-teal-400', exp: attrExpMap.ref ?? 0 },
          { key: 'spd', label: 'GK Speed (SPD)', val: player.attributes.spd ?? player.attributes.pac, color: 'bg-indigo-400', exp: attrExpMap.spd ?? 0 },
          { key: 'pos', label: 'Positioning (POS)', val: player.attributes.pos ?? player.attributes.def, color: 'bg-rose-400', exp: attrExpMap.pos ?? 0 },
          { key: 'teamwork', label: 'Kekompakan Tim', val: player.attributes.teamwork, color: 'bg-violet-400', exp: attrExpMap.teamwork ?? 0 },
        ]
      : [
          { key: 'pac', label: 'Kecepatan (PAC)', val: player.attributes.pac, color: 'bg-sky-400', exp: attrExpMap.pac ?? 0 },
          { key: 'sho', label: 'Tembakan & Finishing (SHO)', val: player.attributes.sho, color: 'bg-rose-500', exp: attrExpMap.sho ?? 0 },
          { key: 'pas', label: 'Visi & Umpan (PAS)', val: player.attributes.pas, color: 'bg-emerald-400', exp: attrExpMap.pas ?? 0 },
          { key: 'dri', label: 'Dribbling & Kontrol (DRI)', val: player.attributes.dri, color: 'bg-amber-400', exp: attrExpMap.dri ?? 0 },
          { key: 'def', label: 'Bertahan (DEF)', val: player.attributes.def, color: 'bg-indigo-400', exp: attrExpMap.def ?? 0 },
          { key: 'phy', label: 'Kekuatan Fisik (PHY)', val: player.attributes.phy, color: 'bg-orange-400', exp: attrExpMap.phy ?? 0 },
          { key: 'teamwork', label: 'Kekompakan Tim', val: player.attributes.teamwork, color: 'bg-violet-400', exp: attrExpMap.teamwork ?? 0 },
        ];

  const strengths =
    player.strengths && player.strengths.length > 0
      ? player.strengths
      : [
          player.attributes.speed >= 80 ? 'Akselerasi & Kecepatan Tinggi' : 'Membaca Ruang Permainan',
          player.attributes.teamwork >= 78 ? 'Disiplin Taktik & Kerja Sama' : 'Mentalitas Bertanding',
        ];
  const weaknesses =
    player.weaknesses && player.weaknesses.length > 0
      ? player.weaknesses
      : [
          player.pos === 'GK'
            ? 'Distribusi Bola Bawah Tekanan'
            : player.attributes.defending < 55
            ? 'Kontribusi Duel Bertahan'
            : 'Konsistensi di Laga Tandang',
        ];

  const suggestedWage = Math.max(player.wageEurK, Math.round(player.wageEurK * 1.12));
  const contractExpiring = player.contractUntil <= currentYear + 1;
  const skillMoves = player.skillMoves ?? (player.pos === 'GK' ? 1 : player.ovr >= 85 ? 4 : 3);
  const weakFootStars = Math.min(player.leftFoot, player.rightFoot);
  const commercialVal =
    player.commercialValueEurM ?? Math.round(player.marketValueEurM * 0.25 * 10) / 10;
  const releaseClause =
    player.releaseClauseEurM ?? Math.round(player.marketValueEurM * 1.75 * 10) / 10;

  const formLabel =
    player.avgRating >= 7.5 ? 'On Fire' : player.avgRating >= 6.8 || player.appearances === 0 ? 'Baik' : 'Menurun';
  const moraleLabel =
    player.morale >= 82 ? 'Sangat Senang' : player.morale >= 65 ? 'Stabil' : 'Kurang Puas';
  const sharpnessLabel =
    player.fitness >= 88 ? 'Tajam' : player.fitness >= 72 ? 'Siap' : 'Lelah';
  const interestLabel = isOwnedByUser
    ? 'Loyal di Klub'
    : clubReputation >= player.ovr - 4
    ? 'TERTARIK'
    : clubReputation >= player.ovr - 11
    ? 'SEDANG'
    : 'RENDAH';

  const scrollToSlide = (idx: number) => {
    setSlideIdx(idx);
    const el = slideTrackRef.current;
    if (!el) return;
    el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' });
  };

  const handleTrackScroll = () => {
    const el = slideTrackRef.current;
    if (!el || el.clientWidth === 0) return;
    const nextIdx = Math.max(
      0,
      Math.min(SLIDE_TABS.length - 1, Math.round(el.scrollLeft / el.clientWidth))
    );
    if (nextIdx !== slideIdx) {
      setSlideIdx(nextIdx);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Detail Pemain ${player.name}`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl rounded-2xl bg-[var(--pxf-surface-solid)] border border-[var(--pxf-border)] text-[var(--pxf-text)] overflow-hidden max-h-[90vh] flex flex-col shadow-2xl"
      >
        {/* Top Modal Bar (corner Tutup + full-width compact header with wide OVR/POT bar) */}
        <div className="relative pxf-card-alt px-4 sm:px-5 py-3 border-b border-[var(--pxf-border)]">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-2 right-2 pxf-card px-2.5 py-1 rounded-lg border text-[11px] font-semibold text-[var(--pxf-text)] hover:border-emerald-500/50 shrink-0 cursor-pointer z-10"
          >
            Tutup
          </button>

          <div className="flex items-center gap-3 min-w-0 pr-16">
            <PlayerPixelAvatar
              name={player.name}
              kitColor={clubColor}
              secondaryColor={secondaryColor}
              kitPattern={kitPattern}
              size={48}
              nationality={player.nationality}
            />
            <div className="flex-1 min-w-0 space-y-1.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                {context === 'CLUB' ? (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-700 dark:text-amber-300 font-mono-num text-[11px] font-extrabold">
                    #{player.shirtNumber ?? '-'} Klub
                  </span>
                ) : (
                  <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 border border-indigo-500/40 text-indigo-700 dark:text-indigo-300 font-mono-num text-[11px] font-extrabold">
                    #{player.nationalShirtNumber ?? '-'} Timnas
                  </span>
                )}
                <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--pxf-text)] truncate">
                  {player.name}
                </h2>
                <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-500/40 text-sky-700 dark:text-sky-300 font-mono-num text-[11px] font-bold">
                  {player.role} ({player.pos})
                </span>
                {player.isLoan && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                    Pinjaman
                  </span>
                )}
                {isAnomaly && (
                  <span className="px-1.5 py-0.5 rounded bg-violet-500/20 border border-violet-500/40 text-violet-700 dark:text-violet-300 text-[10px] font-bold">
                    Wonderkid Anomali
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-[var(--pxf-text-muted)] w-full">
                <div className="flex items-center gap-1.5 shrink-0">
                  <CountryBadge
                    nationality={player.nationality}
                    secondaryNationality={player.age < 18 ? player.secondaryNationality : undefined}
                    size={14}
                  />
                  <span>| {clubName}</span>
                  {!isOwnedByUser && (
                    <span className="font-mono-num text-sky-700 dark:text-sky-300">
                      | Minat: <strong>{interestLabel}</strong>
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-[200px] flex items-center gap-2.5 px-3 py-1 rounded-lg pxf-card border font-mono-num">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-semibold text-[var(--pxf-text-muted)]">OVR</span>
                    <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400">{player.ovr}</span>
                  </div>
                  <div className="h-1.5 flex-1 rounded-full bg-slate-500/20 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-400"
                      style={{
                        width: `${Math.max(10, Math.min(100, Math.round((player.ovr / Math.max(player.potential, 1)) * 100)))}%`,
                      }}
                    />
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] font-semibold text-[var(--pxf-text-muted)]">POT</span>
                    <span className="text-xs font-extrabold text-amber-700 dark:text-amber-300">{player.potential}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Minimal Slide Tab Bar (direct native horizontal swipe or tap tab) */}
        <div className="px-4 py-2 border-b border-[var(--pxf-border)] bg-[var(--pxf-surface)]">
          <div className="flex items-center gap-1 overflow-x-auto">
            {SLIDE_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  scrollToSlide(t.id);
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  slideIdx === t.id
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Native Horizontal Swipe Slide Track */}
        <div
          ref={slideTrackRef}
          onScroll={handleTrackScroll}
          data-testid="player-detail-slide-track"
          className="flex flex-1 overflow-x-auto snap-x snap-mandatory scroll-smooth text-xs"
        >
            {/* SLIDE 0: Ringkasan */}
            <div className="w-full shrink-0 snap-start p-4 space-y-3.5 overflow-y-auto max-h-[64vh]">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="pxf-card-alt p-3 rounded-xl border">
                  <p className="text-[10.5px] text-[var(--pxf-text-muted)]">Performa &amp; Moral</p>
                  <p className="text-xs font-bold text-[var(--pxf-text)] mt-0.5">
                    {formLabel} | {moraleLabel}
                  </p>
                  <p className="text-[10.5px] text-emerald-700 dark:text-emerald-400 font-mono-num font-semibold">
                    Stamina {player.fitness}% ({sharpnessLabel})
                  </p>
                </div>
                <div className="pxf-card-alt p-3 rounded-xl border" data-testid="modal-chemistry-strip">
                  <p className="text-[10.5px] text-[var(--pxf-text-muted)]">Chemistry Tim</p>
                  <p
                    className={`text-base font-extrabold font-mono-num mt-0.5 leading-tight ${
                      chemBreakdown.totalPct >= 78
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : chemBreakdown.totalPct >= 58
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {chemBreakdown.totalPct}%
                  </p>
                  <p className="text-[10px] font-semibold text-[var(--pxf-text-muted)]">
                    {chemBreakdown.tierLabel}
                  </p>
                </div>
                <div className="pxf-card-alt p-3 rounded-xl border">
                  <p className="text-[10.5px] text-[var(--pxf-text-muted)]">Nilai Pasar</p>
                  <p className="text-sm font-bold font-mono-num text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {formatMoney(player.marketValueEurM, currency)}
                  </p>
                  <p className="text-[10px] text-amber-700 dark:text-amber-300 font-mono-num">
                    Komersil: {formatMoney(commercialVal, currency)}
                  </p>
                </div>
                <div className="pxf-card-alt p-3 rounded-xl border">
                  <p className="text-[10.5px] text-[var(--pxf-text-muted)]">Kaki &amp; Skill</p>
                  <div className="mt-0.5">
                    <FootDisplay left={player.leftFoot} right={player.rightFoot} compact />
                  </div>
                  <p className="text-[10px] text-amber-700 dark:text-amber-400 font-mono-num mt-0.5">
                    Skill {'★'.repeat(skillMoves)} | WF {'★'.repeat(weakFootStars)}
                  </p>
                </div>
              </div>

              <div className="pxf-card-alt rounded-xl border p-3.5 space-y-2">
                <h3 className="font-bold text-[var(--pxf-text)] text-xs">Statistik Musim Ini</h3>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center font-mono-num">
                  <div className="pxf-card p-2 rounded border">
                    <p className="text-[10px] text-[var(--pxf-text-muted)]">Main</p>
                    <p className="font-bold text-[var(--pxf-text)]">{player.appearances}</p>
                  </div>
                  <div className="pxf-card p-2 rounded border">
                    <p className="text-[10px] text-[var(--pxf-text-muted)]">Menit</p>
                    <p className="font-bold text-sky-700 dark:text-sky-400">{player.minutesPlayed || 0}&apos;</p>
                  </div>
                  <div className="pxf-card p-2 rounded border">
                    <p className="text-[10px] text-[var(--pxf-text-muted)]">Gol / Ast</p>
                    <p className="font-bold text-emerald-700 dark:text-emerald-400">
                      {player.goals} / {player.assists}
                    </p>
                  </div>
                  <div className="pxf-card p-2 rounded border">
                    <p className="text-[10px] text-[var(--pxf-text-muted)]">Rating</p>
                    <p className="font-bold text-amber-700 dark:text-amber-300">
                      {player.avgRating > 0 ? player.avgRating.toFixed(1) : '-'}
                    </p>
                  </div>
                  <div className="pxf-card p-2 rounded border">
                    <p className="text-[10px] text-[var(--pxf-text-muted)]">
                      {player.pos === 'GK' ? 'Saves / CS' : 'Tekel / Plg'}
                    </p>
                    <p className="font-bold text-emerald-700 dark:text-emerald-300">
                      {player.pos === 'GK'
                        ? `${player.statsExtra?.saves || 0}/${player.statsExtra?.cleanSheets || 0}`
                        : `${player.statsExtra?.tackles || 0}/${player.chancesCreated || 0}`}
                    </p>
                  </div>
                  <div className="pxf-card p-2 rounded border">
                    <p className="text-[10px] text-[var(--pxf-text-muted)]">Kartu K/M</p>
                    <p className="font-bold text-rose-700 dark:text-rose-400">
                      {player.statsExtra?.yellowCards || 0}/{player.statsExtra?.redCards || 0}
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 space-y-1.5">
                  <h3 className="font-bold text-emerald-700 dark:text-emerald-300 text-xs">Kelebihan Utama</h3>
                  <ul className="space-y-1 text-[var(--pxf-text)] text-[11px]">
                    {strengths.map((st, idx) => (
                      <li key={idx} className="flex items-center gap-1.5">
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">+</span>
                        <span>{st}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/35 space-y-1.5">
                  <h3 className="font-bold text-rose-700 dark:text-rose-300 text-xs">Kekurangan &amp; Catatan</h3>
                  <ul className="space-y-1 text-[var(--pxf-text)] text-[11px]">
                    {weaknesses.map((wk, idx) => (
                      <li key={idx} className="flex items-center gap-1.5">
                        <span className="text-rose-600 dark:text-rose-400 font-bold">-</span>
                        <span>{wk}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* SLIDE 1: Atribut & EXP */}
            <div className="w-full shrink-0 snap-start p-4 space-y-3.5 overflow-y-auto max-h-[64vh]">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                <div className="lg:col-span-7 pxf-card-alt rounded-xl border p-3.5 space-y-2.5">
                  <h3 className="font-bold text-[var(--pxf-text)] text-xs">Atribut &amp; Progres EXP</h3>
                  <div className="space-y-2.5">
                    {skillBars.map((sk) => (
                      <div key={sk.key} className="space-y-0.5">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-[var(--pxf-text)] font-medium">{sk.label}</span>
                          <span className="font-mono-num font-bold text-[var(--pxf-text)]">{sk.val}</span>
                        </div>
                        <div className="pxf-card h-2 w-full rounded-full overflow-hidden border">
                          <div className={`h-full ${sk.color}`} style={{ width: `${sk.val}%` }} />
                        </div>
                        <div className="flex items-center gap-2">
                          <div
                            data-testid={`attr-exp-bar-${sk.key}`}
                            className="h-1 flex-1 rounded-full bg-slate-500/20 overflow-hidden"
                          >
                            <div
                              className={`h-full rounded-full ${
                                sk.exp >= 75 ? 'bg-emerald-400' : sk.exp <= 15 ? 'bg-rose-400' : 'bg-amber-400'
                              }`}
                              style={{ width: `${Math.max(0, Math.min(100, sk.exp))}%` }}
                            />
                          </div>
                          <span className="font-mono-num text-[10px] text-[var(--pxf-text-muted)] shrink-0">
                            EXP {sk.exp.toFixed(1)}/100
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-5 pxf-card-alt rounded-xl border p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[var(--pxf-text)] text-xs">Potensi OVR Dinamis</h3>
                    <span
                      className={`px-2 py-0.5 rounded font-mono-num font-bold text-[11px] ${
                        proj.trend === 'NAIK'
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                          : proj.trend === 'TURUN'
                          ? 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border border-rose-500/40'
                          : 'pxf-card text-[var(--pxf-text-muted)] border'
                      }`}
                    >
                      {proj.trend} {proj.delta > 0 ? `+${proj.delta}` : proj.delta < 0 ? proj.delta : '0'}
                    </span>
                  </div>

                  <div className="pxf-card flex items-center justify-between p-3 rounded-lg border font-mono-num">
                    <div>
                      <p className="text-[10px] text-[var(--pxf-text-muted)]">OVR Sekarang</p>
                      <p className="text-xl font-bold text-[var(--pxf-text)]">{player.ovr}</p>
                    </div>
                    <span className="text-[var(--pxf-text-muted)] text-lg">→</span>
                    <div className="text-right">
                      <p className="text-[10px] text-[var(--pxf-text-muted)]">Proyeksi OVR</p>
                      <p
                        className={`text-xl font-bold ${
                          proj.trend === 'NAIK'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : proj.trend === 'TURUN'
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {proj.projectedOvr}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-[var(--pxf-border)]">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[var(--pxf-text)]">
                        EXP OVR ({ageBracket.label})
                      </span>
                      <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                        {ovrExpPct.toFixed(2)} / 100
                      </span>
                    </div>
                    <div className="pxf-card h-2 w-full rounded-full overflow-hidden border">
                      <div
                        className={`h-full transition-all ${
                          ovrExpPct >= 75 ? 'bg-emerald-500' : ovrExpPct <= 15 ? 'bg-rose-500' : 'bg-sky-500'
                        }`}
                        style={{ width: `${ovrExpPct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-[var(--pxf-text-muted)]">{ageBracket.description}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* SLIDE 2: Posisi & Taktik */}
            <div className="w-full shrink-0 snap-start p-4 space-y-3.5 overflow-y-auto max-h-[64vh]">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
                <div className="lg:col-span-5 pxf-card-alt rounded-xl border p-3.5 space-y-3">
                  <h3 className="font-bold text-[var(--pxf-text)] text-xs">Gaya Bermain &amp; Peran Taktik</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {(player.playStyles || ['Kontrol Bola', 'Disiplin Posisi']).map((style) => (
                      <span
                        key={style}
                        className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold"
                      >
                        {style}
                      </span>
                    ))}
                  </div>
                  <div className="space-y-1.5 pt-2 border-t border-[var(--pxf-border)]">
                    <p className="text-[11px] text-[var(--pxf-text-muted)] font-semibold">Kecocokan Peran:</p>
                    {(player.preferredRoles || [{ role: player.role, familiarity: 'Starter Utama +' }]).map(
                      (r, idx) => (
                        <div key={`${r.role}-${idx}`} className="flex items-center justify-between text-xs">
                          <span className="font-mono-num font-bold text-sky-700 dark:text-sky-400">{r.role}</span>
                          <span className="text-[var(--pxf-text)]">{r.familiarity}</span>
                        </div>
                      )
                    )}
                  </div>
                </div>

                <div className="lg:col-span-7 pxf-card-alt rounded-xl border p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[var(--pxf-text)] text-xs">Peta OVR Per Posisi (Termasuk GK)</h3>
                    <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-mono-num font-semibold">
                      Alami: {player.role} ({player.ovr})
                    </span>
                  </div>
                  <div
                    className="relative w-full h-[288px] sm:h-[304px] rounded-xl border border-emerald-500/35 overflow-hidden"
                    style={{
                      background:
                        'repeating-linear-gradient(0deg, #0b2e1e 0px, #0b2e1e 24px, #0e3825 24px, #0e3825 48px)',
                    }}
                  >
                    <div className="absolute inset-x-0 top-1/2 h-px bg-white/25" />
                    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border border-white/25" />
                    <div className="absolute left-1/2 bottom-0 -translate-x-1/2 w-32 h-12 border border-b-0 border-white/25" />
                    {posMap.map((node) => (
                      <div
                        key={node.role}
                        style={{
                          left: `${node.x}%`,
                          top: `${node.y}%`,
                          transform: 'translate(-50%, -50%)',
                        }}
                        className={`absolute w-[46px] h-[36px] flex flex-col items-center justify-center rounded-md text-center border font-mono-num leading-none ${
                          node.isNatural
                            ? 'bg-emerald-600/95 border-emerald-300 text-white shadow-md'
                            : node.ovr >= player.ovr - 12
                            ? 'bg-slate-900/90 border-slate-500 text-slate-100'
                            : 'bg-slate-950/85 border-slate-700 text-slate-400'
                        }`}
                      >
                        <span className="block text-[9px] font-bold">{node.role}</span>
                        <span className="block text-[11px] font-extrabold mt-0.5">{node.ovr}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* SLIDE 3: Chemistry */}
            <div className="w-full shrink-0 snap-start p-4 space-y-3 overflow-y-auto max-h-[64vh]">
              <div
                data-testid="modal-chemistry-breakdown"
                className="pxf-card-alt rounded-xl border border-emerald-500/35 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-[var(--pxf-text)] text-xs">
                      Rincian Chemistry Pemain ({chemBreakdown.totalPct}%)
                    </h3>
                    <p className="text-[11px] text-[var(--pxf-text-muted)] mt-0.5">
                      {chemBreakdown.summary}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-mono-num font-bold text-xs border ${
                      chemBreakdown.totalPct >= 78
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                        : chemBreakdown.totalPct >= 58
                        ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40'
                    }`}
                  >
                    {chemBreakdown.tierLabel} | {chemBreakdown.totalPct}%
                  </span>
                </div>

                {chemBreakdown.isNewArrival && (
                  <div className="rounded-lg bg-amber-500/10 border border-amber-500/35 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
                    <strong>Catatan Pemain Baru / Pinjaman:</strong> Chemistry awal lebih rendah saat baru bergabung dan naik cepat jika sering bermain bersama.
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-7 space-y-2.5">
                    {chemBreakdown.factors.map((f) => {
                      const pct = Math.max(0, Math.min(100, Math.round((f.score / Math.max(1, f.maxScore)) * 100)));
                      const barCls =
                        f.tone === 'positive'
                          ? 'bg-emerald-500'
                          : f.tone === 'neutral'
                          ? 'bg-amber-400'
                          : 'bg-rose-500';
                      return (
                        <div key={f.key} className="space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-[var(--pxf-text)]">{f.label}</span>
                            <span className="font-mono-num font-bold text-[var(--pxf-text)]">
                              {f.score}/{f.maxScore}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-500/20 overflow-hidden">
                            <div className={`h-full ${barCls}`} style={{ width: `${pct}%` }} />
                          </div>
                          <p className="text-[10px] text-[var(--pxf-text-muted)]">{f.detail}</p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="lg:col-span-5 space-y-2">
                    <h4 className="text-[11px] font-bold text-[var(--pxf-text)] uppercase tracking-wider">
                      Ikatan Terkuat di Skuad
                    </h4>
                    {chemBreakdown.connections.length === 0 ? (
                      <p className="text-[11px] text-[var(--pxf-text-muted)]">
                        Buka dari menu Skuad klub untuk melihat pasangan chemistry dengan rekan setim.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {chemBreakdown.connections.map((conn) => (
                          <div
                            key={conn.playerId}
                            className="pxf-card rounded-lg border px-2.5 py-2 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-[11px] text-[var(--pxf-text)] truncate">
                                {conn.playerName}{' '}
                                <span className="text-[10px] text-sky-600 dark:text-sky-400 font-mono-num">
                                  ({conn.role})
                                </span>
                              </p>
                              <p className="text-[10px] text-[var(--pxf-text-muted)] truncate">
                                {conn.reasons.join(' | ')}
                              </p>
                            </div>
                            <span
                              className={`px-1.5 py-0.5 rounded font-mono-num font-bold text-[10px] shrink-0 ${
                                conn.strength === 'KUAT'
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : conn.strength === 'SEDANG'
                                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                              }`}
                            >
                              {conn.score}%
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* SLIDE 4: Kontrak & Nilai */}
            <div className="w-full shrink-0 snap-start p-4 space-y-3 overflow-y-auto max-h-[64vh]">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <div className="pxf-card-alt p-3 rounded-xl border">
                  <p className="text-[10px] text-[var(--pxf-text-muted)]">Tgl Lahir &amp; Usia</p>
                  <p className="font-bold font-mono-num text-[var(--pxf-text)] mt-0.5">
                    {formatDateID(player.birthDateISO, false)}
                  </p>
                  <p className="text-[10.5px] text-[var(--pxf-text-muted)]">
                    {player.age} thn | {player.heightCm} cm | {player.weightKg} kg
                  </p>
                </div>
                <div className="pxf-card-alt p-3 rounded-xl border">
                  <p className="text-[10px] text-[var(--pxf-text-muted)]">Kontrak &amp; Klausul</p>
                  <p className={`font-bold font-mono-num mt-0.5 ${contractExpiring ? 'text-amber-700 dark:text-amber-400' : 'text-[var(--pxf-text)]'}`}>
                    s/d {player.contractUntil} | {formatWeeklyWage(player.wageEurK, currency)}
                  </p>
                  <p className="text-[10.5px] text-[var(--pxf-text-muted)] font-mono-num">
                    Klausul: {formatMoney(releaseClause, currency)}
                  </p>
                </div>
                <div className="pxf-card-alt p-3 rounded-xl border">
                  <p className="text-[10px] text-[var(--pxf-text-muted)]">Penghargaan Individu</p>
                  {player.awards && player.awards.length > 0 ? (
                    <div className="space-y-0.5 mt-1">
                      {Array.from(
                        new Map(player.awards.map((aw) => [`${aw.title}-${aw.year}`, aw])).values()
                      ).map((aw) => (
                        <p
                          key={aw.id}
                          className="text-[10.5px] font-semibold text-amber-700 dark:text-amber-300 leading-snug"
                        >
                          {aw.title} ({aw.year})
                        </p>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[10.5px] text-[var(--pxf-text-muted)] mt-1">-</p>
                  )}
                </div>
                <div className="pxf-card-alt p-3 rounded-xl border">
                  <p className="text-[10px] text-[var(--pxf-text-muted)]">Trofi Klub &amp; Negara</p>
                  {player.clubTrophies && player.clubTrophies.length > 0 ? (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {player.clubTrophies.slice(0, 6).map((tr, idx) => (
                        <span
                          key={idx}
                          className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold"
                        >
                          🏆 {tr.title} ({tr.season})
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[10.5px] text-[var(--pxf-text-muted)] mt-1">Belum ada trofi mayor</p>
                  )}
                </div>
              </div>

              <div className="pxf-card-alt rounded-xl border p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-[var(--pxf-text)] text-xs">Grafik Nilai Pasar &amp; Proyeksi</h3>
                  <span className="text-[10.5px] text-[var(--pxf-text-muted)] font-mono-num">
                    Update tiap 2 bulan{player.lastMarketValueUpdateISO ? ` | Terakhir ${formatDateID(player.lastMarketValueUpdateISO, false)}` : ''}
                  </span>
                </div>
                <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-32 overflow-visible text-[var(--pxf-text)]" aria-label="Grafik Nilai Pasar Pemain">
                  <defs>
                    <linearGradient id="mvAreaGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <line x1={padX} y1={chartH - padY} x2={chartW - padX} y2={chartH - padY} stroke="currentColor" strokeOpacity="0.2" strokeWidth="1" />
                  <path d={areaPath} fill="url(#mvAreaGrad)" />
                  <path d={linePath} fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinejoin="round" />
                  {coords.map((c, idx) => (
                    <g key={idx}>
                      <circle cx={c.x} cy={c.y} r={c.isProjection ? 5 : 4} fill={c.isProjection ? '#f59e0b' : '#10b981'} stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.5" />
                      <text x={c.x} y={c.y - 9} textAnchor="middle" fill={c.isProjection ? '#d97706' : 'currentColor'} fontSize="9" fontFamily="monospace" fontWeight="700">
                        {formatMoney(c.valueEurM, currency)}
                      </text>
                      <text x={c.x} y={chartH - 4} textAnchor="middle" fill="currentColor" opacity="0.68" fontSize="9">
                        {c.label}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {context === 'CLUB' && isOwnedByUser && onUpdateShirtNumber && (
                  <div className="pxf-card-alt rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-[var(--pxf-text)] text-xs">Nomor Punggung Klub</h3>
                      <p className="text-[10px] text-[var(--pxf-text-muted)]">
                        {competitionStarted ? 'Terkunci selama kompetisi berjalan.' : 'Bisa diubah di pra-musim.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={99}
                        disabled={competitionStarted}
                        value={clubNumInput}
                        onChange={(e) => setClubNumInput(e.target.value)}
                        className="pxf-input w-14 px-2 py-1 rounded border font-mono-num text-center disabled:opacity-50"
                      />
                      <button
                        type="button"
                        disabled={competitionStarted}
                        onClick={() => onUpdateShirtNumber(player.id, Number(clubNumInput) || 19, 'CLUB')}
                        className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-semibold cursor-pointer"
                      >
                        {competitionStarted ? 'Terkunci' : 'Simpan'}
                      </button>
                    </div>
                  </div>
                )}

                {context === 'NATIONAL' && (onUpdateNationalNumber || onUpdateShirtNumber) && (
                  <div className="pxf-card-alt rounded-xl border border-indigo-500/40 p-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-bold text-indigo-700 dark:text-indigo-300 text-xs">Nomor Timnas ({player.nationality})</h3>
                      <p className="text-[10px] text-[var(--pxf-text-muted)]">Terpisah dari nomor klub.</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={natNumInput}
                        onChange={(e) => setNatNumInput(e.target.value)}
                        className="pxf-input w-14 px-2 py-1 rounded border font-mono-num text-center"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const nextNum = Number(natNumInput) || 10;
                          if (onUpdateNationalNumber) onUpdateNationalNumber(player.id, nextNum);
                          else if (onUpdateShirtNumber) onUpdateShirtNumber(player.id, nextNum, 'NATIONAL');
                        }}
                        className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                      >
                        Tetapkan
                      </button>
                    </div>
                  </div>
                )}

                {isOwnedByUser && onRenewContract && (
                  <div className="pxf-card-alt rounded-xl border p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-[var(--pxf-text)] text-xs">Perpanjang Kontrak</h3>
                      {contractExpiring && <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-400">Segera Habis</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Durasi Perpanjangan Kontrak"
                        value={renewYears}
                        onChange={(e) => setRenewYears(Number(e.target.value))}
                        className="pxf-input px-2 py-1 rounded-lg border text-[11px]"
                      >
                        <option value={2}>+2 Thn</option>
                        <option value={3}>+3 Thn</option>
                        <option value={4}>+4 Thn</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          onRenewContract(player.id, suggestedWage, renewYears);
                          setRenewedNotice(true);
                        }}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] cursor-pointer"
                      >
                        Perpanjang ({formatWeeklyWage(suggestedWage, currency)})
                      </button>
                    </div>
                    {renewedNotice && (
                      <p className="text-[10.5px] text-emerald-700 dark:text-emerald-400 font-semibold">
                        Kontrak baru berhasil disepakati.
                      </p>
                    )}
                  </div>
                )}
              </div>

              {isOwnedByUser && onDemoteToAcademy && !player.isLoan && player.age < 21 && (
                <div className="pxf-card-alt rounded-xl border border-sky-500/40 p-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-[var(--pxf-text)] text-xs">
                      Kembalikan ke Akademi ({player.age <= 14 ? 'U-14' : player.age <= 16 ? 'U-16' : player.age <= 18 ? 'U-18' : 'U-21'})
                    </h3>
                    <p className="text-[10px] text-[var(--pxf-text-muted)]">Pemain &lt;21 thn bisa dibina di akademi tanpa melepas kontrak.</p>
                  </div>
                  <button
                    type="button"
                    data-testid="modal-demote-academy-btn"
                    onClick={() => {
                      onDemoteToAcademy(player.id);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold text-[11px] cursor-pointer shrink-0"
                  >
                    Pindahkan
                  </button>
                </div>
              )}
            </div>
        </div>
      </div>
    </div>
  );
};
