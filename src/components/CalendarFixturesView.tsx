import React, { useMemo, useState } from 'react';
import { Award, Handshake } from 'lucide-react';
import { AWARD_CALENDAR_EVENTS, getAwardEventForDate } from '../engine/awardsAndNewspaper';
import {
  getNextTransferWindowInfo,
  getNextUserFixture,
  isTransferWindowOpen,
} from '../engine/calendarAndFixtures';
import {
  getCompetitionStyle,
  getUnifiedClubFixtures,
  isCompetitionDrawRevealed,
  isUserInCompetition,
  UnifiedCalendarFixture,
} from '../engine/scheduleTools';
import { resolveUserClubContext } from '../engine/staffAndRules';
import { CareerState, CompetitionKey } from '../types/game';
import { formatDateID } from '../utils/format';
import { AdvanceMenuButton } from './AdvanceMenuButton';
import { MatchAnalysisModal } from './MatchAnalysisModal';

interface CalendarFixturesViewProps {
  career: CareerState;
  onAdvanceDay: () => void;
  onAdvanceToMatchday: () => void;
  onSkipMatches?: () => void;
  onPlayMatchNow: () => void;
  onAdvanceSeason: () => void;
  onOpenAwardEvent?: (eventKey: 'BALLON_DOR' | 'FIFA_BEST' | 'LEAGUE_BEST') => void;
  onOpenDrawCeremony?: (compKey: CompetitionKey) => void;
  onGoToSquad?: () => void;
  onBack: () => void;
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const LEGEND_ITEMS = [
  { label: 'Kandang', dot: 'bg-emerald-500', text: 'text-emerald-700 dark:text-emerald-300' },
  { label: 'Tandang', dot: 'bg-sky-500', text: 'text-sky-700 dark:text-sky-300' },
  { label: 'Piala', dot: 'bg-amber-500', text: 'text-amber-700 dark:text-amber-300' },
  { label: 'UCL', dot: 'bg-indigo-500', text: 'text-indigo-700 dark:text-indigo-300' },
  { label: 'UEL', dot: 'bg-orange-500', text: 'text-orange-700 dark:text-orange-300' },
  { label: 'UECL', dot: 'bg-lime-500', text: 'text-lime-700 dark:text-lime-300' },
  { label: 'CWC / WC', dot: 'bg-yellow-500', text: 'text-yellow-800 dark:text-yellow-300' },
  { label: 'Penghargaan', dot: 'bg-violet-500', text: 'text-violet-700 dark:text-violet-300' },
];

export const CalendarFixturesView: React.FC<CalendarFixturesViewProps> = ({
  career,
  onAdvanceDay,
  onAdvanceToMatchday,
  onSkipMatches,
  onPlayMatchNow,
  onAdvanceSeason,
  onOpenAwardEvent,
  onOpenDrawCeremony,
  onGoToSquad,
  onBack,
}) => {
  const [filterMode, setFilterMode] = useState<'calendar' | 'club' | 'round'>('calendar');
  const [selectedAnalysisFixture, setSelectedAnalysisFixture] =
    useState<UnifiedCalendarFixture | null>(null);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<{
    kind: 'AWARD' | 'DRAW';
    title: string;
    dateISO: string;
    description: string;
    ready: boolean;
    awardKey?: 'BALLON_DOR' | 'FIFA_BEST' | 'LEAGUE_BEST';
    compKey?: CompetitionKey;
  } | null>(null);

  const { div } = resolveUserClubContext(career);
  const nextUserFx = getNextUserFixture(career);
  const windowInfo = getNextTransferWindowInfo(career.currentDateISO);
  const maxRound = Math.max(...(div?.fixtures.map((f) => f.round) || [1]), 1);
  const [selectedRound, setSelectedRound] = useState<number>(nextUserFx?.round || 1);

  const [calYearMonth, setCalYearMonth] = useState<{ year: number; month: number }>(() => {
    const [y, m] = career.currentDateISO.split('-').map(Number);
    const safeYear = Number.isFinite(y) && y >= 2000 ? y : 2026;
    const safeMonth = Number.isFinite(m) && m >= 1 && m <= 12 ? m - 1 : 6;
    return { year: safeYear, month: safeMonth };
  });

  const unifiedFixtures = useMemo(() => getUnifiedClubFixtures(career), [career]);

  const userFixturesByDate = useMemo(() => {
    const map = new Map<string, UnifiedCalendarFixture[]>();
    unifiedFixtures.forEach((fx) => {
      const list = map.get(fx.dateISO) || [];
      list.push(fx);
      map.set(fx.dateISO, list);
    });
    return map;
  }, [unifiedFixtures]);

  const userDrawDatesByDate = useMemo(() => {
    const map = new Map<string, { compKey: CompetitionKey; shortLabel: string; title: string; revealed: boolean }[]>();
    for (const [cKey, comp] of Object.entries(career.competitions || {})) {
      if (!comp || !comp.drawDateISO || comp.champion) continue;
      if (!isUserInCompetition(career, cKey, comp)) continue;
      const list = map.get(comp.drawDateISO) || [];
      list.push({
        compKey: cKey as CompetitionKey,
        shortLabel: getCompetitionStyle(cKey, true).shortLabel,
        title: comp.title,
        revealed: isCompetitionDrawRevealed(career, cKey, comp),
      });
      map.set(comp.drawDateISO, list);
    }
    return map;
  }, [career]);

  const handleClickAwardDate = (
    eventKey: 'BALLON_DOR' | 'FIFA_BEST' | 'LEAGUE_BEST',
    dateISO: string,
    title: string
  ) => {
    const year = Number(dateISO.slice(0, 4)) || career.seasonStartYear;
    const announced = career.announcedAwards || {
      ballonDorYears: [],
      fifaBestYears: [],
      leagueBestYears: [],
    };
    const isAnnounced =
      (eventKey === 'BALLON_DOR' && (announced.ballonDorYears || []).includes(year)) ||
      (eventKey === 'FIFA_BEST' && (announced.fifaBestYears || []).includes(year)) ||
      (eventKey === 'LEAGUE_BEST' && (announced.leagueBestYears || []).includes(year));

    if (isAnnounced && onOpenAwardEvent) {
      onOpenAwardEvent(eventKey);
      return;
    }
    setSelectedAnnouncement({
      kind: 'AWARD',
      title,
      dateISO,
      ready: isAnnounced,
      awardKey: eventKey,
      description: isAnnounced
        ? `Malam penganugerahan ${title} telah diumumkan. Anda dapat menonton ulang seremoninya.`
        : `Acara resmi ${title} akan digelar otomatis pada ${formatDateID(dateISO, false)}. Mode "Langsung Pertandingan" & "Lewati Pertandingan" akan berhenti otomatis pada tanggal ini untuk menayangkan seremoni 2.5D.`,
    });
  };

  const handleClickDrawDate = (
    item: { compKey: CompetitionKey; shortLabel: string; title: string; revealed: boolean },
    dateISO: string
  ) => {
    if (item.revealed && onOpenDrawCeremony) {
      onOpenDrawCeremony(item.compKey);
      return;
    }
    setSelectedAnnouncement({
      kind: 'DRAW',
      title: `Undian Resmi ${item.title}`,
      dateISO,
      ready: item.revealed,
      compKey: item.compKey,
      description: item.revealed
        ? `Pembagian pot dan grup ${item.title} telah resmi diumumkan. Klik di bawah untuk memutar ulang animasi pengundian pot 2.5D.`
        : `Sesuai regulasi H-15, nama lawan & pembagian pot ${item.title} masih dirahasiakan sampai ${formatDateID(dateISO, false)}. Kalender akan berhenti otomatis untuk memutar acara undian resmi.`,
    });
  };

  const roundFixtures = useMemo(() => {
    if (!div) return [];
    return div.fixtures.filter((f) => f.round === selectedRound);
  }, [div, selectedRound]);

  const monthCells = useMemo(() => {
    const { year, month } = calYearMonth;
    const firstDay = new Date(Date.UTC(year, month, 1));
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const startOffset = (firstDay.getUTCDay() + 6) % 7;

    const cells: {
      dayNum: number | null;
      dateISO?: string;
    }[] = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push({ dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push({ dayNum: d, dateISO: `${year}-${mm}-${dd}` });
    }
    return cells;
  }, [calYearMonth]);

  const shiftMonth = (delta: number) => {
    setCalYearMonth(({ year, month }) => {
      const next = month + delta;
      if (next < 0) return { year: year - 1, month: 11 };
      if (next > 11) return { year: year + 1, month: 0 };
      return { year, month: next };
    });
  };

  if (!div) return null;

  const isMatchToday = nextUserFx && nextUserFx.dateISO <= career.currentDateISO;

  const toRoundUnifiedFixture = (fx: (typeof roundFixtures)[number]): UnifiedCalendarFixture => {
    const isUserMatch =
      fx.homeClubId === career.userClubId || fx.awayClubId === career.userClubId;
    const isUserHome = fx.homeClubId === career.userClubId;
    return {
      id: fx.id,
      dateISO: fx.dateISO,
      source: 'DOMESTIC',
      competitionKey: fx.competitionKey || 'LEAGUE',
      competitionName: fx.competitionName || div.name,
      roundLabel: fx.competitionKey === 'DOMESTIC_CUP' ? `Babak ${fx.round}` : `Pekan ${fx.round}`,
      homeClubId: fx.homeClubId,
      homeClubName: fx.homeClubName,
      awayClubId: fx.awayClubId,
      awayClubName: fx.awayClubName,
      isUserMatch,
      isUserHome,
      opponentName: isUserMatch
        ? isUserHome
          ? fx.awayClubName
          : fx.homeClubName
        : fx.awayClubName,
      played: fx.played,
      scoreLabel: fx.played ? `${fx.homeGoals} - ${fx.awayGoals}` : undefined,
      homeGoals: fx.homeGoals,
      awayGoals: fx.awayGoals,
      isDerby: fx.isDerby,
      rivalryName: fx.rivalryName,
      rawFixture: fx,
    };
  };

  return (
    <div className="space-y-4">
      <div className="pxf-card rounded-xl border p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3.5">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="pxf-card-alt px-3 py-2 rounded-lg border text-xs font-semibold text-[var(--pxf-text)] hover:border-emerald-500/50 cursor-pointer shrink-0 mt-0.5"
          >
            Kembali
          </button>
          <div>
            <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
              {career.seasonLabel} | {windowInfo.currentWindowLabel}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--pxf-text)] leading-tight">
              {formatDateID(career.currentDateISO)}
            </h2>
            <p className="text-xs text-[var(--pxf-text-muted)] mt-0.5">
              Klik jadwal untuk analisis skuad &amp; 5 laga terakhir lawan.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isMatchToday ? (
            <button
              type="button"
              onClick={onPlayMatchNow}
              className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer shadow-sm"
            >
              Mainkan Laga
            </button>
          ) : nextUserFx ? (
            <AdvanceMenuButton
              label="Lanjut"
              testIdPrefix="cal-advance"
              onAdvanceDay={onAdvanceDay}
              onAdvanceToMatchday={onAdvanceToMatchday}
              onSkipMatches={onSkipMatches}
            />
          ) : (
            <button
              type="button"
              onClick={onAdvanceSeason}
              className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer shadow-sm"
            >
              Musim Baru ({career.seasonStartYear + 1}/{career.seasonStartYear + 2})
            </button>
          )}
        </div>
      </div>

