import React, { useMemo, useState } from 'react';
import {
  CLUB_POLICY_OPTIONS,
  STAFF_ROLE_LABELS,
  STAFF_ROLE_PROFILES,
} from '../data/coachingAndRivalries';
import { getPaginationMeta, PageSizeOption } from '../engine/pagination';
import {
  computeHeadCoachFamiliarity,
  computeStaffTrainingBonuses,
  getStaffSalarySummary,
  resolveUserClubContext,
  StaffOfferOptions,
} from '../engine/staffAndRules';
import {
  compareSortValues,
  nextSortState,
  SortState,
} from '../engine/tableSort';
import {
  CareerState,
  ClubPolicy,
  CoachingStaffMember,
  StaffRole,
} from '../types/game';
import { soundEngine } from '../utils/audio';
import { CountryBadge } from './FlagIcon';
import { FireStaffModal } from './FireStaffModal';
import { StaffNegotiationRoom } from './StaffNegotiationRoom';
import {
  CornerSearchButton,
  PaginationBar,
  SortableHeaderButton,
} from './TableControls';

interface StaffViewProps {
  career: CareerState;
  onToggleDirectCoaching?: () => void;
  onChangeClubPolicy: (policy: ClubPolicy) => void;
  onAdjustStaffWageCap?: (capEurK: number) => void;
  onSubmitStaffNegotiation?: (
    staffId: string,
    wageEurK: number,
    years: number,
    options?: StaffOfferOptions
  ) => void;
  onFinalizeStaffNegotiation?: (offerId: string) => void;
  onFireStaff?: (staffId: string, reason: string, markTargetMissed: boolean) => void;
  onSponsorStaffLicense?: (targetId: 'MANAGER' | string) => void;
  onBack: () => void;
}

type StaffSortKey = 'tier' | 'role' | 'ability' | 'wage' | 'name';

