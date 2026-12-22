import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Hammer } from 'lucide-react';
import {
  addDaysISO,
  getClubCashReserve,
  getFacilityConstructionProgress,
  getFacilityUpgradeDays,
} from '../engine/calendarAndFixtures';
import {
  computeFormMomentumScore,
  getClubTicketPrices,
  getFairTicketPrices,
  projectMatchAttendanceAndRevenue,
} from '../engine/stadiumEconomics';
import { resolveUserClubContext } from '../engine/staffAndRules';
import { CareerState, FacilityKind, TicketPriceConfig } from '../types/game';
import { soundEngine } from '../utils/audio';
import { formatDateID, formatMoney, formatTicketSeatPrice } from '../utils/format';
import { CampusMap25D } from './CampusMap25D';

interface StadiumFacilitiesViewProps {
  career: CareerState;
  onUpgradeFacility: (kind: FacilityKind) => void;
  onUpdateTicketPrices?: (prices: TicketPriceConfig) => void;
  onBack: () => void;
}

const STADIUM_ARCH_DESC: Record<number, string> = {
  1: 'Lapangan Desa Terbuka (Bangku Kayu & Pagar)',
  2: 'Tribun Ganda Kompak (2 Sisi & Papan Skor)',
  3: 'Stadion Oval 360° (Atap Parsial & Lampu)',
  4: 'Arena Modern Bertingkat (Gerbang VIP)',
  5: 'Mega Arena Atap Penuh (4 Menara Kaca)',
};

const TRAINING_ARCH_DESC: Record<number, string> = {
  1: 'Lapangan Kerikil & Kerucut Latihan Dasar',
  2: 'Lapangan Rumput & Ruang Ganti',
  3: 'Lapangan Utama + Lapangan Atletik Biru',
  4: 'Multi-Lapangan + Gedung Analitik',
  5: 'Kampus Elit Multi-Olahraga & Analitik',
};

const MERCH_ARCH_DESC: Record<number, string> = {
  1: 'Tenda Kios Jersey Hari Laga',
  2: 'Toko Sudut Klub Kanopi Bergaris',
  3: 'Butik Klub 2 Lantai & Trotoar',
  4: 'Megastore Dua Sayap & Etalase Kaca',
  5: 'Distrik Ritel Resmi & Fan Plaza',
};

