import { extractCountryName } from '../components/FlagIcon';
import {
  CareerState,
  ClubProfile,
  CompetitionBracket,
  CompetitionKey,
  CompetitionTableRow,
  MatchFixture,
  Player,
  StandingRow,
} from '../types/game';
import { resolveUserClubContext } from './staffAndRules';

export interface CompetitionStyleMeta {
  key: string;
  shortLabel: string;
  badgeCls: string;
  cellBgCls: string;
  dotColor: string;
  textColorCls: string;
}

export const COMP_STYLE_META: Record<string, CompetitionStyleMeta> = {
  LEAGUE_HOME: {
    key: 'LEAGUE_HOME',
    shortLabel: 'Liga (K)',
    badgeCls: 'bg-emerald-500/18 text-emerald-800 dark:text-emerald-200 border-emerald-500/45',
    cellBgCls: 'bg-emerald-500/15 border-emerald-500/45',
    dotColor: 'bg-emerald-500',
    textColorCls: 'text-emerald-700 dark:text-emerald-300',
  },
  LEAGUE_AWAY: {
    key: 'LEAGUE_AWAY',
    shortLabel: 'Liga (T)',
    badgeCls: 'bg-sky-500/18 text-sky-800 dark:text-sky-200 border-sky-500/45',
    cellBgCls: 'bg-sky-500/15 border-sky-500/45',
    dotColor: 'bg-sky-500',
    textColorCls: 'text-sky-700 dark:text-sky-300',
  },
  DOMESTIC_CUP: {
    key: 'DOMESTIC_CUP',
    shortLabel: 'Piala',
    badgeCls: 'bg-amber-500/18 text-amber-800 dark:text-amber-200 border-amber-500/50',
    cellBgCls: 'bg-amber-500/18 border-amber-500/50',
    dotColor: 'bg-amber-500',
    textColorCls: 'text-amber-700 dark:text-amber-300',
  },
  UCL: {
    key: 'UCL',
    shortLabel: 'UCL',
    badgeCls: 'bg-indigo-500/22 text-indigo-800 dark:text-indigo-200 border-indigo-500/55',
    cellBgCls: 'bg-indigo-500/18 border-indigo-500/55',
    dotColor: 'bg-indigo-500',
    textColorCls: 'text-indigo-700 dark:text-indigo-300',
  },
  UEL: {
    key: 'UEL',
    shortLabel: 'UEL',
    badgeCls: 'bg-orange-500/20 text-orange-800 dark:text-orange-200 border-orange-500/55',
    cellBgCls: 'bg-orange-500/18 border-orange-500/55',
    dotColor: 'bg-orange-500',
    textColorCls: 'text-orange-700 dark:text-orange-300',
  },
  UECL: {
    key: 'UECL',
    shortLabel: 'UECL',
    badgeCls: 'bg-lime-500/20 text-lime-800 dark:text-lime-200 border-lime-500/55',
    cellBgCls: 'bg-lime-500/18 border-lime-500/55',
    dotColor: 'bg-lime-500',
    textColorCls: 'text-lime-700 dark:text-lime-300',
  },
  ACL: {
    key: 'ACL',
    shortLabel: 'ACL',
    badgeCls: 'bg-fuchsia-500/20 text-fuchsia-800 dark:text-fuchsia-200 border-fuchsia-500/50',
    cellBgCls: 'bg-fuchsia-500/18 border-fuchsia-500/50',
    dotColor: 'bg-fuchsia-500',
    textColorCls: 'text-fuchsia-700 dark:text-fuchsia-300',
  },
  LIBERTADORES: {
    key: 'LIBERTADORES',
    shortLabel: 'LIB',
    badgeCls: 'bg-rose-500/20 text-rose-800 dark:text-rose-200 border-rose-500/50',
    cellBgCls: 'bg-rose-500/18 border-rose-500/50',
    dotColor: 'bg-rose-500',
    textColorCls: 'text-rose-700 dark:text-rose-300',
  },
  CONCACAF: {
    key: 'CONCACAF',
    shortLabel: 'CONCACAF',
    badgeCls: 'bg-teal-500/20 text-teal-800 dark:text-teal-200 border-teal-500/50',
    cellBgCls: 'bg-teal-500/18 border-teal-500/50',
    dotColor: 'bg-teal-500',
    textColorCls: 'text-teal-700 dark:text-teal-300',
  },
  CWC: {
    key: 'CWC',
    shortLabel: 'CWC',
    badgeCls: 'bg-cyan-500/22 text-cyan-800 dark:text-cyan-200 border-cyan-500/55',
    cellBgCls: 'bg-cyan-500/18 border-cyan-500/55',
    dotColor: 'bg-cyan-500',
    textColorCls: 'text-cyan-700 dark:text-cyan-300',
  },
  WC: {
    key: 'WC',
    shortLabel: 'Piala Dunia',
    badgeCls: 'bg-yellow-500/25 text-yellow-900 dark:text-yellow-200 border-yellow-500/60',
    cellBgCls: 'bg-yellow-500/20 border-yellow-500/60',
    dotColor: 'bg-yellow-500',
    textColorCls: 'text-yellow-800 dark:text-yellow-300',
  },
};