export const StaffView: React.FC<StaffViewProps> = ({
  career,
  onToggleDirectCoaching,
  onChangeClubPolicy,
  onAdjustStaffWageCap,
  onSubmitStaffNegotiation,
  onFinalizeStaffNegotiation,
  onFireStaff,
  onSponsorStaffLicense,
  onBack,
}) => {
  const [staffSearch, setStaffSearch] = useState('');
  const [staffRoleFilter, setStaffRoleFilter] = useState<'ALL' | StaffRole>('ALL');
  const [staffSort, setStaffSort] = useState<SortState<StaffSortKey>>({ key: null, dir: 'none' });
  const [staffPage, setStaffPage] = useState(1);
  const [staffPageSize, setStaffPageSize] = useState<PageSizeOption>(5);
  const [negotiatingStaff, setNegotiatingStaff] = useState<CoachingStaffMember | null>(null);
  const [firingStaff, setFiringStaff] = useState<CoachingStaffMember | null>(null);
  const [capSlider, setCapSlider] = useState<number | null>(null);

  const { club } = resolveUserClubContext(career);
  const currentPolicy = career.clubPolicy || 'BALANCED';
  const staffSalarySummary = useMemo(() => getStaffSalarySummary(career), [career]);
  const hcFamiliarity = useMemo(() => computeHeadCoachFamiliarity(career), [career]);
  const staffBonuses = useMemo(() => computeStaffTrainingBonuses(career), [career]);
  const effectiveCapSlider = capSlider ?? staffSalarySummary.capWeeklyEurK;

  const filteredStaffMarket = useMemo(() => {
    return (career.staffMarket || [])
      .filter((s) => {
        if (staffRoleFilter !== 'ALL' && s.role !== staffRoleFilter) {
          return false;
        }
        if (staffSearch.trim()) {
          const q = staffSearch.toLowerCase();
          return (
            s.name.toLowerCase().includes(q) ||
            s.specialty.toLowerCase().includes(q) ||
            s.nationality.toLowerCase().includes(q) ||
            STAFF_ROLE_LABELS[s.role].toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (!staffSort.key || staffSort.dir === 'none') {
          return b.ability - a.ability;
        }
        let cmp = 0;
        switch (staffSort.key) {
          case 'tier':
            cmp = compareSortValues(a.tier, b.tier, staffSort.dir);
            break;
          case 'role':
            cmp = compareSortValues(STAFF_ROLE_LABELS[a.role], STAFF_ROLE_LABELS[b.role], staffSort.dir);
            break;
          case 'ability':
            cmp = compareSortValues(a.ability, b.ability, staffSort.dir);
            break;
          case 'wage':
            cmp = compareSortValues(a.weeklyWageEurK, b.weeklyWageEurK, staffSort.dir);
            break;
          case 'name':
            cmp = compareSortValues(a.name, b.name, staffSort.dir);
            break;
        }
        return cmp !== 0 ? cmp : b.ability - a.ability;
      });
  }, [career.staffMarket, staffRoleFilter, staffSearch, staffSort]);

  const staffMeta = getPaginationMeta(filteredStaffMarket.length, staffPage, staffPageSize);
  const pagedStaffMarket = filteredStaffMarket.slice(staffMeta.startIdx, staffMeta.endIdx);
  const filledRolesMap = useMemo(() => {
    const map: Partial<Record<StaffRole, CoachingStaffMember>> = {};
    for (const m of career.coachingStaff || []) {
      map[m.role] = m;
    }
    return map;
  }, [career.coachingStaff]);

  if (!club) return null;

  return (
    <div data-testid="staff-dashboard" className="space-y-4 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="pxf-card-alt px-3 py-2 rounded-lg border text-xs font-semibold text-[var(--pxf-text)] hover:border-emerald-500/50 cursor-pointer shrink-0 whitespace-nowrap"
          >
            Kembali
          </button>
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--pxf-text)] leading-tight">
              Staff &amp; Kepelatihan
            </h2>
            <p className="text-xs text-[var(--pxf-text-muted)]">
              {club.name} | Kelola pelatih, bursa transfer staf, pagu gaji, dan arah internal klub.
            </p>
          </div>
        </div>
      </div>

      {/* Row 1: Mode Latihan + Pagu Gaji Staf */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 rounded-xl pxf-card border p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                Mode Latihan
              </span>
              <h3 className="font-display text-xl font-bold text-[var(--pxf-text)] mt-0.5">
                {career.directCoachingMode ?? true
                  ? 'Latihan Langsung'
                  : `Delegasi: ${hcFamiliarity.headCoach?.name || '—'}`}
              </h3>
            </div>
            {onToggleDirectCoaching && (
              <button
                type="button"
                onClick={onToggleDirectCoaching}
                className={`px-3.5 py-2 rounded-lg font-bold whitespace-nowrap cursor-pointer shadow-sm ${
                  career.directCoachingMode ?? true
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                {career.directCoachingMode ?? true
                  ? 'Delegasikan Pelatih'
                  : 'Ambil Alih'}
              </button>
            )}
          </div>

          <div className="p-3 rounded-lg pxf-card-alt border space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[var(--pxf-text-muted)]">Keselarasan Taktik</span>
              <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                {hcFamiliarity.familiarityPct}% | {hcFamiliarity.statusLabel}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-emerald-500"
                style={{ width: `${hcFamiliarity.familiarityPct}%` }}
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1 text-[10.5px]">
              <span className="px-2 py-1 rounded bg-[var(--pxf-surface)] border border-[var(--pxf-border)] text-[var(--pxf-text-muted)]">
                Latihan: <strong className="text-[var(--pxf-text)] font-mono-num">x{staffBonuses.trainingMultiplier.toFixed(2)}</strong>
              </span>
              <span className="px-2 py-1 rounded bg-[var(--pxf-surface)] border border-[var(--pxf-border)] text-[var(--pxf-text-muted)]">
                Stamina: <strong className="text-emerald-600 dark:text-emerald-300 font-mono-num">+{staffBonuses.fitnessRecoveryBonus}%</strong>
              </span>
              <span className="px-2 py-1 rounded bg-[var(--pxf-surface)] border border-[var(--pxf-border)] text-[var(--pxf-text-muted)]">
                Cedera: <strong className="text-sky-600 dark:text-sky-300 font-mono-num">-{staffBonuses.injuryPreventionPct}%</strong>
              </span>
              <span className="px-2 py-1 rounded bg-[var(--pxf-surface)] border border-[var(--pxf-border)] text-[var(--pxf-text-muted)]">
                Gym: <strong className="text-indigo-600 dark:text-indigo-300 font-mono-num">+{staffBonuses.gymBonus}</strong>
              </span>
              <span className="px-2 py-1 rounded bg-[var(--pxf-surface)] border border-[var(--pxf-border)] text-[var(--pxf-text-muted)]">
                Fisio: <strong className="text-teal-600 dark:text-teal-300 font-mono-num">+{staffBonuses.physioBonus}</strong>
              </span>
              <span className="px-2 py-1 rounded bg-[var(--pxf-surface)] border border-[var(--pxf-border)] text-[var(--pxf-text-muted)]">
                Mental: <strong className="text-amber-600 dark:text-amber-300 font-mono-num">+{staffBonuses.mentalBonus}</strong>
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 rounded-xl pxf-card border p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-xl font-bold text-[var(--pxf-text)]">
                Pagu Gaji Staf
              </h3>
              <p className="text-[11px] text-[var(--pxf-text-muted)]">
                Slot Spesialis:{' '}
                <strong className="text-[var(--pxf-text)] font-mono-num">
                  {staffSalarySummary.specialistCount}/{staffSalarySummary.maxSpecialistSlots}
                </strong>{' '}
                (Fasilitas Latihan Lv {club.facilities.trainingLevel}/5 | 1 pelatih per peran)
              </p>
            </div>
            <span
              className={`px-2.5 py-1 rounded font-mono-num font-bold ${
                staffSalarySummary.overCap
                  ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/40'
                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
              }`}
            >
              €{staffSalarySummary.totalWeeklyEurK}K / €{staffSalarySummary.capWeeklyEurK}K mg
            </span>
          </div>

          {onAdjustStaffWageCap && (
            <div className="p-3 rounded-lg pxf-card-alt border flex flex-wrap items-center justify-between gap-3">
              <div className="flex-1 min-w-[160px]">
                <label className="block text-[11px] text-[var(--pxf-text-muted)] mb-1">
                  Batas Gaji Mingguan:{' '}
                  <strong className="text-amber-600 dark:text-amber-300 font-mono-num">
                    €{effectiveCapSlider}K/mg
                  </strong>
                </label>
                <input
                  type="range"
                  min={25}
                  max={Math.max(120, Math.round(club.wageBudgetEurK * 0.5))}
                  value={effectiveCapSlider}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (Number.isFinite(val)) setCapSlider(val);
                  }}
                  className="w-full accent-sky-500"
                />
              </div>
              <button
                type="button"
                onClick={() => onAdjustStaffWageCap(effectiveCapSlider)}
                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold whitespace-nowrap cursor-pointer shadow-sm"
              >
                Simpan Pagu
              </button>
            </div>
          )}

          <p className="text-[11px] text-[var(--pxf-text-muted)] leading-relaxed">
            Setiap kategori staf hanya dapat diisi <strong className="text-[var(--pxf-text)]">1 pelatih aktif</strong>. Pecat dulu pelatih di peran tersebut sebelum merekrut pengganti.
          </p>
        </div>
      </div>

      {/* Staf Aktif */}
      <div data-testid="coaching-staff-panel" className="rounded-xl pxf-card border p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-bold text-[var(--pxf-text)] text-sm">
            Staf Aktif ({(career.coachingStaff || []).length})
          </h3>
          <span className="text-[11px] text-[var(--pxf-text-muted)]">
            Taktik | Penyerang | Bertahan | Fisik | Fisio | Gym | Kiper | Mental | Akademi
          </span>
        </div>
        {(career.coachingStaff || []).length === 0 ? (
          <p className="text-[var(--pxf-text-muted)] py-3">
            Belum ada staf terikat kontrak. Rekrut dari Bursa Pelatih di bawah.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {(career.coachingStaff || []).map((st) => {
              const prof = STAFF_ROLE_PROFILES[st.role];
              return (
                <div
                  key={st.id}
                  className="p-3.5 rounded-xl pxf-card-alt border flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-700 dark:text-sky-300 font-bold text-[10px]">
                          {STAFF_ROLE_LABELS[st.role]}
                        </span>
                        <h4 className="font-bold text-[var(--pxf-text)] text-sm mt-1">{st.name}</h4>
                        <div className="flex items-center gap-1.5 text-[11px] text-[var(--pxf-text-muted)]">
                          <CountryBadge nationality={st.nationality} size={12} />
                          <span>| {st.licenseSubTier}</span>
                        </div>
                      </div>
                      <span className="px-2 py-1 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono-num font-bold">
                        OVR {st.ability}
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-300 font-medium">
                      {prof.impactArea} | {st.specialty}
                    </p>
                    <div className="text-[10px] space-y-0.5 leading-snug">
                      <p className="text-emerald-700 dark:text-emerald-400">
                        + {st.pros?.length ? st.pros.join(' | ') : prof.pros}
                      </p>
                      <p className="text-rose-600 dark:text-rose-400">
                        - {st.cons?.length ? st.cons.join(' | ') : prof.cons}
                      </p>
                    </div>
                    <p className="text-[10px] text-[var(--pxf-text-muted)] font-mono-num">
                      Gaji €{st.weeklyWageEurK}K/mg | s/d {st.contractUntilYear}
                      {(st.trophiesWon ?? 0) > 0 ? ` | ${st.trophiesWon} trofi` : ''}
                    </p>
                    {st.performanceTarget && (
                      <p className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold">
                        Target: {st.performanceTarget}
                        {st.freeFireIfTargetMissed ? ' (Bebas denda jika gagal)' : ''}
                      </p>
                    )}
                    {st.upgradingToLicense && (
                      <p className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold">
                        Kursus {st.upgradingToLicense} (selesai {st.licenseUpgradeFinishISO})
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--pxf-border)]">
                    {onSponsorStaffLicense && !st.upgradingToLicense && (
                      <button
                        type="button"
                        onClick={() => onSponsorStaffLicense(st.id)}
                        className="flex-1 px-2.5 py-1.5 rounded-lg pxf-card border hover:bg-sky-600 hover:text-white hover:border-sky-500 text-[var(--pxf-text)] font-semibold whitespace-nowrap cursor-pointer transition-colors"
                      >
                        Beasiswa Lisensi
                      </button>
                    )}
                    {onFireStaff && (
                      <button
                        type="button"
                        onClick={() => setFiringStaff(st)}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600/15 hover:bg-rose-600 border border-rose-500/40 text-rose-700 dark:text-rose-200 hover:text-white font-semibold whitespace-nowrap cursor-pointer transition-colors"
                      >
                        Putus Kontrak
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Pending Staff Negotiations */}
      {(career.staffNegotiations || []).length > 0 && (
        <div className="rounded-xl pxf-card border border-amber-500/45 p-4 space-y-2.5">
          <h3 className="font-bold text-amber-700 dark:text-amber-300 text-sm">
            Negosiasi Staf ({(career.staffNegotiations || []).length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {(career.staffNegotiations || []).slice(0, 8).map((neg) => (
              <div
                key={neg.id}
                className="p-3 rounded-lg pxf-card-alt border flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[var(--pxf-text)] truncate">
                    {neg.staffName}{' '}
                    <span className="text-sky-600 dark:text-sky-400">
                      ({STAFF_ROLE_LABELS[neg.role]})
                    </span>
                  </p>
                  <p className="text-[11px] text-[var(--pxf-text-muted)] font-mono-num">
                    €{neg.offeredWeeklyWageEurK}K/mg | {neg.contractYears} thn | Keputusan {neg.expiresDateISO}
                  </p>
                  {neg.performanceTarget && (
                    <p className="text-[10px] text-amber-700 dark:text-amber-300">
                      Target: {neg.performanceTarget}
                      {neg.freeFireIfTargetMissed ? ' | Bebas denda jika gagal' : ''}
                    </p>
                  )}
                  {neg.rejectionReason && (
                    <p className="text-[10px] text-rose-600 dark:text-rose-300 mt-0.5">
                      {neg.rejectionReason}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                      neg.status === 'PENDING'
                        ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                        : neg.status === 'ACCEPTED'
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                    }`}
                  >
                    {neg.status === 'PENDING'
                      ? 'MENUNGGU'
                      : neg.status === 'ACCEPTED'
                      ? 'SETUJU'
                      : neg.status === 'EXPIRED'
                      ? 'HANGUS'
                      : 'DITOLAK'}
                  </span>
                  {neg.status === 'PENDING' && onFinalizeStaffNegotiation && (
                    <button
                      type="button"
                      onClick={() => onFinalizeStaffNegotiation(neg.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold whitespace-nowrap cursor-pointer"
                    >
                      Lihat Jawaban
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Bursa Pelatih & Staf */}
      <div className="rounded-xl pxf-card border p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-bold text-[var(--pxf-text)] text-sm">
              Bursa Pelatih &amp; Staf ({filteredStaffMarket.length})
            </h3>
            <p className="text-[11px] text-[var(--pxf-text-muted)]">
              Pilih peran dan klik Negosiasi untuk berdiskusi &amp; mengirim tawaran 2 hari.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter peran pelatih"
              value={staffRoleFilter}
              onChange={(e) => {
                setStaffRoleFilter(e.target.value as 'ALL' | StaffRole);
                setStaffPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg pxf-input border text-[11px] font-semibold"
            >
              <option value="ALL">Semua Peran</option>
              {(Object.keys(STAFF_ROLE_LABELS) as StaffRole[]).map((rk) => (
                <option key={rk} value={rk}>
                  {STAFF_ROLE_LABELS[rk]}
                </option>
              ))}
            </select>
            <CornerSearchButton
              value={staffSearch}
              onChange={(val) => {
                setStaffSearch(val);
                setStaffPage(1);
              }}
              placeholder="Cari nama..."
              ariaLabel="Cari pelatih atau staf"
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'tier', label: 'Tier' },
              { key: 'role', label: 'Peran' },
              { key: 'ability', label: 'OVR' },
              { key: 'wage', label: 'Gaji' },
              { key: 'name', label: 'Nama' },
            ] as const
          ).map((col) => (
            <SortableHeaderButton
              key={col.key}
              label={col.label}
              sortKey={col.key}
              sortState={staffSort}
              onSort={(k) => {
                setStaffSort((prev) => nextSortState(prev, k));
                setStaffPage(1);
              }}
            />
          ))}
        </div>

        {pagedStaffMarket.length === 0 ? (
          <p className="text-[var(--pxf-text-muted)] py-6 text-center">
            Tidak ada pelatih atau staf yang cocok dengan filter ini.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {pagedStaffMarket.map((cand) => {
              const prof = STAFF_ROLE_PROFILES[cand.role];
              const inCooldown = Boolean(
                cand.negotiationCooldownUntilISO &&
                  career.currentDateISO < cand.negotiationCooldownUntilISO
              );
              const roleOccupant = filledRolesMap[cand.role];
              const hasPending = (career.staffNegotiations || []).some(
                (n) => n.staffId === cand.id && n.status === 'PENDING'
              );
              const blocked = inCooldown || Boolean(roleOccupant) || hasPending;

              return (
                <div
                  key={cand.id}
                  className="p-3.5 rounded-xl pxf-card-alt border flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-700 dark:text-sky-300 font-bold text-[10px]">
                          Tier {cand.tier} | {STAFF_ROLE_LABELS[cand.role]}
                        </span>
                        <h4 className="font-bold text-[var(--pxf-text)] text-sm mt-1">{cand.name}</h4>
                        <div className="flex items-center gap-1.5 text-[11px] text-[var(--pxf-text-muted)]">
                          <CountryBadge nationality={cand.nationality} size={12} />
                          <span>| {cand.licenseSubTier}</span>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono-num font-bold">
                        OVR {cand.ability}
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-300 font-medium">
                      {prof.impactArea} | {cand.specialty}
                    </p>
                    <div className="text-[10px] space-y-0.5 leading-snug">
                      <p className="text-emerald-700 dark:text-emerald-400">
                        + {cand.pros?.length ? cand.pros.join(' | ') : prof.pros}
                      </p>
                      <p className="text-rose-600 dark:text-rose-400">
                        - {cand.cons?.length ? cand.cons.join(' | ') : prof.cons}
                      </p>
                    </div>
                    <p className="text-[10px] text-[var(--pxf-text-muted)] font-mono-num">
                      Gaji ref €{cand.weeklyWageEurK}K/mg
                      {(cand.trophiesWon ?? 0) > 0 ? ` | ${cand.trophiesWon} trofi` : ''}
                      {' | '}
                      {cand.currentClubName
                        ? `${cand.currentClubName} (Tebus €${(cand.buyoutEurM || 0).toFixed(1)}M)`
                        : 'Agen Bebas'}
                    </p>
                    {roleOccupant && (
                      <p className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold">
                        Peran diisi {roleOccupant.name} — pecat dulu untuk rekrut
                      </p>
                    )}
                    {inCooldown && (
                      <p className="text-[10px] text-rose-600 dark:text-rose-400 font-semibold">
                        Cooldown hingga {cand.negotiationCooldownUntilISO}
                      </p>
                    )}
                    {hasPending && (
                      <p className="text-[10px] text-sky-600 dark:text-sky-400 font-semibold">
                        Proposal sedang menunggu keputusan (2 hari)
                      </p>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[var(--pxf-border)]">
                    {onSubmitStaffNegotiation && (
                      <button
                        type="button"
                        disabled={blocked}
                        onClick={() => {
                          soundEngine.playClick();
                          setNegotiatingStaff(cand);
                        }}
                        className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-600 dark:disabled:text-slate-500 text-white font-bold whitespace-nowrap cursor-pointer disabled:cursor-not-allowed transition-colors"
                      >
                        {hasPending
                          ? 'Menunggu Keputusan'
                          : roleOccupant
                          ? 'Posisi Sudah Terisi'
                          : inCooldown
                          ? 'Tutup Negosiasi'
                          : 'Negosiasi'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <PaginationBar
          page={staffMeta.safePage}
          pageSize={staffPageSize}
          totalItems={filteredStaffMarket.length}
          onPageChange={setStaffPage}
          onPageSizeChange={(sz) => {
            setStaffPageSize(sz);
            setStaffPage(1);
          }}
        />
      </div>

      {/* Arah Internal Klub (dipindahkan dari Kebijakan lama) */}
      <div className="pxf-card rounded-xl border p-3.5 sm:p-4 space-y-3.5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pxf-border)] pb-3">
          <div>
            <h3 className="font-display text-lg font-bold text-[var(--pxf-text)]">
              Arah Internal Klub
            </h3>
            <p className="text-[11px] text-[var(--pxf-text-muted)]">
              Filosofi pengembangan pemain dan fokus manajemen {club.name}.
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 font-bold text-[11px]">
            Aktif: {CLUB_POLICY_OPTIONS.find((o) => o.key === currentPolicy)?.label || currentPolicy}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {CLUB_POLICY_OPTIONS.map((pol) => {
            const active = currentPolicy === pol.key;
            return (
              <button
                key={pol.key}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onChangeClubPolicy(pol.key);
                }}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-500 ring-1 ring-emerald-500/40 text-[var(--pxf-text)] shadow-sm'
                    : 'pxf-card-alt border text-[var(--pxf-text)] hover:border-emerald-500/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-bold text-xs">{pol.label}</span>
                  {active && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold">
                      Aktif
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[var(--pxf-text-muted)] leading-relaxed">
                  {pol.summary}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {negotiatingStaff && onSubmitStaffNegotiation && (
        <StaffNegotiationRoom
          career={career}
          candidate={negotiatingStaff}
          club={club}
          currency={career.currency}
          maxWageAllowedEurK={Math.max(
            0,
            staffSalarySummary.capWeeklyEurK - staffSalarySummary.totalWeeklyEurK
          )}
          onClose={() => setNegotiatingStaff(null)}
          onSubmit={(staffId, wageEurK, years, options) => {
            onSubmitStaffNegotiation(staffId, wageEurK, years, options);
            setNegotiatingStaff(null);
          }}
        />
      )}

      {firingStaff && onFireStaff && (
        <FireStaffModal
          career={career}
          member={firingStaff}
          currency={career.currency}
          onClose={() => setFiringStaff(null)}
          onConfirm={(staffId, reason, markTargetMissed) => {
            onFireStaff(staffId, reason, markTargetMissed);
            setFiringStaff(null);
          }}
        />
      )}
    </div>
  );
};