export const StadiumFacilitiesView: React.FC<StadiumFacilitiesViewProps> = ({
  career,
  onUpgradeFacility,
  onUpdateTicketPrices,
  onBack,
}) => {
  const [kickoffModal, setKickoffModal] = useState<{
    title: string;
    fromLv: number;
    toLv: number;
    days: number;
    endDateISO: string;
    desc: string;
    archLabel: string;
  } | null>(null);

  const { div, club } = resolveUserClubContext(career);
  if (!div || !club) return null;

  const constructions = career.facilityConstructions || [];
  const userStandingIndex = div.standings.findIndex((s) => s.clubId === club.id);
  const userStanding = userStandingIndex >= 0 ? div.standings[userStandingIndex] : undefined;
  const savedPrices = getClubTicketPrices(club);
  const fairPrices = getFairTicketPrices(club);
  const [isEditingTickets, setIsEditingTickets] = useState<boolean>(false);
  const [draftPrices, setDraftPrices] = useState<TicketPriceConfig>(savedPrices);
  const [ticketSavedNotice, setTicketSavedNotice] = useState<string>('');

  useEffect(() => {
    if (!isEditingTickets) {
      setDraftPrices(savedPrices);
    }
  }, [savedPrices.regularEur, savedPrices.vipEur, savedPrices.vvipEur, isEditingTickets]);

  const activePreviewPrices = isEditingTickets ? draftPrices : savedPrices;
  const momentum = useMemo(
    () => computeFormMomentumScore(userStanding?.form || []),
    [userStanding?.form]
  );
  const projection = useMemo(
    () =>
      projectMatchAttendanceAndRevenue({
        club,
        prices: activePreviewPrices,
        form: userStanding?.form || [],
        leaguePos: userStandingIndex >= 0 ? userStandingIndex + 1 : 6,
        totalClubs: div.clubs.length,
        opponentRep: 76,
        isHomeMatch: true,
      }),
    [club, activePreviewPrices, userStanding?.form, userStandingIndex, div.clubs.length]
  );

  const handleSaveTicketPrices = () => {
    soundEngine.playGoalFanfare();
    const cleaned: TicketPriceConfig = {
      regularEur: Math.max(5, Math.min(350, Math.round(draftPrices.regularEur || fairPrices.regularEur))),
      vipEur: Math.max(12, Math.min(950, Math.round(draftPrices.vipEur || fairPrices.vipEur))),
      vvipEur: Math.max(25, Math.min(2200, Math.round(draftPrices.vvipEur || fairPrices.vvipEur))),
    };
    setDraftPrices(cleaned);
    onUpdateTicketPrices?.(cleaned);
    setIsEditingTickets(false);
    setTicketSavedNotice('Harga tiket diperbarui untuk laga kandang berikutnya.');
  };

  const f = club.facilities;
  const gymLv = f.gymLevel ?? 2;
  const physioLv = f.physioLevel ?? 2;
  const pitchLv = f.pitchLevel ?? 2;
  const merchLv = f.merchandiseLevel ?? 2;
  const cashReserve = getClubCashReserve(club);
  const totalClubFunds = cashReserve + club.transferBudgetEurM;

  const cards: {
    kind: FacilityKind;
    title: string;
    desc: string;
    archLabel: string;
    level: number;
    cost: number;
    days: number;
    badgeTone: string;
  }[] = [
    {
      kind: 'stadium',
      title: 'Stadion & Tribun',
      desc: '+6.500 kursi & naikkan hasil tiket.',
      archLabel: STADIUM_ARCH_DESC[f.stadiumLevel] || STADIUM_ARCH_DESC[5],
      level: f.stadiumLevel,
      cost: f.stadiumLevel * 12,
      days: getFacilityUpgradeDays('stadium', f.stadiumLevel),
      badgeTone: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
    },
    {
      kind: 'training',
      title: 'Pusat Latihan',
      desc: 'Percepat OVR & tambah slot staf.',
      archLabel: TRAINING_ARCH_DESC[f.trainingLevel] || TRAINING_ARCH_DESC[5],
      level: f.trainingLevel,
      cost: f.trainingLevel * 8,
      days: getFacilityUpgradeDays('training', f.trainingLevel),
      badgeTone: 'bg-sky-500/15 text-sky-600 dark:text-sky-300',
    },
    {
      kind: 'youth',
      title: 'Akademi Muda',
      desc: 'Naikkan potensi lulusan Jan & Agu.',
      archLabel:
        f.youthLevel >= 4
          ? 'Asrama 3 Lantai & Kelas Taktik'
          : f.youthLevel >= 2
          ? 'Gedung Asrama & Lapangan Junior'
          : 'Ruang Pembinaan Dasar',
      level: f.youthLevel,
      cost: f.youthLevel * 7,
      days: getFacilityUpgradeDays('youth', f.youthLevel),
      badgeTone: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300',
    },
    {
      kind: 'gym',
      title: 'Gym & Kebugaran',
      desc: 'Bonus stamina & EXP sesi gym.',
      archLabel:
        gymLv >= 4
          ? 'Sport Science Gym & Lab Otot'
          : gymLv >= 2
          ? 'Ruang Beban & Kardio Modern'
          : 'Ruang Fitness Dasar',
      level: gymLv,
      cost: gymLv * 5,
      days: getFacilityUpgradeDays('gym', gymLv),
      badgeTone: 'bg-violet-500/15 text-violet-600 dark:text-violet-300',
    },
    {
      kind: 'physio',
      title: 'Medis & Fisioterapi',
      desc: 'Tekan risiko cedera & cepat pulih.',
      archLabel:
        physioLv >= 4
          ? 'Klinik Rehab & Hidroterapi'
          : physioLv >= 2
          ? 'Ruang Fisioterapi Klub'
          : 'Pos Medis Lapangan',
      level: physioLv,
      cost: physioLv * 5,
      days: getFacilityUpgradeDays('physio', physioLv),
      badgeTone: 'bg-rose-500/15 text-rose-600 dark:text-rose-300',
    },
    {
      kind: 'pitch',
      title: 'Rumput & Drainase',
      desc: 'Naikkan akurasi umpan kandang.',
      archLabel:
        pitchLv >= 4
          ? 'Rumput Hybrid FIFA & Drainase'
          : pitchLv >= 2
          ? 'Rumput Bergaris & Sprinkler'
          : 'Rumput Alami Standar',
      level: pitchLv,
      cost: pitchLv * 4,
      days: getFacilityUpgradeDays('pitch', pitchLv),
      badgeTone: 'bg-lime-500/15 text-lime-700 dark:text-lime-300',
    },
    {
      kind: 'merchandise',
      title: 'Toko Merchandise',
      desc: 'Tambah pemasukan jersey tiap laga.',
      archLabel: MERCH_ARCH_DESC[merchLv] || MERCH_ARCH_DESC[5],
      level: merchLv,
      cost: merchLv * 6,
      days: getFacilityUpgradeDays('merchandise', merchLv),
      badgeTone: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    },
  ];

  const triggerUpgrade = (kind: FacilityKind) => {
    const card = cards.find((c) => c.kind === kind);
    if (!card || card.level >= 5 || constructions.some((p) => p.kind === kind)) return;
    if (totalClubFunds < card.cost) return;

    soundEngine.playGoalFanfare();
    const endDateISO = addDaysISO(career.currentDateISO, card.days);
    setKickoffModal({
      title: card.title,
      fromLv: card.level,
      toLv: card.level + 1,
      days: card.days,
      endDateISO,
      desc: card.desc,
      archLabel:
        kind === 'stadium'
          ? STADIUM_ARCH_DESC[card.level + 1] || card.archLabel
          : kind === 'training'
          ? TRAINING_ARCH_DESC[card.level + 1] || card.archLabel
          : kind === 'merchandise'
          ? MERCH_ARCH_DESC[card.level + 1] || card.archLabel
          : card.archLabel,
    });
    onUpgradeFacility(kind);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-2 rounded-lg pxf-card-alt border hover:border-emerald-500/50 text-xs font-semibold cursor-pointer shrink-0"
          >
            Kembali
          </button>
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold leading-tight">
              Stadion &amp; Fasilitas
            </h2>
            <p className="text-xs text-[var(--pxf-text-muted)]">
              {f.stadiumName} | {f.stadiumCapacity.toLocaleString('id-ID')} kursi | Kas{' '}
              <strong className="text-emerald-600 dark:text-emerald-400 font-mono-num">
                {formatMoney(cashReserve, career.currency)}
              </strong>{' '}
              | Budget{' '}
              <strong className="text-sky-600 dark:text-sky-400 font-mono-num">
                {formatMoney(club.transferBudgetEurM, career.currency)}
              </strong>
            </p>
          </div>
        </div>
      </div>

      {/* Interactive Living 2.5D Campus Map (Tap to Expand, Pan & Zoom!) */}
      <CampusMap25D
        club={club}
        currency={career.currency}
        currentDateISO={career.currentDateISO}
        constructions={constructions}
        totalClubFunds={totalClubFunds}
        onStartUpgrade={triggerUpgrade}
      />

      {/* Active Construction Summary Banner */}
      {constructions.length > 0 && (
        <div
          data-testid="active-constructions-banner"
          className="rounded-xl pxf-card border border-amber-500/45 p-3.5 space-y-2.5 text-xs"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-amber-600 dark:text-amber-300 flex items-center gap-1.5">
              <Hammer className="w-4 h-4" /> Pembangunan Berjalan ({constructions.length})
            </h3>
            <span className="text-[11px] text-[var(--pxf-text-muted)]">
              Lanjutkan hari untuk menyelesaikan proyek
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {constructions.map((proj) => {
              const card = cards.find((c) => c.kind === proj.kind);
              const { pct, remainingDays } = getFacilityConstructionProgress(
                proj,
                career.currentDateISO
              );
              return (
                <div
                  key={proj.kind}
                  className="rounded-lg pxf-card-alt border border-amber-500/30 p-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--pxf-text)] truncate">
                      {card?.title || proj.kind} → Lv {proj.targetLevel}
                    </span>
                    <span className="font-mono-num text-amber-600 dark:text-amber-300 font-bold shrink-0">
                      {pct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-emerald-400"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-[var(--pxf-text-muted)]">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3 text-amber-500" /> Sisa {remainingDays} hari
                    </span>
                    <span>Selesai {formatDateID(proj.endDateISO, false)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Facility Upgrade Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
        {cards.map((c) => {
          const isMax = c.level >= 5;
          const activeProj = constructions.find((p) => p.kind === c.kind);
          const prog = activeProj
            ? getFacilityConstructionProgress(activeProj, career.currentDateISO)
            : null;
          const canAfford = totalClubFunds >= c.cost;
          return (
            <div
              key={c.kind}
              className={`rounded-xl pxf-card border p-3 sm:p-4 flex flex-col justify-between gap-2.5 sm:gap-3.5 text-xs shadow-sm ${
                activeProj ? 'border-amber-500/50' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-sm">{c.title}</h3>
                  <span className={`px-2 py-0.5 rounded font-mono-num font-bold ${c.badgeTone}`}>
                    Lv {c.level}/5
                  </span>
                </div>
                <p className="text-[11px] font-semibold text-sky-600 dark:text-sky-300 mt-1">
                  {c.archLabel}
                </p>
                <p className="text-[var(--pxf-text-muted)] mt-1 leading-relaxed">{c.desc}</p>

                <div className="mt-3 flex gap-1">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div
                      key={n}
                      className={`h-1.5 flex-1 rounded-full ${
                        n <= c.level
                          ? 'bg-emerald-500'
                          : activeProj && n === activeProj.targetLevel
                          ? 'bg-amber-400 animate-pulse'
                          : 'bg-slate-200 dark:bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {activeProj && prog ? (
                <div className="rounded-lg bg-amber-500/12 border border-amber-500/40 p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-amber-700 dark:text-amber-300">
                    <span className="flex items-center gap-1">
                      <Hammer className="w-3.5 h-3.5" /> Dibangun ({prog.pct}%)
                    </span>
                    <span className="font-mono-num">Sisa {prog.remainingDays} hr</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-amber-500"
                      style={{ width: `${Math.max(5, prog.pct)}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-[var(--pxf-text-muted)]">
                    Target selesai: {formatDateID(activeProj.endDateISO, false)}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {!isMax && (
                    <p className="text-[10px] text-[var(--pxf-text-muted)] flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Estimasi pengerjaan: <strong>{c.days} hari</strong>
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={isMax || !canAfford}
                    onClick={() => triggerUpgrade(c.kind)}
                    className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-bold cursor-pointer transition-colors"
                  >
                    {isMax
                      ? 'Maksimal'
                      : `Bangun Lv ${c.level + 1} (${formatMoney(c.cost, career.currency)})`}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Ticket Pricing Panel */}
      <div
        data-testid="ticket-pricing-panel"
        className="rounded-xl pxf-card border p-3.5 sm:p-4 space-y-3.5 shadow-sm"
      >
        <div className="flex flex-wrap items-start sm:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-lg font-bold text-[var(--pxf-text)]">
                Harga Tiket
              </h3>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                  projection.pricingVerdict === 'TIDAK_MASUK_AKAL'
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300'
                    : projection.pricingVerdict === 'MAHAL'
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-700 dark:text-amber-300'
                    : projection.pricingVerdict === 'MURAH'
                    ? 'bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-300'
                    : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {projection.pricingVerdict === 'TIDAK_MASUK_AKAL'
                  ? 'Terlalu Mahal'
                  : projection.pricingVerdict === 'MAHAL'
                  ? 'Agak Mahal'
                  : projection.pricingVerdict === 'MURAH'
                  ? 'Terjangkau'
                  : 'Wajar'}
              </span>
            </div>
            <p className="text-xs text-[var(--pxf-text-muted)] mt-0.5">
              Tren: <strong className="text-[var(--pxf-text)]">{momentum.label}</strong> | {projection.pricingNote}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {isEditingTickets ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setDraftPrices(fairPrices);
                  }}
                  className="px-3 py-1.5 rounded-lg pxf-card-alt border hover:border-sky-500/60 font-semibold text-[var(--pxf-text)] cursor-pointer"
                >
                  Reset Wajar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setDraftPrices(savedPrices);
                    setIsEditingTickets(false);
                  }}
                  className="px-3 py-1.5 rounded-lg pxf-card-alt border hover:border-rose-500/60 font-semibold text-[var(--pxf-text)] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveTicketPrices}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer shadow-sm"
                >
                  Simpan
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setTicketSavedNotice('');
                  setDraftPrices(savedPrices);
                  setIsEditingTickets(true);
                }}
                className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold cursor-pointer shadow-sm"
              >
                Edit Tiket
              </button>
            )}
          </div>
        </div>

        {ticketSavedNotice && (
          <div className="px-3 py-2 rounded-lg bg-emerald-500/12 border border-emerald-500/35 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            {ticketSavedNotice}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {(
            [
              {
                key: 'regularEur',
                title: 'Tribun Reguler',
                share: '75% Kursi',
                fair: fairPrices.regularEur,
                sold: projection.regularSold,
                min: 5,
                max: 350,
                step: 1,
                accent: 'text-emerald-700 dark:text-emerald-400',
              },
              {
                key: 'vipEur',
                title: 'Tribun VIP',
                share: '18% Kursi',
                fair: fairPrices.vipEur,
                sold: projection.vipSold,
                min: 12,
                max: 950,
                step: 5,
                accent: 'text-sky-700 dark:text-sky-400',
              },
              {
                key: 'vvipEur',
                title: 'Box VVIP',
                share: '7% Kursi',
                fair: fairPrices.vvipEur,
                sold: projection.vvipSold,
                min: 25,
                max: 2200,
                step: 10,
                accent: 'text-amber-700 dark:text-amber-400',
              },
            ] as const
          ).map((tier) => {
            const val = activePreviewPrices[tier.key];
            return (
              <div key={tier.key} className="rounded-xl pxf-card-alt border p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-[var(--pxf-text)]">{tier.title}</p>
                    <p className="text-[10px] text-[var(--pxf-text-muted)]">{tier.share}</p>
                  </div>
                  <div className="text-right font-mono-num">
                    <p className={`text-base font-bold ${tier.accent}`}>
                      {formatTicketSeatPrice(val, career.currency)}
                    </p>
                  </div>
                </div>

                {isEditingTickets && (
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={`ticket-input-${tier.key}`}
                        className="text-[11px] font-semibold text-[var(--pxf-text-muted)] shrink-0"
                      >
                        Tarif (€):
                      </label>
                      <input
                        id={`ticket-input-${tier.key}`}
                        type="number"
                        min={tier.min}
                        max={tier.max}
                        step={tier.step}
                        value={val}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          const n = Number.isFinite(raw)
                            ? Math.max(tier.min, Math.min(tier.max, raw))
                            : tier.min;
                          setDraftPrices((prev) => ({ ...prev, [tier.key]: n }));
                        }}
                        className="w-24 px-2 py-1 rounded pxf-input border font-mono-num text-xs"
                      />
                    </div>
                    <input
                      type="range"
                      aria-label={`Slider Harga ${tier.title}`}
                      min={tier.min}
                      max={tier.max}
                      step={tier.step}
                      value={val}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        const n = Number.isFinite(raw) ? raw : tier.fair;
                        setDraftPrices((prev) => ({ ...prev, [tier.key]: n }));
                      }}
                      className="w-full accent-emerald-500 cursor-pointer"
                    />
                  </div>
                )}

                <div className="flex items-center justify-between text-[11px] text-[var(--pxf-text-muted)] pt-1 border-t border-[var(--pxf-border)] font-mono-num">
                  <span>Wajar: {formatTicketSeatPrice(tier.fair, career.currency)}</span>
                  <span>Est: {tier.sold.toLocaleString('id-ID')}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl pxf-card-alt border p-3 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-[var(--pxf-text)]">
              Proyeksi Laga Kandang:
            </span>
            <div className="flex flex-wrap items-center gap-3 font-mono-num font-bold">
              <span>
                {projection.attendance.toLocaleString('id-ID')} / {projection.capacity.toLocaleString('id-ID')} ({projection.fillRatePct}%)
              </span>
              <span className="text-emerald-700 dark:text-emerald-400">
                Tiket +{formatMoney(projection.ticketRevenueEurM, career.currency)}
              </span>
              <span className="text-amber-700 dark:text-amber-400">
                Merch +{formatMoney(projection.merchandiseRevenueEurM, career.currency)}
              </span>
            </div>
          </div>
          <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                projection.fillRatePct >= 85
                  ? 'bg-emerald-500'
                  : projection.fillRatePct >= 60
                  ? 'bg-sky-500'
                  : projection.fillRatePct >= 38
                  ? 'bg-amber-500'
                  : 'bg-rose-500'
              }`}
              style={{ width: `${Math.min(100, projection.fillRatePct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Construction Kickoff Celebration Modal */}
      {kickoffModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          data-testid="facility-upgrade-modal"
          onClick={() => setKickoffModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xs rounded-2xl border-2 border-amber-400 bg-gradient-to-b from-[#0b272a] via-[#0e1f2d] to-[#081520] p-5 text-center shadow-2xl overflow-hidden animate-pxf-pop-in"
          >
            <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-amber-300/20 to-transparent animate-pxf-loader-shine" />
            {[
              { left: '12%', top: '20%', delay: '0s', bg: 'bg-amber-300' },
              { left: '85%', top: '18%', delay: '0.2s', bg: 'bg-emerald-400' },
              { left: '20%', top: '70%', delay: '0.45s', bg: 'bg-sky-400' },
              { left: '82%', top: '65%', delay: '0.7s', bg: 'bg-amber-300' },
            ].map((sp, i) => (
              <span
                key={i}
                style={{ left: sp.left, top: sp.top, animationDelay: sp.delay }}
                className={`pointer-events-none absolute w-2 h-2 rounded-[2px] ${sp.bg} animate-pxf-sparkle`}
              />
            ))}

            <div className="relative z-10 space-y-3">
              <div className="inline-block px-2.5 py-0.5 rounded bg-amber-500 text-slate-950 text-[10px] font-extrabold uppercase tracking-wider animate-pxf-stamp">
                Pembangunan Dimulai!
              </div>

              <div className="mx-auto w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center">
                <svg viewBox="0 0 32 32" className="w-10 h-10 pixel-crisp" aria-hidden="true">
                  <rect x="6" y="24" width="20" height="4" fill="#64748b" />
                  <rect x="14" y="6" width="4" height="18" fill="#eab308" />
                  <rect x="6" y="6" width="18" height="3" fill="#facc15" />
                  <rect x="8" y="9" width="2" height="8" fill="#e2e8f0" />
                  <rect x="6" y="17" width="6" height="3" fill="#94a3b8" />
                </svg>
              </div>

              <div>
                <h3 className="font-display text-lg font-extrabold text-white">
                  {kickoffModal.title}
                </h3>
                <p className="font-mono-num text-xl font-extrabold text-amber-300 mt-0.5">
                  Lv {kickoffModal.fromLv} → Lv {kickoffModal.toLv}
                </p>
              </div>

              <div className="rounded-xl bg-slate-900/80 border border-slate-700/80 p-3 text-xs space-y-1.5">
                <p className="font-semibold text-sky-300">{kickoffModal.archLabel}</p>
                <p className="text-[11px] text-slate-300">{kickoffModal.desc}</p>
                <div className="pt-1.5 border-t border-slate-700/70 flex items-center justify-between text-[11px] text-amber-300 font-semibold">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {kickoffModal.days} hari
                  </span>
                  <span>Selesai {formatDateID(kickoffModal.endDateISO, false)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setKickoffModal(null)}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer shadow-md"
              >
                Lanjutkan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