export function getCompetitionStyle(compKey: string | undefined, isUserHome: boolean): CompetitionStyleMeta {
  if (compKey && COMP_STYLE_META[compKey]) {
    return COMP_STYLE_META[compKey];
  }
  return isUserHome ? COMP_STYLE_META.LEAGUE_HOME : COMP_STYLE_META.LEAGUE_AWAY;
}

export interface UnifiedCalendarFixture {
  id: string;
  dateISO: string;
  source: 'DOMESTIC' | 'CONTINENTAL';
  competitionKey: string;
  competitionName: string;
  roundLabel: string;
  homeClubId?: string;
  homeClubName: string;
  awayClubId?: string;
  awayClubName: string;
  isUserMatch: boolean;
  isUserHome: boolean;
  opponentName: string;
  played: boolean;
  scoreLabel?: string;
  homeGoals?: number;
  awayGoals?: number;
  isDerby?: boolean;
  rivalryName?: string;
  isNational?: boolean;
  drawPending?: boolean;
  drawDateISO?: string;
  rawFixture?: MatchFixture;
}

/**
 * Checks whether the user's club/nation actually participates in a given external competition
 * AND respects continental boundaries so European clubs don't see ACL/CONCACAF draws and vice versa.
 */
export function isUserInCompetition(
  career: CareerState,
  cKey: string,
  comp: CompetitionBracket | undefined
): boolean {
  if (!comp) return false;
  const { club, league } = resolveUserClubContext(career);
  const clubName = club?.name || '';
  const userNat = (career.manager?.nationality || '').trim().toLowerCase();
  const isWC = cKey === 'WC';

  // Regional filter for non-global club cups
  const continent = league?.continent;
  if (!isWC && cKey !== 'CWC' && continent) {
    const isUefaComp = cKey === 'UCL' || cKey === 'UEL' || cKey === 'UECL';
    if (isUefaComp && continent !== 'EROPA') return false;
    if (cKey === 'ACL' && continent !== 'ASIA') return false;
    if ((cKey === 'LIBERTADORES' || cKey === 'CONCACAF') && continent !== 'AMERIKA') return false;
  }

  const matchesParticipant = (raw: string): boolean => {
    if (isWC) {
      return Boolean(userNat && extractCountryName(raw).toLowerCase() === userNat);
    }
    return isClubNameMatch(raw, clubName);
  };

  if (comp.table?.some((r) => matchesParticipant(r.teamName))) return true;
  if (comp.activePairs?.some(([h, a]) => matchesParticipant(h) || matchesParticipant(a))) return true;
  if (comp.history?.some((log) => log.matches.some((m) => matchesParticipant(m.home) || matchesParticipant(m.away)))) {
    return true;
  }
  return false;
}

/**
 * Official H-15 secrecy rule: external competition opponents must NOT be revealed
 * before the competition's draw announcement date (drawDateISO, 15 days before kick-off).
 */
export function isCompetitionDrawRevealed(
  career: CareerState,
  cKey: string,
  comp: CompetitionBracket | undefined
): boolean {
  if (!comp) return false;
  if (comp.history && comp.history.length > 0) return true;
  if (!comp.drawDateISO) return true;
  const drawId = `${cKey}-${comp.cycleYear}`;
  if ((career.announcedDraws || []).includes(drawId)) return true;
  return career.currentDateISO >= comp.drawDateISO;
}

function addDaysSimple(dateISO: string, days: number): string {
  const [y, m, d] = dateISO.slice(0, 10).split('-').map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return dateISO;
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return Number.isNaN(dt.getTime()) ? dateISO : dt.toISOString().slice(0, 10);
}

export function cleanCompParticipant(raw: string): string {
  return (raw || '').replace(/[\u{1F1E6}-\u{1F1FF}]{2}\s*/gu, '').trim();
}

export function isClubNameMatch(participant: string, clubName: string): boolean {
  if (!participant || !clubName) return false;
  return cleanCompParticipant(participant).toLowerCase() === clubName.trim().toLowerCase();
}

