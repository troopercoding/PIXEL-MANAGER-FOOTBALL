import {
  canCoachClubWithConfedLicense,
  CONFEDERATION_LICENSES,
  continentToConfederation,
  getDefaultRuleConfigForLeague,
  getDerbyInfo,
  getNextLicenseMeta,
  INITIAL_COACHING_STAFF_CATALOG,
  STAFF_ROLE_LABELS,
  STAFF_ROLE_PROFILES,
  subTierToBaseLicense,
} from '../data/coachingAndRivalries';
import type {
  CareerState,
  ClubProfile,
  ClubPolicy,
  CoachingStaffMember,
  ConfederationCode,
  LeagueData,
  LeagueDivisionData,
  LeagueRuleConfig,
  NewsItem,
  Player,
  StaffNegotiationOffer,
  StaffRole,
  StaffTargetDifficulty,
} from '../types/game';
import { createInitialAttributeExp, detectAnomalyWonderkid } from './expAndMarket';

export interface ResolvedUserClubContext {
  leagueKey: string;
  league: LeagueData | undefined;
  divIndex: number;
  div: LeagueDivisionData | undefined;
  club: ClubProfile | undefined;
  squad: Player[];
}

export function resolveUserClubContext(career: CareerState): ResolvedUserClubContext {
  const leagues = career.leagues || {};
  let leagueKey = career.userLeagueKey;
  let league = leagues[leagueKey];
  if (!league || !Array.isArray(league.divisions) || league.divisions.length === 0) {
    const fallbackEntry = Object.entries(leagues).find(
      ([, l]) => Array.isArray(l?.divisions) && l.divisions.some((d) => Array.isArray(d?.clubs) && d.clubs.length > 0)
    );
    if (fallbackEntry) {
      leagueKey = fallbackEntry[0];
      league = fallbackEntry[1];
    }
  }

  let divIndex =
    typeof career.userDivIndex === 'number' && Number.isFinite(career.userDivIndex)
      ? Math.max(0, Math.floor(career.userDivIndex))
      : 0;
  let div = league?.divisions?.[divIndex];
  if (!div || !Array.isArray(div.clubs) || div.clubs.length === 0) {
    const validDivIdx = league?.divisions?.findIndex((d) => Array.isArray(d?.clubs) && d.clubs.length > 0) ?? -1;
    if (validDivIdx >= 0 && league) {
      divIndex = validDivIdx;
      div = league.divisions[validDivIdx];
    } else {
      div = league?.divisions?.[0];
      divIndex = 0;
    }
  }

  let club = div?.clubs?.find((c) => c.id === career.userClubId);
  if (!club && div?.clubs?.length) {
    club = div.clubs[0];
  }

  const squad = club ? career.squads?.[club.id] || [] : [];
  return { leagueKey, league, divIndex, div, club, squad };
}

