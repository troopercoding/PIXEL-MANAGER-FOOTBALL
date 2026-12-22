import React, { useMemo, useState } from 'react';
import { AlertTriangle, Calendar, Lock, Trash2, X } from 'lucide-react';
import {
  computeFfpStatus,
  getActiveSponsorsList,
  getClubCashReserve,
  getSponsorContractMeta,
  SPONSOR_CATALOG,
} from '../engine/calendarAndFixtures';
import { getPaginationMeta, PageSizeOption } from '../engine/pagination';
import { resolveUserClubContext } from '../engine/staffAndRules';
import {
  computeFinancialOverview,
  extractMatchFinanceReports,
} from '../engine/stadiumEconomics';
import { CareerState, SponsorContributionType, SponsorOffer, SponsorSlot } from '../types/game';
import { soundEngine } from '../utils/audio';
import { formatDateID, formatMoney, formatTicketSeatPrice, formatWeeklyWage } from '../utils/format';
import { PaginationBar } from './TableControls';

interface FinanceClubViewProps {
  career: CareerState;
  onSignSponsor: (offerId: string) => void;
  onTerminateSponsor?: (slot: SponsorSlot) => void;
  onDismissSponsorOffer?: (offerId: string) => void;
  onAllocateBudget?: (moveToTransferEurM: number) => void;
  onBack: () => void;
}

const SLOT_META: Record<SponsorSlot, { title: string; subtitle: string; badgeClass: string }> = {
  UTAMA: {
    title: 'Utama',
    subtitle: 'Jersey Depan',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
  },
  PENDUKUNG: {
    title: 'Pendukung',
    subtitle: 'Apparel & Lengan',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35',
  },
  TAMBAHAN: {
    title: 'Tambahan',
    subtitle: 'Partner & Layanan',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  },
};

const DEAL_BADGE: Record<
  NonNullable<SponsorOffer['dealTag']>,
  { label: string; className: string }
> = {
  MENGGIURKAN: {
    label: 'Menggiurkan',
    className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  },
  STANDAR: {
    label: 'Standar',
    className: 'bg-slate-500/15 text-[var(--pxf-text-muted)] border-slate-500/25',
  },
  BERISIKO: {
    label: 'Berisiko',
    className: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/35',
  },
};

function getContributionLabel(type?: SponsorContributionType): string {
  if (type === 'PRODUCT') return 'Produk';
  if (type === 'SERVICE') return 'Layanan';
  return 'Tunai';
}

