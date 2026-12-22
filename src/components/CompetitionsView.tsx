import { ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { getPaginationMeta, PageSizeOption } from '../engine/pagination';
import { computeContinentalSlotQuotas } from '../engine/playerProgression';
import { isClubNameMatch } from '../engine/scheduleTools';
import { resolveUserClubContext } from '../engine/staffAndRules';
import {
  CareerState,
  CompetitionKey,
  CompetitionPlayerStatEntry,
  CompetitionRoundMatch,
} from '../types/game';
import { soundEngine } from '../utils/audio';
import { formatDateID } from '../utils/format';
import { CountryBadge, extractCountryName, FlagIcon } from './FlagIcon';
import { PaginationBar } from './TableControls';

interface CompetitionsViewProps {
  career: CareerState;
  onWatchDraw?: (key: CompetitionKey) => void;
  onBack: () => void;
}

type CompTabKey = CompetitionKey | 'COEFFICIENTS';
type CompSubSection = 'bracket' | 'history' | 'scorers';
type ScorerCategory = 'total' | 'goals' | 'assists' | 'saves';

const COMP_TABS: { id: CompetitionKey; label: string; region: string }[] = [
  { id: 'UCL', label: 'UCL', region: 'Eropa' },
  { id: 'UEL', label: 'UEL', region: 'Eropa' },
  { id: 'UECL', label: 'UECL', region: 'Eropa' },
  { id: 'ACL', label: 'AFC Champions', region: 'Asia' },
  { id: 'LIBERTADORES', label: 'Libertadores', region: 'Amerika' },
  { id: 'CONCACAF', label: 'CONCACAF Cup', region: 'Amerika Utara' },
  { id: 'CWC', label: 'Club World Cup', region: 'Dunia' },
  { id: 'WC', label: 'Piala Dunia FIFA', region: '48 Negara' },
];

const PHASE_LABEL: Record<string, string> = {
  LEAGUE_PHASE: 'League Phase',
  GROUP_STAGE: 'Fase Grup',
  PLAYOFF: 'Play-off',
  R32: '32 Besar',
  R16: '16 Besar',
  QF: 'Perempat Final',
  SF: 'Semifinal',
  FINAL: 'Final',
  FINISHED: 'Selesai',
};

const SCORER_CATS: { id: ScorerCategory; label: string }[] = [
  { id: 'total', label: 'Statistik Total' },
  { id: 'goals', label: 'Gol Terbanyak' },
  { id: 'assists', label: 'Assist Terbanyak' },
  { id: 'saves', label: 'Save Terbanyak (Kiper)' },
];

export const CompetitionsView: React.FC<CompetitionsViewProps> = ({
  career,
  onWatchDraw,
  onBack,
}) => {
  const [activeTab, setActiveTab] = useState<CompTabKey>('UCL');
  const [subSection, setSubSection] = useState<CompSubSection>('bracket');
  const [roundSlideIdx, setRoundSlideIdx] = useState(0);
  const [scorerCat, setScorerCat] = useState<ScorerCategory>('total');
  const [scorerPage, setScorerPage] = useState(1);
  const [scorerPageSize, setScorerPageSize] = useState<PageSizeOption>(5);
  const [selectedMatch, setSelectedMatch] = useState<{
    roundName: string;
    match: CompetitionRoundMatch;
  } | null>(null);

  const activeKey: CompetitionKey = activeTab === 'COEFFICIENTS' ? 'UCL' : activeTab;
  const comp = career.competitions[activeKey] || career.competitions.UCL;
  const userClubName = resolveUserClubContext(career).club?.name || '';
  const userNat = (career.manager?.nationality || '').trim().toLowerCase();

  // Keep round slide index within range whenever active competition changes
  useEffect(() => {
    setRoundSlideIdx(Math.max(0, (comp.history?.length || 1) - 1));
    setScorerPage(1);
    setSelectedMatch(null);
  }, [activeTab, comp.history?.length]);

  const leagueRankings = useMemo(
    () => computeContinentalSlotQuotas(career.leagues),
    [career.leagues]
  );

  const isUserParticipant = (label: string, key: CompetitionKey = activeKey) => {
    if (!label) return false;
    if (key === 'WC') {
      return Boolean(userNat && extractCountryName(label).toLowerCase() === userNat);
    }
    return Boolean(userClubName && isClubNameMatch(label, userClubName));
  };

  const renderUserBadge = () => (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500 text-white text-[9px] font-extrabold tracking-wide shrink-0 shadow-xs">
      ANDA
    </span>
  );

  const renderParticipant = (label: string, alignRight = false, showUserBadge = true) => {
    const isMe = showUserBadge && isUserParticipant(label);
    if (activeKey === 'WC') {
      const countryName = extractCountryName(label);
      return (
        <span className={`inline-flex items-center gap-1.5 min-w-0 ${alignRight ? 'justify-end flex-row-reverse' : ''}`}>
          <CountryBadge
            nationality={countryName}
            size={15}
            className={alignRight ? 'justify-end flex-row-reverse' : ''}
          />
          {isMe && renderUserBadge()}
        </span>
      );
    }
    return (
      <span className={`inline-flex items-center gap-1.5 min-w-0 ${alignRight ? 'justify-end' : ''}`}>
        {alignRight && isMe && renderUserBadge()}
        <span className={`truncate ${isMe ? 'font-extrabold text-emerald-700 dark:text-emerald-300' : ''}`}>
          {label}
        </span>
        {!alignRight && isMe && renderUserBadge()}
      </span>
    );
  };

  const groups = useMemo(() => {
    if (!comp.table || comp.phase !== 'GROUP_STAGE') return [];
    const map = new Map<string, typeof comp.table>();
    comp.table.forEach((row) => {
      const g = row.groupName || 'Grup A';
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(row);
    });
    return Array.from(map.entries());
  }, [comp.table, comp.phase]);

  const sortedScorers = useMemo(() => {
    const entries: CompetitionPlayerStatEntry[] = Object.values(comp.playerStats || {});
    if (scorerCat === 'saves') {
      return entries
        .filter((e) => e.pos === 'GK' || e.saves > 0)
        .sort((a, b) => b.saves - a.saves || b.cleanSheets - a.cleanSheets || b.ratingSum / Math.max(1, b.apps) - a.ratingSum / Math.max(1, a.apps));
    }
    if (scorerCat === 'goals') {
      return [...entries].sort((a, b) => b.goals - a.goals || b.assists - a.assists || a.apps - b.apps);
    }
    if (scorerCat === 'assists') {
      return [...entries].sort((a, b) => b.assists - a.assists || b.goals - a.goals || a.apps - b.apps);
    }
    // total
    return [...entries].sort((a, b) => {
      const scoreA = a.goals * 3 + a.assists * 2 + a.saves * 0.4 + (a.ratingSum / Math.max(1, a.apps)) * 1.5;
      const scoreB = b.goals * 3 + b.assists * 2 + b.saves * 0.4 + (b.ratingSum / Math.max(1, b.apps)) * 1.5;
      return scoreB - scoreA || b.goals - a.goals;
    });
  }, [comp.playerStats, scorerCat]);

  const scorerMeta = getPaginationMeta(sortedScorers.length, scorerPage, scorerPageSize);
  const pagedScorers = sortedScorers.slice(scorerMeta.startIdx, scorerMeta.endIdx);

  const safeRoundIdx = comp.history.length > 0 ? Math.min(roundSlideIdx, comp.history.length - 1) : 0;
  const activeRoundLog = comp.history[safeRoundIdx];

  const phaseText = comp.champion
    ? `Juara: ${activeKey === 'WC' ? extractCountryName(comp.champion) : comp.champion}`
    : comp.phase === 'LEAGUE_PHASE' || comp.phase === 'GROUP_STAGE'
    ? `${PHASE_LABEL[comp.phase]} | Matchday ${(comp.leaguePhaseMatchday || 0) + 1}/${comp.totalLeaguePhaseMatchdays || 3}`
    : PHASE_LABEL[comp.phase || 'R16'] || 'Babak Gugur';

  return (
    <div className="space-y-4">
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
              Kompetisi Dunia
            </h2>
            <p className="text-xs text-[var(--pxf-text-muted)]">
              Bagan, hasil ronde, top skor &amp; koefisien liga | Klub Anda ditandai badge <strong className="text-emerald-600 dark:text-emerald-400">ANDA</strong>
            </p>
          </div>
        </div>
      </div>

      {/* Main Competition Tabs + Moved Koefisien Liga Tab */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-1.5 pb-1">
        {COMP_TABS.map((tab) => {
          const item = career.competitions[tab.id];
          const label =
            tab.id === 'WC'
              ? `Piala Dunia (${item?.cycleYear || 2026})`
              : tab.label;
          const userParticipating =
            Boolean(item?.table?.some((r) => isUserParticipant(r.teamName, tab.id))) ||
            Boolean(item?.activePairs?.some(([h, a]) => isUserParticipant(h, tab.id) || isUserParticipant(a, tab.id)));
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveTab(tab.id);
              }}
              className={`px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-semibold border cursor-pointer flex items-center justify-center gap-1 whitespace-nowrap ${
                active
                  ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                  : userParticipating
                  ? 'pxf-card text-[var(--pxf-text)] border-emerald-500/60 ring-1 ring-emerald-500/25 hover:border-emerald-500'
                  : 'pxf-card text-[var(--pxf-text)] hover:border-emerald-500/50'
              }`}
            >
              {userParticipating && (
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    active ? 'bg-amber-300' : 'bg-emerald-500'
                  }`}
                  title="Klub/negara Anda berpartisipasi"
                />
              )}
              <span className="truncate">{label}</span>
              <span className="hidden sm:inline text-[10px] opacity-75">({tab.region})</span>
            </button>
          );
        })}

        <button
          type="button"
          data-testid="comp-coefficients-tab"
          onClick={() => {
            soundEngine.playClick();
            setActiveTab('COEFFICIENTS');
          }}
          className={`px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-xs font-semibold border cursor-pointer whitespace-nowrap ${
            activeTab === 'COEFFICIENTS'
              ? 'bg-sky-600 border-sky-500 text-white shadow-sm'
              : 'pxf-card text-sky-700 dark:text-sky-300 border-sky-500/40 hover:border-sky-500'
          }`}
        >
          Koefisien Liga
        </button>
      </div>

      {/* Koefisien Liga View (Moved from RankingsView) */}
      {activeTab === 'COEFFICIENTS' ? (
        <div
          data-testid="league-coefficient-rankings"
          className="pxf-card rounded-xl border overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-[var(--pxf-border)] space-y-0.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[var(--pxf-text)] text-sm">
                Koefisien Liga ({career.seasonLabel})
              </span>
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                {leagueRankings.length} Liga
              </span>
            </div>
            <p className="text-[11px] text-[var(--pxf-text-muted)]">
              Peringkat lebih tinggi menambah slot turnamen antarklub | Statistik pemain turut mempengaruhi koefisien.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="pxf-card-alt text-[var(--pxf-text-muted)] border-b border-[var(--pxf-border)]">
                <tr>
                  <th className="px-2 sm:px-3 py-2">#</th>
                  <th className="px-2 sm:px-3 py-2">Liga &amp; Negara</th>
                  <th className="hidden md:table-cell px-3 py-2">Konfederasi</th>
                  <th className="px-2 sm:px-3 py-2 text-right">Koef 5T</th>
                  <th className="px-2 sm:px-3 py-2">Slot Piala</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pxf-border)] font-mono-num">
                {leagueRankings.map((lr, idx) => {
                  const isUserLeague = lr.leagueKey === career.userLeagueKey;
                  const lData = career.leagues[lr.leagueKey];
                  return (
                    <tr
                      key={lr.leagueKey}
                      className={`hover:bg-emerald-500/5 ${isUserLeague ? 'bg-emerald-500/15' : ''}`}
                    >
                      <td className="px-2 sm:px-3 py-2 font-bold text-amber-700 dark:text-amber-400">{idx + 1}</td>
                      <td className="px-2 sm:px-3 py-2 font-sans">
                        <div className="flex items-center gap-1.5 sm:gap-2">
                          <FlagIcon country={lData.country} size={16} />
                          <div>
                            <p
                              className={`font-semibold text-[11px] sm:text-xs ${
                                isUserLeague ? 'text-emerald-700 dark:text-emerald-400' : 'text-[var(--pxf-text)]'
                              }`}
                            >
                              {lr.leagueName}
                            </p>
                            <p className="text-[10px] text-[var(--pxf-text-muted)]">
                              {extractCountryName(lData.country)}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="hidden md:table-cell px-3 py-2 text-[var(--pxf-text)]">{lr.continent}</td>
                      <td className="px-2 sm:px-3 py-2 text-right font-bold text-sky-700 dark:text-sky-400 text-[11px] sm:text-xs">
                        {lr.assocCoeff5Y.toFixed(3)}
                      </td>
                      <td className="px-2 sm:px-3 py-2 font-sans">
                        {lr.continent === 'EROPA' ? (
                          <div className="flex flex-wrap gap-1.5 text-[11px]">
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 font-semibold">
                              UCL: {lr.primaryDirect}{lr.primaryPlayoff > 0 ? ` + ${lr.primaryPlayoff} PO` : ''}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/35 text-sky-700 dark:text-sky-300 font-semibold">
                              UEL: {lr.secondaryDirect}{lr.secondaryPlayoff > 0 ? ` + ${lr.secondaryPlayoff} PO` : ''}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-violet-500/15 border border-violet-500/35 text-violet-700 dark:text-violet-300 font-semibold">
                              UECL: {lr.tertiaryDirect > 0 ? `${lr.tertiaryDirect} + ` : ''}{lr.tertiaryPlayoff} PO
                            </span>
                          </div>
                        ) : lr.continent === 'ASIA' ? (
                          <div className="flex flex-wrap gap-1.5 text-[11px]">
                            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 font-semibold">
                              {lr.primaryCupName}: {lr.primaryDirect}{lr.primaryPlayoff > 0 ? ` + ${lr.primaryPlayoff} PO` : ''}
                            </span>
                            <span className="pxf-card-alt px-2 py-0.5 rounded border text-[var(--pxf-text)] font-semibold">
                              ACL Two: {lr.secondaryDirect}{lr.secondaryPlayoff > 0 ? ` + ${lr.secondaryPlayoff} PO` : ''}
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5 text-[11px]">
                            <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 font-semibold">
                              {lr.primaryCupName}: {lr.primaryDirect}{lr.primaryPlayoff > 0 ? ` + ${lr.primaryPlayoff} PO` : ''}
                            </span>
                            <span className="pxf-card-alt px-2 py-0.5 rounded border text-[var(--pxf-text)] font-semibold">
                              {lr.leagueKey === 'brazil' ? 'Sudamericana' : 'Leagues Cup'}: {lr.secondaryDirect}
                            </span>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="pxf-card rounded-xl border p-3.5 sm:p-5 space-y-4">
          {/* Competition Header + Sub-Section Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--pxf-border)] pb-3">
            <div>
              <h3 className="font-display text-lg sm:text-xl font-bold text-[var(--pxf-text)]">{comp.title}</h3>
              <p className="text-xs text-[var(--pxf-text-muted)]">{comp.subtitle}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                {phaseText}
              </span>
              {comp.drawDateISO && (
                <span className="text-[10.5px] font-semibold text-[var(--pxf-text-muted)]">
                  | Undian: {formatDateID(comp.drawDateISO, false)}
                </span>
              )}
              {onWatchDraw && (
                <button
                  type="button"
                  data-testid="comp-watch-draw-btn"
                  onClick={() => onWatchDraw(activeKey)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold cursor-pointer shadow-xs"
                >
                  <Sparkles className="w-3 h-3" />
                  Lihat Undian
                </button>
              )}
            </div>
          </div>

          {/* Sub-section Tabs: Bagan & Klasemen | Hasil Ronde (Slide) | Top Skor */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-lg pxf-card-alt border w-fit text-xs">
            {(
              [
                { id: 'bracket', label: 'Klasemen & Bagan' },
                { id: 'history', label: `Hasil Ronde (${comp.history.length})` },
                { id: 'scorers', label: 'Top Skor' },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSubSection(s.id);
                }}
                className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  subSection === s.id
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {subSection === 'bracket' && (
            <div className="space-y-4">
              {activeKey === 'WC' && comp.hosts && comp.hosts.length > 0 && (
                <div className="rounded-lg bg-amber-500/10 border border-amber-500/40 p-3 text-xs space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-amber-700 dark:text-amber-300">Tuan Rumah:</span>
                    {comp.hosts.map((h) => (
                      <CountryBadge key={h} nationality={h} size={14} className="text-[var(--pxf-text)] font-semibold" />
                    ))}
                  </div>
                  {comp.centenaryHosts && comp.centenaryHosts.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-[var(--pxf-text)]">
                      <span className="text-sky-700 dark:text-sky-300 font-semibold">Laga 100 Tahun (2030):</span>
                      {comp.centenaryHosts.map((h) => (
                        <CountryBadge key={h} nationality={h} size={13} />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {comp.champion && (
                <div className="p-5 rounded-xl bg-emerald-500/15 border border-emerald-500/45 text-center space-y-2">
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300 uppercase tracking-wider font-semibold">
                    Juara Turnamen
                  </p>
                  <div className="font-display text-2xl sm:text-3xl font-extrabold text-[var(--pxf-text)] flex justify-center">
                    {renderParticipant(comp.champion)}
                  </div>
                </div>
              )}

              {comp.phase === 'LEAGUE_PHASE' && comp.table && comp.table.length > 0 && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--pxf-text-muted)]">
                    <span className="font-semibold text-[var(--pxf-text)]">Klasemen (36 Klub)</span>
                    <span className="inline-flex flex-wrap items-center gap-2.5 text-[11px]">
                      <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />1–8 Lolos</span>
                      <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" />9–24 Play-off</span>
                      <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500" />25–36 Gugur</span>
                    </span>
                  </div>
                  <div className="overflow-x-auto max-h-96 rounded-lg border border-[var(--pxf-border)]">
                    <table className="w-full text-left text-[11px] sm:text-xs">
                      <thead className="pxf-card-alt text-[var(--pxf-text-muted)] sticky top-0 border-b border-[var(--pxf-border)]">
                        <tr>
                          <th className="px-2 sm:px-3 py-2">#</th>
                          <th className="px-2 sm:px-3 py-2">Klub</th>
                          <th className="px-2 sm:px-3 py-2 text-center">M</th>
                          <th className="hidden sm:table-cell px-3 py-2 text-center">M-S-K</th>
                          <th className="px-2 sm:px-3 py-2 text-center">SG</th>
                          <th className="px-2 sm:px-3 py-2 text-right">Poin</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--pxf-border)] font-mono-num">
                        {comp.table.map((row, idx) => {
                          const pos = idx + 1;
                          const isMe = isUserParticipant(row.teamName);
                          const dotCls =
                            pos <= 8 ? 'bg-emerald-500' : pos <= 24 ? 'bg-amber-400' : 'bg-rose-500';
                          return (
                            <tr
                              key={row.teamName}
                              data-user-club={isMe ? 'true' : undefined}
                              className={isMe ? 'bg-emerald-500/18 ring-1 ring-inset ring-emerald-500/55 shadow-xs' : 'hover:bg-emerald-500/5'}
                            >
                              <td className="px-2 sm:px-3 py-1.5 font-bold">
                                <span className="inline-flex items-center gap-1.5">
                                  <span className={`w-2 h-2 rounded-full shrink-0 ${dotCls}`} />
                                  <span>{pos}</span>
                                </span>
                              </td>
                              <td className="px-2 sm:px-3 py-1.5 font-sans text-[var(--pxf-text)] font-semibold truncate max-w-[160px] sm:max-w-none">
                                <span className="inline-flex items-center gap-1.5">
                                  <span className={isMe ? 'font-extrabold text-emerald-700 dark:text-emerald-300' : ''}>
                                    {row.teamName}
                                  </span>
                                  {isMe && renderUserBadge()}
                                </span>
                              </td>
                              <td className="px-2 sm:px-3 py-1.5 text-center text-[var(--pxf-text)]">{row.played}</td>
                              <td className="hidden sm:table-cell px-3 py-1.5 text-center text-[var(--pxf-text-muted)]">
                                {row.won}-{row.drawn}-{row.lost}
                              </td>
                              <td className="px-2 sm:px-3 py-1.5 text-center text-[var(--pxf-text)]">{row.gf - row.ga}</td>
                              <td className="px-2 sm:px-3 py-1.5 text-right font-bold text-[var(--pxf-text)]">{row.pts}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {comp.phase === 'GROUP_STAGE' && groups.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {groups.map(([gName, rows]) => (
                    <div key={gName} className="pxf-card-alt rounded-lg border overflow-hidden text-xs">
                      <div className="px-3 py-2 border-b border-[var(--pxf-border)] font-bold text-emerald-700 dark:text-emerald-300 flex items-center justify-between">
                        <span>{gName}</span>
                        <span className="text-[10px] text-[var(--pxf-text-muted)]">Top 2 Lolos</span>
                      </div>
                      <table className="w-full text-left">
                        <tbody className="divide-y divide-[var(--pxf-border)] font-mono-num">
                          {rows.map((r, idx) => {
                            const isMe = isUserParticipant(r.teamName);
                            return (
                              <tr
                                key={r.teamName}
                                data-user-club={isMe ? 'true' : undefined}
                                className={isMe ? 'bg-emerald-500/20 ring-1 ring-inset ring-emerald-500/60' : idx < 2 ? 'bg-emerald-500/10' : ''}
                              >
                                <td className="px-2.5 py-1.5 font-sans text-[var(--pxf-text)] truncate max-w-[155px]">
                                  <span className="inline-flex items-center gap-1.5">
                                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${idx < 2 ? 'bg-emerald-500' : 'bg-slate-400/50'}`} />
                                    {renderParticipant(r.teamName)}
                                    {r.isHost && (
                                      <span className="text-[9px] px-1 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono-num font-bold">
                                        HOST
                                      </span>
                                    )}
                                  </span>
                                </td>
                                <td className="px-1.5 py-1.5 text-center text-[var(--pxf-text-muted)]">{r.played}</td>
                                <td className="px-1.5 py-1.5 text-center text-[var(--pxf-text)]">{r.gf - r.ga}</td>
                                <td className="px-2.5 py-1.5 text-right font-bold text-emerald-700 dark:text-emerald-400">
                                  {r.pts}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              )}

              {!comp.champion && comp.activePairs && comp.activePairs.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-[var(--pxf-text-muted)] uppercase tracking-wider text-center">
                    {comp.phase === 'LEAGUE_PHASE' ? 'Jadwal Matchday Berikutnya' : 'Bagan Pertandingan Aktif'}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {comp.activePairs.slice(0, 18).map(([home, away], idx) => {
                      const isMeMatch = isUserParticipant(home) || isUserParticipant(away);
                      return (
                        <div
                          key={`${home}-${away}-${idx}`}
                          data-user-match={isMeMatch ? 'true' : undefined}
                          className={`p-3 rounded-lg border flex items-center justify-between gap-3 text-xs ${
                            isMeMatch ? 'bg-emerald-500/15 border-emerald-500/60 ring-1 ring-inset ring-emerald-500/45 shadow-sm' : 'pxf-card-alt'
                          }`}
                        >
                          <span className="font-semibold text-[var(--pxf-text)] truncate flex-1">{renderParticipant(home)}</span>
                          <span className="font-mono-num text-[var(--pxf-text-muted)] font-bold">VS</span>
                          <span className="font-semibold text-[var(--pxf-text)] truncate flex-1 text-right">{renderParticipant(away, true)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SLIDE Round History (Matchday 1 .. Final) with Clickable Scores */}
          {subSection === 'history' && (
            <div className="space-y-3">
              {comp.history.length === 0 ? (
                <div className="p-6 rounded-xl pxf-card-alt border text-center text-xs text-[var(--pxf-text-muted)]">
                  Belum ada hasil ronde yang dimainkan untuk {comp.title}.
                </div>
              ) : (
                <>
                  {/* Round Slide Switcher */}
                  <div className="pxf-card-alt rounded-xl border px-3 py-2 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      aria-label="Ronde sebelumnya"
                      disabled={safeRoundIdx <= 0}
                      onClick={() => {
                        soundEngine.playClick();
                        setRoundSlideIdx((i) => Math.max(0, i - 1));
                      }}
                      className="p-1.5 rounded-lg pxf-card border hover:border-emerald-500/50 disabled:opacity-35 cursor-pointer shrink-0"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    <div className="flex flex-col items-center gap-1 min-w-0">
                      <h4 className="font-display text-sm sm:text-base font-extrabold text-emerald-700 dark:text-emerald-400 uppercase tracking-wide text-center truncate max-w-full">
                        {activeRoundLog?.roundName}
                      </h4>
                      <div className="flex items-center gap-1 overflow-x-auto max-w-full">
                        {comp.history.map((log, idx) => (
                          <button
                            key={`${log.roundName}-${idx}`}
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setRoundSlideIdx(idx);
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                              safeRoundIdx === idx
                                ? 'bg-emerald-600 text-white'
                                : 'bg-[var(--pxf-surface)] border border-[var(--pxf-border)] text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
                            }`}
                          >
                            {log.roundName}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label="Ronde berikutnya"
                      disabled={safeRoundIdx >= comp.history.length - 1}
                      onClick={() => {
                        soundEngine.playClick();
                        setRoundSlideIdx((i) => Math.min(comp.history.length - 1, i + 1));
                      }}
                      className="p-1.5 rounded-lg pxf-card border hover:border-emerald-500/50 disabled:opacity-35 cursor-pointer shrink-0"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-[11px] text-[var(--pxf-text-muted)] text-center">
                    Klik skor pertandingan untuk melihat detail pencetak gol, assist, kartu, dan cedera.
                  </p>

                  {activeRoundLog && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {activeRoundLog.matches.map((m, idx) => {
                        const isMeMatch = isUserParticipant(m.home) || isUserParticipant(m.away);
                        const hasEvents = Boolean(m.events && m.events.length > 0);
                        return (
                          <button
                            key={idx}
                            type="button"
                            data-user-match={isMeMatch ? 'true' : undefined}
                            onClick={() => {
                              soundEngine.playClick();
                              setSelectedMatch({ roundName: activeRoundLog.roundName, match: m });
                            }}
                            className={`px-3 py-2.5 rounded-lg border flex items-center justify-between gap-2 text-xs text-left cursor-pointer transition-colors hover:border-amber-400/70 ${
                              isMeMatch ? 'bg-emerald-500/15 border-emerald-500/55 ring-1 ring-inset ring-emerald-500/40 shadow-xs' : 'pxf-card-alt'
                            }`}
                          >
                            <span
                              className={`truncate flex-1 ${
                                m.winner === m.home ? 'text-emerald-700 dark:text-emerald-300 font-semibold' : 'text-[var(--pxf-text-muted)]'
                              }`}
                            >
                              {renderParticipant(m.home)}
                            </span>
                            <span
                              title={hasEvents ? 'Klik untuk detail laga' : 'Info pertandingan'}
                              className="font-mono-num px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 font-bold shrink-0"
                            >
                              {m.score}
                            </span>
                            <span
                              className={`truncate flex-1 text-right ${
                                m.winner === m.away ? 'text-emerald-700 dark:text-emerald-300 font-semibold' : 'text-[var(--pxf-text-muted)]'
                              }`}
                            >
                              {renderParticipant(m.away, true)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Top Skor Per Competition (4 Categories + Pagination 5/10/20) */}
          {subSection === 'scorers' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {SCORER_CATS.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setScorerCat(cat.id);
                        setScorerPage(1);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        scorerCat === cat.id
                          ? 'bg-emerald-600 border-emerald-500 text-white shadow-xs'
                          : 'pxf-card-alt text-[var(--pxf-text)] hover:border-emerald-500/50'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] text-[var(--pxf-text-muted)]">
                  Statistik berpengaruh pada koefisien &amp; voting penghargaan.
                </span>
              </div>

              {pagedScorers.length === 0 ? (
                <div className="p-6 rounded-xl pxf-card-alt border text-center text-xs text-[var(--pxf-text-muted)]">
                  Belum ada catatan statistik pemain untuk kategori ini di {comp.title}.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-[var(--pxf-border)]">
                  <table className="w-full text-left text-xs">
                    <thead className="pxf-card-alt text-[var(--pxf-text-muted)] border-b border-[var(--pxf-border)]">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        <th className="px-3 py-2">Pemain</th>
                        <th className="px-3 py-2">Klub / Tim</th>
                        <th className="px-2 py-2 text-center">Pos</th>
                        <th className="px-2 py-2 text-center">Main</th>
                        {scorerCat === 'saves' ? (
                          <>
                            <th className="px-3 py-2 text-right">Save</th>
                            <th className="px-3 py-2 text-right">Clean Sheet</th>
                          </>
                        ) : (
                          <>
                            <th className="px-3 py-2 text-right">Gol</th>
                            <th className="px-3 py-2 text-right">Assist</th>
                            {scorerCat === 'total' && <th className="px-3 py-2 text-right">Save</th>}
                          </>
                        )}
                        <th className="px-3 py-2 text-right">Rating</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--pxf-border)] font-mono-num">
                      {pagedScorers.map((entry, idx) => {
                        const avgR = entry.apps > 0 ? entry.ratingSum / entry.apps : 0;
                        return (
                          <tr key={entry.playerId} className="hover:bg-emerald-500/5">
                            <td className="px-3 py-2 text-[var(--pxf-text-muted)] font-bold">
                              {scorerMeta.startIdx + idx + 1}
                            </td>
                            <td className="px-3 py-2 font-sans font-semibold text-[var(--pxf-text)]">
                              <span className="inline-flex items-center gap-1.5">
                                <CountryBadge nationality={entry.nationality} size={13} />
                                <span>{entry.playerName}</span>
                              </span>
                            </td>
                            <td className="px-3 py-2 font-sans text-[var(--pxf-text-muted)] truncate max-w-[160px]">
                              {entry.clubName}
                            </td>
                            <td className="px-2 py-2 text-center font-bold text-sky-700 dark:text-sky-400">
                              {entry.pos}
                            </td>
                            <td className="px-2 py-2 text-center text-[var(--pxf-text)]">{entry.apps}</td>
                            {scorerCat === 'saves' ? (
                              <>
                                <td className="px-3 py-2 text-right font-bold text-emerald-700 dark:text-emerald-400">
                                  {entry.saves}
                                </td>
                                <td className="px-3 py-2 text-right font-bold text-sky-700 dark:text-sky-400">
                                  {entry.cleanSheets}
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="px-3 py-2 text-right font-bold text-emerald-700 dark:text-emerald-400">
                                  {entry.goals}
                                </td>
                                <td className="px-3 py-2 text-right font-bold text-sky-700 dark:text-sky-400">
                                  {entry.assists}
                                </td>
                                {scorerCat === 'total' && (
                                  <td className="px-3 py-2 text-right font-bold text-indigo-700 dark:text-indigo-400">
                                    {entry.saves}
                                  </td>
                                )}
                              </>
                            )}
                            <td className="px-3 py-2 text-right font-bold text-amber-700 dark:text-amber-400">
                              {avgR > 0 ? avgR.toFixed(2) : '—'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <PaginationBar
                page={scorerMeta.safePage}
                pageSize={scorerPageSize}
                totalItems={sortedScorers.length}
                onPageChange={setScorerPage}
                onPageSizeChange={(sz) => {
                  setScorerPageSize(sz);
                  setScorerPage(1);
                }}
              />
            </div>
          )}
        </div>
      )}

      {/* Match Detail Modal (clickable score from competition history) */}
      {selectedMatch && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Detail Hasil Pertandingan"
          onClick={() => setSelectedMatch(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-[var(--pxf-surface-solid)] border border-[var(--pxf-border)] text-[var(--pxf-text)] shadow-2xl overflow-hidden text-xs"
          >
            <div className="pxf-card-alt px-4 py-3 border-b border-[var(--pxf-border)] flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  {comp.title} | {selectedMatch.roundName}
                </p>
                <h4 className="font-display text-base font-bold text-[var(--pxf-text)] truncate">
                  {selectedMatch.match.home} vs {selectedMatch.match.away}
                </h4>
              </div>
              <button
                type="button"
                aria-label="Tutup detail pertandingan"
                onClick={() => setSelectedMatch(null)}
                className="p-1.5 rounded-lg pxf-card border hover:border-emerald-500/50 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3.5 max-h-[70vh] overflow-y-auto">
              <div className="pxf-card-alt rounded-xl border p-3 text-center">
                <div className="flex items-center justify-center gap-4 font-display">
                  <span className="font-bold text-sm truncate max-w-[140px]">
                    {activeKey === 'WC' ? extractCountryName(selectedMatch.match.home) : selectedMatch.match.home}
                  </span>
                  <span className="px-3 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-700 dark:text-amber-300 font-mono-num text-xl font-extrabold">
                    {selectedMatch.match.score}
                  </span>
                  <span className="font-bold text-sm truncate max-w-[140px]">
                    {activeKey === 'WC' ? extractCountryName(selectedMatch.match.away) : selectedMatch.match.away}
                  </span>
                </div>
                {selectedMatch.match.winner && (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold mt-1.5">
                    Pemenang: {selectedMatch.match.winner}
                  </p>
                )}
              </div>

              {selectedMatch.match.events && selectedMatch.match.events.length > 0 ? (
                <div className="space-y-1.5">
                  <h5 className="text-[11px] font-bold uppercase tracking-wider text-[var(--pxf-text-muted)]">
                    Kejadian Pertandingan
                  </h5>
                  {selectedMatch.match.events
                    .slice()
                    .sort((a, b) => a.minute - b.minute)
                    .map((ev, idx) => {
                      const badge =
                        ev.type === 'GOAL'
                          ? { icon: '⚽', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40', label: 'Gol' }
                          : ev.type === 'YELLOW'
                          ? { icon: '🟨', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40', label: 'Kartu Kuning' }
                          : ev.type === 'RED'
                          ? { icon: '🟥', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40', label: 'Kartu Merah' }
                          : ev.type === 'INJURY'
                          ? { icon: '✚', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40', label: 'Cedera' }
                          : ev.type === 'SAVE'
                          ? { icon: '🧤', cls: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/40', label: 'Penyelamatan' }
                          : { icon: '•', cls: 'pxf-card text-[var(--pxf-text-muted)]', label: ev.type };
                      return (
                        <div
                          key={idx}
                          className="pxf-card-alt rounded-lg border px-3 py-2 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-mono-num font-bold text-[var(--pxf-text-muted)] w-8 shrink-0">
                              {ev.minute}&apos;
                            </span>
                            <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold shrink-0 ${badge.cls}`}>
                              {badge.icon} {badge.label}
                            </span>
                            <span className="text-[var(--pxf-text)] truncate">{ev.detail}</span>
                          </div>
                          <span className="text-[10px] font-semibold text-[var(--pxf-text-muted)] shrink-0">
                            {ev.teamSide === 'home' ? 'Kandang' : 'Tandang'}
                          </span>
                        </div>
                      );
                    })}
                </div>
              ) : (
                <div className="p-4 rounded-lg pxf-card-alt border text-center text-[var(--pxf-text-muted)]">
                  Catatan peristiwa rinci belum tersedia untuk pertandingan lama ini.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