function addDaysISO(dateISO: string, days: number): string {
  const d = new Date(`${dateISO}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function getMaxSpecialistSlots(trainingLevel: number): number {
  const lvl = Math.max(1, Math.min(5, trainingLevel || 1));
  // 1 Head Coach always allowed; Specialists scale from 2 (Lv1) up to 8 (Lv5)
  const map: Record<number, number> = { 1: 2, 2: 3, 3: 5, 4: 6, 5: 8 };
  return map[lvl] ?? 2;
}

export function getStaffWageCapDefault(clubWageBudgetEurK: number, baseOvr: number): number {
  return Math.max(30, Math.round(Math.max(clubWageBudgetEurK * 0.24, (baseOvr - 45) * 4.5)));
}

export function getStaffSalarySummary(career: CareerState): {
  totalWeeklyEurK: number;
  capWeeklyEurK: number;
  headCoachCount: number;
  specialistCount: number;
  maxSpecialistSlots: number;
  overCap: boolean;
} {
  const club =
    career.leagues[career.userLeagueKey]?.divisions[career.userDivIndex]?.clubs.find(
      (c) => c.id === career.userClubId
    );
  const staff = career.coachingStaff || [];
  const totalWeeklyEurK = staff.reduce((s, m) => s + (m.weeklyWageEurK || 0), 0);
  const capWeeklyEurK =
    career.staffWageCapEurK ??
    getStaffWageCapDefault(club?.wageBudgetEurK || 200, club?.baseOvr || 72);
  const headCoachCount = staff.filter((m) => m.role === 'HEAD_COACH').length;
  const specialistCount = staff.filter((m) => m.role !== 'HEAD_COACH').length;
  const maxSpecialistSlots = getMaxSpecialistSlots(club?.facilities.trainingLevel || 1);

  return {
    totalWeeklyEurK,
    capWeeklyEurK,
    headCoachCount,
    specialistCount,
    maxSpecialistSlots,
    overCap: totalWeeklyEurK > capWeeklyEurK,
  };
}

export function computeHeadCoachFamiliarity(career: CareerState): {
  familiarityPct: number;
  headCoach: CoachingStaffMember | null;
  statusLabel: string;
} {
  const staff = career.coachingStaff || [];
  const hc = staff.find((m) => m.role === 'HEAD_COACH') || null;
  if (!hc) {
    return {
      familiarityPct: career.directCoachingMode ? 88 : 54,
      headCoach: null,
      statusLabel: career.directCoachingMode ? 'Manager Memimpin Langsung' : 'Tanpa Kepala Pelatih',
    };
  }
  const base = Math.round(hc.ability * 0.48 + hc.adaptability * 0.34 + (hc.morale || 80) * 0.18);
  const familiarityPct = Math.max(45, Math.min(99, base));
  const statusLabel =
    familiarityPct >= 85
      ? 'Sangat Selaras'
      : familiarityPct >= 70
      ? 'Adaptif & Solid'
      : 'Fase Adaptasi Taktik';
  return { familiarityPct, headCoach: hc, statusLabel };
}

export function computeStaffTrainingBonuses(career: CareerState): {
  trainingMultiplier: number;
  fitnessRecoveryBonus: number;
  injuryPreventionPct: number;
  youthBoostPct: number;
  setPieceBonus: number;
  gkBonus: number;
  attackBonus: number;
  defenseBonus: number;
  midfieldBonus: number;
  physioBonus: number;
  gymBonus: number;
  mentalBonus: number;
} {
  const staff = career.coachingStaff || [];
  const findBest = (role: StaffRole) =>
    staff.filter((s) => s.role === role).sort((a, b) => b.ability - a.ability)[0];

  const hc = findBest('HEAD_COACH');
  const fit = findBest('FITNESS');
  const phy = findBest('PHYSIO');
  const gym = findBest('GYM');
  const att = findBest('ATTACKING');
  const def = findBest('DEFENDING');
  const mid = findBest('MIDFIELD');
  const gk = findBest('GOALKEEPING');
  const sp = findBest('SET_PIECE');
  const men = findBest('MENTAL');
  const yth = findBest('YOUTH');

  const policyBoost = career.clubPolicy === 'YOUTH_PATHWAY' ? 15 : 0;
  const physioBonus = phy ? Math.round((phy.ability - 48) / 8) : 0;
  const gymBonus = gym ? Math.round((gym.ability - 48) / 8) : 0;
  const mentalBonus = men ? Math.round((men.ability - 48) / 9) : 0;

  return {
    trainingMultiplier:
      1 +
      (hc ? (hc.ability - 60) * 0.004 : 0) +
      (men ? 0.04 : 0) +
      (gym ? Math.max(0.02, (gym.ability - 50) * 0.0018) : 0),
    fitnessRecoveryBonus:
      (fit ? Math.round((fit.ability - 50) / 10) : 0) +
      (phy ? Math.max(1, Math.round((phy.ability - 50) / 11)) : 0),
    injuryPreventionPct: Math.min(
      55,
      (fit ? Math.min(30, Math.round((fit.ability - 45) * 0.55)) : 0) +
        (phy ? Math.min(28, Math.round((phy.ability - 45) * 0.55)) : 0)
    ),
    youthBoostPct: (yth ? Math.round((yth.ability - 45) * 0.6) : 0) + policyBoost,
    setPieceBonus: sp ? Math.round((sp.ability - 50) / 12) : 0,
    gkBonus: gk ? Math.round((gk.ability - 50) / 12) : 0,
    attackBonus: att ? Math.round((att.ability - 50) / 12) : 0,
    defenseBonus: def ? Math.round((def.ability - 50) / 12) : 0,
    midfieldBonus: mid ? Math.round((mid.ability - 50) / 12) : 0,
    physioBonus,
    gymBonus,
    mentalBonus,
  };
}

export function buildInitialClubStaffAndMarket(career: CareerState): {
  coachingStaff: CoachingStaffMember[];
  staffMarket: CoachingStaffMember[];
  staffWageCapEurK: number;
  aiClubCoaches: Record<string, string>;
} {
  const league = career.leagues[career.userLeagueKey];
  const club = league?.divisions[career.userDivIndex]?.clubs.find((c) => c.id === career.userClubId);
  const confed: ConfederationCode = league ? continentToConfederation(league.continent, career.userLeagueKey) : 'UEFA';
  const clubOvr = club?.baseOvr || 72;
  const targetTier = clubOvr >= 82 ? 4 : clubOvr >= 74 ? 3 : clubOvr >= 64 ? 2 : 1;

  // Assign realistic Head Coach (if matching club name exists in catalog, pick them; else appropriate tier/region free agent or synthetic)
  let starterHC =
    INITIAL_COACHING_STAFF_CATALOG.find(
      (s) => s.role === 'HEAD_COACH' && s.currentClubName?.toLowerCase() === club?.name.toLowerCase()
    ) ||
    INITIAL_COACHING_STAFF_CATALOG.find(
      (s) =>
        s.role === 'HEAD_COACH' &&
        !s.currentClubName &&
        s.licenseConfed === confed &&
        Math.abs(s.tier - targetTier) <= 1
    ) ||
    INITIAL_COACHING_STAFF_CATALOG.find(
      (s) => s.role === 'HEAD_COACH' && !s.currentClubName && s.tier <= targetTier
    );

  if (!starterHC) {
    const tierCap = Math.min(4, Math.max(1, targetTier)) as 1 | 2 | 3 | 4;
    const ability = tierCap === 4 ? 89 : tierCap === 3 ? 79 : tierCap === 2 ? 68 : 54;
    const licenseList = CONFEDERATION_LICENSES[confed];
    const pickedLicense = licenseList[Math.min(licenseList.length - 1, tierCap - 1)];
    starterHC = {
      id: `hc-init-${career.userClubId}`,
      name: confed === 'AFC' ? 'Aji Santoso' : 'Marco Bellini',
      nationality: league?.country || 'Indonesia',
      role: 'HEAD_COACH',
      tier: tierCap,
      ability,
      adaptability: ability - 2,
      motivation: ability + 1,
      licenseConfed: confed,
      licenseSubTier: pickedLicense.subTier,
      baseLicense: pickedLicense.baseTier,
      tacticalStyle: '4-2-3-1 Seimbang',
      specialty: 'Organisasi Tim Senior',
      weeklyWageEurK: Math.max(8, Math.round((ability - 45) * 1.4)),
      contractUntilYear: career.seasonStartYear + 2,
      morale: 84,
      loyalty: 85,
      age: 46,
    };
  }

  const starterFitness =
    INITIAL_COACHING_STAFF_CATALOG.find(
      (s) => s.role === 'FITNESS' && !s.currentClubName && s.tier <= Math.max(2, targetTier)
    ) || INITIAL_COACHING_STAFF_CATALOG.find((s) => s.role === 'FITNESS');

  const assignedStarterIds = new Set<string>();
  const coachingStaff: CoachingStaffMember[] = [];
  if (starterHC) {
    assignedStarterIds.add(starterHC.id);
    coachingStaff.push({
      ...starterHC,
      currentClubName: club?.name,
      hiredDateISO: career.currentDateISO,
      contractUntilYear: Math.max(career.seasonStartYear + 1, starterHC.contractUntilYear),
      buyoutEurM: undefined,
    });
  }
  if (starterFitness) {
    assignedStarterIds.add(starterFitness.id);
    coachingStaff.push({
      ...starterFitness,
      currentClubName: club?.name,
      hiredDateISO: career.currentDateISO,
      contractUntilYear: Math.max(career.seasonStartYear + 1, starterFitness.contractUntilYear),
      buyoutEurM: undefined,
    });
  }

  const staffMarket = INITIAL_COACHING_STAFF_CATALOG.filter((s) => !assignedStarterIds.has(s.id)).map(
    (s) => ({ ...s })
  );

  // Build AI club coach registry for carousel tracking
  const aiClubCoaches: Record<string, string> = {};
  for (const l of Object.values(career.leagues)) {
    for (const div of l.divisions) {
      for (const c of div.clubs) {
        if (c.id === career.userClubId) continue;
        const catalogCoach = INITIAL_COACHING_STAFF_CATALOG.find(
          (s) => s.role === 'HEAD_COACH' && s.currentClubName?.toLowerCase() === c.name.toLowerCase()
        );
        aiClubCoaches[c.id] = catalogCoach
          ? catalogCoach.name
          : `Pelatih ${c.name.split(' ')[0]}`;
      }
    }
  }

  const staffWageCapEurK = getStaffWageCapDefault(club?.wageBudgetEurK || 200, clubOvr);

  return {
    coachingStaff,
    staffMarket,
    staffWageCapEurK,
    aiClubCoaches,
  };
}

export function hydrateCareerState(raw: CareerState): CareerState {
  const leagues = { ...(raw.leagues || {}) };
  for (const [k, l] of Object.entries(leagues)) {
    if (!l) continue;
    const withRule = l.ruleConfig
      ? l
      : {
          ...l,
          ruleConfig: getDefaultRuleConfigForLeague(k, l.continent),
        };
    // Tag fixtures with Derby metadata if missing
    leagues[k] = {
      ...withRule,
      divisions: (withRule.divisions || []).map((div) => ({
        ...div,
        clubs: Array.isArray(div.clubs) ? div.clubs : [],
        standings: Array.isArray(div.standings) ? div.standings : [],
        fixtures: (Array.isArray(div.fixtures) ? div.fixtures : []).map((f) => {
          if (f.isDerby !== undefined) return f;
          const info = getDerbyInfo(f.homeClubName, f.awayClubName);
          return info.isDerby
            ? { ...f, isDerby: true, rivalryName: info.rivalryName }
            : f;
        }),
      })),
    };
  }

  const resolvedCtx = resolveUserClubContext({ ...raw, leagues });
  const safeLeagueKey = resolvedCtx.leagueKey || raw.userLeagueKey;
  const safeDivIndex = resolvedCtx.divIndex;
  const safeClubId = resolvedCtx.club?.id || raw.userClubId;

  const userLeague = leagues[safeLeagueKey];
  const defaultConfed: ConfederationCode = userLeague
    ? continentToConfederation(userLeague.continent, safeLeagueKey)
    : 'UEFA';
  const safeManager = raw.manager || {
    name: 'Manager',
    nationality: 'Indonesia',
    age: 35,
    philosophy: 'Gegenpressing',
    preferredFormation: '4-3-3',
    appearance: {
      skinTone: '#e2a67d',
      hairStyle: 'short',
      hairColor: '#0f172a',
      suitColor: '#10b981',
      outfitStyle: 'suit',
      accessory: 'none',
      glasses: false,
      beard: true,
    },
    wins: 0,
    draws: 0,
    losses: 0,
    trophies: 0,
    reputation: 70,
  };
  const managerConfed = safeManager.confederation || defaultConfed;
  const baseLicense = safeManager.coachingLicense || 'C';
  const licenseList = CONFEDERATION_LICENSES[managerConfed] || CONFEDERATION_LICENSES.UEFA;
  const matchedSub =
    safeManager.licenseSubTier ||
    licenseList.find((x) => x.baseTier === baseLicense)?.subTier ||
    licenseList[0].subTier;

  const safeSquads: Record<string, Player[]> = {};
  for (const [cid, list] of Object.entries(raw.squads || {})) {
    safeSquads[cid] = Array.isArray(list)
      ? list.map((p) => ({
          ...p,
          ovrExp: typeof p.ovrExp === 'number' && Number.isFinite(p.ovrExp) ? p.ovrExp : 25,
          attributeExp: createInitialAttributeExp(p),
          isAnomaly: typeof p.isAnomaly === 'boolean' ? p.isAnomaly : detectAnomalyWonderkid(p),
        }))
      : [];
  }
  const userSquad = safeSquads[safeClubId] || [];
  const validIds = new Set(userSquad.map((p) => p.id));
  let starterIds = (Array.isArray(raw.starterIds) ? raw.starterIds : []).filter((id) =>
    validIds.has(id)
  );
  let benchIds = (Array.isArray(raw.benchIds) ? raw.benchIds : []).filter(
    (id) => validIds.has(id) && !starterIds.includes(id)
  );

  if (userSquad.length > 0 && starterIds.length < Math.min(11, userSquad.length)) {
    const gk = userSquad.find((p) => p.pos === 'GK' && !starterIds.includes(p.id));
    if (gk && starterIds.length === 0) {
      starterIds.push(gk.id);
    }
    const remaining = userSquad
      .filter((p) => !starterIds.includes(p.id))
      .sort((a, b) => b.ovr - a.ovr);
    while (starterIds.length < Math.min(11, userSquad.length) && remaining.length > 0) {
      const next = remaining.shift();
      if (next) starterIds.push(next.id);
    }
    benchIds = userSquad
      .filter((p) => !starterIds.includes(p.id))
      .sort((a, b) => b.ovr - a.ovr)
      .slice(0, 7)
      .map((p) => p.id);
  }

  const baseState: CareerState = {
    ...raw,
    leagues,
    squads: safeSquads,
    userLeagueKey: safeLeagueKey,
    userDivIndex: safeDivIndex,
    userClubId: safeClubId,
    starterIds,
    benchIds,
    currentDateISO:
      typeof raw.currentDateISO === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.currentDateISO)
        ? raw.currentDateISO
        : `${raw.seasonStartYear || 2026}-08-01`,
    manager: {
      ...safeManager,
      confederation: managerConfed,
      licenseSubTier: matchedSub,
    },
    boardConfidence: Number.isFinite(raw.boardConfidence) ? raw.boardConfidence : 75,
    boardTargets: Array.isArray(raw.boardTargets) ? raw.boardTargets : [],
    finances: Array.isArray(raw.finances) ? raw.finances : [],
    availableSponsors: Array.isArray(raw.availableSponsors) ? raw.availableSponsors : [],
    academyPlayers: Array.isArray(raw.academyPlayers) ? raw.academyPlayers : [],
    transferPool: Array.isArray(raw.transferPool) ? raw.transferPool : [],
    pendingTransfers: Array.isArray(raw.pendingTransfers) ? raw.pendingTransfers : [],
    transferHistory: Array.isArray(raw.transferHistory) ? raw.transferHistory : [],
    retiredHistory: Array.isArray(raw.retiredHistory) ? raw.retiredHistory : [],
    awardsHistory: Array.isArray(raw.awardsHistory) ? raw.awardsHistory : [],
    announcedAwards: raw.announcedAwards || {
      ballonDorYears: [],
      fifaBestYears: [],
      leagueBestYears: [],
    },
    fifaRankings: Array.isArray(raw.fifaRankings) ? raw.fifaRankings : [],
    news: Array.isArray(raw.news) ? raw.news : [],
    mediaHypeMap: raw.mediaHypeMap || {},
    outgoingBids: raw.outgoingBids || {},
    directCoachingMode: raw.directCoachingMode ?? true,
    clubPolicy: raw.clubPolicy || 'BALANCED',
    staffNegotiations: Array.isArray(raw.staffNegotiations) ? raw.staffNegotiations : [],
    pendingDualNationalityIds: Array.isArray(raw.pendingDualNationalityIds)
      ? raw.pendingDualNationalityIds
      : [],
    pendingUserBids: Array.isArray(raw.pendingUserBids) ? raw.pendingUserBids : [],
    careerStatus: raw.careerStatus || 'ACTIVE',
    managerJobOffers: Array.isArray(raw.managerJobOffers) ? raw.managerJobOffers : [],
    sackedHistory: Array.isArray(raw.sackedHistory) ? raw.sackedHistory : [],
    seasonMerchRevenueEurM: Number.isFinite(raw.seasonMerchRevenueEurM)
      ? raw.seasonMerchRevenueEurM
      : 0,
    matchFinanceReports: Array.isArray(raw.matchFinanceReports) ? raw.matchFinanceReports : [],
  };

  if (!baseState.coachingStaff || !baseState.staffMarket || !baseState.staffWageCapEurK) {
    const built = buildInitialClubStaffAndMarket(baseState);
    return {
      ...baseState,
      coachingStaff: baseState.coachingStaff || built.coachingStaff,
      staffMarket: baseState.staffMarket || built.staffMarket,
      staffWageCapEurK: baseState.staffWageCapEurK || built.staffWageCapEurK,
      aiClubCoaches: baseState.aiClubCoaches || built.aiClubCoaches,
    };
  }

  return baseState;
}

export function toggleDirectCoachingMode(career: CareerState): { career: CareerState; message: string } {
  const nextMode = !(career.directCoachingMode ?? true);
  if (!nextMode && !(career.coachingStaff || []).some((s) => s.role === 'HEAD_COACH')) {
    return {
      career,
      message: 'Rekrut Kepala Pelatih (Head Coach) terlebih dahulu sebelum mendelegasikan kepelatihan tim!',
    };
  }
  return {
    career: { ...career, directCoachingMode: nextMode },
    message: nextMode
      ? 'Mode Kepelatihan Langsung aktif: Anda memegang kendali penuh taktik, latihan, dan pinggir lapangan.'
      : 'Mode Delegasi aktif: Kepala Pelatih memimpin sesi latihan harian dan mengeksekusi substitusi otomatis saat laga.',
  };
}

export function setClubPolicy(career: CareerState, policy: ClubPolicy): CareerState {
  return { ...career, clubPolicy: policy };
}

export function adjustStaffWageCap(career: CareerState, newCapEurK: number): { career: CareerState; message: string } {
  const club = career.leagues[career.userLeagueKey]?.divisions[career.userDivIndex]?.clubs.find(
    (c) => c.id === career.userClubId
  );
  const maxAllowed = Math.max(80, Math.round((club?.wageBudgetEurK || 250) * 0.5));
  const safeInput = Number.isFinite(newCapEurK) ? newCapEurK : career.staffWageCapEurK ?? 80;
  const clamped = Math.max(25, Math.min(maxAllowed, Math.round(safeInput)));
  return {
    career: { ...career, staffWageCapEurK: clamped },
    message: `Batas gaji mingguan staf ditetapkan ke €${clamped}K/mg.`,
  };
}

export interface StaffOfferOptions {
  buyoutEurM?: number;
  signingBonusEurM?: number;
  performanceTarget?: string;
  targetDifficulty?: StaffTargetDifficulty;
  freeFireIfTargetMissed?: boolean;
  customSeveranceEurM?: number;
  pitchScore?: number;
}

export interface StaffAcceptanceEvaluation {
  accepted: boolean;
  score: number;
  reason: string;
  minExpectedWageEurK: number;
  requiredBuyoutEurM: number;
}

export function evaluateStaffOfferAcceptance(
  _career: CareerState,
  offer: Pick<
    StaffNegotiationOffer,
    | 'offeredWeeklyWageEurK'
    | 'buyoutEurM'
    | 'signingBonusEurM'
    | 'contractYears'
    | 'targetDifficulty'
    | 'performanceTarget'
    | 'freeFireIfTargetMissed'
    | 'pitchScore'
  >,
  candidate: CoachingStaffMember,
  club: Pick<ClubProfile, 'name' | 'baseOvr'>
): StaffAcceptanceEvaluation {
  const isEmployed = Boolean(candidate.currentClubName);
  const baseBuyout = isEmployed ? candidate.buyoutEurM || 0 : 0;
  const loyalty = candidate.loyalty ?? 70;
  const trophies = candidate.trophiesWon ?? 0;
  const licenseFactor =
    candidate.baseLicense === 'PRO'
      ? 10
      : candidate.baseLicense === 'A'
      ? 6
      : candidate.baseLicense === 'B'
      ? 3
      : 0;

  // Higher loyalty & trophies make contracted coaches demand stronger incentives
  const buyoutMultiplier = isEmployed
    ? 1 + (loyalty >= 85 ? 0.15 : loyalty >= 75 ? 0.08 : 0) + Math.min(0.15, trophies * 0.005)
    : 1;
  const requiredBuyoutEurM = isEmployed
    ? Math.round(baseBuyout * buyoutMultiplier * 100) / 100
    : 0;

  const minExpectedWageEurK = Math.max(
    1,
    Math.round(
      candidate.weeklyWageEurK *
        (isEmployed ? 1.05 : 0.9) *
        (offer.freeFireIfTargetMissed ? 1.08 : 1) *
        (offer.targetDifficulty === 'TINGGI' ? 1.12 : offer.targetDifficulty === 'MUDAH' ? 0.95 : 1)
    )
  );

  // Start score: free agents are much more receptive
  let score = isEmployed ? 38 : 62;

  // Wage ratio impact
  const wageRatio = offer.offeredWeeklyWageEurK / Math.max(1, candidate.weeklyWageEurK);
  if (wageRatio >= 1.35) score += 28;
  else if (wageRatio >= 1.15) score += 18;
  else if (wageRatio >= 1.0) score += 10;
  else if (wageRatio >= 0.9) score += 2;
  else if (wageRatio >= 0.75) score -= 24;
  else score -= 45;

  // Signing bonus impact
  const signBonus = Math.max(0, offer.signingBonusEurM || 0);
  if (signBonus > 0) {
    score += Math.min(18, Math.round(signBonus * (candidate.tier >= 4 ? 3 : candidate.tier === 3 ? 6 : 12)));
  }

  // Buyout satisfaction for contracted coaches
  if (isEmployed && requiredBuyoutEurM > 0) {
    const buyoutRatio = (offer.buyoutEurM || 0) / requiredBuyoutEurM;
    if (buyoutRatio >= 1.15) score += 16;
    else if (buyoutRatio >= 1.0) score += 8;
    else if (buyoutRatio >= 0.85) score -= 12;
    else score -= 35;
  }

  // Persuasion / pitch score (from drama room dialogues)
  const pitch = Math.max(0, Math.min(35, offer.pitchScore || 0));
  score += Math.round(pitch * 0.85);

  // Contract stability bonus
  if (offer.contractYears >= 3) score += 5;
  else if (offer.contractYears === 1) score -= 6;

  // Club prestige vs candidate tier / trophies / license
  const requiredOvr =
    candidate.tier === 4 ? 80 : candidate.tier === 3 ? 72 : candidate.tier === 2 ? 62 : 50;
  const ovrGap = club.baseOvr - requiredOvr;
  if (ovrGap >= 4) score += 12;
  else if (ovrGap >= 0) score += 4;
  else score += Math.max(-36, ovrGap * 2.4);

  // Trophies, high license & loyalty resistance
  if (isEmployed) {
    score -= Math.round((loyalty - 60) * 0.45);
  }
  score -= Math.min(18, Math.round(trophies * 0.45));
  if (club.baseOvr < 74) {
    score -= licenseFactor;
  }

  // Target difficulty & free-dismissal clause
  if (offer.targetDifficulty === 'TINGGI') {
    score -= 16;
  } else if (offer.targetDifficulty === 'SEDANG') {
    score -= 3;
  } else if (offer.targetDifficulty === 'MUDAH') {
    score += 7;
  }

  if (offer.freeFireIfTargetMissed) {
    score -= offer.targetDifficulty === 'TINGGI' ? 14 : 7;
  }

  const hardRejectLowWage = offer.offeredWeeklyWageEurK < Math.round(candidate.weeklyWageEurK * (isEmployed ? 0.92 : 0.85));
  const hardRejectClubPrestige =
    candidate.tier >= 3 && club.baseOvr < requiredOvr - 6 && wageRatio < 1.25 && pitch < 15;
  const hardRejectBuyout = isEmployed && baseBuyout > 0 && (offer.buyoutEurM || 0) < baseBuyout * 0.95;

  const accepted = !hardRejectLowWage && !hardRejectClubPrestige && !hardRejectBuyout && score >= 60;

  let reason = '';
  if (accepted) {
    reason = isEmployed
      ? `${candidate.name} terkesan dengan bujukan proyek ${club.name} dan dana tebusan yang diajukan sehingga sepakat meninggalkan ${candidate.currentClubName}.`
      : `${candidate.name} menerima kontrak ${club.name} dan siap langsung memimpin program tim.`;
  } else if (hardRejectBuyout) {
    reason = `${candidate.currentClubName} menolak melepas ${candidate.name} karena dana tebusan di bawah nilai kontrak (€${requiredBuyoutEurM.toFixed(2)}M).`;
  } else if (hardRejectLowWage) {
    reason = `Tawaran gaji €${offer.offeredWeeklyWageEurK}K/mg terlalu rendah bagi ${candidate.name} (ekspektasi min €${minExpectedWageEurK}K/mg).`;
  } else if (hardRejectClubPrestige) {
    reason = `${candidate.name} (${candidate.licenseSubTier}${trophies > 0 ? `, ${trophies} trofi` : ''}) menilai proyek ${club.name} (OVR ${club.baseOvr}) belum sepadan dengan reputasinya.`;
  } else if (offer.targetDifficulty === 'TINGGI' && offer.freeFireIfTargetMissed) {
    reason = `${candidate.name} menolak target berat dengan klausul pemecatan tanpa denda karena dinilai terlalu berisiko.`;
  } else if (isEmployed && loyalty >= 80) {
    reason = `${candidate.name} masih sangat loyal kepada ${candidate.currentClubName} dan memilih bertahan untuk saat ini.`;
  } else {
    reason = `${candidate.name} belum yakin dengan kombinasi gaji, target, dan proyek yang ditawarkan ${club.name}.`;
  }

  return {
    accepted,
    score: Math.max(5, Math.min(99, Math.round(score))),
    reason,
    minExpectedWageEurK,
    requiredBuyoutEurM,
  };
}

export function submitStaffNegotiation(
  career: CareerState,
  staffId: string,
  offeredWageEurK: number,
  contractYears: number,
  options?: StaffOfferOptions
): { career: CareerState; message: string; ok: boolean } {
  const staffCandidate = (career.staffMarket || []).find((s) => s.id === staffId);
  if (!staffCandidate) {
    return { career, message: 'Kandidat staf tidak ditemukan di bursa.', ok: false };
  }
  const safeWage = Number.isFinite(offeredWageEurK)
    ? Math.max(1, Math.round(offeredWageEurK))
    : staffCandidate.weeklyWageEurK;
  const safeYears = Number.isFinite(contractYears)
    ? Math.max(1, Math.min(4, Math.round(contractYears)))
    : 2;

  if (
    staffCandidate.negotiationCooldownUntilISO &&
    career.currentDateISO < staffCandidate.negotiationCooldownUntilISO
  ) {
    return {
      career,
      message: `${staffCandidate.name} masih menutup negosiasi hingga ${staffCandidate.negotiationCooldownUntilISO}.`,
      ok: false,
    };
  }

  const club = career.leagues[career.userLeagueKey]?.divisions[career.userDivIndex]?.clubs.find(
    (c) => c.id === career.userClubId
  );
  if (!club) return { career, message: 'Data klub tidak valid.', ok: false };

  // Enforce 1 coach per role category — must fire existing coach first
  const existingSameRole = (career.coachingStaff || []).find((m) => m.role === staffCandidate.role);
  if (existingSameRole) {
    return {
      career,
      message: `Posisi ${STAFF_ROLE_LABELS[staffCandidate.role]} sudah diisi oleh ${existingSameRole.name}. Pecat dulu pelatih tersebut sebelum merekrut pengganti.`,
      ok: false,
    };
  }

  // Slot check
  const summary = getStaffSalarySummary(career);
  if (staffCandidate.role !== 'HEAD_COACH' && summary.specialistCount >= summary.maxSpecialistSlots) {
    return {
      career,
      message: `Slot staf spesialis penuh (${summary.specialistCount}/${summary.maxSpecialistSlots}). Tingkatkan Level Tempat Latihan di menu Fasilitas untuk membuka slot baru!`,
      ok: false,
    };
  }

  // Wage Cap check
  const projectedWeekly = summary.totalWeeklyEurK + safeWage;
  if (projectedWeekly > summary.capWeeklyEurK) {
    return {
      career,
      message: `Tawaran €${safeWage}K/mg akan melampaui Batas Gaji Staf (€${summary.capWeeklyEurK}K/mg). Naikkan pagu gaji staf atau ajukan upah lebih hemat.`,
      ok: false,
    };
  }

  // Buyout & signing bonus check
  const baseBuyout = staffCandidate.currentClubName ? staffCandidate.buyoutEurM || 0 : 0;
  const buyout = staffCandidate.currentClubName
    ? Math.max(0, Math.round((options?.buyoutEurM ?? baseBuyout) * 100) / 100)
    : 0;
  const signingBonus = Math.max(0, Math.round((options?.signingBonusEurM ?? 0) * 100) / 100);
  const totalUpfront = buyout + signingBonus;
  if (totalUpfront > club.transferBudgetEurM) {
    return {
      career,
      message: `Dana transfer tidak cukup untuk tebusan & bonus ${staffCandidate.name} (€${totalUpfront.toFixed(2)}M).`,
      ok: false,
    };
  }

  const existingOffer = (career.staffNegotiations || []).find(
    (n) => n.staffId === staffId && n.status === 'PENDING'
  );
  if (existingOffer) {
    return {
      career,
      message: `Negosiasi dengan ${staffCandidate.name} sudah berjalan (keputusan pada ${existingOffer.expiresDateISO}).`,
      ok: false,
    };
  }

  // 2-day waiting period for coach/staff decision
  const expiresDateISO = addDaysISO(career.currentDateISO, 2);

  const offer: StaffNegotiationOffer = {
    id: uid('stneg'),
    staffId,
    staffName: staffCandidate.name,
    role: staffCandidate.role,
    nationality: staffCandidate.nationality,
    ability: staffCandidate.ability,
    fromClubName: staffCandidate.currentClubName,
    trophiesWon: staffCandidate.trophiesWon,
    offeredWeeklyWageEurK: safeWage,
    buyoutEurM: buyout,
    signingBonusEurM: signingBonus > 0 ? signingBonus : undefined,
    contractYears: safeYears,
    performanceTarget: options?.performanceTarget?.trim() || undefined,
    targetDifficulty: options?.targetDifficulty || 'SEDANG',
    freeFireIfTargetMissed: Boolean(options?.freeFireIfTargetMissed),
    customSeveranceEurM:
      typeof options?.customSeveranceEurM === 'number' && options.customSeveranceEurM >= 0
        ? Math.round(options.customSeveranceEurM * 100) / 100
        : undefined,
    pitchScore: typeof options?.pitchScore === 'number' ? Math.round(options.pitchScore) : 0,
    submittedDateISO: career.currentDateISO,
    expiresDateISO,
    status: 'PENDING',
  };

  return {
    career: {
      ...career,
      staffNegotiations: [offer, ...(career.staffNegotiations || [])],
    },
    message: `Proposal kontrak dikirim ke ${staffCandidate.name} (€${safeWage}K/mg, ${safeYears} thn). Keputusan dalam 2 hari (${expiresDateISO}).`,
    ok: true,
  };
}

export function acceptOrFinalizeStaffNegotiation(
  career: CareerState,
  offerId: string
): { career: CareerState; message: string; ok: boolean } {
  const offer = (career.staffNegotiations || []).find((n) => n.id === offerId);
  if (!offer || offer.status !== 'PENDING') {
    return { career, message: 'Proposal negosiasi sudah tidak aktif.', ok: false };
  }
  const candidate = (career.staffMarket || []).find((s) => s.id === offer.staffId);
  if (!candidate) {
    return {
      career: {
        ...career,
        staffNegotiations: (career.staffNegotiations || []).map((n) =>
          n.id === offerId ? { ...n, status: 'EXPIRED', rejectionReason: 'Kandidat tidak lagi tersedia.' } : n
        ),
      },
      message: 'Staf tidak lagi tersedia.',
      ok: false,
    };
  }

  const league = career.leagues[career.userLeagueKey];
  const club = league?.divisions[career.userDivIndex]?.clubs.find((c) => c.id === career.userClubId);
  if (!club) return { career, message: 'Klub tidak ditemukan.', ok: false };

  // Re-check single-role rule before finalizing
  const existingSameRole = (career.coachingStaff || []).find((m) => m.role === candidate.role);
  if (existingSameRole) {
    const reason = `Posisi ${STAFF_ROLE_LABELS[candidate.role]} sudah diisi oleh ${existingSameRole.name}.`;
    return {
      career: {
        ...career,
        staffNegotiations: (career.staffNegotiations || []).map((n) =>
          n.id === offerId ? { ...n, status: 'REJECTED', rejectionReason: reason } : n
        ),
      },
      message: reason,
      ok: false,
    };
  }

  const evalRes = evaluateStaffOfferAcceptance(career, offer, candidate, club);
  if (!evalRes.accepted) {
    const cooldownISO = addDaysISO(career.currentDateISO, 14);
    return {
      career: {
        ...career,
        staffMarket: (career.staffMarket || []).map((s) =>
          s.id === candidate.id ? { ...s, negotiationCooldownUntilISO: cooldownISO } : s
        ),
        staffNegotiations: (career.staffNegotiations || []).map((n) =>
          n.id === offerId ? { ...n, status: 'REJECTED', rejectionReason: evalRes.reason } : n
        ),
        news: [
          {
            id: uid('n-strej'),
            dateISO: career.currentDateISO,
            title: `DITOLAK: ${candidate.name} Menolak Tawaran ${club.name}`,
            body: evalRes.reason,
            category: 'PELATIH' as const,
            sourceLabel: 'PXF Staff Desk',
            clubTag: club.name,
            involvesUserClub: true,
            likesCount: '8.2rb',
          },
          ...career.news,
        ].slice(0, 90),
      },
      message: `${evalRes.reason} Negosiasi dihentikan sementara selama 14 hari.`,
      ok: false,
    };
  }

  const totalCostEurM = Math.round(((offer.buyoutEurM || 0) + (offer.signingBonusEurM || 0)) * 100) / 100;
  if (totalCostEurM > club.transferBudgetEurM) {
    const reason = `Dana transfer tidak cukup untuk menyelesaikan tebusan & bonus (€${totalCostEurM.toFixed(2)}M).`;
    return {
      career: {
        ...career,
        staffNegotiations: (career.staffNegotiations || []).map((n) =>
          n.id === offerId ? { ...n, status: 'EXPIRED', rejectionReason: reason } : n
        ),
      },
      message: reason,
      ok: false,
    };
  }

  const updatedBudget = club.transferBudgetEurM - totalCostEurM;
  const finances = [...career.finances];
  const newsToAdd: NewsItem[] = [];

  if (offer.buyoutEurM > 0) {
    finances.unshift({
      id: uid('fin-buyout'),
      dateISO: career.currentDateISO,
      label: `Kompensasi Tebusan Staf: ${candidate.name}`,
      amountEurM: -Number(offer.buyoutEurM.toFixed(2)),
      category: 'STAF',
    });
  }
  if ((offer.signingBonusEurM || 0) > 0) {
    finances.unshift({
      id: uid('fin-sbonus'),
      dateISO: career.currentDateISO,
      label: `Bonus Tanda Tangan Staf: ${candidate.name}`,
      amountEurM: -Number((offer.signingBonusEurM || 0).toFixed(2)),
      category: 'STAF',
    });
  }

  const roleProfile = STAFF_ROLE_PROFILES[candidate.role];
  const hiredMember: CoachingStaffMember = {
    ...candidate,
    weeklyWageEurK: offer.offeredWeeklyWageEurK,
    contractUntilYear: career.seasonStartYear + offer.contractYears,
    currentClubName: club.name,
    hiredDateISO: career.currentDateISO,
    buyoutEurM: undefined,
    negotiationCooldownUntilISO: undefined,
    pros: candidate.pros?.length ? candidate.pros : roleProfile ? [roleProfile.pros] : undefined,
    cons: candidate.cons?.length ? candidate.cons : roleProfile ? [roleProfile.cons] : undefined,
    performanceTarget: offer.performanceTarget,
    targetDifficulty: offer.targetDifficulty,
    freeFireIfTargetMissed: offer.freeFireIfTargetMissed,
    customSeveranceEurM: offer.customSeveranceEurM,
  };
  const currentStaff = [...(career.coachingStaff || []), hiredMember];
  const nextMarket = (career.staffMarket || []).filter((s) => s.id !== candidate.id);

  newsToAdd.push({
    id: uid('n-staff'),
    dateISO: career.currentDateISO,
    title: `RESMI: ${club.name} Tunjuk ${candidate.name} sebagai ${STAFF_ROLE_LABELS[candidate.role]}`,
    body: `Manajemen ${club.name} merampungkan perekrutan ${candidate.name} (${candidate.licenseSubTier}) dengan kontrak hingga ${hiredMember.contractUntilYear} bergaji €${hiredMember.weeklyWageEurK}K/mg${hiredMember.performanceTarget ? ` | Target: ${hiredMember.performanceTarget}` : ''}.`,
    category: 'PELATIH',
    sourceLabel: 'PXF Staff Desk',
    clubTag: club.name,
    involvesUserClub: true,
    likesCount: '19.4rb',
  });

  const updatedLeagues = {
    ...career.leagues,
    [career.userLeagueKey]: {
      ...league,
      divisions: league.divisions.map((d, di) =>
        di !== career.userDivIndex
          ? d
          : {
              ...d,
              clubs: d.clubs.map((c) =>
                c.id === club.id ? { ...c, transferBudgetEurM: Math.round(updatedBudget * 100) / 100 } : c
              ),
            }
      ),
    },
  };

  return {
    career: {
      ...career,
      leagues: updatedLeagues,
      coachingStaff: currentStaff,
      staffMarket: nextMarket,
      staffNegotiations: (career.staffNegotiations || []).map((n) =>
        n.id === offerId ? { ...n, status: 'ACCEPTED' } : n
      ),
      finances: finances.slice(0, 240),
      news: [...newsToAdd, ...career.news].slice(0, 90),
    },
    message: `${candidate.name} resmi bergabung dengan ${club.name}!`,
    ok: true,
  };
}

export function computeStaffSeveranceFee(
  career: CareerState,
  member: CoachingStaffMember,
  markTargetMissed = false
): { feeEurM: number; waivedByClause: boolean; clauseNote: string; yearsLeft: number } {
  const yearsLeft = Math.max(1, member.contractUntilYear - career.seasonStartYear);
  const targetIsMissed = Boolean(member.targetMissed || markTargetMissed);
  if (member.freeFireIfTargetMissed && targetIsMissed) {
    return {
      feeEurM: 0,
      waivedByClause: true,
      clauseNote: `Bebas denda — klausul target gagal aktif (${member.performanceTarget || 'Target Kontrak'}).`,
      yearsLeft,
    };
  }
  if (typeof member.customSeveranceEurM === 'number' && Number.isFinite(member.customSeveranceEurM)) {
    const customFee = Math.max(0, Math.round(member.customSeveranceEurM * 100) / 100);
    return {
      feeEurM: customFee,
      waivedByClause: customFee === 0,
      clauseNote:
        customFee === 0
          ? 'Bebas denda sesuai klausul kontrak.'
          : `Sesuai klausul pemutusan kontrak tetap (€${customFee.toFixed(2)}M).`,
      yearsLeft,
    };
  }
  const feeEurM = Math.max(
    0.05,
    Math.round(((member.weeklyWageEurK * 24 * yearsLeft) / 1000) * 100) / 100
  );
  return {
    feeEurM,
    waivedByClause: false,
    clauseNote: `Kompensasi sisa kontrak ${yearsLeft} musim sebelum masa kerja habis.`,
    yearsLeft,
  };
}

export function fireStaffMember(
  career: CareerState,
  staffId: string,
  reason?: string,
  markTargetMissed = false
): {
  career: CareerState;
  message: string;
  ok: boolean;
  severanceEurM?: number;
  reason?: string;
  waivedByClause?: boolean;
  member?: CoachingStaffMember;
} {
  const member = (career.coachingStaff || []).find((m) => m.id === staffId);
  if (!member) return { career, message: 'Anggota staf tidak ditemukan.', ok: false };

  const league = career.leagues[career.userLeagueKey];
  const club = league?.divisions[career.userDivIndex]?.clubs.find((c) => c.id === career.userClubId);
  if (!club) return { career, message: 'Klub tidak ditemukan.', ok: false };

  const sev = computeStaffSeveranceFee(career, member, markTargetMissed);
  const terminationFeeEurM = sev.feeEurM;
  const cleanReason =
    reason?.trim() ||
    (sev.waivedByClause ? 'Target kinerja dalam kontrak tidak tercapai.' : 'Evaluasi dan restrukturisasi tim pelatih.');

  if (club.transferBudgetEurM < terminationFeeEurM) {
    return {
      career,
      message: `Anggaran tidak mencukupi untuk denda pemutusan kontrak ${member.name} (€${terminationFeeEurM.toFixed(2)}M).`,
      ok: false,
    };
  }

  const updatedLeagues = {
    ...career.leagues,
    [career.userLeagueKey]: {
      ...league,
      divisions: league.divisions.map((d, di) =>
        di !== career.userDivIndex
          ? d
          : {
              ...d,
              clubs: d.clubs.map((c) =>
                c.id === club.id
                  ? { ...c, transferBudgetEurM: Math.round((c.transferBudgetEurM - terminationFeeEurM) * 100) / 100 }
                  : c
              ),
            }
      ),
    },
  };

  const nextStaff = (career.coachingStaff || []).filter((m) => m.id !== staffId);
  const backToMarket: CoachingStaffMember = {
    ...member,
    currentClubName: undefined,
    buyoutEurM: undefined,
    performanceTarget: undefined,
    targetDifficulty: undefined,
    freeFireIfTargetMissed: undefined,
    targetMissed: undefined,
    customSeveranceEurM: undefined,
    negotiationCooldownUntilISO: addDaysISO(career.currentDateISO, 21),
  };

  const newsItem: NewsItem = {
    id: uid('n-fire'),
    dateISO: career.currentDateISO,
    title: `${club.name} Pecat ${member.name}`,
    body: `Manager ${career.manager.name} memutus kontrak ${member.name} (${STAFF_ROLE_LABELS[member.role]}). Alasan: ${cleanReason}. ${sev.waivedByClause ? 'Tanpa denda sesuai klausul.' : `Denda/pesangon dibayar €${terminationFeeEurM.toFixed(2)}M.`}`,
    category: 'PELATIH',
    sourceLabel: 'PXF Breaking',
    clubTag: club.name,
    involvesUserClub: true,
    likesCount: '11.2rb',
  };

  return {
    career: {
      ...career,
      leagues: updatedLeagues,
      directCoachingMode: member.role === 'HEAD_COACH' ? true : career.directCoachingMode,
      coachingStaff: nextStaff,
      staffMarket: [backToMarket, ...(career.staffMarket || [])],
      finances:
        terminationFeeEurM > 0
          ? [
              {
                id: uid('fin-fire'),
                dateISO: career.currentDateISO,
                label: `Denda Putus Kontrak: ${member.name}`,
                amountEurM: -terminationFeeEurM,
                category: 'STAF' as const,
              },
              ...career.finances,
            ].slice(0, 80)
          : career.finances,
      news: [newsItem, ...career.news].slice(0, 90),
    },
    message: sev.waivedByClause
      ? `${member.name} dipecat tanpa denda (klausul target gagal).`
      : `Kontrak ${member.name} diputus (denda €${terminationFeeEurM.toFixed(2)}M).`,
    ok: true,
    severanceEurM: terminationFeeEurM,
    reason: cleanReason,
    waivedByClause: sev.waivedByClause,
    member,
  };
}

export function sponsorStaffLicenseUpgrade(
  career: CareerState,
  targetId: 'MANAGER' | string
): { career: CareerState; message: string; ok: boolean } {
  const league = career.leagues[career.userLeagueKey];
  const club = league?.divisions[career.userDivIndex]?.clubs.find((c) => c.id === career.userClubId);
  if (!club) return { career, message: 'Klub tidak ditemukan.', ok: false };

  if (targetId === 'MANAGER') {
    const confed = career.manager.confederation || 'UEFA';
    const currentSub = career.manager.licenseSubTier || CONFEDERATION_LICENSES[confed][0].subTier;
    const nextMeta = getNextLicenseMeta(confed, currentSub);
    if (!nextMeta) {
      return { career, message: `Anda sudah mencapai lisensi puncak ${currentSub}!`, ok: false };
    }
    if (club.transferBudgetEurM < nextMeta.minCourseCostEurM) {
      return {
        career,
        message: `Dana tidak cukup untuk kursus ${nextMeta.subTier} (butuh €${nextMeta.minCourseCostEurM.toFixed(2)}M).`,
        ok: false,
      };
    }

    const updatedLeagues = {
      ...career.leagues,
      [career.userLeagueKey]: {
        ...league,
        divisions: league.divisions.map((d, di) =>
          di !== career.userDivIndex
            ? d
            : {
                ...d,
                clubs: d.clubs.map((c) =>
                  c.id === club.id
                    ? { ...c, transferBudgetEurM: Math.round((c.transferBudgetEurM - nextMeta.minCourseCostEurM) * 100) / 100 }
                    : c
                ),
              }
        ),
      },
    };

    const newsItem: NewsItem = {
      id: uid('n-lic'),
      dateISO: career.currentDateISO,
      title: `Manager ${career.manager.name} Raih Lisensi ${nextMeta.subTier}`,
      body: `Setelah menyelesaikan kursus intensif konfederasi ${confed}, manager ${club.name} kini resmi memegang ${nextMeta.label}.`,
      category: 'PELATIH',
      sourceLabel: 'PXF Coaching Academy',
      clubTag: club.name,
      involvesUserClub: true,
      likesCount: '8.7rb',
    };

    return {
      career: {
        ...career,
        leagues: updatedLeagues,
        manager: {
          ...career.manager,
          confederation: confed,
          licenseSubTier: nextMeta.subTier,
          coachingLicense: nextMeta.baseTier,
        },
        finances: [
          {
            id: uid('fin-lic'),
            dateISO: career.currentDateISO,
            label: `Kursus Lisensi ${nextMeta.subTier} (Manager)`,
            amountEurM: -nextMeta.minCourseCostEurM,
            category: 'STAF' as const,
          },
          ...career.finances,
        ].slice(0, 80),
        news: [newsItem, ...career.news].slice(0, 90),
      },
      message: `Selamat! Anda resmi mengantongi lisensi ${nextMeta.subTier}.`,
      ok: true,
    };
  }

  const member = (career.coachingStaff || []).find((m) => m.id === targetId);
  if (!member) return { career, message: 'Staf tidak ditemukan.', ok: false };
  const nextMeta = getNextLicenseMeta(member.licenseConfed, member.licenseSubTier);
  if (!nextMeta) {
    return { career, message: `${member.name} sudah mengantongi lisensi puncak ${member.licenseSubTier}!`, ok: false };
  }
  if (member.upgradingToLicense) {
    return { career, message: `${member.name} sedang menempuh kursus ${member.upgradingToLicense}.`, ok: false };
  }
  if (club.transferBudgetEurM < nextMeta.minCourseCostEurM) {
    return {
      career,
      message: `Dana tidak cukup untuk membiayai kursus ${nextMeta.subTier} (€${nextMeta.minCourseCostEurM.toFixed(2)}M).`,
      ok: false,
    };
  }

  const finishDateISO = addDaysISO(career.currentDateISO, nextMeta.courseDays);
  const updatedLeagues = {
    ...career.leagues,
    [career.userLeagueKey]: {
      ...league,
      divisions: league.divisions.map((d, di) =>
        di !== career.userDivIndex
          ? d
          : {
              ...d,
              clubs: d.clubs.map((c) =>
                c.id === club.id
                  ? { ...c, transferBudgetEurM: Math.round((c.transferBudgetEurM - nextMeta.minCourseCostEurM) * 100) / 100 }
                  : c
              ),
            }
      ),
    },
  };

  return {
    career: {
      ...career,
      leagues: updatedLeagues,
      coachingStaff: (career.coachingStaff || []).map((m) =>
        m.id === member.id
          ? {
              ...m,
              upgradingToLicense: nextMeta.subTier,
              licenseUpgradeFinishISO: finishDateISO,
            }
          : m
      ),
      finances: [
        {
          id: uid('fin-slic'),
          dateISO: career.currentDateISO,
          label: `Beasiswa Lisensi ${nextMeta.subTier}: ${member.name}`,
          amountEurM: -nextMeta.minCourseCostEurM,
          category: 'STAF' as const,
        },
        ...career.finances,
      ].slice(0, 80),
    },
    message: `${member.name} diberangkatkan ke kursus ${nextMeta.subTier}. Lulus pada ${finishDateISO}!`,
    ok: true,
  };
}

export function updateLeagueRuleConfig(
  career: CareerState,
  leagueKey: string,
  patch: Partial<LeagueRuleConfig>
): { career: CareerState; message: string } {
  const league = career.leagues[leagueKey];
  if (!league) return { career, message: 'Liga tidak ditemukan.' };
  const current = league.ruleConfig || getDefaultRuleConfigForLeague(leagueKey, league.continent);
  const safeNum = (v: unknown, fallback: number) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback;
  const updated: LeagueRuleConfig = {
    ...current,
    ...patch,
    foreignPlayerLimit: Math.max(3, Math.min(25, safeNum(patch.foreignPlayerLimit, current.foreignPlayerLimit))),
    homegrownMin: Math.max(0, Math.min(18, safeNum(patch.homegrownMin, current.homegrownMin))),
    maxSubsPerMatch: Math.max(3, Math.min(7, safeNum(patch.maxSubsPerMatch, current.maxSubsPerMatch))),
    maxSubWindows: Math.max(2, Math.min(5, safeNum(patch.maxSubWindows, current.maxSubWindows))),
    salaryCapValue: Math.max(0, Math.min(150, safeNum(patch.salaryCapValue, current.salaryCapValue))),
  };

  const newsItem: NewsItem = {
    id: uid('n-rule'),
    dateISO: career.currentDateISO,
    title: `REGULASI LIGA: ${league.name} Terapkan Aturan Baru ${updated.confederation}`,
    body: `Komisi ${updated.confederation} memperbarui regulasi ${league.name}: batas asing ${updated.foreignPlayerLimit}, kuota lokal ${updated.homegrownMin}, pergantian ${updated.maxSubsPerMatch} pemain (${updated.maxSubWindows} jendela), serta kebijakan finansial ${updated.salaryCapMode === 'NONE' ? 'Bebas' : updated.salaryCapMode === 'SCR_PCT' ? `SCR ${updated.salaryCapValue}%` : `Cap €${updated.salaryCapValue}M`}.`,
    category: 'LIGA',
    sourceLabel: `${updated.confederation} Official`,
    involvesUserClub: leagueKey === career.userLeagueKey,
    likesCount: '14.5rb',
  };

  return {
    career: {
      ...career,
      leagues: {
        ...career.leagues,
        [leagueKey]: {
          ...league,
          ruleConfig: updated,
        },
      },
      news: [newsItem, ...career.news].slice(0, 90),
    },
    message: `Regulasi ${league.name} (${updated.confederation}) berhasil diperbarui.`,
  };
}

export function resolveUserDualNationality(
  career: CareerState,
  playerId: string,
  chosenNationality: string
): CareerState {
  const resolvePlayer = (p: Player): Player => {
    if (p.id !== playerId) return p;
    return {
      ...p,
      nationality: chosenNationality,
      secondaryNationality: undefined,
      nationalityLocked: true,
    };
  };

  const nextUserSquad = (career.squads[career.userClubId] || []).map(resolvePlayer);
  const nextAcademy = (career.academyPlayers || []).map(resolvePlayer);
  const nextPending = (career.pendingDualNationalityIds || []).filter((id) => id !== playerId);

  const targetPlayer =
    nextUserSquad.find((p) => p.id === playerId) || nextAcademy.find((p) => p.id === playerId);
  const userClubName =
    career.leagues[career.userLeagueKey]?.divisions[career.userDivIndex]?.clubs.find(
      (c) => c.id === career.userClubId
    )?.name || 'Klub Anda';

  const newsItem: NewsItem | null = targetPlayer
    ? {
        id: uid('n-nat'),
        dateISO: career.currentDateISO,
        title: `PASPOR PERMANEN: ${targetPlayer.name} Resmi Pilih Timnas ${chosenNationality}`,
        body: `Menginjak usia 18 tahun, talenta muda ${userClubName} ini resmi mengunci status kewarganegaraan tunggal untuk membela ${chosenNationality} di level internasional.`,
        category: 'KLUB',
        sourceLabel: 'FIFA Eligibility Desk',
        clubTag: userClubName,
        playerTag: targetPlayer.name,
        involvesUserClub: true,
        likesCount: '16.8rb',
      }
    : null;

  return {
    ...career,
    squads: {
      ...career.squads,
      [career.userClubId]: nextUserSquad,
    },
    academyPlayers: nextAcademy,
    pendingDualNationalityIds: nextPending,
    news: newsItem ? [newsItem, ...career.news].slice(0, 90) : career.news,
  };
}

export function processAge18DualNationalities(career: CareerState): CareerState {
  const pendingIds = new Set(career.pendingDualNationalityIds || []);
  const userClubSquad = career.squads[career.userClubId] || [];

  for (const p of userClubSquad) {
    if (p.age >= 18 && p.secondaryNationality && !p.nationalityLocked) {
      pendingIds.add(p.id);
    }
  }
  for (const ap of career.academyPlayers || []) {
    if (ap.age >= 18 && ap.secondaryNationality && !ap.nationalityLocked) {
      pendingIds.add(ap.id);
    }
  }

  // Auto-lock AI players & transfer pool >= 18 who still have secondaryNationality
  const lockAuto = (p: Player): Player => {
    if (p.age >= 18 && (p.secondaryNationality || !p.nationalityLocked)) {
      return {
        ...p,
        secondaryNationality: undefined,
        nationalityLocked: true,
      };
    }
    return p;
  };

  const nextSquads: Record<string, Player[]> = {};
  for (const [cid, list] of Object.entries(career.squads)) {
    nextSquads[cid] = cid === career.userClubId ? list : list.map(lockAuto);
  }

  return {
    ...career,
    squads: nextSquads,
    transferPool: career.transferPool.map(lockAuto),
    pendingDualNationalityIds: Array.from(pendingIds),
  };
}

export function advanceStaffSystemsOnDate(career: CareerState): CareerState {
  let working = { ...career };
  const dateISO = working.currentDateISO;
  const addedNews: NewsItem[] = [];

  // 1. Auto-resolve pending staff negotiations after 2-day waiting period
  const dueOfferIds = (working.staffNegotiations || [])
    .filter((offer) => offer.status === 'PENDING' && dateISO >= offer.expiresDateISO)
    .map((offer) => offer.id);
  for (const offerId of dueOfferIds) {
    const resolved = acceptOrFinalizeStaffNegotiation(working, offerId);
    working = resolved.career;
  }

  // 2. Complete sponsored staff license upgrades
  working.coachingStaff = (working.coachingStaff || []).map((m) => {
    if (m.upgradingToLicense && m.licenseUpgradeFinishISO && dateISO >= m.licenseUpgradeFinishISO) {
      const nextSub = m.upgradingToLicense;
      const nextBase = subTierToBaseLicense(m.licenseConfed, nextSub);
      const nextAbility = Math.min(99, m.ability + 3);
      addedNews.push({
        id: uid('n-stlic'),
        dateISO,
        title: `Staf ${m.name} Lulus Lisensi ${nextSub}`,
        body: `Program pengembangan staf sukses: ${m.name} resmi naik ke ${nextSub} (Kemampuan +3 menjadi ${nextAbility}).`,
        category: 'PELATIH',
        sourceLabel: 'PXF Coaching Academy',
        involvesUserClub: true,
        likesCount: '6.3rb',
      });
      return {
        ...m,
        licenseSubTier: nextSub,
        baseLicense: nextBase,
        ability: nextAbility,
        upgradingToLicense: undefined,
        licenseUpgradeFinishISO: undefined,
      };
    }
    return m;
  });

  // 3. Periodic AI Club Coach Carousel (every ~14 days, mid-season sackings & hires)
  const dayNum = Number(dateISO.slice(8, 10));
  if (dayNum === 5 || dayNum === 19) {
    const league = working.leagues[working.userLeagueKey];
    const standings = league?.divisions[working.userDivIndex]?.standings || [];
    if (standings.length >= 12) {
      const struggling = standings
        .filter((s) => s.clubId !== working.userClubId && s.played >= 6)
        .slice(-3);
      const targetRow = struggling[dayNum % Math.max(1, struggling.length)];
      if (targetRow && targetRow.lost >= 3) {
        const aiCoaches = { ...(working.aiClubCoaches || {}) };
        const oldName = aiCoaches[targetRow.clubId] || 'Pelatih Kepala';
        const replacementCandidates = ['Thomas Frank', 'Thiago Motta', 'Ange Postecoglou', 'Kieran McKenna', 'Nuno Espirito Santo', 'Marco Silva', 'Paul Munster', 'Jan Olde Riekerink'];
        const newCoach =
          replacementCandidates[(targetRow.clubName.length + dayNum) % replacementCandidates.length];
        if (oldName !== newCoach) {
          aiCoaches[targetRow.clubId] = newCoach;
          working.aiClubCoaches = aiCoaches;
          addedNews.push({
            id: uid('n-aicoach'),
            dateISO,
            title: `BREAKING: ${targetRow.clubName} Pecat ${oldName}, Rekrut ${newCoach}!`,
            body: `Rentetan hasil buruk di ${league.name} (${targetRow.lost} kalah) membuat direksi ${targetRow.clubName} mengambil langkah tegas mengganti pelatih demi keluar dari krisis.`,
            category: 'BREAKING',
            sourceLabel: 'PXF Breaking News',
            clubTag: targetRow.clubName,
            involvesUserClub: false,
            likesCount: '41.2rb',
          });
        }
      }
    }
  }

  if (addedNews.length > 0) {
    working.news = [...addedNews, ...working.news].slice(0, 90);
  }

  return working;
}

export { canCoachClubWithConfedLicense };