export const FinanceClubView: React.FC<FinanceClubViewProps> = ({
  career,
  onSignSponsor,
  onTerminateSponsor,
  onDismissSponsorOffer,
  onAllocateBudget,
  onBack,
}) => {
  const [slotFilter, setSlotFilter] = useState<'ALL' | SponsorSlot>('ALL');
  const [customAllocEurM, setCustomAllocEurM] = useState<string>('2.0');
  const [confirmTerminateSlot, setConfirmTerminateSlot] = useState<SponsorSlot | null>(null);
  const [reportPage, setReportPage] = useState(1);
  const [reportPageSize, setReportPageSize] = useState<PageSizeOption>(5);
  const [txPage, setTxPage] = useState(1);
  const [txPageSize, setTxPageSize] = useState<PageSizeOption>(5);

  const { league, div, club, squad } = resolveUserClubContext(career);
  if (!league || !div || !club) return null;
  const weeklyWageEurK = squad.reduce((s, p) => s + p.wageEurK, 0);
  const cashReserve = getClubCashReserve(club);
  const ffp = career.ffpStatus || computeFfpStatus(career);
  const sponsors = career.availableSponsors || SPONSOR_CATALOG;
  const activeSponsors = getActiveSponsorsList(career);

  const activeBySlot: Partial<Record<SponsorSlot, (typeof activeSponsors)[number]>> = {};
  activeSponsors.forEach((sp) => {
    const slot = sp.offer.sponsorSlot || 'UTAMA';
    activeBySlot[slot] = sp;
  });

  const filteredSponsors =
    slotFilter === 'ALL'
      ? sponsors
      : sponsors.filter((s) => (s.sponsorSlot || 'UTAMA') === slotFilter);

  const ffpColor =
    ffp.status === 'AMAN'
      ? 'border-emerald-500/45 bg-emerald-500/10 dark:bg-emerald-950/30'
      : ffp.status === 'WASPADA'
      ? 'border-amber-500/45 bg-amber-500/10 dark:bg-amber-950/30'
      : 'border-rose-500/50 bg-rose-500/10 dark:bg-rose-950/40';

  const ffpBadgeColor =
    ffp.status === 'AMAN'
      ? 'text-emerald-700 dark:text-emerald-400 border-emerald-500/45 bg-emerald-500/15'
      : ffp.status === 'WASPADA'
      ? 'text-amber-700 dark:text-amber-400 border-amber-500/45 bg-amber-500/15'
      : 'text-rose-700 dark:text-rose-400 border-rose-500/45 bg-rose-500/15';

  const ffpBarColor =
    ffp.squadCostRatioPct <= 70
      ? 'bg-emerald-500'
      : ffp.squadCostRatioPct <= 85
      ? 'bg-amber-500'
      : 'bg-rose-500';

  const parsedCustom = Math.max(0.1, Number(customAllocEurM) || 0);
  const isPlClub = ffp.ruleStandard === 'PL_SCR_2026';
  const financialOverview = useMemo(
    () => computeFinancialOverview(career.finances),
    [career.finances]
  );
  const matchReports = useMemo(
    () => extractMatchFinanceReports(career),
    [career]
  );
  const matchReportTotals = useMemo(() => {
    return matchReports.reduce(
      (acc, r) => {
        if (r.isHome) {
          acc.homeMatches += 1;
          acc.attendance += r.attendance;
          acc.fillPctSum += r.fillRatePct;
        }
        acc.ticketRev += r.ticketRevenueEurM;
        acc.merchRev += r.merchandiseRevenueEurM;
        acc.broadcastRev += r.broadcastRevenueEurM;
        return acc;
      },
      { homeMatches: 0, attendance: 0, fillPctSum: 0, ticketRev: 0, merchRev: 0, broadcastRev: 0 }
    );
  }, [matchReports]);
  const maxChartScale = useMemo(() => {
    const vals = financialOverview.monthlySeries.flatMap((m) => [m.incomeEurM, m.expenseEurM]);
    return Math.max(1, ...vals);
  }, [financialOverview.monthlySeries]);

  const reportMeta = getPaginationMeta(matchReports.length, reportPage, reportPageSize);
  const pagedReports = matchReports.slice(reportMeta.startIdx, reportMeta.endIdx);
  const txMeta = getPaginationMeta(career.finances.length, txPage, txPageSize);
  const pagedFinances = career.finances.slice(txMeta.startIdx, txMeta.endIdx);

  return (
    <div className="space-y-3.5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="pxf-card-alt px-3 py-2 rounded-lg border text-xs font-semibold text-[var(--pxf-text)] hover:border-emerald-500/50 cursor-pointer shrink-0"
          >
            Kembali
          </button>
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--pxf-text)]">
              Keuangan Klub
            </h2>
            <p className="text-xs text-[var(--pxf-text-muted)]">
              Kas, anggaran, sponsor, dan aturan finansial.
            </p>
          </div>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="pxf-card rounded-xl border border-emerald-500/40 p-3.5 sm:p-4">
          <p className="text-xs text-[var(--pxf-text-muted)]">Kas &amp; Budget Transfer</p>
          <div className="mt-1.5 flex items-baseline justify-between gap-2">
            <div>
              <span className="text-[10px] text-[var(--pxf-text-muted)] block">Kas</span>
              <span className="text-lg sm:text-xl font-bold font-mono-num text-emerald-700 dark:text-emerald-400">
                {formatMoney(cashReserve, career.currency)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-[var(--pxf-text-muted)] block">Transfer</span>
              <span className="text-lg sm:text-xl font-bold font-mono-num text-sky-700 dark:text-sky-400">
                {formatMoney(club.transferBudgetEurM, career.currency)}
              </span>
            </div>
          </div>
          <p className="text-[11px] text-[var(--pxf-text-muted)] mt-1 font-mono-num">
            Total: {formatMoney(cashReserve + club.transferBudgetEurM, career.currency)}
          </p>
        </div>

        <div className="pxf-card rounded-xl border p-3.5 sm:p-4">
          <p className="text-xs text-[var(--pxf-text-muted)]">Pemasukan</p>
          <p
            data-testid="total-income-kpi"
            className="text-xl sm:text-2xl font-bold font-mono-num text-emerald-700 dark:text-emerald-400 mt-1"
          >
            {formatMoney(financialOverview.totalIncomeEurM, career.currency)}
          </p>
          <p className="text-[11px] text-[var(--pxf-text-muted)] mt-0.5 font-mono-num">
            Tiket {formatMoney(career.seasonTicketRevenueEurM || 0, career.currency)} | Merch{' '}
            {formatMoney(career.seasonMerchRevenueEurM || 0, career.currency)}
          </p>
        </div>

        <div className="pxf-card rounded-xl border p-3.5 sm:p-4">
          <p className="text-xs text-[var(--pxf-text-muted)]">Pengeluaran</p>
          <p
            data-testid="total-expense-kpi"
            className="text-xl sm:text-2xl font-bold font-mono-num text-rose-700 dark:text-rose-400 mt-1"
          >
            {formatMoney(financialOverview.totalExpenseEurM, career.currency)}
          </p>
          <p className="text-[11px] text-[var(--pxf-text-muted)] mt-0.5 font-mono-num">
            Gaji: {formatWeeklyWage(weeklyWageEurK + (career.staffWeeklyWageEurK || 25), career.currency)}
          </p>
        </div>

        <div className="pxf-card rounded-xl border p-3.5 sm:p-4">
          <p className="text-xs text-[var(--pxf-text-muted)]">Arus Kas Bersih</p>
          <p
            data-testid="net-cashflow-kpi"
            className={`text-xl sm:text-2xl font-bold font-mono-num mt-1 ${
              financialOverview.netCashflowEurM >= 0
                ? 'text-sky-700 dark:text-sky-400'
                : 'text-rose-700 dark:text-rose-400'
            }`}
          >
            {financialOverview.netCashflowEurM >= 0 ? '+' : ''}
            {formatMoney(financialOverview.netCashflowEurM, career.currency)}
          </p>
          <p className="text-[11px] text-[var(--pxf-text-muted)] mt-0.5 font-mono-num">
            Siar {formatMoney(career.seasonBroadcastRevenueEurM || 0, career.currency)} | Denda{' '}
            {formatMoney(
              (career.seasonRedCardFinesEurM || 0) + (career.seasonMisconductFinesEurM || 0),
              career.currency
            )}
          </p>
        </div>
      </div>

      {/* Grafik Arus Kas & Rincian Kategori */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        <div className="lg:col-span-7 pxf-card rounded-xl border p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-[var(--pxf-text)]">
                Arus Kas Bulanan
              </h3>
              <p className="text-[11px] text-[var(--pxf-text-muted)]">
                Pemasukan vs pengeluaran per bulan.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                Masuk
              </span>
              <span className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block" />
                Keluar
              </span>
            </div>
          </div>

          {financialOverview.monthlySeries.length === 0 ? (
            <div className="p-6 rounded-xl pxf-card-alt border text-center text-xs text-[var(--pxf-text-muted)]">
              Belum ada transaksi bulanan.
            </div>
          ) : (
            <div className="w-full">
              <svg
                viewBox="0 0 560 220"
                className="w-full h-44 sm:h-52 select-none"
                role="img"
                aria-label="Grafik Arus Kas Bulanan"
              >
                {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
                  const y = 176 - frac * 144;
                  return (
                    <g key={idx}>
                      <line
                        x1="48"
                        y1={y}
                        x2="544"
                        y2={y}
                        stroke="currentColor"
                        strokeOpacity="0.12"
                        strokeDasharray={idx === 0 ? undefined : '3 3'}
                      />
                      <text
                        x="42"
                        y={y + 3}
                        textAnchor="end"
                        fill="currentColor"
                        fillOpacity="0.55"
                        fontSize="9"
                        fontFamily="monospace"
                      >
                        {formatMoney(Math.round(maxChartScale * frac * 10) / 10, career.currency)}
                      </text>
                    </g>
                  );
                })}

                {financialOverview.monthlySeries.map((bucket, idx) => {
                  const count = financialOverview.monthlySeries.length;
                  const slotW = 490 / Math.max(1, count);
                  const gx = 52 + idx * slotW;
                  const barW = Math.min(20, Math.max(10, slotW * 0.3));
                  const incH = Math.max(bucket.incomeEurM > 0 ? 4 : 0, (bucket.incomeEurM / maxChartScale) * 144);
                  const expH = Math.max(bucket.expenseEurM > 0 ? 4 : 0, (bucket.expenseEurM / maxChartScale) * 144);
                  const centerX = gx + slotW / 2;
                  return (
                    <g key={bucket.periodKey}>
                      <rect
                        x={centerX - barW - 2}
                        y={176 - incH}
                        width={barW}
                        height={incH}
                        rx="3"
                        fill="#10b981"
                      />
                      <rect
                        x={centerX + 2}
                        y={176 - expH}
                        width={barW}
                        height={expH}
                        rx="3"
                        fill="#f43f5e"
                      />
                      <text
                        x={centerX}
                        y="194"
                        textAnchor="middle"
                        fill="currentColor"
                        fillOpacity="0.72"
                        fontSize="10"
                        fontWeight="600"
                      >
                        {bucket.label}
                      </text>
                      <text
                        x={centerX}
                        y="208"
                        textAnchor="middle"
                        fill={bucket.netEurM >= 0 ? '#10b981' : '#f43f5e'}
                        fontSize="9"
                        fontFamily="monospace"
                        fontWeight="700"
                      >
                        {bucket.netEurM >= 0 ? '+' : ''}
                        {formatMoney(bucket.netEurM, career.currency)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 pxf-card rounded-xl border p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base sm:text-lg font-bold text-[var(--pxf-text)]">
              Rincian Kategori
            </h3>
            <span className="text-[11px] font-mono-num text-[var(--pxf-text-muted)]">
              {financialOverview.categories.length} pos
            </span>
          </div>

          <div className="space-y-2 text-xs">
            {financialOverview.categories.map((cat) => {
              const totalBase = Math.max(
                1,
                financialOverview.totalIncomeEurM,
                financialOverview.totalExpenseEurM
              );
              const pct = Math.min(100, Math.round(((cat.incomeEurM + cat.expenseEurM) / totalBase) * 100));
              return (
                <div key={cat.category} className="p-2.5 rounded-lg pxf-card-alt border space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--pxf-text)]">{cat.label}</span>
                    <span
                      className={`font-mono-num font-bold ${
                        cat.netEurM >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {cat.netEurM >= 0 ? '+' : ''}
                      {formatMoney(cat.netEurM, career.currency)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-mono-num text-[var(--pxf-text-muted)]">
                    <span>Masuk: {formatMoney(cat.incomeEurM, career.currency)}</span>
                    <span>Keluar: {formatMoney(cat.expenseEurM, career.currency)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full ${cat.netEurM >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}`}
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Pendapatan Pertandingan */}
      <div
        data-testid="match-revenue-report"
        className="pxf-card rounded-xl border p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[var(--pxf-text)]">
              Pendapatan Laga
            </h3>
            <p className="text-[11px] text-[var(--pxf-text-muted)]">
              Tiket, penonton, merch, dan hak siar musim ini.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-num font-bold">
            <span className="px-2 py-1 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300">
              {matchReportTotals.attendance.toLocaleString('id-ID')} penonton
            </span>
            <span className="px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              Tiket {formatMoney(matchReportTotals.ticketRev, career.currency)}
            </span>
            <span className="px-2 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300">
              Merch {formatMoney(matchReportTotals.merchRev, career.currency)}
            </span>
          </div>
        </div>

        {matchReports.length === 0 ? (
          <div className="p-4 rounded-xl pxf-card-alt border text-center text-xs text-[var(--pxf-text-muted)]">
            Belum ada laga musim ini.
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--pxf-border)] text-[var(--pxf-text-muted)] text-[11px]">
                    <th className="py-2 pr-3">Tanggal</th>
                    <th className="py-2 pr-3">Lawan</th>
                    <th className="py-2 pr-3 text-center">Skor</th>
                    <th className="py-2 pr-3 text-right">Penonton</th>
                    <th className="py-2 pr-3 text-right">Reguler / VIP / VVIP</th>
                    <th className="py-2 pr-3 text-right">Tiket</th>
                    <th className="py-2 pr-3 text-right">Merch</th>
                    <th className="py-2 text-right">Siar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--pxf-border)]">
                  {pagedReports.map((r) => (
                    <tr key={r.fixtureId} className="hover:bg-emerald-500/5">
                      <td className="py-2 pr-3 font-mono-num text-[var(--pxf-text-muted)] whitespace-nowrap">
                        {formatDateID(r.dateISO, false)}
                      </td>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              r.isHome
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-500/15 text-[var(--pxf-text-muted)]'
                            }`}
                          >
                            {r.isHome ? 'Kandang' : 'Tandang'}
                          </span>
                          <span className="font-semibold text-[var(--pxf-text)]">vs {r.opponentName}</span>
                        </div>
                      </td>
                      <td className="py-2 pr-3 text-center font-mono-num font-bold text-[var(--pxf-text)]">
                        {r.scoreLabel}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono-num">
                        {r.isHome ? (
                          <span className="font-semibold text-[var(--pxf-text)]">
                            {r.attendance.toLocaleString('id-ID')} ({r.fillRatePct}%)
                          </span>
                        ) : (
                          <span className="text-[var(--pxf-text-muted)]">—</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono-num text-[11px] text-[var(--pxf-text-muted)]">
                        {r.isHome
                          ? `${r.regularSold.toLocaleString('id-ID')} (${formatTicketSeatPrice(r.ticketPrices.regularEur, career.currency)}) / ${r.vipSold.toLocaleString('id-ID')} / ${r.vvipSold.toLocaleString('id-ID')}`
                          : 'Tandang'}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                        {formatMoney(r.ticketRevenueEurM, career.currency)}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono-num font-bold text-amber-700 dark:text-amber-400">
                        {formatMoney(r.merchandiseRevenueEurM, career.currency)}
                      </td>
                      <td className="py-2 text-right font-mono-num text-sky-700 dark:text-sky-400">
                        {formatMoney(r.broadcastRevenueEurM, career.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden space-y-2">
              {pagedReports.map((r) => (
                <div key={r.fixtureId} className="p-3 rounded-xl pxf-card-alt border text-xs space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--pxf-text)] truncate">
                      {r.isHome ? 'Kandang' : 'Tandang'} | vs {r.opponentName}
                    </span>
                    <span className="font-mono-num font-bold shrink-0">{r.scoreLabel}</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--pxf-text-muted)] font-mono-num">
                    <span>{formatDateID(r.dateISO, false)}</span>
                    <span>
                      {r.isHome
                        ? `${r.attendance.toLocaleString('id-ID')} (${r.fillRatePct}%)`
                        : 'Tandang'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num pt-1 border-t border-[var(--pxf-border)]">
                    <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                      Tiket {formatMoney(r.ticketRevenueEurM, career.currency)}
                    </span>
                    <span className="text-amber-700 dark:text-amber-400 font-bold">
                      Merch {formatMoney(r.merchandiseRevenueEurM, career.currency)}
                    </span>
                    <span className="text-sky-700 dark:text-sky-400">
                      Siar {formatMoney(r.broadcastRevenueEurM, career.currency)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <PaginationBar
              page={reportMeta.safePage}
              pageSize={reportPageSize}
              totalItems={matchReports.length}
              onPageChange={setReportPage}
              onPageSizeChange={(sz) => {
                setReportPageSize(sz);
                setReportPage(1);
              }}
            />
          </>
        )}
      </div>

      {/* Alokasi Anggaran */}
      {onAllocateBudget && (
        <div className="pxf-card rounded-xl border p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-[var(--pxf-text)]">
                Alokasi Anggaran
              </h3>
              <p className="text-[11px] text-[var(--pxf-text-muted)]">
                Pindahkan dana antara kas klub dan budget transfer.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-mono-num font-bold">
              <span className="px-2.5 py-1 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                Kas: {formatMoney(cashReserve, career.currency)}
              </span>
              <span className="px-2.5 py-1 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300">
                Transfer: {formatMoney(club.transferBudgetEurM, career.currency)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {[2, 5, 10].map((amt) => (
              <button
                key={`to-tr-${amt}`}
                type="button"
                disabled={cashReserve < amt}
                onClick={() => {
                  soundEngine.playClick();
                  onAllocateBudget(amt);
                }}
                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-35 text-white font-semibold cursor-pointer"
              >
                +€{amt}M Transfer
              </button>
            ))}
            {[2, 5].map((amt) => (
              <button
                key={`to-cash-${amt}`}
                type="button"
                disabled={club.transferBudgetEurM < amt}
                onClick={() => {
                  soundEngine.playClick();
                  onAllocateBudget(-amt);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-35 text-white font-semibold cursor-pointer"
              >
                +€{amt}M Kas
              </button>
            ))}

            <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto w-full sm:w-auto">
              <input
                type="number"
                min={0.5}
                step={0.5}
                value={customAllocEurM}
                onChange={(e) => setCustomAllocEurM(e.target.value)}
                aria-label="Nominal (€M)"
                className="pxf-input w-20 px-2.5 py-1.5 rounded-lg border font-mono-num text-xs"
              />
              <button
                type="button"
                disabled={cashReserve < parsedCustom}
                onClick={() => {
                  soundEngine.playClick();
                  onAllocateBudget(parsedCustom);
                }}
                className="pxf-card-alt px-2.5 py-1.5 rounded-lg border hover:bg-sky-600 hover:text-white disabled:opacity-35 font-semibold cursor-pointer"
              >
                Ke Transfer
              </button>
              <button
                type="button"
                disabled={club.transferBudgetEurM < parsedCustom}
                onClick={() => {
                  soundEngine.playClick();
                  onAllocateBudget(-parsedCustom);
                }}
                className="pxf-card-alt px-2.5 py-1.5 rounded-lg border hover:bg-emerald-600 hover:text-white disabled:opacity-35 font-semibold cursor-pointer"
              >
                Ke Kas
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Aturan Finansial (FSR / SCR) */}
      <div className={`rounded-xl border p-4 space-y-3 ${ffpColor}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base sm:text-lg font-bold text-[var(--pxf-text)]">
              Aturan Finansial ({isPlClub ? 'PL SCR 85% / UEFA 70%' : 'UEFA FSR 70%'})
            </h3>
            <p className="text-[11px] text-[var(--pxf-text-muted)]">{ffp.notes}</p>
          </div>
          <span className={`px-2.5 py-1 rounded-lg border font-mono-num font-bold text-xs ${ffpBadgeColor}`}>
            {ffp.status} | {ffp.squadCostRatioPct}%
          </span>
        </div>

        <div className="space-y-1">
          <div className="pxf-card-alt relative h-3 rounded-full border overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${ffpBarColor}`}
              style={{ width: `${Math.min(100, ffp.squadCostRatioPct)}%` }}
            />
            <div className="absolute top-0 bottom-0 w-0.5 bg-sky-600 dark:bg-white" style={{ left: '70%' }} />
            <div className="absolute top-0 bottom-0 w-0.5 bg-amber-600 dark:bg-amber-300" style={{ left: '85%' }} />
          </div>
          <div className="flex justify-between text-[10px] font-mono-num text-[var(--pxf-text-muted)]">
            <span>0%</span>
            <span>UEFA 70%</span>
            <span>PL 85%</span>
            <span>100%</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
          <div className="pxf-card p-3 rounded-lg border flex items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-[var(--pxf-text)]">Solvensi Kas</p>
              <p className="text-[10px] text-[var(--pxf-text-muted)]">Bebas tunggakan gaji</p>
            </div>
            <span
              className={`font-bold text-[11px] shrink-0 ${
                ffp.solvencyOk !== false
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {ffp.solvencyOk !== false ? 'Aman' : 'Defisit'}
            </span>
          </div>

          <div className="pxf-card p-3 rounded-lg border flex items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-[var(--pxf-text)]">Neraca 3 Musim</p>
              <p className="text-[10px] text-[var(--pxf-text-muted)]">Batas rugi -€60M</p>
            </div>
            <span
              className={`font-mono-num font-bold text-[11px] shrink-0 ${
                (ffp.threeYearBalanceEurM ?? 0) >= (ffp.stabilityLimitEurM ?? -60)
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {formatMoney(ffp.threeYearBalanceEurM ?? 0, career.currency)}
            </span>
          </div>

          <div className="pxf-card p-3 rounded-lg border flex items-center justify-between gap-2">
            <div>
              <p className="font-semibold text-[var(--pxf-text)]">Bebas Regulasi</p>
              <p className="text-[10px] text-[var(--pxf-text-muted)]">Stadion &amp; akademi</p>
            </div>
            <span className="font-mono-num font-bold text-[11px] text-sky-700 dark:text-sky-300 shrink-0">
              {formatMoney(ffp.exemptedInfraYouthEurM ?? 0, career.currency)}
            </span>
          </div>
        </div>
      </div>

      {/* Sponsor Klub & Riwayat Transaksi */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
        <div className="lg:col-span-7 pxf-card rounded-xl border p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-[var(--pxf-text)]">
                Sponsor Klub
              </h3>
              <p className="text-[11px] text-[var(--pxf-text-muted)]">
                Pilih tiap slot sendiri. Tawaran baru masuk tiap musim.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold font-mono-num shrink-0">
              {Object.keys(activeBySlot).length}/3 Aktif
            </span>
          </div>

          {/* 3 Active Sponsor Slot Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(['UTAMA', 'PENDUKUNG', 'TAMBAHAN'] as SponsorSlot[]).map((slot) => {
              const active = activeBySlot[slot];
              const meta = SLOT_META[slot];
              const cMeta = active ? getSponsorContractMeta(active, career.seasonStartYear) : null;
              return (
                <div
                  key={slot}
                  className={`p-3 rounded-xl border text-xs flex flex-col gap-1.5 ${
                    active ? 'bg-emerald-500/8 border-emerald-500/35' : 'pxf-card-alt'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`inline-block px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase ${meta.badgeClass}`}
                    >
                      {meta.title}
                    </span>
                    {active && cMeta && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-mono-num text-[var(--pxf-text-muted)] font-semibold">
                        <Lock className="w-2.5 h-2.5" />
                        {cMeta.remainingSeasons} musim
                      </span>
                    )}
                  </div>

                  {active && cMeta ? (
                    <>
                      <p className="font-bold text-[var(--pxf-text)] truncate">{active.offer.name}</p>
                      <p className="text-[11px] font-mono-num text-emerald-700 dark:text-emerald-400 font-semibold">
                        {formatMoney(active.offer.annualPaymentEurM, career.currency)}/musim
                      </p>
                      <p className="text-[10px] text-[var(--pxf-text-muted)] flex items-center gap-1">
                        <Calendar className="w-3 h-3 shrink-0" />
                        s.d. {cMeta.endSeasonLabel}
                      </p>
                      {onTerminateSponsor && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setConfirmTerminateSlot(slot);
                          }}
                          className="mt-auto pt-1 text-[10px] font-semibold text-rose-600 dark:text-rose-400 hover:underline text-left cursor-pointer"
                        >
                          Putus Kontrak
                        </button>
                      )}
                    </>
                  ) : (
                    <>
                      <p className="font-semibold text-[var(--pxf-text-muted)]">Kosong</p>
                      <p className="text-[10px] text-[var(--pxf-text-muted)]">{meta.subtitle}</p>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {/* Slot Filter Tabs */}
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                { id: 'ALL', label: 'Semua' },
                { id: 'UTAMA', label: 'Utama' },
                { id: 'PENDUKUNG', label: 'Pendukung' },
                { id: 'TAMBAHAN', label: 'Tambahan' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSlotFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer border transition-colors ${
                  slotFilter === tab.id
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'pxf-card-alt text-[var(--pxf-text)] hover:border-emerald-500/50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Sponsor Offers List */}
          <div className="space-y-2 max-h-96 overflow-y-auto pr-1 text-xs">
            {filteredSponsors.length === 0 ? (
              <div className="p-6 rounded-xl pxf-card-alt border text-center text-xs text-[var(--pxf-text-muted)]">
                Tidak ada tawaran tersisa. Tawaran baru akan masuk di musim berikutnya.
              </div>
            ) : (
              filteredSponsors.map((sp) => {
                const slot: SponsorSlot = sp.sponsorSlot || 'UTAMA';
                const activeInSlot = activeBySlot[slot];
                const activeMeta = activeInSlot
                  ? getSponsorContractMeta(activeInSlot, career.seasonStartYear)
                  : null;
                const isCurrent = activeInSlot?.offer.id === sp.id;
                const isSlotLocked = Boolean(
                  activeInSlot && activeMeta && !activeMeta.isExpired && !isCurrent
                );
                const eligible = club.reputation + 6 >= sp.minReputation;
                const meta = SLOT_META[slot];
                const duration = Math.max(1, sp.durationSeasons || 1);
                const dealInfo = sp.dealTag ? DEAL_BADGE[sp.dealTag] : null;

                return (
                  <div
                    key={sp.id}
                    className={`pxf-card-alt p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                      isCurrent ? 'border-emerald-500/50 bg-emerald-500/5' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-[var(--pxf-text)] text-[13px]">{sp.name}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase ${meta.badgeClass}`}
                        >
                          {meta.title}
                        </span>
                        {dealInfo && (
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${dealInfo.className}`}
                          >
                            {dealInfo.label}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--pxf-text-muted)] truncate">
                        {sp.sector} | {getContributionLabel(sp.contributionType)} | {sp.targetDescription}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono-num">
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                          {formatMoney(sp.annualPaymentEurM, career.currency)}/musim
                        </span>
                        <span className="text-sky-700 dark:text-sky-400 font-semibold">
                          {duration} musim
                        </span>
                        <span className="text-[var(--pxf-text-muted)]">
                          Bonus +{formatMoney(sp.targetBonusEurM, career.currency)}
                        </span>
                        {sp.missTargetPenaltyEurM && sp.missTargetPenaltyEurM > 0 && (
                          <span className="text-rose-600 dark:text-rose-400 font-semibold">
                            Denda gagal -{formatMoney(sp.missTargetPenaltyEurM, career.currency)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isCurrent && onDismissSponsorOffer && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            onDismissSponsorOffer(sp.id);
                          }}
                          title="Hapus tawaran"
                          aria-label={`Hapus ${sp.name}`}
                          className="p-2 rounded-lg pxf-card border hover:border-rose-500/50 hover:text-rose-600 dark:hover:text-rose-400 text-[var(--pxf-text-muted)] cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={isCurrent || isSlotLocked || !eligible}
                        onClick={() => {
                          soundEngine.playGoalFanfare();
                          onSignSponsor(sp.id);
                        }}
                        title={
                          isSlotLocked && activeInSlot && activeMeta
                            ? `Slot ${meta.title} terikat dengan ${activeInSlot.offer.name} s.d. ${activeMeta.endSeasonLabel}`
                            : undefined
                        }
                        className={`px-3.5 py-2 rounded-lg font-semibold text-xs shrink-0 inline-flex items-center justify-center gap-1.5 transition-colors ${
                          isCurrent
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35 cursor-default'
                            : isSlotLocked || !eligible
                            ? 'bg-slate-500/15 text-[var(--pxf-text-muted)] cursor-not-allowed'
                            : 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                        }`}
                      >
                        {isCurrent ? (
                          'Aktif'
                        ) : isSlotLocked ? (
                          <>
                            <Lock className="w-3 h-3" />
                            Terkunci
                          </>
                        ) : !eligible ? (
                          `Min Rep ${sp.minReputation - 6}`
                        ) : (
                          'Kontrak'
                        )}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Riwayat Transaksi */}
        <div className="lg:col-span-5 pxf-card rounded-xl border overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-[var(--pxf-border)] text-xs font-bold text-[var(--pxf-text)] flex items-center justify-between">
            <span>Riwayat Transaksi</span>
            <span className="text-[var(--pxf-text-muted)] font-normal">{career.finances.length} catatan</span>
          </div>
          <div className="divide-y divide-[var(--pxf-border)] flex-1 text-xs">
            {pagedFinances.map((f) => (
              <div key={f.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--pxf-text)] truncate">{f.label}</p>
                  <p className="text-[11px] text-[var(--pxf-text-muted)] font-mono-num">
                    {formatDateID(f.dateISO, false)} | {f.category}
                  </p>
                </div>
                <span
                  className={`font-mono-num font-bold shrink-0 ${
                    f.amountEurM >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  {f.amountEurM >= 0 ? '+' : ''}
                  {formatMoney(f.amountEurM, career.currency)}
                </span>
              </div>
            ))}
          </div>
          <div className="p-3 border-t border-[var(--pxf-border)]">
            <PaginationBar
              page={txMeta.safePage}
              pageSize={txPageSize}
              totalItems={career.finances.length}
              onPageChange={setTxPage}
              onPageSizeChange={(sz) => {
                setTxPageSize(sz);
                setTxPage(1);
              }}
            />
          </div>
        </div>
      </div>

      {/* Modal Konfirmasi Putus Kontrak Sponsor */}
      {confirmTerminateSlot && activeBySlot[confirmTerminateSlot] && (() => {
        const target = activeBySlot[confirmTerminateSlot]!;
        const cMeta = getSponsorContractMeta(target, career.seasonStartYear);
        const totalLiquid = Math.round((cashReserve + club.transferBudgetEurM) * 100) / 100;
        const canAfford = totalLiquid >= cMeta.penaltyEurM;
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-[2px] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Konfirmasi Putus Kontrak Sponsor"
          >
            <div className="w-full max-w-md rounded-2xl pxf-card border border-rose-500/45 shadow-2xl p-5 space-y-4 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </span>
                  <div>
                    <h4 className="font-display text-base font-bold text-[var(--pxf-text)]">
                      Putus Kontrak Sponsor
                    </h4>
                    <p className="text-[11px] text-[var(--pxf-text-muted)]">
                      {target.offer.name} | {SLOT_META[confirmTerminateSlot].title}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmTerminateSlot(null)}
                  className="p-1 rounded-lg hover:bg-slate-500/15 text-[var(--pxf-text-muted)] cursor-pointer"
                  aria-label="Tutup"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-1.5 font-mono-num">
                <div className="flex justify-between">
                  <span className="text-[var(--pxf-text-muted)]">Sisa Durasi</span>
                  <span className="font-bold text-[var(--pxf-text)]">
                    {cMeta.remainingSeasons} musim (s.d. {cMeta.endSeasonLabel})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--pxf-text-muted)]">Denda Pemutusan</span>
                  <span className="font-bold text-rose-600 dark:text-rose-400">
                    -{formatMoney(cMeta.penaltyEurM, career.currency)}
                  </span>
                </div>
                <div className="flex justify-between pt-1 border-t border-rose-500/20">
                  <span className="text-[var(--pxf-text-muted)]">Total Dana Klub</span>
                  <span className="font-semibold text-[var(--pxf-text)]">
                    {formatMoney(totalLiquid, career.currency)}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-[var(--pxf-text-muted)] leading-relaxed">
                {canAfford
                  ? 'Denda diambil dari kas, sisanya dari transfer. Slot langsung terbuka.'
                  : 'Dana klub tidak cukup untuk membayar denda.'}
              </p>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmTerminateSlot(null)}
                  className="px-4 py-2 rounded-xl pxf-card-alt border font-semibold text-[var(--pxf-text)] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => {
                    soundEngine.playClick();
                    onTerminateSponsor?.(confirmTerminateSlot);
                    setConfirmTerminateSlot(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold cursor-pointer"
                >
                  Bayar Denda &amp; Putus
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