      {/* View Switcher & Reshuffle Control */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="pxf-card flex flex-wrap items-center gap-1 p-1 rounded-lg border">
          <button
            type="button"
            onClick={() => setFilterMode('calendar')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              filterMode === 'calendar'
                ? 'bg-emerald-600 text-white'
                : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
            }`}
          >
            Kalender
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('club')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              filterMode === 'club'
                ? 'bg-sky-600 text-white'
                : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
            }`}
          >
            Jadwal Klub ({unifiedFixtures.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('round')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
              filterMode === 'round'
                ? 'bg-amber-500 text-slate-950'
                : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
            }`}
          >
            Per Pekan
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filterMode === 'round' && (
            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="round-select" className="text-[var(--pxf-text-muted)] font-semibold">
                Pekan:
              </label>
              <select
                id="round-select"
                value={selectedRound}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val)) setSelectedRound(val);
                }}
                className="pxf-input px-3 py-1.5 rounded-lg border font-mono-num font-semibold"
              >
                {Array.from({ length: maxRound }, (_, i) => i + 1).map((r) => (
                  <option key={r} value={r}>
                    Pekan {r}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* True Monthly Calendar View */}
      {filterMode === 'calendar' && (
        <div
          data-testid="monthly-calendar-grid"
          className="pxf-card rounded-xl border overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[var(--pxf-border)] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center justify-between sm:justify-start gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="pxf-card-alt px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-semibold text-[var(--pxf-text)] hover:border-emerald-500/50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="sm:hidden">← Seb</span>
                <span className="hidden sm:inline">← Sebelumnya</span>
              </button>
              <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--pxf-text)] px-1 sm:px-2 whitespace-nowrap text-center">
                {MONTH_NAMES_ID[calYearMonth.month]} {calYearMonth.year}
              </h3>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="pxf-card-alt px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-semibold text-[var(--pxf-text)] hover:border-emerald-500/50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="sm:hidden">Ber →</span>
                <span className="hidden sm:inline">Berikutnya →</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[10.5px] font-semibold">
              {LEGEND_ITEMS.map((item) => (
                <span key={item.label} className={`inline-flex items-center gap-1 ${item.text}`}>
                  <span className={`w-2.5 h-2.5 rounded-sm ${item.dot}`} /> {item.label}
                </span>
              ))}
              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
                <Handshake className="w-3.5 h-3.5" /> Bursa Transfer
              </span>
            </div>
          </div>

          <div
            data-testid="calendar-award-dates"
            className="px-4 py-2 border-b border-[var(--pxf-border)] bg-violet-500/10 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]"
          >
            <span className="font-bold text-violet-700 dark:text-violet-300">
              Penghargaan:
            </span>
            {AWARD_CALENDAR_EVENTS.map((ev) => {
              const labelDate =
                ev.mmdd === '10-27'
                  ? '27 Oktober'
                  : ev.mmdd === '12-15'
                  ? '15 Desember'
                  : '30 Juni';
              const targetYear =
                ev.mmdd === '06-30' ? career.seasonStartYear + 1 : career.seasonStartYear;
              const evDateISO = `${targetYear}-${ev.mmdd}`;
              const evFullTitle =
                ev.key === 'FIFA_BEST' ? `${ev.shortLabel} + Best XI Dunia` : ev.shortLabel;
              return (
                <button
                  key={ev.key}
                  type="button"
                  onClick={() => handleClickAwardDate(ev.key, evDateISO, evFullTitle)}
                  className="text-[var(--pxf-text)] font-medium hover:underline cursor-pointer"
                >
                  <strong className="text-violet-700 dark:text-violet-300">{labelDate}</strong>: {evFullTitle}
                </button>
              );
            })}
          </div>

          <div>
            <div className="pxf-card-alt grid grid-cols-7 border-b border-[var(--pxf-border)] text-center text-[10px] sm:text-[11px] font-bold text-[var(--pxf-text-muted)] py-1.5 sm:py-2">
              {WEEKDAYS_ID.map((d) => (
                <div key={d}>{d.slice(0, 3)}</div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-px bg-[var(--pxf-border)]">
              {monthCells.map((cell, idx) => {
                if (!cell.dayNum || !cell.dateISO) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="pxf-card-alt min-h-[56px] sm:min-h-[104px] opacity-60"
                    />
                  );
                }

                const dayFixtures = userFixturesByDate.get(cell.dateISO) || [];
                const userDrawsToday = userDrawDatesByDate.get(cell.dateISO) || [];
                const awardEv = getAwardEventForDate(cell.dateISO);
                const isToday = cell.dateISO === career.currentDateISO;
                const winOpen = isTransferWindowOpen(cell.dateISO).open;
                const hasExtUserMatch = dayFixtures.some((f) => f.source === 'CONTINENTAL');

                return (
                  <div
                    key={cell.dateISO}
                    className={`min-h-[58px] sm:min-h-[108px] p-1 sm:p-1.5 flex flex-col gap-0.5 sm:gap-1 text-[10px] sm:text-[11px] overflow-hidden ${
                      isToday
                        ? 'bg-emerald-500/15 ring-2 ring-inset ring-amber-500'
                        : awardEv
                        ? 'bg-violet-500/12 ring-1 ring-inset ring-violet-500/50'
                        : hasExtUserMatch
                        ? 'bg-indigo-500/8'
                        : dayFixtures.length > 0
                        ? 'bg-[var(--pxf-surface-solid)]'
                        : 'pxf-card-alt'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-0.5 shrink-0">
                      <span
                        className={`font-mono-num font-bold leading-none ${
                          isToday
                            ? 'text-amber-700 dark:text-amber-300'
                            : awardEv
                            ? 'text-violet-700 dark:text-violet-300'
                            : 'text-[var(--pxf-text)]'
                        }`}
                      >
                        {cell.dayNum}
                      </span>
                      {isToday && (
                        <>
                          <span className="hidden sm:inline px-1 rounded bg-amber-400 text-slate-950 font-bold text-[8.5px]">
                            HARI INI
                          </span>
                          <span className="sm:hidden w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                        </>
                      )}
                    </div>

                    {awardEv && (
                      <button
                        type="button"
                        data-testid={`calendar-award-${cell.dateISO}`}
                        onClick={() =>
                          handleClickAwardDate(
                            awardEv.key,
                            cell.dateISO!,
                            awardEv.key === 'FIFA_BEST'
                              ? `${awardEv.shortLabel} + Best XI Dunia`
                              : awardEv.shortLabel
                          )
                        }
                        title={`Klik untuk detail acara ${awardEv.shortLabel}`}
                        className="w-full text-left px-1 py-0.5 rounded border border-violet-500/50 bg-violet-500/20 hover:bg-violet-500/30 text-[7.5px] sm:text-[9px] font-bold text-violet-800 dark:text-violet-200 leading-tight cursor-pointer transition flex items-center gap-0.5 overflow-hidden"
                      >
                        <Award className="w-2.5 h-2.5 shrink-0 text-violet-600 dark:text-violet-300" />
                        <span className="truncate">
                          {awardEv.key === 'BALLON_DOR'
                            ? "Ballon d'Or"
                            : awardEv.key === 'FIFA_BEST'
                            ? 'FIFA Best'
                            : 'Best Liga'}
                        </span>
                      </button>
                    )}

                    {/* User's official domestic & continental/world fixtures */}
                    {dayFixtures.map((fx) => {
                      const style = getCompetitionStyle(fx.competitionKey, fx.isUserHome);
                      const shortComp =
                        fx.source === 'CONTINENTAL' || fx.competitionKey === 'DOMESTIC_CUP'
                          ? style.shortLabel
                          : fx.isUserHome
                          ? 'K'
                          : 'T';

                      return (
                        <button
                          key={fx.id}
                          type="button"
                          data-testid={`calendar-fixture-${fx.id}`}
                          onClick={() => setSelectedAnalysisFixture(fx)}
                          title={`${fx.competitionName} — ${fx.isUserHome ? 'vs' : '@'} ${fx.opponentName} (Klik untuk analisis)`}
                          className={`w-full text-left p-0.5 sm:p-1 rounded border text-[8px] sm:text-[9.5px] space-y-0.5 leading-tight cursor-pointer transition hover:brightness-110 ${style.cellBgCls}`}
                        >
                          <div className="flex items-center justify-between gap-0.5">
                            <span className={`font-bold truncate ${style.textColorCls}`}>
                              <span className="sm:hidden">{shortComp}</span>
                              <span className="hidden sm:inline">
                                {fx.source === 'CONTINENTAL' || fx.competitionKey === 'DOMESTIC_CUP'
                                  ? `${style.shortLabel} | ${fx.isUserHome ? 'K' : 'T'}`
                                  : fx.isUserHome
                                  ? 'KANDANG'
                                  : 'TANDANG'}
                              </span>
                            </span>
                            {fx.played && (
                              <span className="font-mono-num font-bold text-amber-700 dark:text-amber-300 shrink-0">
                                {fx.homeGoals ?? 0}-{fx.awayGoals ?? 0}
                              </span>
                            )}
                          </div>
                          <p className="font-semibold text-[var(--pxf-text)] truncate">
                            <span className="hidden sm:inline">
                              {fx.isUserHome ? 'vs ' : '@ '}
                            </span>
                            {fx.opponentName}
                          </p>
                          <p className="hidden sm:block text-[8px] text-[var(--pxf-text-muted)] truncate">
                            {fx.competitionName}
                          </p>
                        </button>
                      );
                    })}

                    {/* Bottom row: Draw announcement badge + compact Transfer Deal handshake tucked neatly underneath */}
                    {(userDrawsToday.length > 0 || winOpen) && (
                      <div className="flex items-center justify-between gap-1 mt-auto pt-0.5">
                        <div className="flex flex-wrap gap-0.5 min-w-0">
                          {userDrawsToday.map((item) => (
                            <button
                              key={item.compKey}
                              type="button"
                              data-testid={`calendar-draw-${item.compKey}-${cell.dateISO}`}
                              onClick={() => handleClickDrawDate(item, cell.dateISO!)}
                              title={`Undian resmi ${item.title} (Klik untuk detail/animasi)`}
                              className="inline-flex items-center px-1 py-0.5 rounded border border-amber-500/60 bg-amber-500/20 hover:bg-amber-500/35 text-[7.5px] sm:text-[8.5px] font-bold text-amber-800 dark:text-amber-200 truncate max-w-full cursor-pointer transition"
                            >
                              Undian {item.shortLabel}
                            </button>
                          ))}
                        </div>
                        {winOpen && (
                          <span
                            data-testid="transfer-window-handshake"
                            title="Bursa Transfer Dibuka"
                            className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 shrink-0 ml-auto"
                          >
                            <Handshake className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                            {dayFixtures.length === 0 && userDrawsToday.length === 0 && (
                              <span className="hidden sm:inline text-[8px] font-bold">Deal</span>
                            )}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Unified Club Schedule or Round Fixtures List */}
      {filterMode !== 'calendar' && (
        <div className="pxf-card rounded-xl border overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--pxf-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[var(--pxf-text)]">
              {filterMode === 'club'
                ? `Jadwal Resmi Terpadu — ${div.name}, Piala & Kompetisi Eropa/Dunia`
                : `Pekan ${selectedRound} — ${div.name}`}
            </span>
            <span className="text-[var(--pxf-text-muted)] font-mono-num">
              {filterMode === 'club'
                ? `${unifiedFixtures.length} Laga`
                : `${roundFixtures.length} Laga`}
            </span>
          </div>

          <div className="divide-y divide-[var(--pxf-border)]">
            {filterMode === 'club'
              ? unifiedFixtures.map((fx) => {
                  const style = getCompetitionStyle(fx.competitionKey, fx.isUserHome);
                  const isNext = nextUserFx?.id === fx.id;
                  const isUserHomeClub = fx.isUserMatch && fx.isUserHome;
                  const isUserAwayClub = fx.isUserMatch && !fx.isUserHome;

                  return (
                    <button
                      key={fx.id}
                      type="button"
                      onClick={() => setSelectedAnalysisFixture(fx)}
                      className={`w-full text-left px-3 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 text-xs cursor-pointer transition hover:bg-emerald-500/8 ${
                        isNext ? 'bg-emerald-500/12 ring-1 ring-inset ring-emerald-500/40' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between sm:justify-start gap-2 sm:w-56 shrink-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`px-1.5 py-0.5 rounded font-bold text-[10px] border truncate ${style.badgeCls}`}
                          >
                            {style.shortLabel}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded font-bold text-[9px] shrink-0 ${
                              fx.isUserHome
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                            }`}
                          >
                            {fx.isUserHome ? 'K' : 'T'}
                          </span>
                        </div>
                        <span className="font-mono-num text-[11px] text-[var(--pxf-text-muted)] shrink-0">
                          {formatDateID(fx.dateISO, false)}
                        </span>
                      </div>

                      <div className="flex-1 flex items-center justify-center gap-2 text-center min-w-0">
                        <span
                          className={`flex-1 text-right truncate ${
                            isUserHomeClub
                              ? 'font-bold text-emerald-700 dark:text-emerald-400'
                              : 'text-[var(--pxf-text)] font-medium'
                          }`}
                        >
                          {fx.homeClubName}
                        </span>
                        <span className="pxf-card-alt px-2 py-0.5 rounded border font-mono-num font-bold text-amber-700 dark:text-amber-400 shrink-0 text-[11px]">
                          {fx.played && fx.scoreLabel
                            ? fx.scoreLabel
                            : 'VS'}
                        </span>
                        <span
                          className={`flex-1 text-left truncate ${
                            isUserAwayClub
                              ? 'font-bold text-emerald-700 dark:text-emerald-400'
                              : 'text-[var(--pxf-text)] font-medium'
                          }`}
                        >
                          {fx.awayClubName}
                        </span>
                      </div>

                      <div className="hidden sm:flex items-center justify-end gap-2 w-28 text-right text-[11px] shrink-0">
                        {fx.played ? (
                          <span className="text-[var(--pxf-text-muted)]">Selesai</span>
                        ) : isNext ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            Berikutnya
                          </span>
                        ) : (
                          <span className="text-sky-600 dark:text-sky-400 font-medium">
                            Analisis →
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              : roundFixtures.map((fx) => {
                  const unified = toRoundUnifiedFixture(fx);
                  const style = getCompetitionStyle(unified.competitionKey, unified.isUserHome);
                  const isNext = nextUserFx?.id === fx.id;

                  return (
                    <button
                      key={fx.id}
                      type="button"
                      onClick={() => setSelectedAnalysisFixture(unified)}
                      className={`w-full text-left px-3 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 text-xs cursor-pointer transition hover:bg-emerald-500/8 ${
                        isNext ? 'bg-emerald-500/12 ring-1 ring-inset ring-emerald-500/40' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between sm:justify-start gap-2 sm:w-52 shrink-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`px-1.5 py-0.5 rounded font-bold text-[10px] border truncate ${style.badgeCls}`}
                          >
                            {unified.competitionName}
                          </span>
                          {unified.isUserMatch && (
                            <span
                              className={`px-1.5 py-0.5 rounded font-bold text-[9px] shrink-0 ${
                                unified.isUserHome
                                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                              }`}
                            >
                              {unified.isUserHome ? 'K' : 'T'}
                            </span>
                          )}
                        </div>
                        <span className="font-mono-num text-[11px] text-[var(--pxf-text-muted)] shrink-0">
                          {formatDateID(fx.dateISO, false)}
                        </span>
                      </div>

                      <div className="flex-1 flex items-center justify-center gap-2 text-center min-w-0">
                        <span
                          className={`flex-1 text-right truncate ${
                            fx.homeClubId === career.userClubId
                              ? 'font-bold text-emerald-700 dark:text-emerald-400'
                              : 'text-[var(--pxf-text)] font-medium'
                          }`}
                        >
                          {fx.homeClubName}
                        </span>
                        <span className="pxf-card-alt px-2 py-0.5 rounded border font-mono-num font-bold text-amber-700 dark:text-amber-400 shrink-0 text-[11px]">
                          {fx.played ? `${fx.homeGoals}-${fx.awayGoals}` : 'VS'}
                        </span>
                        <span
                          className={`flex-1 text-left truncate ${
                            fx.awayClubId === career.userClubId
                              ? 'font-bold text-emerald-700 dark:text-emerald-400'
                              : 'text-[var(--pxf-text)] font-medium'
                          }`}
                        >
                          {fx.awayClubName}
                        </span>
                      </div>

                      <div className="hidden sm:block w-24 text-right text-[11px] shrink-0">
                        {fx.played ? (
                          <span className="text-[var(--pxf-text-muted)]">Selesai</span>
                        ) : isNext ? (
                          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            Berikutnya
                          </span>
                        ) : (
                          <span className="text-sky-600 dark:text-sky-400 font-medium">
                            Analisis →
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
          </div>
        </div>
      )}

      {selectedAnalysisFixture && (
        <MatchAnalysisModal
          career={career}
          fixture={selectedAnalysisFixture}
          onClose={() => setSelectedAnalysisFixture(null)}
          onGoToSquad={onGoToSquad}
        />
      )}

      {selectedAnnouncement && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          data-testid="calendar-announcement-modal"
          onClick={() => setSelectedAnnouncement(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[var(--pxf-surface-solid)] border border-[var(--pxf-border)] p-5 shadow-2xl space-y-3 text-[var(--pxf-text)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p
                  className={`text-[10.5px] font-bold uppercase tracking-wider ${
                    selectedAnnouncement.kind === 'AWARD'
                      ? 'text-violet-600 dark:text-violet-300'
                      : 'text-amber-600 dark:text-amber-300'
                  }`}
                >
                  {selectedAnnouncement.kind === 'AWARD' ? 'Acara Penghargaan Resmi' : 'Pengumuman Undian Resmi'} | {formatDateID(selectedAnnouncement.dateISO, false)}
                </p>
                <h3 className="font-display text-lg font-extrabold leading-tight mt-0.5">
                  {selectedAnnouncement.title}
                </h3>
              </div>
            </div>
            <p className="text-xs text-[var(--pxf-text-muted)] leading-relaxed">
              {selectedAnnouncement.description}
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              {selectedAnnouncement.kind === 'AWARD' && selectedAnnouncement.awardKey && onOpenAwardEvent && (
                <button
                  type="button"
                  onClick={() => {
                    const key = selectedAnnouncement.awardKey!;
                    setSelectedAnnouncement(null);
                    onOpenAwardEvent(key);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
                >
                  {selectedAnnouncement.ready ? 'Tonton Seremoni 2.5D' : 'Lihat Pratinjau Panggung'}
                </button>
              )}
              {selectedAnnouncement.kind === 'DRAW' && selectedAnnouncement.compKey && onOpenDrawCeremony && selectedAnnouncement.ready && (
                <button
                  type="button"
                  onClick={() => {
                    const key = selectedAnnouncement.compKey!;
                    setSelectedAnnouncement(null);
                    onOpenDrawCeremony(key);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Putar Ulang Undian Pot
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedAnnouncement(null)}
                className="px-3.5 py-2 rounded-lg pxf-card-alt border text-xs font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
