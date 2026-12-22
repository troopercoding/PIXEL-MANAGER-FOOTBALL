import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Heart, Trophy } from 'lucide-react';
import {
  computeClubSocialMood,
  computeFanConfidence,
  generateClubSocialComments,
  SocialCommentWithMood,
  SupporterMood,
} from '../engine/awardsAndNewspaper';
import {
  getClubAverageOvr,
  getClubCashReserve,
  getNextUserFixture,
  isTransferWindowOpen,
  MANAGER_RESIGNATION_REASONS,
} from '../engine/calendarAndFixtures';
import { resolveUserClubContext } from '../engine/staffAndRules';
import { CareerState, GameTab, NewspaperCategory } from '../types/game';
import { formatDateID, formatMoney } from '../utils/format';
import { CountryBadge, FlagIcon } from './FlagIcon';
import { ClubCrest, JerseyKitSVG, ManagerPixelAvatar } from './PixelArtwork';

interface DashboardViewProps {
  career: CareerState;
  onAdvanceDay: () => void;
  onAdvanceToMatchday: () => void;
  onSkipMatches?: () => void;
  onAdvanceSeason: () => void;
  onNavigateTab: (tab: GameTab) => void;
  onResignManager: (reason: string) => void;
  onAcceptJobOffer: (offerId: string, requestedWeeklySalaryEurK: number) => void;
}

const NEWSPAPER_FILTERS: { id: 'ALL' | 'OWN_CLUB' | NewspaperCategory; label: string }[] = [
  { id: 'ALL', label: 'Semua' },
  { id: 'OWN_CLUB', label: 'Klub Sendiri' },
  { id: 'BREAKING', label: 'Breaking News' },
  { id: 'PELATIH', label: 'Pelatih & Staf' },
  { id: 'RUMOR', label: 'Rumor' },
  { id: 'GOSIP', label: 'Sosmed' },
  { id: 'PODCAST', label: 'Podcast' },
  { id: 'KONFLIK', label: 'Konflik' },
  { id: 'KETERTARIKAN', label: 'Ketertarikan' },
  { id: 'TRANSFER', label: 'Transfer' },
  { id: 'PENGHARGAAN', label: 'Penghargaan' },
];

const MOOD_STYLES: Record<SupporterMood, { dot: string; label: string }> = {
  SENANG: { dot: 'bg-emerald-500', label: 'Senang' },
  SEDIH: { dot: 'bg-sky-500', label: 'Sedih' },
  KESEL: { dot: 'bg-amber-500', label: 'Kesel' },
  MARAH: { dot: 'bg-rose-500', label: 'Marah' },
};