/**
 * Returns the date ISO for a given competition step index.
 */
function getCompDateForStep(comp: CompetitionBracket, stepIdx: number, seasonStartYear: number): string {
  const sched = comp.scheduledDates || [];
  if (stepIdx < sched.length && sched[stepIdx]) {
    return sched[stepIdx];
  }
  const koIdx = Math.max(0, stepIdx - sched.length);
  const lastSched = sched[sched.length - 1] || `${seasonStartYear}-12-15`;
  const koBase =
    comp.key === 'CWC' || comp.key === 'WC'
      ? lastSched
      : lastSched > `${seasonStartYear + 1}-02-01`
      ? lastSched
      : `${seasonStartYear + 1}-02-11`;
  const gapDays = comp.key === 'CWC' || comp.key === 'WC' ? 4 : 18;
  return addDaysSimple(koBase, (koIdx + 1) * gapDays);
}

/**
 * Collects external (continental & world) matches involving the user's club (and optional WC matches for user nationality).
 */
export function getUserExternalCompetitionFixtures(career: CareerState): UnifiedCalendarFixture[] {
  const { club } = resolveUserClubContext(career);
  if (!club) return [];
  const userClubName = club.name;
  const userNat = (career.manager?.nationality || '').trim().toLowerCase();
  const out: UnifiedCalendarFixture[] = [];

  const keys: CompetitionKey[] = ['UCL', 'UEL', 'UECL', 'ACL', 'LIBERTADORES', 'CONCACAF', 'CWC', 'WC'];
  for (const cKey of keys) {
    const comp = career.competitions[cKey];
    if (!comp) continue;
    if (!isUserInCompetition(career, cKey, comp)) continue;
    const isWC = cKey === 'WC';
    const sched = comp.scheduledDates || [];
    const drawRevealed = isCompetitionDrawRevealed(career, cKey, comp);

    // 1. Played matches from history (newest first in comp.history)
    const historyChrono = [...comp.history].reverse();
    historyChrono.forEach((log, idx) => {
      const dateISO = getCompDateForStep(comp, idx, career.seasonStartYear);
      log.matches.forEach((m, mIdx) => {
        const homeClean = cleanCompParticipant(m.home);
        const awayClean = cleanCompParticipant(m.away);
        const involvesUser = isWC
          ? Boolean(userNat && (extractCountryName(m.home).toLowerCase() === userNat || extractCountryName(m.away).toLowerCase() === userNat))
          : isClubNameMatch(m.home, userClubName) || isClubNameMatch(m.away, userClubName);
        if (!involvesUser) return;

        const isHome = isWC
          ? extractCountryName(m.home).toLowerCase() === userNat
          : isClubNameMatch(m.home, userClubName);
        const opp = isHome ? (isWC ? extractCountryName(m.away) : awayClean) : (isWC ? extractCountryName(m.home) : homeClean);
        const scoreParts = (m.score || '').replace(' (Pen.)', '').split(' - ').map(Number);
        const homeGoals = Number.isFinite(scoreParts[0]) ? scoreParts[0] : undefined;
        const awayGoals = Number.isFinite(scoreParts[1]) ? scoreParts[1] : undefined;

        out.push({
          id: `ext-${cKey}-h${idx}-m${mIdx}`,
          dateISO,
          source: 'CONTINENTAL',
          competitionKey: cKey,
          competitionName: comp.title.replace(/\s+\d{4}(\/\d{4})?$/, ''),
          roundLabel: log.roundName,
          homeClubName: isWC ? extractCountryName(m.home) : homeClean,
          awayClubName: isWC ? extractCountryName(m.away) : awayClean,
          isUserMatch: !isWC,
          isUserHome: isHome,
          opponentName: opp,
          played: true,
          scoreLabel: m.score,
          homeGoals,
          awayGoals,
          isNational: isWC,
        });
      });
    });

    // 2. Upcoming active matchday pairs (mask opponents prior to H-15 drawDateISO)
    if (!comp.champion && comp.activePairs && comp.activePairs.length > 0) {
      const nextStepIdx = comp.history.length;
      const nextDateISO = getCompDateForStep(comp, nextStepIdx, career.seasonStartYear);
      const roundLabel =
        comp.phase === 'LEAGUE_PHASE' || comp.phase === 'GROUP_STAGE'
          ? `Matchday ${(comp.leaguePhaseMatchday || 0) + 1}`
          : comp.phase || 'Babak Gugur';

      comp.activePairs.forEach(([home, away], pIdx) => {
        const homeClean = cleanCompParticipant(home);
        const awayClean = cleanCompParticipant(away);
        const involvesUser = isWC
          ? Boolean(userNat && (extractCountryName(home).toLowerCase() === userNat || extractCountryName(away).toLowerCase() === userNat))
          : isClubNameMatch(home, userClubName) || isClubNameMatch(away, userClubName);
        if (!involvesUser) return;

        const isHome = isWC
          ? extractCountryName(home).toLowerCase() === userNat
          : isClubNameMatch(home, userClubName);
        const rawOpp = isHome ? (isWC ? extractCountryName(away) : awayClean) : (isWC ? extractCountryName(home) : homeClean);
        const opp = drawRevealed ? rawOpp : 'Belum Diundi';

        out.push({
          id: `ext-${cKey}-next-${pIdx}`,
          dateISO: nextDateISO,
          source: 'CONTINENTAL',
          competitionKey: cKey,
          competitionName: comp.title.replace(/\s+\d{4}(\/\d{4})?$/, ''),
          roundLabel,
          homeClubName: drawRevealed
            ? isWC ? extractCountryName(home) : homeClean
            : isHome ? (isWC ? career.manager.nationality : userClubName) : 'Belum Diundi',
          awayClubName: drawRevealed
            ? isWC ? extractCountryName(away) : awayClean
            : isHome ? 'Belum Diundi' : (isWC ? career.manager.nationality : userClubName),
          isUserMatch: !isWC,
          isUserHome: isHome,
          opponentName: opp,
          played: false,
          isNational: isWC,
          drawPending: !drawRevealed,
          drawDateISO: comp.drawDateISO,
        });
      });

      // 3. Also project future unplayed league phase / group stage slots if user is in the competition table
      const isUserInTable = isWC
        ? Boolean(userNat && comp.table?.some((r) => extractCountryName(r.teamName).toLowerCase() === userNat))
        : Boolean(comp.table?.some((r) => isClubNameMatch(r.teamName, userClubName)));

      if (isUserInTable && (comp.phase === 'LEAGUE_PHASE' || comp.phase === 'GROUP_STAGE') && comp.table) {
        const currentMd = comp.leaguePhaseMatchday || 0;
        const totalMd = comp.totalLeaguePhaseMatchdays || 3;
        for (let md = currentMd + 2; md <= totalMd; md++) {
          const stepIdx = md - 1;
          const dateISO = sched[stepIdx] || getCompDateForStep(comp, stepIdx, career.seasonStartYear);
          const rawOppName = predictUpcomingOpponent(comp, userClubName, userNat, md, isWC);
          if (!rawOppName) continue;
          const oppName = drawRevealed ? rawOppName : 'Belum Diundi';
          const isHome = md % 2 === 1;
          out.push({
            id: `ext-${cKey}-proj-md${md}`,
            dateISO,
            source: 'CONTINENTAL',
            competitionKey: cKey,
            competitionName: comp.title.replace(/\s+\d{4}(\/\d{4})?$/, ''),
            roundLabel: `Matchday ${md}`,
            homeClubName: isHome ? (isWC ? career.manager.nationality : userClubName) : oppName,
            awayClubName: isHome ? oppName : (isWC ? career.manager.nationality : userClubName),
            isUserMatch: !isWC,
            isUserHome: isHome,
            opponentName: oppName,
            played: false,
            isNational: isWC,
            drawPending: !drawRevealed,
            drawDateISO: comp.drawDateISO,
          });
        }
      }
    }
  }

  return out;
}

