import React, { useMemo, useState } from 'react';
import { evaluateAnnualAwards } from '../engine/awardsAndNewspaper';
import { getPaginationMeta, PageSizeOption } from '../engine/pagination';
import { getEffectiveClubCoefficients } from '../engine/playerProgression';
import { compareSortValues, nextSortState, positionSortRank, SortState } from '../engine/tableSort';
import { AwardWinnerSummary, CareerState, ClubProfile, ContinentCode, FifaCountry, KitPattern, Player } from '../types/game';
import { formatMoney } from '../utils/format';
import { CountryBadge, extractCountryName, FlagIcon } from './FlagIcon';
import { ClubCrest } from './PixelArtwork';
import { PlayerDetailModal } from './PlayerDetailModal';
import { CornerSearchButton, PaginationBar, SortableTh } from './TableControls';

interface RankingsViewProps {
  career: CareerState;
  onUpdateNationalNumber?: (nationality: string, playerId: string, newNumber: number) => void;
  onWatchAwardCeremony?: (eventKey: 'BALLON_DOR' | 'FIFA_BEST' | 'LEAGUE_BEST') => void;
  onBack: () => void;
}

type ScorerCategory = 'total' | 'goals' | 'assists' | 'saves';

export const RankingsView: React.FC<RankingsViewProps> = ({
  career,
  onUpdateNationalNumber,
  onWatchAwardCeremony,
  onBack,
}) => {
  const [subView, setSubView] = useState<
    'league' | 'scorers' | 'clubs' | 'fifa' | 'awards'
  >('league');
  const [continent, setContinent] = useState<'ALL' | ContinentCode>('ALL');
  const [leagueKey, setLeagueKey] = useState(career.userLeagueKey);
  const [divIndex, setDivIndex] = useState(career.userDivIndex);
  const [clubSearch, setClubSearch] = useState('');
  const [clubSort, setClubSort] = useState<SortState<'rank' | 'name' | 'league' | 'ovr' | 'trophies' | 'coeff5Y' | 'coeff10Y'>>({ key: null, dir: 'none' });
  const [scorerSort, setScorerSort] = useState<SortState<'name' | 'country' | 'club' | 'apps' | 'goals' | 'assists' | 'saves' | 'rating'>>({ key: null, dir: 'none' });
  const [scorerCategory, setScorerCategory] = useState<ScorerCategory>('total');
  const [scorerPage, setScorerPage] = useState(1);
  const [scorerPageSize, setScorerPageSize] = useState<PageSizeOption>(5);
  const [awardsMode, setAwardsMode] = useState<'current' | 'history'>('current');
  const [inspectedSquadSort, setInspectedSquadSort] = useState<SortState<'pos' | 'name' | 'country' | 'ovr' | 'value' | 'goals' | 'assists' | 'rating'>>({ key: null, dir: 'none' });
  const [fifaSort, setFifaSort] = useState<SortState<'rank' | 'name' | 'confed' | 'ovr' | 'titles' | 'points'>>({ key: null, dir: 'none' });
  const [clubPage, setClubPage] = useState<number>(1);
  const [showAllClubs, setShowAllClubs] = useState<boolean>(false);
  const [inspectedClub, setInspectedClub] = useState<ClubProfile | null>(null);
  const [inspectedCountry, setInspectedCountry] = useState<FifaCountry | null>(null);
  const [detailTarget, setDetailTarget] = useState<{
    player: Player;
    clubName: string;
    clubColor: string;
    secondaryColor?: string;
    kitPattern?: KitPattern;
    clubRep: number;
    context?: 'CLUB' | 'NATIONAL';
  } | null>(null);

  const filteredLeagues = useMemo(() => {
    return Object.values(career.leagues).filter(
      (l) => continent === 'ALL' || l.continent === continent
    );
  }, [career.leagues, continent]);

  const activeLeague = career.leagues[leagueKey] || filteredLeagues[0] || Object.values(career.leagues)[0];
  const activeDiv = activeLeague?.divisions[divIndex] || activeLeague?.divisions[0];

  const topScorersAll = useMemo(() => {
    if (!activeDiv) return [];
    const players = activeDiv.clubs.flatMap((c) =>
      (career.squads[c.id] || []).map((p) => ({
        player: p,
        clubName: c.name,
        clubColor: c.primaryColor,
        clubRep: c.reputation,
        saves: p.statsExtra?.saves || 0,
        cleanSheets: p.statsExtra?.cleanSheets || 0,
        totalScore:
          p.goals * 3 +
          p.assists * 2 +
          (p.statsExtra?.saves || 0) * 0.35 +
          (p.avgRating > 0 ? p.avgRating * 1.6 : 0),
      }))
    );

    const filtered =
      scorerCategory === 'saves'
        ? players.filter((item) => item.player.pos === 'GK')
        : players;

    return [...filtered].sort((a, b) => {
      if (scorerSort.key && scorerSort.dir !== 'none') {
        let cmp = 0;
        switch (scorerSort.key) {
          case 'name':
            cmp = compareSortValues(a.player.name, b.player.name, scorerSort.dir);
            break;
          case 'country':
            cmp = compareSortValues(a.player.nationality, b.player.nationality, scorerSort.dir);
            break;
          case 'club':
            cmp = compareSortValues(a.clubName, b.clubName, scorerSort.dir);
            break;
          case 'apps':
            cmp = compareSortValues(a.player.appearances, b.player.appearances, scorerSort.dir);
            break;
          case 'goals':
            cmp = compareSortValues(a.player.goals, b.player.goals, scorerSort.dir);
            break;
          case 'assists':
            cmp = compareSortValues(a.player.assists, b.player.assists, scorerSort.dir);
            break;
          case 'saves':
            cmp = compareSortValues(a.saves, b.saves, scorerSort.dir);
            break;
          case 'rating':
            cmp = compareSortValues(
              a.player.avgRating > 0 ? a.player.avgRating : null,
              b.player.avgRating > 0 ? b.player.avgRating : null,
              scorerSort.dir
            );
            break;
        }
        if (cmp !== 0) return cmp;
      }

      if (scorerCategory === 'goals') {
        return b.player.goals - a.player.goals || b.player.assists - a.player.assists || b.player.ovr - a.player.ovr;
      }
      if (scorerCategory === 'assists') {
        return b.player.assists - a.player.assists || b.player.goals - a.player.goals || b.player.ovr - a.player.ovr;
      }
      if (scorerCategory === 'saves') {
        return b.saves - a.saves || b.cleanSheets - a.cleanSheets || b.player.ovr - a.player.ovr;
      }
      return b.totalScore - a.totalScore || b.player.goals - a.player.goals || b.player.ovr - a.player.ovr;
    });
  }, [activeDiv, career.squads, scorerSort, scorerCategory]);

  const scorerMeta = getPaginationMeta(topScorersAll.length, scorerPage, scorerPageSize);
  const pagedScorers = topScorersAll.slice(scorerMeta.startIdx, scorerMeta.endIdx);

  const worldClubsAll = useMemo(() => {
    const list = Object.values(career.leagues).flatMap((l) =>
      l.divisions.flatMap((d, dIdx) =>
        d.clubs.map((c) => {
          const { coeff5Y, coeff10Y } = getEffectiveClubCoefficients(c, dIdx);
          return {
            club: c,
            leagueKey: l.key,
            leagueCountry: l.country,
            leagueName: l.name,
            divIndex: dIdx,
            divName: d.name,
            coeff5Y,
            coeff10Y,
          };
        })
      )
    );
    return list
      .sort(
        (a, b) =>
          b.coeff5Y - a.coeff5Y ||
          b.coeff10Y - a.coeff10Y ||
          b.club.baseOvr - a.club.baseOvr
      )
      .map((item, idx) => ({ ...item, globalRank: idx + 1 }));
  }, [career.leagues]);

  const filteredWorldClubs = useMemo(() => {
    const filtered = worldClubsAll.filter((item) => {
      if (clubSearch.trim()) {
        const q = clubSearch.toLowerCase();
        return (
          item.club.name.toLowerCase().includes(q) ||
          item.leagueName.toLowerCase().includes(q) ||
          item.divName.toLowerCase().includes(q)
        );
      }
      return true;
    });
    if (!clubSort.key || clubSort.dir === 'none') return filtered;
    const cKey = clubSort.key;
    const cDir = clubSort.dir;
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (cKey) {
        case 'rank':
          cmp = compareSortValues(a.globalRank, b.globalRank, cDir);
          break;
        case 'name':
          cmp = compareSortValues(a.club.name, b.club.name, cDir);
          break;
        case 'league':
          cmp = compareSortValues(a.leagueName, b.leagueName, cDir);
          break;
        case 'ovr':
          cmp = compareSortValues(a.club.baseOvr, b.club.baseOvr, cDir);
          break;
        case 'trophies':
          cmp = compareSortValues(a.club.trophiesHistory?.length || 0, b.club.trophiesHistory?.length || 0, cDir);
          break;
        case 'coeff5Y':
          cmp = compareSortValues(a.coeff5Y, b.coeff5Y, cDir);
          break;
        case 'coeff10Y':
          cmp = compareSortValues(a.coeff10Y, b.coeff10Y, cDir);
          break;
      }
      return cmp !== 0 ? cmp : a.globalRank - b.globalRank;
    });
  }, [worldClubsAll, clubSearch, clubSort]);

  const displayedFifaRankings = useMemo(() => {
    if (!fifaSort.key || fifaSort.dir === 'none') return career.fifaRankings;
    const fKey = fifaSort.key;
    const fDir = fifaSort.dir;
    return [...career.fifaRankings].sort((a, b) => {
      let cmp = 0;
      switch (fKey) {
        case 'rank':
          cmp = compareSortValues(a.rank, b.rank, fDir);
          break;
        case 'name':
          cmp = compareSortValues(a.name, b.name, fDir);
          break;
        case 'confed':
          cmp = compareSortValues(a.confederation, b.confederation, fDir);
          break;
        case 'ovr':
          cmp = compareSortValues(a.ovr, b.ovr, fDir);
          break;
        case 'titles':
          cmp = compareSortValues(a.worldCupYears?.length || 0, b.worldCupYears?.length || 0, fDir);
          break;
        case 'points':
          cmp = compareSortValues(a.points, b.points, fDir);
          break;
      }
      return cmp !== 0 ? cmp : a.rank - b.rank;
    });
  }, [career.fifaRankings, fifaSort]);

  const CLUB_PAGE_SIZE = 50;
  const totalClubPages = Math.max(1, Math.ceil(filteredWorldClubs.length / CLUB_PAGE_SIZE));
  const safeClubPage = Math.min(clubPage, totalClubPages);
  const displayedWorldClubs = showAllClubs
    ? filteredWorldClubs
    : filteredWorldClubs.slice((safeClubPage - 1) * CLUB_PAGE_SIZE, safeClubPage * CLUB_PAGE_SIZE);

  const currentYear = Number(career.currentDateISO.slice(0, 4)) || career.seasonStartYear;
  const leagueBestTargetYear = career.seasonStartYear + 1;
  const announcedAwards = career.announcedAwards || {
    ballonDorYears: [],
    fifaBestYears: [],
    leagueBestYears: [],
  };
  const isBallonAnnounced = (announcedAwards.ballonDorYears || []).includes(currentYear);
  const isFifaAnnounced = (announcedAwards.fifaBestYears || []).includes(currentYear);
  const isLeagueAnnounced = (announcedAwards.leagueBestYears || []).includes(leagueBestTargetYear);

  const ballonConfirmedRec = isBallonAnnounced
    ? (career.awardsHistory || []).find((r) => r.year === currentYear)
    : undefined;
  const fifaConfirmedRec = isFifaAnnounced
    ? (career.awardsHistory || []).find((r) => r.year === currentYear)
    : undefined;
  const leagueConfirmedRec = isLeagueAnnounced
    ? (career.awardsHistory || []).find(
        (r) => r.year === leagueBestTargetYear || r.seasonLabel === career.seasonLabel
      )
    : undefined;

  const activeAwardBoard = useMemo(() => {
    const projected = evaluateAnnualAwards(career, currentYear).record;
    return {
      isProjected: !ballonConfirmedRec && !fifaConfirmedRec && !leagueConfirmedRec,
      record: projected,
    };
  }, [career, currentYear, ballonConfirmedRec, fifaConfirmedRec, leagueConfirmedRec]);

  const nationalSquadForInspectedCountry = useMemo(() => {
    if (!inspectedCountry) return [];
    const target = extractCountryName(inspectedCountry.name).toLowerCase();
    const clubById = new Map<
      string,
      { name: string; color: string; secondaryColor?: string; kitPattern?: KitPattern; rep: number }
    >();
    Object.values(career.leagues).forEach((l) =>
      l.divisions.forEach((d) =>
        d.clubs.forEach((c) =>
          clubById.set(c.id, {
            name: c.name,
            color: c.primaryColor,
            secondaryColor: c.secondaryColor,
            kitPattern: c.kitPattern,
            rep: c.reputation,
          })
        )
      )
    );

    const matched: {
      player: Player;
      clubName: string;
      clubColor: string;
      secondaryColor?: string;
      kitPattern?: KitPattern;
      clubRep: number;
    }[] = [];
    const seen = new Set<string>();

    const allSquadPlayers = Object.values(career.squads).flat();
    const poolPlayers = [...allSquadPlayers, ...career.transferPool];

    for (const p of poolPlayers) {
      if (extractCountryName(p.nationality).toLowerCase() !== target) continue;
      const key = p.name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const cMeta = clubById.get(p.clubId) || {
        name: p.clubId === 'free-market' ? 'Agen Bebas' : 'Klub Internasional',
        color: '#0ea5e9',
        secondaryColor: '#f8fafc',
        kitPattern: 'solid' as KitPattern,
        rep: 76,
      };
      matched.push({
        player: p,
        clubName: cMeta.name,
        clubColor: cMeta.color,
        secondaryColor: cMeta.secondaryColor,
        kitPattern: cMeta.kitPattern,
        clubRep: cMeta.rep,
      });
    }

    return matched.sort((a, b) => b.player.ovr - a.player.ovr || b.player.marketValueEurM - a.player.marketValueEurM).slice(0, 26);
  }, [inspectedCountry, career.leagues, career.squads, career.transferPool]);

  const nationalTotalMarketValue = useMemo(() => {
    return nationalSquadForInspectedCountry.reduce((s, item) => s + item.player.marketValueEurM, 0);
  }, [nationalSquadForInspectedCountry]);

  const openAwardPlayerDetail = (summary: AwardWinnerSummary) => {
    for (const league of Object.values(career.leagues)) {
      for (const d of league.divisions) {
        for (const c of d.clubs) {
          const sq = career.squads[c.id] || [];
          const found = sq.find((p) => p.id === summary.playerId);
          if (found) {
            setDetailTarget({
              player: found,
              clubName: c.name,
              clubColor: c.primaryColor,
              secondaryColor: c.secondaryColor,
              kitPattern: c.kitPattern,
              clubRep: c.reputation,
              context: 'CLUB',
            });
            return;
          }
        }
      }
    }
  };

  const inspectedSquad = inspectedClub ? career.squads[inspectedClub.id] || [] : [];
  const sortedInspectedSquad = useMemo(() => {
    const dir = inspectedSquadSort.dir;
    const key = inspectedSquadSort.key;
    if (!key || dir === 'none') return inspectedSquad;
    return [...inspectedSquad].sort((a, b) => {
      let cmp = 0;
      switch (key) {
        case 'pos':
          cmp = compareSortValues(positionSortRank(a.pos), positionSortRank(b.pos), dir);
          break;
        case 'name':
          cmp = compareSortValues(a.name, b.name, dir);
          break;
        case 'country':
          cmp = compareSortValues(a.nationality, b.nationality, dir);
          break;
        case 'ovr':
          cmp = compareSortValues(a.ovr, b.ovr, dir);
          break;
        case 'value':
          cmp = compareSortValues(a.marketValueEurM, b.marketValueEurM, dir);
          break;
        case 'goals':
          cmp = compareSortValues(a.goals, b.goals, dir);
          break;
        case 'assists':
          cmp = compareSortValues(a.assists, b.assists, dir);
          break;
        case 'rating':
          cmp = compareSortValues(
            a.avgRating > 0 ? a.avgRating : null,
            b.avgRating > 0 ? b.avgRating : null,
            dir
          );
          break;
      }
      return cmp !== 0 ? cmp : b.ovr - a.ovr || b.marketValueEurM - a.marketValueEurM;
    });
  }, [inspectedSquad, inspectedSquadSort]);
  const inspectedClubMarketValue = useMemo(
    () => inspectedSquad.reduce((s, p) => s + p.marketValueEurM, 0),
    [inspectedSquad]
  );
  const inspectedClubStanding = useMemo(() => {
    if (!inspectedClub) return null;
    for (const l of Object.values(career.leagues)) {
      for (const d of l.divisions) {
        const idx = d.standings.findIndex((s) => s.clubId === inspectedClub.id);
        if (idx !== -1) {
          return {
            pos: idx + 1,
            row: d.standings[idx],
            divName: d.name,
            leagueName: l.name,
            coachName: career.aiClubCoaches?.[inspectedClub.id] || null,
          };
        }
      }
    }
    return null;
  }, [inspectedClub, career.leagues, career.aiClubCoaches]);

  const handleContinent = (c: 'ALL' | ContinentCode) => {
    setContinent(c);
    const matches = Object.values(career.leagues).filter((l) => c === 'ALL' || l.continent === c);
    if (matches.length > 0 && !matches.some((l) => l.key === leagueKey)) {
      setLeagueKey(matches[0].key);
      setDivIndex(0);
    }
  };

  return (
    <div className="space-y-4">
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
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--pxf-text)] leading-tight">
              Peringkat
            </h2>
            <p className="text-xs text-[var(--pxf-text-muted)]">
              Klasemen | Top Skor | Klub | Negara | Penghargaan
            </p>
          </div>
        </div>

        <div className="pxf-card grid grid-cols-3 sm:flex sm:flex-wrap gap-1 p-1 rounded-lg border text-[11px] sm:text-xs w-full lg:w-auto">
          {(
            [
              { id: 'league', label: 'Klasemen' },
              { id: 'scorers', label: 'Top Skor' },
              { id: 'clubs', label: `Klub (${worldClubsAll.length})` },
              { id: 'fifa', label: 'Negara' },
              { id: 'awards', label: 'Penghargaan' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`px-2 sm:px-3 py-1.5 rounded-md font-semibold cursor-pointer whitespace-nowrap truncate ${
                subView === tab.id
                  ? 'bg-emerald-600 text-white'
                  : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {(subView === 'league' || subView === 'scorers') && (
        <div className="pxf-card rounded-xl border p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
          <div className="grid grid-cols-4 sm:flex sm:flex-wrap gap-1 sm:gap-1.5">
            {(['ALL', 'EROPA', 'AMERIKA', 'ASIA'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => handleContinent(c)}
                className={`px-1.5 sm:px-3 py-1.5 rounded-lg text-[10px] sm:text-xs font-semibold cursor-pointer border whitespace-nowrap truncate ${
                  continent === c
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'pxf-card-alt text-[var(--pxf-text)] hover:border-emerald-500/50'
                }`}
              >
                {c === 'ALL' ? (
                  <>
                    <span className="sm:hidden">Semua</span>
                    <span className="hidden sm:inline">Semua Benua</span>
                  </>
                ) : (
                  c
                )}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FlagIcon country={activeLeague.country} size={18} />
            <select
              aria-label="Pilih Liga"
              value={activeLeague.key}
              onChange={(e) => {
                setLeagueKey(e.target.value);
                setDivIndex(0);
              }}
              className="pxf-input px-3 py-2 rounded-lg border text-xs font-semibold"
            >
              {filteredLeagues.map((l) => (
                <option key={l.key} value={l.key}>
                  {extractCountryName(l.country)} — {l.name}
                </option>
              ))}
            </select>

            <div className="pxf-card-alt flex items-center gap-1 p-1 rounded-lg border">
              {activeLeague.divisions.map((d, idx) => (
                <button
                  key={d.name}
                  type="button"
                  onClick={() => setDivIndex(idx)}
                  className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                    divIndex === idx
                      ? 'bg-sky-600 text-white'
                      : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
                  }`}
                >
                  Div {idx + 1}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {subView === 'league' && (
        <div className="pxf-card rounded-xl border overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--pxf-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[var(--pxf-text)] flex items-center gap-2">
              <FlagIcon country={activeLeague.country} size={16} />
              <span>{activeDiv.name} ({activeDiv.clubs.length} Klub)</span>
            </span>
            <span className="inline-flex flex-wrap items-center gap-2.5 text-[11px] text-[var(--pxf-text-muted)]">
              {divIndex === 0 && activeLeague.continent === 'EROPA' ? (
                <>
                  <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />UCL</span>
                  <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-500" />UEL</span>
                  <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-violet-500" />UECL</span>
                  <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500" />Degradasi ({activeLeague.relegCount ?? 3})</span>
                </>
              ) : divIndex === 0 ? (
                <>
                  <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />Lolos Kontinental</span>
                  <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" />Play-off</span>
                  <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500" />Degradasi ({activeLeague.relegCount ?? 3})</span>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />Promosi ({activeLeague.promoCount ?? 2})</span>
                  <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" />Play-off</span>
                  <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500" />Degradasi ({activeLeague.relegCount ?? 2})</span>
                </>
              )}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="pxf-card-alt text-[var(--pxf-text-muted)] border-b border-[var(--pxf-border)]">
                <tr>
                  <th className="px-2 sm:px-3 py-2 w-12">#</th>
                  <th className="px-2 sm:px-3 py-2">Klub</th>
                  <th className="px-1.5 sm:px-3 py-2 text-center">M</th>
                  <th className="hidden md:table-cell px-3 py-2 text-center">M-S-K</th>
                  <th className="hidden md:table-cell px-3 py-2 text-center">GM-GK</th>
                  <th className="px-1.5 sm:px-3 py-2 text-center">SG</th>
                  <th className="px-1.5 sm:px-3 py-2 text-center">Poin</th>
                  <th className="hidden lg:table-cell px-3 py-2 text-center">Performa</th>
                  <th className="px-2 sm:px-3 py-2 text-right">Info</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pxf-border)] font-mono-num">
                {activeDiv && activeLeague && activeDiv.standings.map((row, idx) => {
                  const pos = idx + 1;
                  const club = activeDiv.clubs.find((c) => c.id === row.clubId);
                  if (!club) return null;
                  const gd = row.gf - row.ga;
                  const isUser = row.clubId === career.userClubId;
                  const relegCount = activeLeague.relegCount ?? 3;
                  const promoCount = activeLeague.promoCount ?? 2;
                  let posColor = 'text-[var(--pxf-text)]';
                  let zoneDotCls = '';
                  let zoneLabel = '';
                  if (divIndex === 0 && activeLeague.continent === 'EROPA') {
                    if (pos <= 4) {
                      posColor = 'text-emerald-700 dark:text-emerald-400 font-bold';
                      zoneDotCls = 'bg-emerald-500';
                      zoneLabel = 'Lolos UCL';
                    } else if (pos <= 6) {
                      posColor = 'text-sky-700 dark:text-sky-400 font-bold';
                      zoneDotCls = 'bg-sky-500';
                      zoneLabel = 'Lolos UEL';
                    } else if (pos === 7) {
                      posColor = 'text-violet-700 dark:text-violet-400 font-bold';
                      zoneDotCls = 'bg-violet-500';
                      zoneLabel = 'Lolos UECL';
                    } else if (pos > activeDiv.standings.length - relegCount) {
                      posColor = 'text-rose-700 dark:text-rose-400 font-bold';
                      zoneDotCls = 'bg-rose-500';
                      zoneLabel = 'Zona Degradasi';
                    }
                  } else if (divIndex === 0) {
                    if (pos <= 3) {
                      posColor = 'text-emerald-700 dark:text-emerald-400 font-bold';
                      zoneDotCls = 'bg-emerald-500';
                      zoneLabel = 'Lolos Kontinental';
                    } else if (pos === 4) {
                      posColor = 'text-amber-700 dark:text-amber-400 font-bold';
                      zoneDotCls = 'bg-amber-400';
                      zoneLabel = 'Play-off';
                    } else if (pos > activeDiv.standings.length - relegCount) {
                      posColor = 'text-rose-700 dark:text-rose-400 font-bold';
                      zoneDotCls = 'bg-rose-500';
                      zoneLabel = 'Zona Degradasi';
                    }
                  } else {
                    if (pos <= promoCount) {
                      posColor = 'text-emerald-700 dark:text-emerald-400 font-bold';
                      zoneDotCls = 'bg-emerald-500';
                      zoneLabel = 'Promosi';
                    } else if (pos === promoCount + 1) {
                      posColor = 'text-amber-700 dark:text-amber-400 font-bold';
                      zoneDotCls = 'bg-amber-400';
                      zoneLabel = 'Play-off Promosi';
                    } else if (divIndex < activeLeague.divisions.length - 1 && pos > activeDiv.standings.length - relegCount) {
                      posColor = 'text-rose-700 dark:text-rose-400 font-bold';
                      zoneDotCls = 'bg-rose-500';
                      zoneLabel = 'Zona Degradasi';
                    }
                  }

                  return (
                    <tr
                      key={row.clubId}
                      className={`hover:bg-emerald-500/5 ${isUser ? 'bg-emerald-500/15' : ''}`}
                    >
                      <td className={`px-2 sm:px-3 py-2 ${posColor}`}>
                        <span className="inline-flex items-center gap-1.5" title={zoneLabel || undefined}>
                          <span className={`w-2 h-2 rounded-full shrink-0 ${zoneDotCls || 'bg-transparent'}`} />
                          <span>{pos}</span>
                        </span>
                      </td>
                      <td className="px-2 sm:px-3 py-2 font-sans">
                        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                          <ClubCrest
                            name={club.name}
                            primaryColor={club.primaryColor}
                            secondaryColor={club.secondaryColor}
                            size={20}
                          />
                          <span
                            className={`font-semibold truncate max-w-[115px] sm:max-w-none ${
                              isUser ? 'text-emerald-700 dark:text-emerald-400' : 'text-[var(--pxf-text)]'
                            }`}
                          >
                            {club.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-1.5 sm:px-3 py-2 text-center text-[var(--pxf-text)]">{row.played}</td>
                      <td className="hidden md:table-cell px-3 py-2 text-center text-[var(--pxf-text)]">
                        {row.won}-{row.drawn}-{row.lost}
                      </td>
                      <td className="hidden md:table-cell px-3 py-2 text-center text-[var(--pxf-text-muted)]">
                        {row.gf}-{row.ga}
                      </td>
                      <td
                        className={`px-1.5 sm:px-3 py-2 text-center font-semibold ${
                          gd >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {gd >= 0 ? `+${gd}` : gd}
                      </td>
                      <td className="px-1.5 sm:px-3 py-2 text-center font-bold text-[var(--pxf-text)]">{row.pts}</td>
                      <td className="hidden lg:table-cell px-3 py-2 text-center text-[11px]">
                        {row.form.length > 0 ? (
                          <div className="inline-flex items-center gap-1">
                            {row.form.slice(-5).map((f, fIdx) => (
                              <span
                                key={`${row.clubId}-f-${fIdx}`}
                                className={`w-5 h-5 rounded inline-flex items-center justify-center text-[10px] font-bold border ${
                                  f === 'W'
                                    ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                                    : f === 'D'
                                    ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/40'
                                    : 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/40'
                                }`}
                              >
                                {f}
                              </span>
                            ))}
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-2 sm:px-3 py-2 text-right font-sans">
                        <button
                          type="button"
                          onClick={() => setInspectedClub(club)}
                          className="pxf-card-alt px-2 py-1 rounded border hover:bg-emerald-600 text-[10px] sm:text-[11px] text-[var(--pxf-text)] hover:text-white cursor-pointer font-semibold"
                        >
                          Lihat
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subView === 'scorers' && (
        <div className="pxf-card rounded-xl border overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--pxf-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <span className="font-bold text-[var(--pxf-text)] block">
                Top Skor &amp; Statistik {activeDiv.name}
              </span>
              <span className="text-[10.5px] text-[var(--pxf-text-muted)]">
                Statistik berpengaruh pada koefisien liga &amp; hasil voting penghargaan.
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              {(
                [
                  { id: 'total', label: 'Statistik Total' },
                  { id: 'goals', label: 'Gol Terbanyak' },
                  { id: 'assists', label: 'Assist Terbanyak' },
                  { id: 'saves', label: 'Save Terbanyak (Kiper)' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setScorerCategory(cat.id);
                    setScorerPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg border font-semibold cursor-pointer whitespace-nowrap ${
                    scorerCategory === cat.id
                      ? 'bg-emerald-600 border-emerald-500 text-white'
                      : 'pxf-card-alt text-[var(--pxf-text)] hover:border-emerald-500/50'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="pxf-card-alt text-[var(--pxf-text-muted)] border-b border-[var(--pxf-border)]">
                <tr>
                  <th className="px-3 py-2.5">#</th>
                  <SortableTh label="Pemain" sortKey="name" sortState={scorerSort} onSort={(k) => setScorerSort((prev) => nextSortState(prev, k))} className="px-3 py-2.5" />
                  <SortableTh label="Negara" sortKey="country" sortState={scorerSort} onSort={(k) => setScorerSort((prev) => nextSortState(prev, k))} className="px-3 py-2.5" />
                  <SortableTh label="Klub" sortKey="club" sortState={scorerSort} onSort={(k) => setScorerSort((prev) => nextSortState(prev, k))} className="px-3 py-2.5" />
                  <SortableTh label="Main" sortKey="apps" sortState={scorerSort} onSort={(k) => setScorerSort((prev) => nextSortState(prev, k))} align="center" className="px-3 py-2.5" />
                  {scorerCategory === 'saves' ? (
                    <>
                      <SortableTh label="Save" sortKey="saves" sortState={scorerSort} onSort={(k) => setScorerSort((prev) => nextSortState(prev, k))} align="right" className="px-3 py-2.5" />
                      <th className="px-3 py-2.5 text-right">CS</th>
                    </>
                  ) : (
                    <>
                      <SortableTh label="Gol" sortKey="goals" sortState={scorerSort} onSort={(k) => setScorerSort((prev) => nextSortState(prev, k))} align="right" className="px-3 py-2.5" />
                      <SortableTh label="Assist" sortKey="assists" sortState={scorerSort} onSort={(k) => setScorerSort((prev) => nextSortState(prev, k))} align="right" className="px-3 py-2.5" />
                      {scorerCategory === 'total' && (
                        <SortableTh label="Save" sortKey="saves" sortState={scorerSort} onSort={(k) => setScorerSort((prev) => nextSortState(prev, k))} align="right" className="px-3 py-2.5" />
                      )}
                    </>
                  )}
                  <SortableTh label="Rating" sortKey="rating" sortState={scorerSort} onSort={(k) => setScorerSort((prev) => nextSortState(prev, k))} align="right" className="px-3 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pxf-border)] font-mono-num">
                {pagedScorers.map((item, idx) => (
                  <tr key={item.player.id} className="hover:bg-emerald-500/5">
                    <td className="px-3 py-2.5 text-[var(--pxf-text-muted)]">{scorerMeta.startIdx + idx + 1}</td>
                    <td className="px-3 py-2.5 font-sans">
                      <button
                        type="button"
                        onClick={() =>
                          setDetailTarget({
                            player: item.player,
                            clubName: item.clubName,
                            clubColor: item.clubColor,
                            clubRep: item.clubRep,
                          })
                        }
                        className="font-semibold text-[var(--pxf-text)] hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer text-left"
                      >
                        {item.player.name}
                        <span className="ml-1.5 text-[10px] font-mono-num text-sky-600 dark:text-sky-400">
                          {item.player.role}
                        </span>
                      </button>
                    </td>
                    <td className="px-3 py-2.5 font-sans text-[var(--pxf-text)]">
                      <CountryBadge nationality={item.player.nationality} size={14} />
                    </td>
                    <td className="px-3 py-2.5 font-sans text-[var(--pxf-text)]">{item.clubName}</td>
                    <td className="px-3 py-2.5 text-center text-[var(--pxf-text-muted)]">{item.player.appearances}</td>
                    {scorerCategory === 'saves' ? (
                      <>
                        <td className="px-3 py-2.5 text-right font-bold text-emerald-700 dark:text-emerald-400">{item.saves}</td>
                        <td className="px-3 py-2.5 text-right font-bold text-sky-700 dark:text-sky-400">{item.cleanSheets}</td>
                      </>
                    ) : (
                      <>
                        <td className="px-3 py-2.5 text-right font-bold text-emerald-700 dark:text-emerald-400">{item.player.goals}</td>
                        <td className="px-3 py-2.5 text-right font-bold text-sky-700 dark:text-sky-400">{item.player.assists}</td>
                        {scorerCategory === 'total' && (
                          <td className="px-3 py-2.5 text-right font-bold text-indigo-700 dark:text-indigo-400">{item.saves}</td>
                        )}
                      </>
                    )}
                    <td className="px-3 py-2.5 text-right font-bold text-amber-700 dark:text-amber-400">
                      {item.player.avgRating > 0 ? item.player.avgRating.toFixed(2) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="p-3 border-t border-[var(--pxf-border)]">
            <PaginationBar
              page={scorerMeta.safePage}
              pageSize={scorerPageSize}
              totalItems={topScorersAll.length}
              onPageChange={setScorerPage}
              onPageSizeChange={(sz) => {
                setScorerPageSize(sz);
                setScorerPage(1);
              }}
            />
          </div>
        </div>
      )}

      {subView === 'clubs' && (
        <div className="pxf-card rounded-xl border overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[var(--pxf-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-bold text-[var(--pxf-text)] truncate">
                Klub Dunia ({filteredWorldClubs.length}/{worldClubsAll.length})
              </span>
              <button
                type="button"
                onClick={() => setShowAllClubs((v) => !v)}
                className={`px-2 py-1 rounded-lg font-semibold cursor-pointer border text-[11px] whitespace-nowrap ${
                  showAllClubs
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : 'pxf-card-alt text-[var(--pxf-text)] hover:border-emerald-500/50'
                }`}
              >
                {showAllClubs ? `${CLUB_PAGE_SIZE}/hal` : 'Semua'}
              </button>
            </div>
            <CornerSearchButton
              value={clubSearch}
              onChange={(v) => {
                setClubSearch(v);
                setClubPage(1);
              }}
              placeholder="Klub / liga..."
              ariaLabel="Cari klub atau liga"
            />
          </div>

          <div className="overflow-x-auto max-h-[620px]">
            <table className="w-full text-left text-xs">
              <thead className="pxf-card-alt text-[var(--pxf-text-muted)] sticky top-0 z-10 border-b border-[var(--pxf-border)]">
                <tr>
                  <SortableTh
                    label="#"
                    sortKey="rank"
                    sortState={clubSort}
                    onSort={(k) => setClubSort((prev) => nextSortState(prev, k))}
                    className="px-2 sm:px-3 py-2"
                  />
                  <SortableTh
                    label="Klub"
                    sortKey="name"
                    sortState={clubSort}
                    onSort={(k) => setClubSort((prev) => nextSortState(prev, k))}
                    className="px-2 sm:px-3 py-2"
                  />
                  <SortableTh
                    label="Liga & Divisi"
                    sortKey="league"
                    sortState={clubSort}
                    onSort={(k) => setClubSort((prev) => nextSortState(prev, k))}
                    className="hidden md:table-cell px-3 py-2"
                  />
                  <SortableTh
                    label="OVR"
                    sortKey="ovr"
                    sortState={clubSort}
                    onSort={(k) => setClubSort((prev) => nextSortState(prev, k))}
                    align="center"
                    className="px-1.5 sm:px-3 py-2"
                  />
                  <SortableTh
                    label="Piala"
                    sortKey="trophies"
                    sortState={clubSort}
                    onSort={(k) => setClubSort((prev) => nextSortState(prev, k))}
                    align="center"
                    className="hidden sm:table-cell px-3 py-2"
                  />
                  <SortableTh
                    label="5Y"
                    sortKey="coeff5Y"
                    sortState={clubSort}
                    onSort={(k) => setClubSort((prev) => nextSortState(prev, k))}
                    align="right"
                    className="px-2 sm:px-3 py-2"
                  />
                  <SortableTh
                    label="10Y Koef"
                    sortKey="coeff10Y"
                    sortState={clubSort}
                    onSort={(k) => setClubSort((prev) => nextSortState(prev, k))}
                    align="right"
                    className="hidden md:table-cell px-3 py-2"
                  />
                  <th className="px-2 sm:px-3 py-2 text-right">Info</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pxf-border)] font-mono-num">
                {displayedWorldClubs.map((item) => {
                  const isUser = item.club.id === career.userClubId;
                  return (
                    <tr
                      key={item.club.id}
                      className={`hover:bg-emerald-500/5 ${isUser ? 'bg-emerald-500/15' : ''}`}
                    >
                      <td className="px-2 sm:px-3 py-2 text-[var(--pxf-text-muted)] font-bold">{item.globalRank}</td>
                      <td className="px-2 sm:px-3 py-2 font-sans font-semibold text-[var(--pxf-text)]">
                        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                          <ClubCrest
                            name={item.club.name}
                            primaryColor={item.club.primaryColor}
                            secondaryColor={item.club.secondaryColor}
                            size={20}
                          />
                          <div className="min-w-0">
                            <span className={`block truncate max-w-[125px] sm:max-w-none ${isUser ? 'text-emerald-700 dark:text-emerald-400' : 'text-[var(--pxf-text)]'}`}>
                              {item.club.name}
                            </span>
                            <span className="md:hidden block text-[10px] text-[var(--pxf-text-muted)] truncate">
                              {item.leagueName}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="hidden md:table-cell px-3 py-2 font-sans text-[var(--pxf-text-muted)]">
                        <span className="inline-flex items-center gap-1.5">
                          <FlagIcon country={item.leagueCountry} size={14} />
                          <span>
                            {item.leagueName} (Div {item.divIndex + 1})
                          </span>
                        </span>
                      </td>
                      <td className="px-1.5 sm:px-3 py-2 text-center text-amber-700 dark:text-amber-400 font-bold">
                        {item.club.baseOvr}
                      </td>
                      <td className="hidden sm:table-cell px-3 py-2 text-center text-emerald-700 dark:text-emerald-300 font-semibold">
                        {item.club.trophiesHistory?.length || 0}
                      </td>
                      <td className="px-2 sm:px-3 py-2 text-right text-sky-700 dark:text-sky-400 font-bold">
                        {item.coeff5Y.toFixed(1)}
                      </td>
                      <td className="hidden md:table-cell px-3 py-2 text-right text-[var(--pxf-text)]">
                        {item.coeff10Y.toFixed(1)}
                      </td>
                      <td className="px-2 sm:px-3 py-2 text-right font-sans">
                        <button
                          type="button"
                          onClick={() => setInspectedClub(item.club)}
                          className="pxf-card-alt px-2 py-1 rounded border hover:bg-emerald-600 text-[10px] sm:text-[11px] text-[var(--pxf-text)] hover:text-white cursor-pointer font-semibold"
                        >
                          Lihat
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!showAllClubs && totalClubPages > 1 && (
            <div className="pxf-card-alt px-4 py-2.5 border-t border-[var(--pxf-border)] flex items-center justify-between text-xs">
              <span className="text-[var(--pxf-text-muted)] font-mono-num">
                Halaman {safeClubPage} dari {totalClubPages} (Peringkat {(safeClubPage - 1) * CLUB_PAGE_SIZE + 1}–{Math.min(safeClubPage * CLUB_PAGE_SIZE, filteredWorldClubs.length)})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeClubPage <= 1}
                  onClick={() => setClubPage((p) => Math.max(1, p - 1))}
                  className="pxf-card px-3 py-1 rounded border hover:border-emerald-500/50 disabled:opacity-40 text-[var(--pxf-text)] cursor-pointer font-semibold"
                >
                  ← Prev
                </button>
                <button
                  type="button"
                  disabled={safeClubPage >= totalClubPages}
                  onClick={() => setClubPage((p) => Math.min(totalClubPages, p + 1))}
                  className="pxf-card px-3 py-1 rounded border hover:border-emerald-500/50 disabled:opacity-40 text-[var(--pxf-text)] cursor-pointer font-semibold"
                >
                  Next →
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {subView === 'fifa' && (
        <div className="pxf-card rounded-xl border overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--pxf-border)] flex flex-wrap items-center justify-between gap-1 text-xs">
            <span className="font-bold text-[var(--pxf-text)]">
              Peringkat Negara ({career.fifaRankings.length} Negara)
            </span>
            <span className="text-[11px] text-[var(--pxf-text-muted)]">Klik Lihat untuk skuad negara</span>
          </div>
          <div className="overflow-x-auto max-h-[600px]">
            <table className="w-full text-left text-xs">
              <thead className="pxf-card-alt text-[var(--pxf-text-muted)] sticky top-0 z-10 border-b border-[var(--pxf-border)]">
                <tr>
                  <SortableTh
                    label="#"
                    sortKey="rank"
                    sortState={fifaSort}
                    onSort={(k) => setFifaSort((prev) => nextSortState(prev, k))}
                    className="px-2 sm:px-3 py-2"
                  />
                  <SortableTh
                    label="Negara"
                    sortKey="name"
                    sortState={fifaSort}
                    onSort={(k) => setFifaSort((prev) => nextSortState(prev, k))}
                    className="px-2 sm:px-3 py-2"
                  />
                  <SortableTh
                    label="Konfederasi"
                    sortKey="confed"
                    sortState={fifaSort}
                    onSort={(k) => setFifaSort((prev) => nextSortState(prev, k))}
                    className="hidden md:table-cell px-3 py-2"
                  />
                  <SortableTh
                    label="OVR"
                    sortKey="ovr"
                    sortState={fifaSort}
                    onSort={(k) => setFifaSort((prev) => nextSortState(prev, k))}
                    align="center"
                    className="px-1.5 sm:px-3 py-2"
                  />
                  <SortableTh
                    label="Juara Dunia"
                    sortKey="titles"
                    sortState={fifaSort}
                    onSort={(k) => setFifaSort((prev) => nextSortState(prev, k))}
                    align="center"
                    className="hidden sm:table-cell px-3 py-2"
                  />
                  <SortableTh
                    label="Poin"
                    sortKey="points"
                    sortState={fifaSort}
                    onSort={(k) => setFifaSort((prev) => nextSortState(prev, k))}
                    align="right"
                    className="px-2 sm:px-3 py-2"
                  />
                  <th className="px-2 sm:px-3 py-2 text-right">Info</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pxf-border)] font-mono-num">
                {displayedFifaRankings.map((c) => (
                  <tr key={c.code} className="hover:bg-emerald-500/5">
                    <td className="px-2 sm:px-3 py-2 font-bold text-[var(--pxf-text)]">{c.rank}</td>
                    <td className="px-2 sm:px-3 py-2 font-sans font-semibold text-[var(--pxf-text)]">
                      <CountryBadge nationality={c.name} size={16} />
                    </td>
                    <td className="hidden md:table-cell px-3 py-2 text-[var(--pxf-text-muted)]">{c.confederation}</td>
                    <td className="px-1.5 sm:px-3 py-2 text-center text-amber-700 dark:text-amber-400 font-bold">{c.ovr}</td>
                    <td className="hidden sm:table-cell px-3 py-2 text-center text-amber-700 dark:text-amber-300 font-semibold">
                      {c.worldCupYears && c.worldCupYears.length > 0
                        ? `🏆 ${c.worldCupYears.length}x`
                        : '—'}
                    </td>
                    <td className="px-2 sm:px-3 py-2 text-right text-emerald-700 dark:text-emerald-400 font-bold">
                      {c.points.toFixed(1)}
                    </td>
                    <td className="px-2 sm:px-3 py-2 text-right font-sans">
                      <button
                        type="button"
                        onClick={() => setInspectedCountry(c)}
                        className="pxf-card-alt px-2 py-1 rounded border hover:bg-emerald-600 text-[10px] sm:text-[11px] text-[var(--pxf-text)] hover:text-white cursor-pointer font-semibold"
                      >
                        Lihat
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subView === 'awards' && (
        <div data-testid="awards-best-xi-panel" className="space-y-5">
          <div className="pxf-card rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <div>
                <h3 className="font-bold text-[var(--pxf-text)] text-base">
                  Penghargaan
                </h3>
                <p className="text-[11px] text-[var(--pxf-text-muted)] mt-0.5">
                  Voting terpisah antara Ballon d&apos;Or &amp; FIFA Best dari statistik dan rating tiap kompetisi.
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-lg pxf-card-alt border">
                <button
                  type="button"
                  onClick={() => setAwardsMode('current')}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                    awardsMode === 'current'
                      ? 'bg-emerald-600 text-white'
                      : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
                  }`}
                >
                  Saat Ini
                </button>
                <button
                  type="button"
                  onClick={() => setAwardsMode('history')}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                    awardsMode === 'history'
                      ? 'bg-amber-500 text-slate-950'
                      : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
                  }`}
                >
                  Riwayat ({(career.awardsHistory || []).length})
                </button>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onWatchAwardCeremony && (
                <>
                  <button
                    type="button"
                    data-testid="watch-ballondor-gala-btn"
                    onClick={() => onWatchAwardCeremony('BALLON_DOR')}
                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                  >
                    Gala Ballon d&apos;Or
                  </button>
                  <button
                    type="button"
                    data-testid="watch-fifabest-gala-btn"
                    onClick={() => onWatchAwardCeremony('FIFA_BEST')}
                    className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                  >
                    Gala FIFA Best
                  </button>
                </>
              )}
            </div>
          </div>

          {awardsMode === 'history' ? (
            <div className="pxf-card rounded-xl border p-4 space-y-3 text-xs">
              <h4 className="font-bold text-[var(--pxf-text)] text-sm">
                Riwayat Pemenang Penghargaan (Mulai 2026)
              </h4>
              {(!career.awardsHistory || career.awardsHistory.length === 0) ? (
                <div className="p-6 rounded-xl pxf-card-alt border text-center text-[var(--pxf-text-muted)]">
                  Belum ada riwayat gala selesai. Pemenang mulai tercatat setelah seremoni 2026.
                </div>
              ) : (
                <div className="space-y-3">
                  {career.awardsHistory.map((rec) => {
                    const seasonEndYear =
                      Number(rec.seasonLabel?.split('/')[1]) || rec.year;
                    const bdOk =
                      rec.year < currentYear ||
                      (announcedAwards.ballonDorYears || []).includes(rec.year);
                    const fbOk =
                      rec.year < currentYear ||
                      (announcedAwards.fifaBestYears || []).includes(rec.year);
                    const lgOk =
                      seasonEndYear < currentYear ||
                      (announcedAwards.leagueBestYears || []).includes(seasonEndYear) ||
                      (announcedAwards.leagueBestYears || []).includes(rec.year);
                    const lgWinner =
                      rec.leagueBestPlayer || rec.leagueBestXI[0] || rec.ballonDor;
                    return (
                      <div key={`${rec.year}-${rec.seasonLabel}`} className="pxf-card-alt rounded-xl border p-3.5 space-y-2.5">
                        <div className="flex items-center justify-between border-b border-[var(--pxf-border)] pb-2">
                          <span className="font-display font-bold text-sm text-[var(--pxf-text)]">
                            Tahun {rec.year} | Musim {rec.seasonLabel}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                          <div className="pxf-card rounded-lg border p-2.5">
                            <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                              Ballon d&apos;Or | 27 Oktober {rec.year}
                            </p>
                            {bdOk ? (
                              <>
                                <p className="font-bold text-[var(--pxf-text)] mt-0.5">{rec.ballonDor.playerName}</p>
                                <p className="text-[10.5px] text-[var(--pxf-text-muted)]">
                                  {rec.ballonDor.clubName} | OVR {rec.ballonDor.ovr}
                                </p>
                              </>
                            ) : (
                              <p className="font-bold text-[var(--pxf-text-muted)] mt-0.5">-</p>
                            )}
                          </div>
                          <div className="pxf-card rounded-lg border p-2.5">
                            <p className="text-[10px] font-bold text-sky-600 dark:text-sky-400">
                              FIFA Best | 15 Desember {rec.year}
                            </p>
                            {fbOk ? (
                              <>
                                <p className="font-bold text-[var(--pxf-text)] mt-0.5">{rec.fifaBest.playerName}</p>
                                <p className="text-[10.5px] text-[var(--pxf-text-muted)]">
                                  {rec.fifaBest.clubName} | OVR {rec.fifaBest.ovr}
                                </p>
                              </>
                            ) : (
                              <p className="font-bold text-[var(--pxf-text-muted)] mt-0.5">-</p>
                            )}
                          </div>
                          <div className="pxf-card rounded-lg border p-2.5">
                            <p className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                              Terbaik Liga | 30 Juni {seasonEndYear}
                            </p>
                            {lgOk ? (
                              <>
                                <p className="font-bold text-[var(--pxf-text)] mt-0.5">
                                  {lgWinner.playerName}
                                </p>
                                <p className="text-[10.5px] text-[var(--pxf-text-muted)]">
                                  {lgWinner.clubName} | OVR {lgWinner.ovr}
                                </p>
                              </>
                            ) : (
                              <p className="font-bold text-[var(--pxf-text-muted)] mt-0.5">-</p>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {[
                  {
                    label: "Ballon d'Or",
                    dateLabel: `27 Oktober ${currentYear}`,
                    titleCls: 'text-amber-700 dark:text-amber-300',
                    badgeCls: 'border-amber-500/45 bg-amber-500/10 dark:bg-amber-950/30',
                    announced: Boolean(ballonConfirmedRec),
                    winner: ballonConfirmedRec?.ballonDor,
                    top3: ballonConfirmedRec
                      ? ballonConfirmedRec.ballonDorTop3 && ballonConfirmedRec.ballonDorTop3.length > 0
                        ? ballonConfirmedRec.ballonDorTop3
                        : [ballonConfirmedRec.ballonDor]
                      : [],
                    expInfo: '+100 EXP',
                  },
                  {
                    label: 'FIFA Best',
                    dateLabel: `15 Desember ${currentYear}`,
                    titleCls: 'text-sky-700 dark:text-sky-300',
                    badgeCls: 'border-sky-500/45 bg-sky-500/10 dark:bg-sky-950/30',
                    announced: Boolean(fifaConfirmedRec),
                    winner: fifaConfirmedRec?.fifaBest,
                    top3: fifaConfirmedRec
                      ? fifaConfirmedRec.fifaBestTop3 && fifaConfirmedRec.fifaBestTop3.length > 0
                        ? fifaConfirmedRec.fifaBestTop3
                        : [fifaConfirmedRec.fifaBest]
                      : [],
                    expInfo: '+100 EXP',
                  },
                  {
                    label: `Terbaik ${activeLeague.name}`,
                    dateLabel: `30 Juni ${leagueBestTargetYear}`,
                    titleCls: 'text-emerald-700 dark:text-emerald-300',
                    badgeCls: 'border-emerald-500/45 bg-emerald-500/10 dark:bg-emerald-950/30',
                    announced: Boolean(leagueConfirmedRec),
                    winner: leagueConfirmedRec
                      ? leagueConfirmedRec.leagueBestPlayer ||
                        leagueConfirmedRec.leagueBestXI[0] ||
                        leagueConfirmedRec.ballonDor
                      : undefined,
                    top3: leagueConfirmedRec
                      ? leagueConfirmedRec.leagueBestTop3 && leagueConfirmedRec.leagueBestTop3.length > 0
                        ? leagueConfirmedRec.leagueBestTop3
                        : leagueConfirmedRec.leagueBestXI.slice(0, 3)
                      : [],
                    expInfo: '+10 EXP',
                  },
                ].map((card) => (
                  <div
                    key={card.label}
                    className={`rounded-xl border p-4 space-y-3 flex flex-col justify-between ${card.badgeCls}`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className={`font-extrabold uppercase tracking-wide ${card.titleCls}`}>
                          {card.label}
                        </span>
                        <span className="font-mono-num text-[11px] font-semibold text-[var(--pxf-text-muted)]">
                          {card.dateLabel}
                        </span>
                      </div>
                      {card.announced && card.winner ? (
                        <button
                          type="button"
                          onClick={() => card.winner && openAwardPlayerDetail(card.winner)}
                          className="text-left group cursor-pointer block w-full"
                        >
                          <p className="font-display text-xl font-bold text-[var(--pxf-text)] group-hover:text-emerald-600 dark:group-hover:text-emerald-400 truncate">
                            #1 {card.winner.playerName}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--pxf-text-muted)] mt-1">
                            <CountryBadge nationality={card.winner.nationality} size={14} />
                            <span>| {card.winner.clubName}</span>
                            <span className="font-mono-num font-bold text-amber-700 dark:text-amber-300">
                              | OVR {card.winner.ovr}
                            </span>
                          </div>
                        </button>
                      ) : (
                        <div className="py-0.5">
                          <p className="font-display text-xl font-bold text-[var(--pxf-text-muted)]">
                            -
                          </p>
                          <p className="text-[11px] text-[var(--pxf-text-muted)] mt-0.5">
                            Diumumkan {card.dateLabel}
                          </p>
                        </div>
                      )}

                      {/* Top 3 Podium Ranking (hidden until ceremony announcement) */}
                      <div className="space-y-2 pt-2 border-t border-[var(--pxf-border)] text-xs">
                        <p className="text-[11px] font-bold text-[var(--pxf-text-muted)]">
                          3 Besar Voting
                        </p>
                        {card.announced && card.top3.length > 0
                          ? card.top3.slice(0, 3).map((p, idx) => (
                              <div
                                key={`${card.label}-top-${p.playerId}-${idx}`}
                                className="flex items-center justify-between gap-2"
                              >
                                <button
                                  type="button"
                                  onClick={() => openAwardPlayerDetail(p)}
                                  className="flex items-center gap-2 min-w-0 text-left hover:text-emerald-500 cursor-pointer"
                                >
                                  <span
                                    className={`font-mono-num font-extrabold w-5 shrink-0 ${
                                      idx === 0 ? 'text-amber-500' : idx === 1 ? 'text-slate-400' : 'text-orange-400'
                                    }`}
                                  >
                                    #{idx + 1}
                                  </span>
                                  <span className="truncate font-semibold text-[var(--pxf-text)]">
                                    {p.playerName}
                                  </span>
                                </button>
                                <span className="font-mono-num text-[11px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                                  {p.voteCount
                                    ? `${p.voteCount.toLocaleString('id-ID')} suara`
                                    : '-'}
                                </span>
                              </div>
                            ))
                          : [0, 1, 2].map((idx) => (
                              <div
                                key={`${card.label}-pending-${idx}`}
                                className="flex items-center justify-between gap-2 text-[var(--pxf-text-muted)]"
                              >
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`font-mono-num font-extrabold w-5 shrink-0 ${
                                      idx === 0 ? 'text-amber-500/60' : idx === 1 ? 'text-slate-400/60' : 'text-orange-400/60'
                                    }`}
                                  >
                                    #{idx + 1}
                                  </span>
                                  <span className="font-semibold">-</span>
                                </div>
                                <span className="font-mono-num text-[11px]">-</span>
                              </div>
                            ))}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[var(--pxf-border)] flex items-center justify-between gap-2 text-[11px] font-mono-num">
                      <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                        {card.expInfo}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Separate Nominations Boards (hide vote counts & winner order until ceremony date) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {(() => {
                  const bdSource =
                    ballonConfirmedRec?.ballonDorNominees ||
                    activeAwardBoard.record.ballonDorNominees ||
                    [];
                  if (bdSource.length === 0) return null;
                  const bdList = ballonConfirmedRec
                    ? bdSource
                    : [...bdSource].sort((a, b) => a.playerName.localeCompare(b.playerName));
                  return (
                    <div className="pxf-card rounded-xl border border-amber-500/35 overflow-hidden">
                      <div className="px-4 py-3 border-b border-[var(--pxf-border)] flex items-center justify-between text-xs font-bold text-amber-700 dark:text-amber-300">
                        <span>
                          {ballonConfirmedRec
                            ? "Nominasi & Voting Ballon d'Or"
                            : "Daftar Nominasi Ballon d'Or"}
                        </span>
                        <span className="font-mono-num text-[10.5px] text-[var(--pxf-text-muted)]">
                          27 Oktober {currentYear}
                        </span>
                      </div>
                      <div className="divide-y divide-[var(--pxf-border)] text-xs">
                        {bdList.map((nom, idx) => (
                          <div
                            key={`bd-${nom.playerId}`}
                            className="px-3.5 py-2 flex items-center justify-between gap-2 hover:bg-amber-500/5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono-num font-bold text-amber-700 dark:text-amber-400 w-5 shrink-0">
                                {ballonConfirmedRec ? `#${idx + 1}` : '-'}
                              </span>
                              <span className="font-mono-num text-sky-700 dark:text-sky-400 font-bold w-7 shrink-0">{nom.role}</span>
                              <button
                                type="button"
                                onClick={() => openAwardPlayerDetail(nom)}
                                className="font-semibold text-[var(--pxf-text)] hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer truncate"
                              >
                                {nom.playerName}
                              </button>
                              <span className="hidden sm:inline text-[10.5px] text-[var(--pxf-text-muted)] truncate">| {nom.clubName}</span>
                            </div>
                            <div className="flex items-center gap-2.5 font-mono-num shrink-0 text-[11px]">
                              <span className="text-[var(--pxf-text)]">
                                {nom.pos === 'GK' ? `${nom.cleanSheets || 0} CS` : `${nom.goals}G ${nom.assists}A`}
                              </span>
                              <span className="text-amber-700 dark:text-amber-300 font-bold min-w-[2.5rem] text-right">
                                {ballonConfirmedRec && nom.voteCount
                                  ? `${nom.voteCount.toLocaleString('id-ID')} (${nom.voteSharePct?.toFixed(1) ?? 0}%)`
                                  : '-'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {(() => {
                  const fbSource =
                    fifaConfirmedRec?.fifaBestNominees && fifaConfirmedRec.fifaBestNominees.length > 0
                      ? fifaConfirmedRec.fifaBestNominees
                      : activeAwardBoard.record.fifaBestNominees &&
                        activeAwardBoard.record.fifaBestNominees.length > 0
                      ? activeAwardBoard.record.fifaBestNominees
                      : activeAwardBoard.record.fifaBestTop3 || [];
                  if (fbSource.length === 0) return null;
                  const fifaList = fifaConfirmedRec
                    ? fbSource
                    : [...fbSource].sort((a, b) => a.playerName.localeCompare(b.playerName));
                  return (
                    <div className="pxf-card rounded-xl border border-sky-500/35 overflow-hidden">
                      <div className="px-4 py-3 border-b border-[var(--pxf-border)] flex items-center justify-between text-xs font-bold text-sky-700 dark:text-sky-300">
                        <span>
                          {fifaConfirmedRec
                            ? 'Nominasi & Voting FIFA Best'
                            : 'Daftar Nominasi FIFA Best'}
                        </span>
                        <span className="font-mono-num text-[10.5px] text-[var(--pxf-text-muted)]">
                          15 Desember {currentYear}
                        </span>
                      </div>
                      <div className="divide-y divide-[var(--pxf-border)] text-xs">
                        {fifaList.map((nom, idx) => (
                          <div
                            key={`fb-${nom.playerId}`}
                            className="px-3.5 py-2 flex items-center justify-between gap-2 hover:bg-sky-500/5"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-mono-num font-bold text-sky-700 dark:text-sky-400 w-5 shrink-0">
                                {fifaConfirmedRec ? `#${idx + 1}` : '-'}
                              </span>
                              <span className="font-mono-num text-emerald-700 dark:text-emerald-400 font-bold w-7 shrink-0">{nom.role}</span>
                              <button
                                type="button"
                                onClick={() => openAwardPlayerDetail(nom)}
                                className="font-semibold text-[var(--pxf-text)] hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer truncate"
                              >
                                {nom.playerName}
                              </button>
                              <span className="hidden sm:inline text-[10.5px] text-[var(--pxf-text-muted)] truncate">| {nom.clubName}</span>
                            </div>
                            <div className="flex items-center gap-2.5 font-mono-num shrink-0 text-[11px]">
                              <span className="text-[var(--pxf-text)]">
                                {nom.pos === 'GK' ? `${nom.cleanSheets || 0} CS` : `${nom.goals}G ${nom.assists}A`}
                              </span>
                              <span className="text-sky-700 dark:text-sky-300 font-bold min-w-[2.5rem] text-right">
                                {fifaConfirmedRec && nom.voteCount
                                  ? `${nom.voteCount.toLocaleString('id-ID')} (${nom.voteSharePct?.toFixed(1) ?? 0}%)`
                                  : '-'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </>
          )}

          {awardsMode === 'current' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {[
                {
                  title: 'Best XI Dunia',
                  dateLabel: `15 Desember ${currentYear}`,
                  announced: Boolean(fifaConfirmedRec),
                  list: fifaConfirmedRec?.worldBestXI || [],
                },
                {
                  title: `Best XI ${activeLeague.name}`,
                  dateLabel: `30 Juni ${leagueBestTargetYear}`,
                  announced: Boolean(leagueConfirmedRec),
                  list: leagueConfirmedRec?.leagueBestXI || [],
                },
              ].map((xi) => (
                <div
                  key={xi.title}
                  className="pxf-card rounded-xl border overflow-hidden"
                >
                  <div className="px-4 py-3 border-b border-[var(--pxf-border)] flex items-center justify-between text-xs font-bold text-[var(--pxf-text)]">
                    <span>{xi.title}</span>
                    <span className="font-mono-num text-[10.5px] font-normal text-[var(--pxf-text-muted)]">
                      {xi.dateLabel}
                    </span>
                  </div>
                  {xi.announced && xi.list.length > 0 ? (
                    <div className="divide-y divide-[var(--pxf-border)] text-xs">
                      {xi.list.map((w, idx) => (
                        <div
                          key={`${xi.title}-${w.playerId}-${idx}`}
                          className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-emerald-500/5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono-num text-sky-700 dark:text-sky-400 font-bold w-8">{w.role}</span>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => openAwardPlayerDetail(w)}
                                className="font-semibold text-[var(--pxf-text)] hover:text-emerald-600 dark:hover:text-emerald-400 truncate block cursor-pointer"
                              >
                                {w.playerName}
                              </button>
                              <div className="flex items-center gap-2 text-[11px] text-[var(--pxf-text-muted)]">
                                <CountryBadge nationality={w.nationality} size={12} />
                                <span>{w.clubName}</span>
                              </div>
                            </div>
                          </div>
                          <div className="text-right font-mono-num shrink-0">
                            <span className="text-amber-700 dark:text-amber-400 font-bold block">OVR {w.ovr}</span>
                            <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                              {w.voteCount
                                ? `${w.voteCount.toLocaleString('id-ID')} suara`
                                : formatMoney(w.marketValueEurM, career.currency)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-6 text-center text-xs text-[var(--pxf-text-muted)]">
                      <p className="font-bold text-base">-</p>
                      <p className="mt-1">Diumumkan {xi.dateLabel}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Inspect Club Modal (includes Trophy History & Market Value) */}
      {inspectedClub && (
        <div
          data-testid="inspect-club-modal"
          className="fixed inset-0 z-40 bg-slate-950/88 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-4xl rounded-xl bg-[var(--pxf-surface-solid)] border border-[var(--pxf-border)] text-[var(--pxf-text)] overflow-hidden max-h-[88vh] flex flex-col shadow-2xl">
            <div className="pxf-card-alt px-5 py-4 border-b border-[var(--pxf-border)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <ClubCrest
                  name={inspectedClub.name}
                  primaryColor={inspectedClub.primaryColor}
                  secondaryColor={inspectedClub.secondaryColor}
                  size={38}
                />
                <div>
                  <h3 className="font-bold text-[var(--pxf-text)] text-base">{inspectedClub.name}</h3>
                  <p className="text-xs text-[var(--pxf-text-muted)]">
                    OVR {inspectedClub.baseOvr} | {inspectedClub.facilities.stadiumName} | Total Skuad:{' '}
                    <span className="text-emerald-700 dark:text-emerald-400 font-mono-num font-bold">
                      {formatMoney(inspectedClubMarketValue, career.currency)}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setInspectedClub(null);
                  setInspectedSquadSort({ key: null, dir: 'none' });
                }}
                className="pxf-card px-3 py-1.5 rounded border hover:border-emerald-500/50 text-xs text-[var(--pxf-text)] font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <div className="overflow-y-auto p-4 space-y-4">
              {/* Club Standing & Last-5 Form Strip */}
              {inspectedClubStanding && (
                <div
                  data-testid="club-modal-last5-form"
                  className="pxf-card-alt rounded-lg border p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-bold text-[var(--pxf-text-muted)] uppercase tracking-wider">
                      Posisi Liga &amp; Performa 5 Laga Terakhir
                    </p>
                    <p className="text-[var(--pxf-text)] font-semibold">
                      Peringkat <strong className="text-amber-700 dark:text-amber-300 font-mono-num">#{inspectedClubStanding.pos}</strong> di {inspectedClubStanding.divName} |{' '}
                      <strong className="text-emerald-700 dark:text-emerald-400 font-mono-num">{inspectedClubStanding.row.pts} Poin</strong>{' '}
                      <span className="text-[var(--pxf-text-muted)] font-mono-num">
                        ({inspectedClubStanding.row.won}M-{inspectedClubStanding.row.drawn}S-{inspectedClubStanding.row.lost}K | SG {inspectedClubStanding.row.gf - inspectedClubStanding.row.ga})
                      </span>
                    </p>
                    {inspectedClubStanding.coachName && (
                      <p className="text-[11px] text-sky-700 dark:text-sky-300 font-semibold">
                        Pelatih Kepala: {inspectedClubStanding.coachName}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {inspectedClubStanding.row.form.length > 0 ? (
                      inspectedClubStanding.row.form.slice(-5).map((res, fIdx) => (
                        <span
                          key={`modal-form-${fIdx}`}
                          title={res === 'W' ? 'Menang' : res === 'D' ? 'Seri' : 'Kalah'}
                          className={`w-7 h-7 rounded-md inline-flex items-center justify-center font-mono-num font-bold border ${
                            res === 'W'
                              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border-emerald-500/45'
                              : res === 'D'
                              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/45'
                              : 'bg-rose-500/20 text-rose-700 dark:text-rose-300 border-rose-500/45'
                          }`}
                        >
                          {res}
                        </span>
                      ))
                    ) : (
                      <span className="text-[var(--pxf-text-muted)]">Belum ada laga dimainkan</span>
                    )}
                  </div>
                </div>
              )}

              {/* Club Trophy History */}
              <div className="pxf-card-alt rounded-lg border p-3.5 space-y-2 text-xs">
                <h4 className="font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider text-[11px]">
                  Riwayat Piala &amp; Prestasi Klub
                </h4>
                {inspectedClub.trophiesHistory && inspectedClub.trophiesHistory.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {inspectedClub.trophiesHistory.map((tr, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-1 rounded bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-200 font-semibold"
                      >
                        🏆 {tr.title} ({tr.season})
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[var(--pxf-text-muted)]">Belum ada catatan trofi mayor musim ini.</p>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[var(--pxf-text-muted)] border-b border-[var(--pxf-border)]">
                    <tr>
                      <SortableTh
                        label="# / Pos"
                        sortKey="pos"
                        sortState={inspectedSquadSort}
                        onSort={(k) => setInspectedSquadSort((prev) => nextSortState(prev, k))}
                        className="py-2 pr-2"
                      />
                      <SortableTh
                        label="Pemain"
                        sortKey="name"
                        sortState={inspectedSquadSort}
                        onSort={(k) => setInspectedSquadSort((prev) => nextSortState(prev, k))}
                        className="py-2 pr-2"
                      />
                      <SortableTh
                        label="Negara"
                        sortKey="country"
                        sortState={inspectedSquadSort}
                        onSort={(k) => setInspectedSquadSort((prev) => nextSortState(prev, k))}
                        className="hidden sm:table-cell py-2 pr-2"
                      />
                      <SortableTh
                        label="OVR"
                        sortKey="ovr"
                        sortState={inspectedSquadSort}
                        onSort={(k) => setInspectedSquadSort((prev) => nextSortState(prev, k))}
                        align="center"
                        className="py-2 px-1.5"
                      />
                      <SortableTh
                        label="Market Value"
                        sortKey="value"
                        sortState={inspectedSquadSort}
                        onSort={(k) => setInspectedSquadSort((prev) => nextSortState(prev, k))}
                        align="right"
                        className="py-2 px-2"
                      />
                      <SortableTh
                        label="Gol"
                        sortKey="goals"
                        sortState={inspectedSquadSort}
                        onSort={(k) => setInspectedSquadSort((prev) => nextSortState(prev, k))}
                        align="right"
                        className="py-2 px-1.5"
                      />
                      <SortableTh
                        label="Assist"
                        sortKey="assists"
                        sortState={inspectedSquadSort}
                        onSort={(k) => setInspectedSquadSort((prev) => nextSortState(prev, k))}
                        align="right"
                        className="py-2 px-1.5"
                      />
                      <SortableTh
                        label="Rating"
                        sortKey="rating"
                        sortState={inspectedSquadSort}
                        onSort={(k) => setInspectedSquadSort((prev) => nextSortState(prev, k))}
                        align="right"
                        className="py-2 pl-1.5"
                      />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--pxf-border)] font-mono-num">
                    {sortedInspectedSquad.map((p) => (
                      <tr key={p.id} className="hover:bg-emerald-500/5">
                        <td className="py-2 pr-2 font-bold whitespace-nowrap">
                          <span className="text-amber-700 dark:text-amber-300 mr-1">#{p.shirtNumber ?? '-'}</span>
                          <span className="text-sky-700 dark:text-sky-400">{p.role}</span>
                        </td>
                        <td className="py-2 pr-2 font-sans">
                          <button
                            type="button"
                            onClick={() =>
                              setDetailTarget({
                                player: p,
                                clubName: inspectedClub.name,
                                clubColor: inspectedClub.primaryColor,
                                secondaryColor: inspectedClub.secondaryColor,
                                kitPattern: inspectedClub.kitPattern,
                                clubRep: inspectedClub.reputation,
                                context: 'CLUB',
                              })
                            }
                            className="text-[var(--pxf-text)] hover:text-emerald-600 dark:hover:text-emerald-400 font-semibold cursor-pointer text-left"
                          >
                            {p.name}
                          </button>
                        </td>
                        <td className="hidden sm:table-cell py-2 pr-2 font-sans text-[var(--pxf-text)]">
                          <CountryBadge nationality={p.nationality} size={13} />
                        </td>
                        <td className="py-2 px-1.5 text-center text-amber-700 dark:text-amber-400 font-bold">{p.ovr}</td>
                        <td className="py-2 px-2 text-right text-emerald-700 dark:text-emerald-400 font-bold whitespace-nowrap">
                          {formatMoney(p.marketValueEurM, career.currency)}
                        </td>
                        <td className="py-2 px-1.5 text-right font-bold text-emerald-700 dark:text-emerald-400">
                          {p.goals}
                        </td>
                        <td className="py-2 px-1.5 text-right font-bold text-sky-700 dark:text-sky-400">
                          {p.assists}
                        </td>
                        <td className="py-2 pl-1.5 text-right font-bold text-amber-700 dark:text-amber-400">
                          {p.avgRating > 0 ? p.avgRating.toFixed(2) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Inspect Country Modal (National Squad + Market Value + World Cup Trophies) */}
      {inspectedCountry && (
        <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-3xl rounded-xl bg-[var(--pxf-surface-solid)] border border-[var(--pxf-border)] text-[var(--pxf-text)] overflow-hidden max-h-[88vh] flex flex-col shadow-2xl">
            <div className="pxf-card-alt px-5 py-4 border-b border-[var(--pxf-border)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <FlagIcon country={inspectedCountry.name} size={32} />
                <div>
                  <h3 className="font-bold text-[var(--pxf-text)] text-base">
                    Tim Nasional {inspectedCountry.name} (Peringkat #{inspectedCountry.rank} FIFA)
                  </h3>
                  <p className="text-xs text-[var(--pxf-text-muted)]">
                    {inspectedCountry.confederation} | OVR {inspectedCountry.ovr} | Total Market Value Skuad:{' '}
                    <span className="text-emerald-700 dark:text-emerald-400 font-mono-num font-bold">
                      {formatMoney(nationalTotalMarketValue, career.currency)}
                    </span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedCountry(null)}
                className="pxf-card px-3 py-1.5 rounded border hover:border-emerald-500/50 text-xs text-[var(--pxf-text)] font-semibold cursor-pointer"
              >
                Tutup
              </button>
            </div>

            <div className="overflow-y-auto p-4 space-y-4">
              {/* Country Trophy History */}
              <div className="pxf-card-alt rounded-lg border p-3.5 space-y-2 text-xs">
                <h4 className="font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider text-[11px]">
                  Riwayat Piala Dunia &amp; Prestasi Negara
                </h4>
                {inspectedCountry.trophiesHistory && inspectedCountry.trophiesHistory.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {inspectedCountry.trophiesHistory.map((tr, idx) => (
                      <span
                        key={idx}
                        className="px-2 py-1 rounded bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-200 font-semibold"
                      >
                        🏆 {tr.title} ({tr.year})
                      </span>
                    ))}
                  </div>
                ) : inspectedCountry.worldCupYears && inspectedCountry.worldCupYears.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {inspectedCountry.worldCupYears.map((yr) => (
                      <span
                        key={yr}
                        className="px-2 py-1 rounded bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-200 font-semibold"
                      >
                        🏆 Juara Piala Dunia FIFA {yr}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[var(--pxf-text-muted)]">Belum memiliki gelar juara Piala Dunia.</p>
                )}
              </div>

              <div className="rounded-lg bg-indigo-500/10 border border-indigo-500/35 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-indigo-700 dark:text-indigo-200 font-semibold">
                  Nomor Punggung Tim Nasional (Khusus Coach Timnas — terpisah dari nomor klub)
                </span>
                <span className="text-[11px] text-[var(--pxf-text-muted)]">
                  Ubah nomor langsung pada baris pemain atau lewat rincian pemain.
                </span>
              </div>

              {nationalSquadForInspectedCountry.length === 0 ? (
                <p className="text-xs text-[var(--pxf-text-muted)] py-4 text-center">
                  Belum ada pemain berkewarganegaraan {inspectedCountry.name} yang terdaftar di liga aktif.
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="text-[var(--pxf-text-muted)] border-b border-[var(--pxf-border)]">
                    <tr>
                      <th className="py-2"># Timnas / Pos</th>
                      <th className="py-2">Pemain</th>
                      <th className="py-2">Klub Asal</th>
                      <th className="py-2 text-center">OVR</th>
                      <th className="py-2 text-right">Market Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--pxf-border)] font-mono-num">
                    {nationalSquadForInspectedCountry.map((item) => (
                      <tr key={item.player.id} className="hover:bg-emerald-500/5">
                        <td className="py-2 font-bold">
                          <div className="inline-flex items-center gap-1.5">
                            {onUpdateNationalNumber ? (
                              <input
                                type="number"
                                min={1}
                                max={99}
                                aria-label={`Nomor Timnas ${item.player.name}`}
                                value={item.player.nationalShirtNumber ?? 20}
                                onChange={(e) => {
                                  const val = Number(e.target.value);
                                  onUpdateNationalNumber(
                                    inspectedCountry.name,
                                    item.player.id,
                                    Number.isFinite(val) && val >= 1 ? val : 20
                                  );
                                }}
                                className="pxf-input w-11 px-1 py-0.5 rounded border border-indigo-500/40 text-indigo-700 dark:text-indigo-300 text-center"
                              />
                            ) : (
                              <span className="text-indigo-700 dark:text-indigo-300">
                                #{item.player.nationalShirtNumber ?? '-'}
                              </span>
                            )}
                            <span className="text-sky-700 dark:text-sky-400">{item.player.role}</span>
                          </div>
                        </td>
                        <td className="py-2 font-sans">
                          <button
                            type="button"
                            onClick={() =>
                              setDetailTarget({
                                player: item.player,
                                clubName: item.clubName,
                                clubColor: item.clubColor,
                                secondaryColor: item.secondaryColor,
                                kitPattern: item.kitPattern,
                                clubRep: item.clubRep,
                                context: 'NATIONAL',
                              })
                            }
                            className="text-[var(--pxf-text)] hover:text-emerald-600 dark:hover:text-emerald-400 font-semibold cursor-pointer text-left"
                          >
                            {item.player.name}
                          </button>
                        </td>
                        <td className="py-2 font-sans text-[var(--pxf-text)]">{item.clubName}</td>
                        <td className="py-2 text-center text-amber-700 dark:text-amber-400 font-bold">
                          {item.player.ovr}
                        </td>
                        <td className="py-2 text-right text-emerald-700 dark:text-emerald-400 font-bold">
                          {formatMoney(item.player.marketValueEurM, career.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      {detailTarget && (
        <PlayerDetailModal
          player={detailTarget.player}
          clubName={detailTarget.clubName}
          clubColor={detailTarget.clubColor}
          secondaryColor={detailTarget.secondaryColor}
          kitPattern={detailTarget.kitPattern}
          clubReputation={detailTarget.clubRep}
          currency={career.currency}
          trainingFocus="Seimbang"
          currentYear={currentYear}
          context={detailTarget.context || 'CLUB'}
          onUpdateNationalNumber={
            inspectedCountry && onUpdateNationalNumber
              ? (pid, num) => onUpdateNationalNumber(inspectedCountry.name, pid, num)
              : undefined
          }
          onClose={() => setDetailTarget(null)}
        />
      )}
    </div>
  );
};