function inferCommentMood(text: string): SupporterMood {
  const lower = text.toLowerCase();
  if (/marah|malu|evaluasi|parah|pecat|habis sabar/.test(lower)) return 'MARAH';
  if (/kesel|kesal|bikin emosi|buang poin|bolong|tumpul/.test(lower)) return 'KESEL';
  if (/sedih|kecewa|nyesek|sayang banget|terharu/.test(lower)) return 'SEDIH';
  return 'SENANG';
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  career,
  onAdvanceDay: _onAdvanceDay,
  onAdvanceToMatchday: _onAdvanceToMatchday,
  onSkipMatches: _onSkipMatches,
  onAdvanceSeason,
  onNavigateTab,
  onResignManager,
  onAcceptJobOffer,
}) => {
  const [paperFilter, setPaperFilter] = useState<'ALL' | 'OWN_CLUB' | NewspaperCategory>('ALL');
  const [newsPage, setNewsPage] = useState(1);
  const [expandedNewsId, setExpandedNewsId] = useState<string | null>(null);
  const [showResignModal, setShowResignModal] = useState(false);
  const [showTrophyCabinet, setShowTrophyCabinet] = useState(false);
  const [selectedResignReason, setSelectedResignReason] = useState(MANAGER_RESIGNATION_REASONS[0]);
  const [salaryInputs, setSalaryInputs] = useState<Record<string, number>>({});

  const { league, div, club, squad } = resolveUserClubContext(career);
  if (!league || !div || !club) return null;
  const teamOvr = getClubAverageOvr(
    squad,
    career.starterIds,
    career.formation,
    career.customFormationSlots
  );
  const totalSquadValue = squad.reduce((s, p) => s + p.marketValueEurM, 0);
  const cashReserve = getClubCashReserve(club);
  const currentPos = div.standings.findIndex((r) => r.clubId === club.id) + 1 || 1;
  const fanConfidence = computeFanConfidence(
    career.manager.wins,
    career.manager.draws,
    career.manager.losses,
    currentPos,
    div.clubs.length,
    career.boardConfidence
  );
  const clubSocialMood = computeClubSocialMood(
    career.manager.wins,
    career.manager.draws,
    career.manager.losses,
    currentPos,
    div.clubs.length
  );
  const nextFixture = getNextUserFixture(career);
  const windowStatus = isTransferWindowOpen(career.currentDateISO);
  const isMatchToday =
    career.careerStatus !== 'UNEMPLOYED' &&
    nextFixture &&
    nextFixture.dateISO <= career.currentDateISO;

  const topScorer = [...squad].sort((a, b) => b.goals - a.goals || b.ovr - a.ovr)[0];
  const topAssist = [...squad].sort((a, b) => b.assists - a.assists || b.ovr - a.ovr)[0];
  const bestRating = [...squad].sort((a, b) => b.avgRating - a.avgRating || b.ovr - a.ovr)[0];
  const ratedPlayers = squad.filter((p) => p.avgRating > 0);
  const squadAvgRating =
    ratedPlayers.length > 0
      ? ratedPlayers.reduce((sum, p) => sum + p.avgRating, 0) / ratedPlayers.length
      : 0;
  const transferIns = (career.transferHistory || []).filter((t) => t.direction === 'IN');
  const transferOuts = (career.transferHistory || []).filter((t) => t.direction === 'OUT');
  const headCoach = (career.coachingStaff || []).find((s) => s.role === 'HEAD_COACH');

  const jobOffers = career.managerJobOffers || [];

  const filteredNews = career.news.filter((item) => {
    if (paperFilter === 'ALL') return true;
    if (paperFilter === 'OWN_CLUB') {
      return Boolean(
        item.involvesUserClub ||
          item.clubTag === club.name ||
          item.title.includes(club.name) ||
          item.body.includes(club.name)
      );
    }
    return item.category === paperFilter;
  });

  const handleConfirmResign = () => {
    onResignManager(selectedResignReason);
    setShowResignModal(false);
  };

  return (
    <div className="space-y-3.5 sm:space-y-6">
      {/* Unemployed / Sacked Offer Hub */}
      {career.careerStatus === 'UNEMPLOYED' && (
        <div
          data-testid="manager-unemployed-panel"
          className="rounded-2xl pxf-card border-2 border-rose-500/60 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[11px] font-bold uppercase">
                Pemutusan Kontrak / Tanpa Klub
              </span>
              <h2 className="font-display text-2xl font-bold text-[var(--pxf-text)] mt-1.5">
                Pilih &amp; Negosiasikan Klub Baru Sekarang ({jobOffers.length} Tawaran)
              </h2>
              <p className="text-xs text-[var(--pxf-text-muted)] mt-0.5">
                {career.sackedHistory?.[0]?.reason ||
                  'Anda kini berstatus manager bebas. Negosiasikan gaji bersama minimal 3 klub peminat di bawah ini untuk langsung kembali melatih.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {jobOffers.map((offer) => {
              const askWage = salaryInputs[offer.id] ?? offer.weeklySalaryEurK;
              return (
                <div
                  key={offer.id}
                  className="p-4 rounded-xl pxf-card-alt border space-y-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-sm text-[var(--pxf-text)]">{offer.clubName}</p>
                      <p className="text-[11px] text-[var(--pxf-text-muted)]">
                        {offer.leagueName} | {offer.divName}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold font-mono-num">
                      OVR {offer.clubOvr}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--pxf-text-muted)]">
                    <span>Target: {offer.minTargetDesc}</span>
                    <span className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
                      Budget {formatMoney(offer.transferBudgetEurM, career.currency)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <label className="text-[11px] font-semibold text-[var(--pxf-text-muted)] shrink-0">
                      Gaji/mgg (€K):
                    </label>
                    <input
                      type="number"
                      min={8}
                      max={Math.round(offer.weeklySalaryEurK * 1.5)}
                      value={askWage}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setSalaryInputs((prev) => ({
                          ...prev,
                          [offer.id]: Number.isFinite(val) ? val : offer.weeklySalaryEurK,
                        }));
                      }}
                      className="w-20 px-2 py-1 rounded-lg pxf-input border font-mono-num text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => onAcceptJobOffer(offer.id, askWage)}
                      className="ml-auto px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] cursor-pointer"
                    >
                      Negosiasi &amp; Gabung Sekarang
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Resigned Finish Season + June 1 Negotiation Hub */}
      {career.careerStatus === 'RESIGNED_FINISH_SEASON' && (
        <div
          data-testid="manager-resignation-panel"
          className="rounded-2xl pxf-card border-2 border-amber-500/60 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[11px] font-bold uppercase">
                Mengundurkan Diri | Tuntaskan Musim Ini
              </span>
              <h2 className="font-display text-2xl font-bold text-[var(--pxf-text)] mt-1.5">
                {career.pendingClubSwitch
                  ? `Pra-Kontrak Deal: Bergabung ke ${career.pendingClubSwitch.clubName} pada 1 Juni`
                  : `Negosiasi Klub Baru (${jobOffers.length} Tawaran | Mulai Melatih 1 Juni)`}
              </h2>
              <p className="text-xs text-[var(--pxf-text-muted)] mt-0.5">
                Alasan mundur: &ldquo;{career.resignation?.reason}&rdquo;. Anda tetap memimpin {club.name} hingga akhir musim, lalu resmi menukangi klub baru pada <strong>1 Juni</strong>.
              </p>
            </div>
          </div>

          {career.pendingClubSwitch ? (
            <div className="p-4 rounded-xl bg-emerald-500/12 border border-emerald-500/40 text-xs text-emerald-800 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
              <span>
                Kontrak resmi disepakati bersama <strong>{career.pendingClubSwitch.clubName}</strong> dengan gaji{' '}
                <strong className="font-mono-num">€{career.pendingClubSwitch.weeklySalaryEurK}K/mgg</strong>.
              </span>
              <span className="font-mono-num font-bold">
                Efektif: {formatDateID(career.pendingClubSwitch.effectiveDateISO, false)}
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {jobOffers.map((offer) => {
                const askWage = salaryInputs[offer.id] ?? offer.weeklySalaryEurK;
                return (
                  <div
                    key={offer.id}
                    className="p-4 rounded-xl pxf-card-alt border space-y-3 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-sm text-[var(--pxf-text)]">{offer.clubName}</p>
                        <p className="text-[11px] text-[var(--pxf-text-muted)]">
                          {offer.leagueName} | {offer.divName}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 font-bold font-mono-num">
                        OVR {offer.clubOvr}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--pxf-text-muted)]">
                      <span>Target: {offer.minTargetDesc}</span>
                      <span className="font-mono-num font-semibold text-emerald-600 dark:text-emerald-400">
                        Budget {formatMoney(offer.transferBudgetEurM, career.currency)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <label className="text-[11px] font-semibold text-[var(--pxf-text-muted)] shrink-0">
                        Gaji/mgg (€K):
                      </label>
                      <input
                        type="number"
                        min={8}
                        max={Math.round(offer.weeklySalaryEurK * 1.5)}
                        value={askWage}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          setSalaryInputs((prev) => ({
                            ...prev,
                            [offer.id]: Number.isFinite(val) ? val : offer.weeklySalaryEurK,
                          }));
                        }}
                        className="w-20 px-2 py-1 rounded-lg pxf-input border font-mono-num text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => onAcceptJobOffer(offer.id, askWage)}
                        className="ml-auto px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-[11px] cursor-pointer"
                      >
                        Deal (Gabung 1 Juni)
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Top Hero Row: Next Match (compact, neat — Lanjut lives in top header bar) */}
      <div className="rounded-2xl bg-gradient-to-r from-sky-500/15 via-emerald-500/12 to-amber-400/15 border border-sky-400/35 shadow-sm px-3.5 py-2.5 sm:px-5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3.5">
        <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
          <div className="shrink-0">
            <ClubCrest
              name={club.name}
              primaryColor={club.primaryColor}
              secondaryColor={club.secondaryColor}
              size={54}
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs font-semibold text-sky-700 dark:text-sky-300 leading-tight">
              <span className="inline-flex items-center gap-1">
                <FlagIcon country={league.country} size={14} />
                {nextFixture
                  ? `Pekan ${nextFixture.round} | ${formatDateID(nextFixture.dateISO)}`
                  : `${div.name} | Peringkat #${currentPos} | ${windowStatus.label}`}
              </span>
              <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                |{' '}
                {career.careerStatus === 'UNEMPLOYED'
                  ? 'Pilih klub peminat di panel atas.'
                  : nextFixture
                  ? `Divisi ${career.userDivIndex + 1} | ${
                      nextFixture.homeClubId === club.id ? 'Laga Kandang' : 'Laga Tandang'
                    }`
                  : 'Siap melanjutkan ke musim baru.'}
              </span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[var(--pxf-text)] leading-tight mt-0.5 truncate">
              {career.careerStatus === 'UNEMPLOYED'
                ? 'Menunggu Kontrak Klub Baru'
                : nextFixture
                ? `${nextFixture.homeClubName} vs ${nextFixture.awayClubName}`
                : `Musim ${career.seasonLabel} Selesai`}
            </h2>
          </div>
        </div>

        {(career.careerStatus === 'UNEMPLOYED' || isMatchToday || !nextFixture) && (
          <div className="flex items-center justify-end shrink-0 w-full sm:w-auto">
            {career.careerStatus === 'UNEMPLOYED' ? (
              <span className="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold text-center">
                Pilih Klub Pengganti
              </span>
            ) : isMatchToday ? (
              <button
                type="button"
                onClick={() => onNavigateTab('match')}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white text-xs font-bold shadow-md shadow-emerald-500/25 transition-colors cursor-pointer"
              >
                Mainkan Laga Sekarang
              </button>
            ) : (
              <button
                type="button"
                onClick={onAdvanceSeason}
                className="w-full sm:w-auto px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-amber-950 text-xs font-bold transition-colors cursor-pointer"
              >
                Mulai Musim Baru ({career.seasonStartYear + 1}/{career.seasonStartYear + 2})
              </button>
            )}
          </div>
        )}
      </div>

      {/* Club Overview Identity Strip */}
      <div className="rounded-xl pxf-card border p-3 sm:p-4 grid grid-cols-1 xl:grid-cols-12 gap-3 sm:gap-4 items-center">
        <div className="xl:col-span-5 flex items-center gap-3 sm:gap-4 border-b xl:border-b-0 xl:border-r border-[var(--pxf-border)] pb-2.5 xl:pb-0 xl:pr-4">
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <JerseyKitSVG
              primaryColor={club.primaryColor}
              secondaryColor={club.secondaryColor}
              pattern={club.kitPattern || 'solid'}
              label="Kandang"
              size={36}
            />
            <JerseyKitSVG
              primaryColor={club.secondaryColor}
              secondaryColor={club.primaryColor}
              pattern={club.kitPattern === 'stripes' ? 'sash' : 'solid'}
              label="Tandang"
              size={36}
            />
            <JerseyKitSVG
              primaryColor={club.thirdColor || '#1e293b'}
              secondaryColor={club.primaryColor}
              pattern="chevron"
              label="Ketiga"
              size={36}
            />
          </div>
          <div className="min-w-0 text-xs space-y-0.5">
            <p className="text-[var(--pxf-text-muted)] truncate">
              Stadion: <span className="text-[var(--pxf-text)] font-semibold">{club.facilities.stadiumName}</span>
            </p>
            <p className="text-[11px] font-mono-num text-emerald-600 dark:text-emerald-400 font-semibold">
              Masuk: {transferIns.length} | Keluar: {transferOuts.length}
            </p>
          </div>
        </div>

        <div className="xl:col-span-7 grid grid-cols-3 gap-2 sm:gap-3 text-xs">
          <div className="p-2 sm:p-2.5 rounded-lg pxf-card-alt border min-w-0">
            <p className="text-[10px] text-[var(--pxf-text-muted)] truncate">Top Skor</p>
            <p className="font-bold text-[11px] sm:text-xs text-[var(--pxf-text)] truncate mt-0.5">{topScorer?.name || '—'}</p>
            <p className="font-mono-num text-[10px] sm:text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
              {topScorer?.goals ?? 0} Gol
            </p>
          </div>
          <div className="p-2 sm:p-2.5 rounded-lg pxf-card-alt border min-w-0">
            <p className="text-[10px] text-[var(--pxf-text-muted)] truncate">Assist</p>
            <p className="font-bold text-[11px] sm:text-xs text-[var(--pxf-text)] truncate mt-0.5">{topAssist?.name || '—'}</p>
            <p className="font-mono-num text-[10px] sm:text-[11px] text-sky-600 dark:text-sky-400 font-bold">
              {topAssist?.assists ?? 0} Ast
            </p>
          </div>
          <div className="p-2 sm:p-2.5 rounded-lg pxf-card-alt border min-w-0">
            <p className="text-[10px] text-[var(--pxf-text-muted)] truncate">Rating</p>
            <p className="font-bold text-[11px] sm:text-xs text-[var(--pxf-text)] truncate mt-0.5">{bestRating?.name || '—'}</p>
            <p className="font-mono-num text-[10px] sm:text-[11px] text-amber-600 dark:text-amber-400 font-bold">
              {bestRating && bestRating.avgRating > 0
                ? `${bestRating.avgRating.toFixed(1)}`
                : '0.0'}
            </p>
          </div>
        </div>
      </div>

      {/* 4 Colorful KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-gradient-to-br from-emerald-500/14 via-white/95 to-teal-500/10 dark:from-emerald-900/40 dark:via-slate-900/90 dark:to-teal-900/30 border border-emerald-400/35 p-3.5 sm:p-4 shadow-sm">
          <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">Anggaran &amp; Kas</p>
          <p className="text-xl sm:text-2xl font-extrabold font-mono-num text-emerald-600 dark:text-emerald-400 mt-1">
            {formatMoney(club.transferBudgetEurM, career.currency)}
          </p>
          <p className="text-[11px] font-mono-num text-[var(--pxf-text-muted)] mt-1">
            Kas: {formatMoney(cashReserve, career.currency)}
          </p>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-amber-400/18 via-white/95 to-orange-400/12 dark:from-amber-900/35 dark:via-slate-900/90 dark:to-orange-900/30 border border-amber-400/40 p-3.5 sm:p-4 shadow-sm">
          <p className="text-[11px] font-bold text-amber-700 dark:text-amber-300">Kekuatan Skuad</p>
          <p className="text-xl sm:text-2xl font-extrabold font-mono-num text-amber-600 dark:text-amber-400 mt-1">
            {teamOvr} OVR
          </p>
          <p className="text-[11px] text-[var(--pxf-text-muted)] mt-1">
            {career.formation} | {squad.length} pemain
          </p>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-sky-500/16 via-white/95 to-indigo-500/10 dark:from-sky-900/40 dark:via-slate-900/90 dark:to-indigo-900/30 border border-sky-400/35 p-3.5 sm:p-4 shadow-sm">
          <p className="text-[11px] font-bold text-sky-700 dark:text-sky-300">Nilai Pasar</p>
          <p className="text-xl sm:text-2xl font-extrabold font-mono-num text-sky-600 dark:text-sky-400 mt-1">
            {formatMoney(totalSquadValue, career.currency)}
          </p>
          <p className="text-[11px] text-[var(--pxf-text-muted)] mt-1">
            Musim {career.seasonLabel}
          </p>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-violet-500/14 via-white/95 to-pink-500/10 dark:from-violet-900/35 dark:via-slate-900/90 dark:to-pink-900/30 border border-violet-400/35 p-3.5 sm:p-4 shadow-sm space-y-2">
          <p className="text-[11px] font-bold text-violet-700 dark:text-violet-300">Kepercayaan</p>
          <div className="space-y-1.5 text-[11px]">
            <div>
              <div className="flex items-center justify-between font-mono-num">
                <span className="text-[var(--pxf-text-muted)]">Manajemen</span>
                <span className="font-bold text-violet-700 dark:text-violet-300">{career.boardConfidence}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-500/20 overflow-hidden mt-0.5">
                <div
                  className={`h-full rounded-full ${
                    career.boardConfidence >= 70
                      ? 'bg-emerald-500'
                      : career.boardConfidence >= 50
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                  }`}
                  style={{ width: `${Math.max(4, Math.min(100, career.boardConfidence))}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between font-mono-num">
                <span className="text-[var(--pxf-text-muted)]">Fans</span>
                <span className="font-bold text-sky-600 dark:text-sky-400">{fanConfidence}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-slate-500/20 overflow-hidden mt-0.5">
                <div
                  className={`h-full rounded-full ${
                    fanConfidence >= 70
                      ? 'bg-sky-500'
                      : fanConfidence >= 50
                      ? 'bg-amber-500'
                      : 'bg-rose-500'
                  }`}
                  style={{ width: `${Math.max(4, Math.min(100, fanConfidence))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Middle Split: Board Targets & Manager Profile + THE NEWSPAPER */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Board Targets + Manager Profile */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl pxf-card border p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[var(--pxf-text)]">
                Target Klub
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('calendar')}
                className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
              >
                Lihat Jadwal
              </button>
            </div>

            <div className="space-y-3">
              {career.boardTargets.map((target) => (
                <div
                  key={target.id}
                  className="p-3.5 rounded-xl pxf-card-alt border flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-[var(--pxf-text)]">
                      {target.title.replace(/\bFinis\b/g, 'Finish')}
                    </p>
                    <span
                      className={`text-[11px] font-bold shrink-0 ${
                        target.status === 'TERCAPAI'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : target.status === 'ON_TRACK'
                          ? 'text-sky-600 dark:text-sky-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {target.status === 'TERCAPAI'
                        ? 'Tercapai'
                        : target.status === 'ON_TRACK'
                        ? 'Sesuai Jalur'
                        : 'Perlu Perbaikan'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--pxf-text-muted)]">
                    {target.description.replace(/\bFinis\b/g, 'Finish')}
                  </p>
                  <p className="text-[11px] font-mono-num font-bold text-[var(--pxf-text)]">
                    Saat ini: {target.currentValue} {target.unit} | Target: {target.targetValue} {target.unit}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl pxf-card border p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center gap-3.5">
              <ManagerPixelAvatar appearance={career.manager.appearance} size={52} />
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-lg font-bold text-[var(--pxf-text)] truncate">
                  {career.manager.name}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--pxf-text-muted)] mt-0.5">
                  <CountryBadge nationality={career.manager.nationality} size={14} />
                  <span>| {career.manager.philosophy} | Rep {career.manager.reputation}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px]">
                  <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold">
                    {career.directCoachingMode ?? true ? 'Manager Klub' : 'Delegasi Head Coach'}
                  </span>
                  {headCoach && (
                    <span className="text-[var(--pxf-text-muted)]">
                      HC: <strong className="text-[var(--pxf-text)]">{headCoach.name}</strong> ({headCoach.ability})
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center font-mono-num text-xs">
              <div className="p-2 rounded-lg pxf-card-alt border">
                <p className="text-[10px] text-[var(--pxf-text-muted)]">Menang</p>
                <p className="font-bold text-emerald-600 dark:text-emerald-400">{career.manager.wins}</p>
              </div>
              <div className="p-2 rounded-lg pxf-card-alt border">
                <p className="text-[10px] text-[var(--pxf-text-muted)]">Seri</p>
                <p className="font-bold text-amber-600 dark:text-amber-400">{career.manager.draws}</p>
              </div>
              <div className="p-2 rounded-lg pxf-card-alt border">
                <p className="text-[10px] text-[var(--pxf-text-muted)]">Kalah</p>
                <p className="font-bold text-rose-600 dark:text-rose-400">{career.manager.losses}</p>
              </div>
              <button
                type="button"
                data-testid="open-trophy-cabinet"
                onClick={() => setShowTrophyCabinet(true)}
                className="p-2 rounded-lg pxf-card-alt border border-amber-500/40 hover:border-amber-400 cursor-pointer transition-colors"
                title="Buka Lemari Trofi & Rekor Klub"
              >
                <p className="text-[10px] text-amber-600 dark:text-amber-300 flex items-center justify-center gap-0.5 font-semibold">
                  <Trophy className="w-3 h-3" /> Trofi
                </p>
                <p className="font-bold text-amber-600 dark:text-amber-300">{career.manager.trophies}</p>
              </button>
            </div>

            {(!career.careerStatus || career.careerStatus === 'ACTIVE') && (
              <div className="pt-2 border-t border-[var(--pxf-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[11px] text-[var(--pxf-text-muted)]">
                  Ingin pindah klub di musim berikutnya?
                </span>
                <button
                  type="button"
                  onClick={() => setShowResignModal(true)}
                  className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-[11px] cursor-pointer whitespace-nowrap"
                >
                  Ajukan Pengunduran Diri
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right: THE NEWSPAPER (Compact side-paginated edition, clean single-column category menu) */}
        {(() => {
          const NEWS_PER_PAGE = 3;
          const totalNewsPages = Math.max(1, Math.ceil(filteredNews.length / NEWS_PER_PAGE));
          const safeNewsPage = Math.min(Math.max(1, newsPage), totalNewsPages);
          const pageItems = filteredNews.slice(
            (safeNewsPage - 1) * NEWS_PER_PAGE,
            safeNewsPage * NEWS_PER_PAGE
          );
          return (
            <div
              data-testid="the-newspaper-hub"
              className="lg:col-span-7 rounded-2xl pxf-card border border-sky-400/35 p-4 space-y-3"
            >
              {/* Masthead + Side Page Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pxf-border)] pb-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-xl sm:text-2xl font-extrabold tracking-wide bg-gradient-to-r from-sky-600 via-emerald-600 to-amber-500 dark:from-sky-400 dark:via-emerald-400 dark:to-amber-300 bg-clip-text text-transparent">
                      THE NEWSPAPER
                    </h3>
                    <span className="text-[10px] font-mono-num text-emerald-700 dark:text-emerald-400 font-bold whitespace-nowrap">
                      {formatDateID(career.currentDateISO, false)}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-[var(--pxf-text-muted)] truncate">
                    Berita klub, rumor transfer, podcast &amp; sosmed suporter
                  </p>
                </div>

                {/* Compact Page Controls beside masthead */}
                <div className="flex items-center gap-1 shrink-0" aria-label="Halaman Berita">
                  <button
                    type="button"
                    disabled={safeNewsPage <= 1}
                    onClick={() => {
                      setNewsPage((p) => Math.max(1, p - 1));
                      setExpandedNewsId(null);
                    }}
                    aria-label="Halaman berita sebelumnya"
                    className="p-1.5 rounded-lg pxf-card-alt border hover:border-sky-500/50 disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2 py-1 rounded-lg bg-sky-500/12 border border-sky-400/30 font-mono-num text-[11px] font-bold text-sky-700 dark:text-sky-300 whitespace-nowrap">
                    Hal {safeNewsPage}/{totalNewsPages}
                  </span>
                  <button
                    type="button"
                    disabled={safeNewsPage >= totalNewsPages}
                    onClick={() => {
                      setNewsPage((p) => Math.min(totalNewsPages, p + 1));
                      setExpandedNewsId(null);
                    }}
                    aria-label="Halaman berita berikutnya"
                    className="p-1.5 rounded-lg pxf-card-alt border hover:border-sky-500/50 disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Body Split: Left Category Column (desktop) / Scrollable Bar (mobile) + Right Concise News Page */}
              <div className="flex flex-col sm:flex-row gap-3 items-start">
                <nav
                  aria-label="Kategori Berita"
                  className="w-full sm:w-32 shrink-0 flex sm:flex-col gap-1 overflow-x-auto pb-1 sm:pb-0 sm:border-r sm:border-[var(--pxf-border)] sm:pr-2.5"
                >
                  {NEWSPAPER_FILTERS.map((cat) => {
                    const active = paperFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setPaperFilter(cat.id);
                          setNewsPage(1);
                          setExpandedNewsId(null);
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-bold cursor-pointer whitespace-nowrap text-left transition-colors shrink-0 ${
                          active
                            ? cat.id === 'GOSIP'
                              ? 'bg-pink-500 text-white shadow-sm'
                              : cat.id === 'BREAKING'
                              ? 'bg-rose-500 text-white shadow-sm'
                              : cat.id === 'RUMOR'
                              ? 'bg-amber-500 text-white shadow-sm'
                              : cat.id === 'PODCAST'
                              ? 'bg-violet-500 text-white shadow-sm'
                              : 'bg-sky-500 text-white shadow-sm'
                            : 'pxf-card-alt border hover:border-sky-500/40 text-[var(--pxf-text)]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </nav>

                <div className="flex-1 min-w-0 w-full space-y-2">
                  {pageItems.length === 0 ? (
                    <p className="text-xs text-[var(--pxf-text-muted)] py-8 text-center">
                      Belum ada berita di kategori ini. Lanjutkan kalender untuk edisi terbaru.
                    </p>
                  ) : (
                    pageItems.map((item, itemIdx) => {
                      const isSocial = item.category === 'GOSIP';
                      const isExpanded = expandedNewsId === item.id;
                      const hydratedSocial =
                        isSocial && (!item.comments || item.comments.length < 5)
                          ? generateClubSocialComments(
                              club.name,
                              career.manager.name,
                              clubSocialMood,
                              (safeNewsPage - 1) * NEWS_PER_PAGE + itemIdx + 1
                            )
                          : null;
                      const displayLikes = isSocial
                        ? item.likesCount || hydratedSocial?.likesCount
                        : undefined;
                      const displayComments: (
                        | SocialCommentWithMood
                        | { author: string; text: string; mood?: SupporterMood }
                      )[] = isSocial
                        ? hydratedSocial
                          ? hydratedSocial.comments
                          : item.comments || []
                        : [];

                      return (
                        <article
                          key={item.id}
                          className={`p-3 rounded-xl border text-xs space-y-1.5 transition-colors ${
                            isSocial
                              ? 'bg-pink-500/6 border-pink-400/35'
                              : item.category === 'BREAKING'
                              ? 'bg-rose-500/6 border-rose-400/35'
                              : 'pxf-card-alt border-[var(--pxf-border)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px]">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={`px-1.5 py-0.5 rounded font-bold uppercase shrink-0 ${
                                  item.category === 'BREAKING'
                                    ? 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/35'
                                    : item.category === 'PELATIH'
                                    ? 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
                                    : item.category === 'RUMOR'
                                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                    : item.category === 'GOSIP'
                                    ? 'bg-pink-500/15 text-pink-700 dark:text-pink-300'
                                    : item.category === 'PODCAST'
                                    ? 'bg-violet-500/15 text-violet-700 dark:text-violet-300'
                                    : item.category === 'KONFLIK'
                                    ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                    : item.category === 'KETERTARIKAN'
                                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                    : item.category === 'PENGHARGAAN'
                                    ? 'bg-yellow-500/15 text-yellow-700 dark:text-yellow-300'
                                    : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                }`}
                              >
                                {isSocial ? 'SOSMED' : item.category}
                              </span>
                              {item.sourceLabel && (
                                <span className="text-[var(--pxf-text-muted)] truncate">
                                  {item.sourceLabel}
                                </span>
                              )}
                            </div>
                            <span className="font-mono-num text-[var(--pxf-text-muted)] shrink-0">
                              {formatDateID(item.dateISO, false)}
                            </span>
                          </div>

                          <h4 className="font-bold text-[12.5px] text-[var(--pxf-text)] leading-snug">
                            {item.title}
                          </h4>
                          <p
                            className={`text-[11px] text-[var(--pxf-text-muted)] leading-relaxed ${
                              isExpanded ? '' : 'line-clamp-2'
                            }`}
                          >
                            {item.body}
                          </p>

                          <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px]">
                            <button
                              type="button"
                              onClick={() => setExpandedNewsId(isExpanded ? null : item.id)}
                              className="text-sky-600 dark:text-sky-400 font-bold hover:underline cursor-pointer"
                            >
                              {isExpanded
                                ? 'Ringkas'
                                : isSocial
                                ? `Baca & Komentar (${displayComments.length})`
                                : 'Baca Selengkapnya'}
                            </button>
                            {isSocial && displayLikes && (
                              <span className="font-mono-num text-rose-500 dark:text-rose-400 font-bold inline-flex items-center gap-1">
                                <Heart className="w-3 h-3 fill-current" />
                                {displayLikes}
                              </span>
                            )}
                          </div>

                          {isSocial && isExpanded && displayComments.length > 0 && (
                            <div className="pt-2 border-t border-pink-400/25 space-y-1.5">
                              {displayComments.map((cm, idx) => {
                                const moodKey: SupporterMood = cm.mood || inferCommentMood(cm.text);
                                const mStyle = MOOD_STYLES[moodKey];
                                return (
                                  <div
                                    key={idx}
                                    className="p-2 rounded-lg pxf-card border text-[10.5px] flex items-start gap-2"
                                  >
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1.5 ${mStyle.dot}`}
                                      title={mStyle.label}
                                    />
                                    <div className="min-w-0">
                                      <span className="font-bold text-sky-700 dark:text-sky-300">
                                        {cm.author}
                                      </span>
                                      <span className="text-[9.5px] text-[var(--pxf-text-muted)] ml-1">
                                        ({mStyle.label})
                                      </span>
                                      <p className="text-[var(--pxf-text-muted)] mt-0.5 leading-snug">
                                        {cm.text}
                                      </p>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </article>
                      );
                    })
                  )}

                  {/* Quick numbered page dots at bottom right */}
                  {totalNewsPages > 1 && (
                    <div className="flex items-center justify-between pt-1 text-[10.5px] text-[var(--pxf-text-muted)]">
                      <span className="font-mono-num">
                        Total {filteredNews.length} berita
                      </span>
                      <div className="flex items-center gap-1">
                        {Array.from({ length: totalNewsPages }, (_, i) => i + 1)
                          .slice(0, 6)
                          .map((pg) => (
                            <button
                              key={pg}
                              type="button"
                              onClick={() => {
                                setNewsPage(pg);
                                setExpandedNewsId(null);
                              }}
                              className={`w-6 h-6 rounded-md font-mono-num font-bold text-[10.5px] cursor-pointer transition-colors ${
                                pg === safeNewsPage
                                  ? 'bg-sky-600 text-white'
                                  : 'pxf-card-alt border hover:border-sky-500/40 text-[var(--pxf-text)]'
                              }`}
                            >
                              {pg}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* Manager Resignation Modal (5 Reasons + Finish Season + June 1 Join) */}
      {showResignModal && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pengajuan Pengunduran Diri Manager"
        >
          <div className="w-full max-w-lg rounded-2xl pxf-card border p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-display text-2xl font-bold text-[var(--pxf-text)]">
                  Ajukan Pengunduran Diri
                </h3>
                <p className="text-xs text-[var(--pxf-text-muted)] mt-1">
                  Anda tetap wajib menuntaskan pertandingan {club.name} hingga akhir musim ini. Selama itu Anda bisa bernegosiasi hingga deal dengan klub peminat untuk resmi bergabung pada{' '}
                  <strong>1 Juni {career.seasonStartYear + 1}</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowResignModal(false)}
                className="px-2.5 py-1 rounded-lg pxf-card-alt border text-xs font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[var(--pxf-text)]">
                Pilih Alasan Pengunduran Diri (5 Pilihan):
              </p>
              {MANAGER_RESIGNATION_REASONS.map((reason, idx) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setSelectedResignReason(reason)}
                  className={`w-full p-3 rounded-xl border text-left text-xs transition-colors cursor-pointer ${
                    selectedResignReason === reason
                      ? 'bg-amber-500/15 border-amber-500 text-amber-800 dark:text-amber-200 font-semibold'
                      : 'pxf-card-alt hover:border-amber-500/40 text-[var(--pxf-text)]'
                  }`}
                >
                  {idx + 1}. {reason}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--pxf-border)]">
              <button
                type="button"
                onClick={() => setShowResignModal(false)}
                className="px-4 py-2 rounded-xl pxf-card-alt border text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmResign}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                Konfirmasi Mundur Akhir Musim
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lemari Trofi & Rekor Klub Modal */}
      {showTrophyCabinet && (() => {
        const clubTrophies = club.trophiesHistory || [];
        const totalGames = career.manager.wins + career.manager.draws + career.manager.losses;
        const winRate = totalGames > 0 ? Math.round((career.manager.wins / totalGames) * 100) : 0;
        const biggestIn = [...transferIns].sort((a, b) => b.feeEurM - a.feeEurM)[0];
        const biggestOut = [...transferOuts].sort((a, b) => b.feeEurM - a.feeEurM)[0];
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-3"
            role="dialog"
            aria-modal="true"
            data-testid="trophy-cabinet-modal"
            onClick={() => setShowTrophyCabinet(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl pxf-card border-2 border-amber-500/50 overflow-hidden shadow-2xl animate-pxf-pop-in max-h-[90dvh] flex flex-col"
            >
              <div className="px-4 py-3 border-b border-[var(--pxf-border)] bg-gradient-to-r from-amber-500/15 via-emerald-500/10 to-sky-500/15 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center shrink-0">
                    <svg viewBox="0 0 24 24" className="w-6 h-6 pixel-crisp" aria-hidden="true">
                      <rect x="6" y="3" width="12" height="8" fill="#facc15" />
                      <rect x="4" y="4" width="2" height="4" fill="#eab308" />
                      <rect x="18" y="4" width="2" height="4" fill="#eab308" />
                      <rect x="8" y="11" width="8" height="3" fill="#eab308" />
                      <rect x="11" y="14" width="2" height="4" fill="#ca8a04" />
                      <rect x="7" y="18" width="10" height="3" fill="#92400e" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-extrabold text-[var(--pxf-text)] truncate">
                      Lemari Trofi &amp; Rekor
                    </h3>
                    <p className="text-[11px] text-[var(--pxf-text-muted)] truncate">
                      {club.name} | {career.manager.name}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTrophyCabinet(false)}
                  className="px-2.5 py-1.5 rounded-lg pxf-card-alt border text-xs font-semibold cursor-pointer shrink-0"
                >
                  Tutup
                </button>
              </div>

              <div className="p-4 space-y-3 overflow-y-auto text-xs">
                {/* Summary Strip */}
                <div className="grid grid-cols-3 gap-2 text-center font-mono-num">
                  <div className="p-2.5 rounded-xl pxf-card-alt border border-amber-500/35">
                    <p className="text-[10px] text-[var(--pxf-text-muted)]">Trofi Klub</p>
                    <p className="text-lg font-extrabold text-amber-500">{clubTrophies.length}</p>
                  </div>
                  <div className="p-2.5 rounded-xl pxf-card-alt border border-emerald-500/35">
                    <p className="text-[10px] text-[var(--pxf-text-muted)]">Trofi Manajer</p>
                    <p className="text-lg font-extrabold text-emerald-500">{career.manager.trophies}</p>
                  </div>
                  <div className="p-2.5 rounded-xl pxf-card-alt border border-sky-500/35">
                    <p className="text-[10px] text-[var(--pxf-text-muted)]">Rasio Menang</p>
                    <p className="text-lg font-extrabold text-sky-500">{winRate}%</p>
                  </div>
                </div>

                {/* Club Records */}
                <div className="rounded-xl pxf-card-alt border p-3 space-y-2">
                  <p className="text-[11px] font-bold text-[var(--pxf-text)]">Rekor Klub &amp; Skuad</p>
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-[var(--pxf-text-muted)] block">Top Skor</span>
                      <strong className="text-[var(--pxf-text)] truncate block">
                        {topScorer ? `${topScorer.name} (${topScorer.goals} gol)` : '-'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--pxf-text-muted)] block">Top Assist</span>
                      <strong className="text-[var(--pxf-text)] truncate block">
                        {topAssist ? `${topAssist.name} (${topAssist.assists} ast)` : '-'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--pxf-text-muted)] block">Rating Terbaik</span>
                      <strong className="text-[var(--pxf-text)] truncate block">
                        {bestRating && bestRating.avgRating > 0
                          ? `${bestRating.name} (${bestRating.avgRating.toFixed(1)})`
                          : '-'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--pxf-text-muted)] block">Rekor Laga</span>
                      <strong className="text-[var(--pxf-text)] font-mono-num">
                        {career.manager.wins}M | {career.manager.draws}S | {career.manager.losses}K
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--pxf-text-muted)] block">Beli Termahal</span>
                      <strong className="text-emerald-600 dark:text-emerald-400 truncate block font-mono-num">
                        {biggestIn
                          ? `${biggestIn.playerName} (${formatMoney(biggestIn.feeEurM, career.currency)})`
                          : '-'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--pxf-text-muted)] block">Jual Termahal</span>
                      <strong className="text-sky-600 dark:text-sky-400 truncate block font-mono-num">
                        {biggestOut
                          ? `${biggestOut.playerName} (${formatMoney(biggestOut.feeEurM, career.currency)})`
                          : '-'}
                      </strong>
                    </div>
                  </div>
                </div>

                {/* Trophy List */}
                <div className="rounded-xl pxf-card-alt border p-3 space-y-2">
                  <p className="text-[11px] font-bold text-[var(--pxf-text)]">
                    Daftar Gelar Juara ({clubTrophies.length})
                  </p>
                  {clubTrophies.length === 0 ? (
                    <p className="text-[11px] text-[var(--pxf-text-muted)] py-2 text-center">
                      Belum ada trofi tercatat. Menangkan kompetisi untuk mengisi lemari ini!
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {clubTrophies.map((tr, i) => (
                        <div
                          key={`${tr.title}-${tr.season}-${i}`}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg pxf-card border text-[11px]"
                        >
                          <span className="font-semibold text-[var(--pxf-text)] flex items-center gap-1.5 truncate">
                            <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <span className="truncate">{tr.title}</span>
                          </span>
                          <span className="font-mono-num text-[var(--pxf-text-muted)] shrink-0">
                            {tr.season}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