function predictUpcomingOpponent(
  comp: CompetitionBracket,
  userClubName: string,
  userNat: string,
  md: number,
  isWC: boolean
): string | null {
  const table = comp.table || [];
  if (table.length < 2) return null;

  if (comp.phase === 'GROUP_STAGE') {
    const myRow = table.find((r) =>
      isWC ? extractCountryName(r.teamName).toLowerCase() === userNat : isClubNameMatch(r.teamName, userClubName)
    );
    if (!myRow) return null;
    const gName = myRow.groupName || 'Grup A';
    const members = table.filter((r) => (r.groupName || 'Grup A') === gName);
    const myIdx = members.findIndex((r) => r.teamName === myRow.teamName);
    const others = members.filter((_, idx) => idx !== myIdx);
    if (others.length === 0) return null;
    const opp = others[(md - 1) % others.length];
    return isWC ? extractCountryName(opp.teamName) : cleanCompParticipant(opp.teamName);
  }

  // Swiss league phase rotation mirror of simulateCompetitionStep
  const shift = (md * 3) % table.length;
  const ordered = [...table.slice(shift), ...table.slice(0, shift)];
  const idx = ordered.findIndex((r) => isClubNameMatch(r.teamName, userClubName));
  if (idx === -1) return null;
  const pairIdx = idx % 2 === 0 ? idx + 1 : idx - 1;
  const opp = ordered[pairIdx];
  return opp ? cleanCompParticipant(opp.teamName) : null;
}

/**
 * Merges the user's domestic league, domestic cup, and external continental/world fixtures
 * into one unified, chronologically sorted schedule for both Calendar Grid and Club Schedule list.
 */
export function getUnifiedClubFixtures(career: CareerState): UnifiedCalendarFixture[] {
  const { div } = resolveUserClubContext(career);
  const domestic: UnifiedCalendarFixture[] = [];
  if (div) {
    div.fixtures
      .filter((f) => f.homeClubId === career.userClubId || f.awayClubId === career.userClubId)
      .forEach((fx) => {
        const isUserHome = fx.homeClubId === career.userClubId;
        domestic.push({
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
          isUserMatch: true,
          isUserHome,
          opponentName: isUserHome ? fx.awayClubName : fx.homeClubName,
          played: fx.played,
          scoreLabel: fx.played ? `${fx.homeGoals} - ${fx.awayGoals}` : undefined,
          homeGoals: fx.homeGoals,
          awayGoals: fx.awayGoals,
          isDerby: fx.isDerby,
          rivalryName: fx.rivalryName,
          rawFixture: fx,
        });
      });
  }

  const external = getUserExternalCompetitionFixtures(career);
  return [...domestic, ...external].sort(
    (a, b) => a.dateISO.localeCompare(b.dateISO) || a.source.localeCompare(b.source)
  );
}

/**
 * Returns global competition highlights on dates where the user isn't playing,
 * so the user can see European/World tournament dates with colors in the monthly calendar.
 */
export function getGlobalCompetitionEventsByDate(
  career: CareerState
): Map<string, { compKey: CompetitionKey; label: string; sampleMatch?: string }[]> {
  const map = new Map<string, { compKey: CompetitionKey; label: string; sampleMatch?: string }[]>();
  const keys: CompetitionKey[] = ['UCL', 'UEL', 'UECL', 'ACL', 'LIBERTADORES', 'CONCACAF', 'CWC', 'WC'];
  for (const cKey of keys) {
    const comp = career.competitions[cKey];
    if (!comp) continue;
    const sched = comp.scheduledDates || [];
    sched.forEach((d, idx) => {
      const list = map.get(d) || [];
      const pair = comp.activePairs?.[0];
      const sampleMatch =
        idx === comp.history.length && pair
          ? `${cleanCompParticipant(pair[0])} vs ${cleanCompParticipant(pair[1])}`
          : undefined;
      list.push({
        compKey: cKey,
        label: COMP_STYLE_META[cKey]?.shortLabel || cKey,
        sampleMatch,
      });
      map.set(d, list);
    });
  }
  return map;
}

export interface OpponentClubAnalysis {
  club?: ClubProfile;
  leagueName: string;
  divName: string;
  squad: Player[];
  standing?: StandingRow;
  standingRank?: number;
  avgOvr: number;
  topPlayers: Player[];
}

export function findClubAnalysisByName(
  career: CareerState,
  clubName: string,
  clubId?: string
): OpponentClubAnalysis | null {
  const targetLower = clubName.trim().toLowerCase();
  for (const league of Object.values(career.leagues)) {
    for (const div of league.divisions) {
      const found = div.clubs.find(
        (c) => (clubId && c.id === clubId) || c.name.trim().toLowerCase() === targetLower
      );
      if (found) {
        const squad = [...(career.squads[found.id] || [])].sort((a, b) => b.ovr - a.ovr);
        const rankIdx = div.standings.findIndex((s) => s.clubId === found.id);
        const avgOvr =
          squad.length > 0
            ? Math.round(
                squad.slice(0, 11).reduce((acc, p) => acc + p.ovr, 0) / Math.min(11, squad.length)
              )
            : found.baseOvr;
        return {
          club: found,
          leagueName: league.name,
          divName: div.name,
          squad,
          standing: rankIdx >= 0 ? div.standings[rankIdx] : undefined,
          standingRank: rankIdx >= 0 ? rankIdx + 1 : undefined,
          avgOvr,
          topPlayers: squad.slice(0, 11),
        };
      }
    }
  }
  return null;
}

export interface RecentMatchRecord {
  id: string;
  dateISO: string;
  competitionLabel: string;
  opponentName: string;
  isHome: boolean;
  goalsFor: number;
  goalsAgainst: number;
  result: 'W' | 'D' | 'L';
}

/**
 * Gathers the last 5 played matches for a club or national team across ALL competitions
 * (Domestic League, Domestic Cup, UCL, UEL, UECL, ACL, Libertadores, CONCACAF, CWC, WC).
 */
export function getOpponentRecentForm(
  career: CareerState,
  teamName: string,
  isNational = false
): RecentMatchRecord[] {
  const cleanName = isNational ? extractCountryName(teamName) : cleanCompParticipant(teamName);
  const lower = cleanName.trim().toLowerCase();
  const records: RecentMatchRecord[] = [];

  if (!isNational) {
    // 1. Scan domestic league & cup fixtures across all leagues
    for (const league of Object.values(career.leagues)) {
      for (const div of league.divisions) {
        for (const fx of div.fixtures) {
          if (!fx.played) continue;
          const isHome = fx.homeClubName.trim().toLowerCase() === lower;
          const isAway = fx.awayClubName.trim().toLowerCase() === lower;
          if (!isHome && !isAway) continue;
          const hg = fx.homeGoals ?? 0;
          const ag = fx.awayGoals ?? 0;
          const gf = isHome ? hg : ag;
          const ga = isHome ? ag : hg;
          const result: 'W' | 'D' | 'L' = gf > ga ? 'W' : gf < ga ? 'L' : 'D';
          records.push({
            id: fx.id,
            dateISO: fx.dateISO,
            competitionLabel: fx.competitionName || div.name,
            opponentName: isHome ? fx.awayClubName : fx.homeClubName,
            isHome,
            goalsFor: gf,
            goalsAgainst: ga,
            result,
          });
        }
      }
    }
  }

  // 2. Scan continental & world competitions
  for (const [cKey, comp] of Object.entries(career.competitions)) {
    if (!comp) continue;
    const isWC = cKey === 'WC';
    if (isNational !== isWC) continue;
    const historyChrono = [...comp.history].reverse();
    historyChrono.forEach((log, idx) => {
      const dateISO = getCompDateForStep(comp, idx, career.seasonStartYear);
      log.matches.forEach((m, mIdx) => {
        const hName = isWC ? extractCountryName(m.home) : cleanCompParticipant(m.home);
        const aName = isWC ? extractCountryName(m.away) : cleanCompParticipant(m.away);
        const isHome = hName.trim().toLowerCase() === lower;
        const isAway = aName.trim().toLowerCase() === lower;
        if (!isHome && !isAway) return;
        const [hg, ag] = (m.score || '0 - 0')
          .replace(' (Pen.)', '')
          .split(' - ')
          .map((n) => (Number.isFinite(Number(n)) ? Number(n) : 0));
        const gf = isHome ? hg : ag;
        const ga = isHome ? ag : hg;
        const result: 'W' | 'D' | 'L' = gf > ga ? 'W' : gf < ga ? 'L' : 'D';
        records.push({
          id: `comp-${cKey}-${idx}-${mIdx}`,
          dateISO,
          competitionLabel: COMP_STYLE_META[cKey]?.shortLabel || cKey,
          opponentName: isHome ? aName : hName,
          isHome,
          goalsFor: gf,
          goalsAgainst: ga,
          result,
        });
      });
    });
  }

  return records
    .sort((a, b) => b.dateISO.localeCompare(a.dateISO))
    .slice(0, 5);
}

function shuffleWithSeed<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = Math.abs(seed) || 1;
  const nextRand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export type ReshuffleScope =
  | 'ALL'
  | 'LEAGUE'
  | 'DOMESTIC_CUP'
  | 'EUROPEAN'
  | 'WORLD'
  | CompetitionKey;

/**
 * Reshuffles unplayed fixtures and matchups for the chosen scope while preserving all played match results.
 */
export function reshuffleSchedules(
  career: CareerState,
  scope: ReshuffleScope,
  seed = Date.now()
): { career: CareerState; updatedLabel: string } {
  let updatedLeagues = career.leagues;
  let updatedComps = career.competitions;
  const doLeague = scope === 'ALL' || scope === 'LEAGUE';
  const doCup = scope === 'ALL' || scope === 'DOMESTIC_CUP';

  if (doLeague || doCup) {
    const league = career.leagues[career.userLeagueKey];
    const div = league?.divisions[career.userDivIndex];
    if (league && div) {
      const nextFixtures = [...div.fixtures];

      const reshufflePool = (filterFn: (f: MatchFixture) => boolean) => {
        const unplayed = nextFixtures.filter((f) => !f.played && filterFn(f));
        if (unplayed.length < 2) return;
        const dates = unplayed.map((f) => f.dateISO).sort();
        const clubsByRound = new Map<number, MatchFixture[]>();
        unplayed.forEach((f) => {
          const list = clubsByRound.get(f.round) || [];
          list.push(f);
          clubsByRound.set(f.round, list);
        });
        const roundNumbers = Array.from(clubsByRound.keys()).sort((a, b) => a - b);
        const shuffledRounds = shuffleWithSeed(roundNumbers, seed + (doCup ? 31 : 7));

        // Build round remapping: keep every match inside a round together so no club plays twice same day
        const roundDateMap = new Map<number, string>();
        let dIdx = 0;
        roundNumbers.forEach((rn) => {
          const origMatches = clubsByRound.get(rn) || [];
          if (origMatches[0]) {
            roundDateMap.set(rn, origMatches[0].dateISO);
          } else if (dates[dIdx]) {
            roundDateMap.set(rn, dates[dIdx]);
          }
          dIdx += origMatches.length;
        });

        const mappedIds = new Map<string, { round: number; dateISO: string; homeFlip: boolean }>();
        roundNumbers.forEach((origRound, i) => {
          const newRound = shuffledRounds[i];
          const newDate = roundDateMap.get(newRound) || clubsByRound.get(origRound)?.[0]?.dateISO || '';
          const group = clubsByRound.get(origRound) || [];
          const flipSeed = ((seed + i * 19) % 2) === 1;
          group.forEach((fx) => {
            mappedIds.set(fx.id, {
              round: newRound,
              dateISO: newDate,
              homeFlip: flipSeed && Math.abs(hashStr(fx.id) + seed) % 3 === 0,
            });
          });
        });

        for (let i = 0; i < nextFixtures.length; i++) {
          const fx = nextFixtures[i];
          const patch = mappedIds.get(fx.id);
          if (!patch) continue;
          nextFixtures[i] = patch.homeFlip
            ? {
                ...fx,
                round: patch.round,
                dateISO: patch.dateISO,
                homeClubId: fx.awayClubId,
                homeClubName: fx.awayClubName,
                awayClubId: fx.homeClubId,
                awayClubName: fx.homeClubName,
              }
            : {
                ...fx,
                round: patch.round,
                dateISO: patch.dateISO,
              };
        }
      };

      if (doLeague) {
        reshufflePool((f) => (f.competitionKey || 'LEAGUE') === 'LEAGUE');
      }
      if (doCup) {
        // For domestic cup unplayed fixtures, shuffle opponents within each round
        const unplayedCup = nextFixtures.filter((f) => !f.played && f.competitionKey === 'DOMESTIC_CUP');
        const byRound = new Map<number, MatchFixture[]>();
        unplayedCup.forEach((f) => {
          const arr = byRound.get(f.round) || [];
          arr.push(f);
          byRound.set(f.round, arr);
        });
        const replacements = new Map<string, MatchFixture>();
        byRound.forEach((matches, rNum) => {
          const teams = matches.flatMap((m) => [
            { id: m.homeClubId, name: m.homeClubName },
            { id: m.awayClubId, name: m.awayClubName },
          ]);
          const shuffledTeams = shuffleWithSeed(teams, seed + rNum * 43);
          matches.forEach((orig, idx) => {
            const h = shuffledTeams[idx * 2];
            const a = shuffledTeams[idx * 2 + 1];
            if (!h || !a) return;
            replacements.set(orig.id, {
              ...orig,
              homeClubId: h.id,
              homeClubName: h.name,
              awayClubId: a.id,
              awayClubName: a.name,
            });
          });
        });
        for (let i = 0; i < nextFixtures.length; i++) {
          const rep = replacements.get(nextFixtures[i].id);
          if (rep) nextFixtures[i] = rep;
        }
      }

      nextFixtures.sort((a, b) => a.dateISO.localeCompare(b.dateISO) || a.round - b.round);

      updatedLeagues = {
        ...career.leagues,
        [career.userLeagueKey]: {
          ...league,
          divisions: league.divisions.map((d, idx) =>
            idx === career.userDivIndex ? { ...d, fixtures: nextFixtures } : d
          ),
        },
      };
    }
  }

  const targetCompKeys: CompetitionKey[] =
    scope === 'ALL'
      ? ['UCL', 'UEL', 'UECL', 'ACL', 'LIBERTADORES', 'CONCACAF', 'CWC', 'WC']
      : scope === 'EUROPEAN'
      ? ['UCL', 'UEL', 'UECL']
      : scope === 'WORLD'
      ? ['ACL', 'LIBERTADORES', 'CONCACAF', 'CWC', 'WC']
      : (['UCL', 'UEL', 'UECL', 'ACL', 'LIBERTADORES', 'CONCACAF', 'CWC', 'WC'] as string[]).includes(scope)
      ? [scope as CompetitionKey]
      : [];

  if (targetCompKeys.length > 0) {
    updatedComps = { ...career.competitions };
    targetCompKeys.forEach((cKey, idx) => {
      const comp = updatedComps[cKey];
      if (!comp || comp.champion) return;
      const localSeed = seed + idx * 97 + hashStr(cKey);

      if (comp.phase === 'GROUP_STAGE' && comp.table && comp.table.length > 0) {
        const groups = Array.from(new Set(comp.table.map((r) => r.groupName || 'Grup A')));
        const nextTable: CompetitionTableRow[] = [];
        const nextPairs: [string, string][] = [];
        const hasPlayed = comp.table.some((r) => r.played > 0);

        if (!hasPlayed && groups.length > 1) {
          // Completely redraw groups while keeping hosts separated if WC
          if (cKey === 'WC') {
            const shuffledNonHosts = shuffleWithSeed(
              comp.table.filter((r) => !r.isHost),
              localSeed
            );
            const hosts = comp.table.filter((r) => r.isHost);
            const buckets: CompetitionTableRow[][] = groups.map(() => []);
            hosts.forEach((h, hIdx) => {
              buckets[hIdx % buckets.length].push({ ...h, groupName: groups[hIdx % groups.length] });
            });
            let bCursor = 0;
            shuffledNonHosts.forEach((row) => {
              while (buckets[bCursor].length >= 4) bCursor = (bCursor + 1) % buckets.length;
              buckets[bCursor].push({ ...row, groupName: groups[bCursor] });
              bCursor = (bCursor + 1) % buckets.length;
            });
            buckets.forEach((b) => {
              nextTable.push(...b);
              for (let i = 0; i + 1 < b.length; i += 2) {
                nextPairs.push([b[i].teamName, b[i + 1].teamName]);
              }
            });
          } else {
            const shuffledAll = shuffleWithSeed(comp.table, localSeed);
            const size = Math.max(2, Math.floor(shuffledAll.length / groups.length));
            groups.forEach((gName, gIdx) => {
              const slice = shuffledAll.slice(gIdx * size, gIdx === groups.length - 1 ? undefined : (gIdx + 1) * size);
              slice.forEach((r) => nextTable.push({ ...r, groupName: gName }));
              for (let i = 0; i + 1 < slice.length; i += 2) {
                nextPairs.push([slice[i].teamName, slice[i + 1].teamName]);
              }
            });
          }
          updatedComps[cKey] = { ...comp, table: nextTable, activePairs: nextPairs };
        } else {
          // Reshuffle pairings inside each group
          groups.forEach((gName, gIdx) => {
            const members = comp.table!.filter((r) => (r.groupName || 'Grup A') === gName);
            const shuffled = shuffleWithSeed(members, localSeed + gIdx * 13);
            nextTable.push(...shuffled);
            for (let i = 0; i + 1 < shuffled.length; i += 2) {
              nextPairs.push([shuffled[i].teamName, shuffled[i + 1].teamName]);
            }
          });
          updatedComps[cKey] = { ...comp, table: nextTable, activePairs: nextPairs };
        }
      } else if (comp.activePairs && comp.activePairs.length > 0) {
        const allTeams = comp.activePairs.flatMap(([h, a]) => [h, a]);
        const shuffled = shuffleWithSeed(allTeams, localSeed);
        const nextPairs: [string, string][] = [];
        for (let i = 0; i + 1 < shuffled.length; i += 2) {
          nextPairs.push([shuffled[i], shuffled[i + 1]]);
        }
        updatedComps[cKey] = { ...comp, activePairs: nextPairs };
      }
    });
  }

  const labelMap: Record<string, string> = {
    ALL: 'Semua jadwal liga, piala, Eropa & dunia berhasil diacak ulang!',
    LEAGUE: 'Jadwal Liga domestik yang belum dimainkan berhasil diacak ulang!',
    DOMESTIC_CUP: 'Undian Piala Domestik berhasil diacak ulang!',
    EUROPEAN: 'Jadwal UCL, UEL & UECL berhasil diacak ulang!',
    WORLD: 'Undian ACL, Libertadores, CONCACAF, CWC & Piala Dunia berhasil diacak ulang!',
  };

  return {
    career: {
      ...career,
      leagues: updatedLeagues,
      competitions: updatedComps,
    },
    updatedLabel: labelMap[scope] || `Jadwal ${scope} berhasil diacak ulang!`,
  };
}

function hashStr(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}
