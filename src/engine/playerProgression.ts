import {
  applyPlayerExpDelta,
  computeRationalMarketValue,
  EXP_CONSTANTS,
  TrackedAttrKey,
} from './expAndMarket';
import {
  ClubProfile,
  CompetitionKey,
  FifaCountry,
  GymPlayerExpGain,
  GymProgramKey,
  GymSessionSummary,
  LeagueData,
  MarketValuePoint,
  Player,
  TrainingFocus,
} from '../types/game';

export interface PotentialProjection {
  trend: 'NAIK' | 'TURUN' | 'STABIL';
  projectedOvr: number;
  delta: number;
  projectedValueEurM: number;
  reasons: string[];
}

export function clampSkill(v: number, min = 35, max = 99): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

export function calculateOvrFromAttributes(player: Player): number {
  const a = player.attributes;
  if (player.pos === 'GK') {
    const div = a.div ?? clampSkill(a.gkReflex + 1);
    const han = a.han ?? clampSkill(a.gkReflex - 1);
    const kic = a.kic ?? clampSkill(a.pas);
    const ref = a.ref ?? clampSkill(a.gkReflex + 1);
    const spd = a.spd ?? clampSkill(a.pac);
    const gkPos = a.pos ?? clampSkill(a.def);
    return clampSkill(
      div * 0.21 + han * 0.20 + kic * 0.12 + ref * 0.23 + spd * 0.06 + gkPos * 0.18,
      45,
      96
    );
  }
  const pac = a.pac ?? a.speed;
  const sho = a.sho ?? a.attack;
  const pas = a.pas ?? a.teamwork;
  const dri = a.dri ?? a.dribbling;
  const def = a.def ?? a.defending;
  const phy = a.phy ?? a.strength;

  if (player.pos === 'DF') {
    return clampSkill(
      def * 0.36 + phy * 0.24 + pac * 0.16 + pas * 0.14 + dri * 0.07 + sho * 0.03,
      45,
      96
    );
  }
  if (player.pos === 'MF') {
    return clampSkill(
      pas * 0.28 + dri * 0.24 + phy * 0.14 + sho * 0.14 + pac * 0.11 + def * 0.09,
      45,
      96
    );
  }
  return clampSkill(
    sho * 0.32 + pac * 0.24 + dri * 0.24 + pas * 0.10 + phy * 0.08 + def * 0.02,
    45,
    96
  );
}

export function computeMarketValueFromOvr(
  ovr: number,
  age: number,
  potential: number,
  goals: number,
  assists: number,
  clubReputation = 75
): number {
  const ovrBase =
    ovr >= 88
      ? 95 + (ovr - 88) * 24
      : ovr >= 83
      ? 40 + (ovr - 83) * 11
      : ovr >= 78
      ? 14 + (ovr - 78) * 5.2
      : ovr >= 72
      ? 2.8 + (ovr - 72) * 1.8
      : Math.max(0.15, 0.25 + Math.max(0, ovr - 60) * 0.2);

  const ageFactor =
    age <= 21 ? 1.24 : age <= 25 ? 1.15 : age <= 28 ? 1.0 : age <= 31 ? 0.72 : age <= 34 ? 0.42 : 0.2;
  const potentialGapBonus = Math.max(0, potential - ovr) * 0.035;
  const formBonus = Math.min(0.32, goals * 0.015 + assists * 0.012);
  const repFactor = 0.78 + (clubReputation / 100) * 0.35;

  const raw = ovrBase * ageFactor * (1 + potentialGapBonus + formBonus) * repFactor;
  if (raw < 1) return Math.max(0.1, Math.round(raw * 20) / 20);
  return Math.max(0.2, Math.round(raw * 10) / 10);
}

/**
 * Computes dynamic player potential projection & trend ("NAIK" | "TURUN" | "STABIL")
 * based on minutes played, goals, assists, chances created, age, training focus,
 * injury history, chemistry, and club stature.
 */
export function computeDynamicPlayerPotential(
  player: Player,
  trainingFocus: TrainingFocus = 'Seimbang',
  clubReputation = 78
): PotentialProjection {
  let score = 0;
  const reasons: string[] = [];

  const mins = player.minutesPlayed || 0;
  if (mins >= 900 || player.appearances >= 12) {
    score += 1.6;
    reasons.push(`Menit bermain tinggi (${mins} mnt / ${player.appearances} laga)`);
  } else if (mins >= 300 || player.appearances >= 4) {
    score += 0.6;
  } else if (player.appearances >= 5 && mins < 180) {
    score -= 0.9;
    reasons.push('Minim menit bermain');
  }

  const gA = player.goals + player.assists;
  const chances = player.chancesCreated || 0;
  if (player.pos === 'GK') {
    if (player.avgRating >= 7.1 && player.appearances >= 3) {
      score += 1.2;
      reasons.push(`Performa kiper solid (${player.avgRating})`);
    }
  } else if (gA >= 10 || chances >= 20) {
    score += 1.8;
    reasons.push(`Kontribusi tajam (${player.goals}G, ${player.assists}A, ${chances} peluang)`);
  } else if (gA >= 4 || chances >= 8) {
    score += 0.8;
  }

  if (player.age <= 22) {
    score += 2.2;
    reasons.push(`Usia emas perkembangan (${player.age} thn)`);
  } else if (player.age <= 26) {
    score += 0.8;
  } else if (player.age >= 33) {
    score -= 2.1;
    reasons.push(`Faktor usia senior (${player.age} thn)`);
  } else if (player.age >= 30) {
    score -= 0.9;
  }

  const matchesTraining =
    trainingFocus === 'Seimbang' ||
    (trainingFocus === 'Finishing' && (player.pos === 'FW' || player.pos === 'MF')) ||
    (trainingFocus === 'Pertahanan' && (player.pos === 'DF' || player.pos === 'GK')) ||
    (trainingFocus === 'Taktik' && player.pos === 'MF') ||
    (trainingFocus === 'Fisik' && player.age <= 27);
  if (matchesTraining && trainingFocus !== 'Seimbang') {
    score += 0.7;
    reasons.push(`Cocok dengan program latihan ${trainingFocus}`);
  }

  const chem = player.chemistry ?? 75;
  if (chem >= 82 && player.attributes.teamwork >= 78) {
    score += 0.9;
    reasons.push(`Kekompakan tim tinggi (${chem}%)`);
  } else if (chem < 58) {
    score -= 0.9;
    reasons.push(`Kekompakan tim rendah (${chem}%)`);
  }

  const injuriesCount = player.injuryHistory?.length || 0;
  if (injuriesCount >= 2 || player.injuryMatchesLeft > 0) {
    score -= 1.2 + Math.min(1.5, injuriesCount * 0.4);
    reasons.push(`Riwayat cedera (${injuriesCount}x) menghambat progres`);
  }

  if (clubReputation >= 84 && player.age <= 25) {
    score += 0.6;
  } else if (clubReputation < 68 && player.ovr >= 80) {
    score -= 0.5;
  }

  const ceilingGap = Math.max(0, player.potential - player.ovr);
  let delta = Math.round(score);
  if (delta > 0) {
    delta = Math.min(Math.max(1, ceilingGap > 0 ? ceilingGap : 2), Math.min(5, delta));
  } else if (delta < 0) {
    delta = Math.max(-4, delta);
  }

  if (player.age >= 34 && delta > 0) delta = 0;
  if (player.age <= 21 && ceilingGap >= 4 && delta <= 0 && injuriesCount === 0) {
    delta = 1;
  }

  const projectedOvr = clampSkill(player.ovr + delta, 50, 96);
  const actualDelta = projectedOvr - player.ovr;
  const trend: 'NAIK' | 'TURUN' | 'STABIL' =
    actualDelta > 0 ? 'NAIK' : actualDelta < 0 ? 'TURUN' : 'STABIL';

  const projectedValueEurM = computeMarketValueFromOvr(
    projectedOvr,
    player.age + 1,
    Math.max(player.potential, projectedOvr),
    player.goals,
    player.assists,
    clubReputation
  );

  if (reasons.length === 0) {
    reasons.push('Performa konsisten sesuai rata-rata klub');
  }

  return {
    trend,
    projectedOvr,
    delta: actualDelta,
    projectedValueEurM,
    reasons: reasons.slice(0, 4),
  };
}

export interface MatchStatUpdateInput {
  starterIds?: string[];
  goalsByName: Record<string, number>;
  assistsByName: Record<string, number>;
  chancesByName: Record<string, number>;
  savesByName?: Record<string, number>;
  yellowByName?: Record<string, number>;
  redByName?: Record<string, number>;
  liveFitnessById?: Record<string, number>;
  liveInjuredIds?: string[];
  competitionScope?: 'LEAGUE' | 'CUP';
  concededGoals?: number;
  wonMatch: boolean;
  drewMatch: boolean;
}

/**
 * Applies Global Card Accumulation Suspension rules:
 * - League: thresholds at 5 (1 match), 10 (2 matches), 15 (3 matches), 20+ (4 matches / commission)
 * - Continental Cups (UCL/UEL/UECL/ACL/LIBERTADORES/CONCACAF): initial at 3 yellows, then 5, 7, 9... (1 match)
 */
export function evaluateCardAccumulationSuspension(
  prevYellows: number,
  addedYellows: number,
  addedReds: number,
  scope: 'LEAGUE' | 'CUP'
): { nextYellows: number; banMatches: number } {
  const nextYellows = prevYellows + addedYellows;
  let banMatches = addedReds > 0 ? addedReds : 0;

  if (addedYellows > 0) {
    if (scope === 'LEAGUE') {
      const thresholds: { at: number; ban: number }[] = [
        { at: 5, ban: 1 },
        { at: 10, ban: 2 },
        { at: 15, ban: 3 },
        { at: 20, ban: 4 },
      ];
      for (const th of thresholds) {
        if (prevYellows < th.at && nextYellows >= th.at) {
          banMatches += th.ban;
        }
      }
      // Every additional 5 yellows beyond 20 also adds commission sanction
      if (nextYellows > 20) {
        const prevStep = Math.floor(prevYellows / 5);
        const nextStep = Math.floor(nextYellows / 5);
        if (nextStep > Math.max(4, prevStep)) {
          banMatches += 3;
        }
      }
    } else {
      // Continental Cups: 3, then odd accumulation (5, 7, 9, ...)
      for (let t = 3; t <= nextYellows; t += 2) {
        if (prevYellows < t && nextYellows >= t) {
          banMatches += 1;
        }
      }
    }
  }

  return { nextYellows, banMatches };
}

/**
 * Updates live match stats, minutes, chances created, clean sheets, saves, tackles,
 * chemistry, potential injuries, disciplinary bans, mid-season OVR changes, and market value snapshots.
 */
export function applyLiveMatchDevelopment(
  squad: Player[],
  input: MatchStatUpdateInput,
  trainingFocus: TrainingFocus,
  clubReputation: number,
  dateISO: string,
  rng: () => number = Math.random,
  physioBonus = 0
): Player[] {
  const starterSet = new Set(input.starterIds || squad.slice(0, 11).map((p) => p.id));
  const injuredInLiveSet = new Set(input.liveInjuredIds || []);
  const scope: 'LEAGUE' | 'CUP' = input.competitionScope || 'LEAGUE';
  const cleanSheet = (input.concededGoals ?? 1) === 0;

  return squad.map((p, idx) => {
    const isInjured = p.injuryMatchesLeft > 0;
    const isSuspendedThisMatch =
      scope === 'LEAGUE'
        ? (p.suspendedMatchesLeft || 0) > 0
        : (p.cupSuspendedMatchesLeft || 0) > 0;
    const isStarter = starterSet.has(p.id) || (!input.starterIds && idx < 11);
    const hasLiveRecord = Boolean(input.liveFitnessById && p.id in input.liveFitnessById);
    const played =
      !isInjured &&
      !isSuspendedThisMatch &&
      (hasLiveRecord || isStarter || idx < 14);

    if (!played) {
      return {
        ...p,
        injuryMatchesLeft: Math.max(0, p.injuryMatchesLeft - 1),
        suspendedMatchesLeft:
          scope === 'LEAGUE'
            ? Math.max(0, (p.suspendedMatchesLeft || 0) - 1)
            : p.suspendedMatchesLeft || 0,
        cupSuspendedMatchesLeft:
          scope === 'CUP'
            ? Math.max(0, (p.cupSuspendedMatchesLeft || 0) - 1)
            : p.cupSuspendedMatchesLeft || 0,
        fitness: Math.min(100, p.fitness + 6 + physioBonus),
      };
    }

    const minsAdded = isStarter ? 82 + Math.floor(rng() * 9) : 18 + Math.floor(rng() * 20);
    const g = input.goalsByName[p.name] || 0;
    const a = input.assistsByName[p.name] || 0;
    const c =
      input.chancesByName[p.name] ||
      (p.pos === 'FW' || p.pos === 'MF' ? (rng() < 0.45 ? 1 : 0) : 0);
    const sv =
      (input.savesByName?.[p.name] || 0) +
      (p.pos === 'GK' && isStarter ? 2 + Math.floor(rng() * 3) : 0);
    const tk =
      p.pos === 'DF' && isStarter
        ? 2 + Math.floor(rng() * 3)
        : p.pos === 'MF' && isStarter
        ? 1 + Math.floor(rng() * 2)
        : 0;
    const yc = input.yellowByName?.[p.name] || 0;
    const rc = input.redByName?.[p.name] || 0;
    const csDelta = cleanSheet && isStarter && (p.pos === 'GK' || p.pos === 'DF') ? 1 : 0;

    const prevScopedYellows = scope === 'LEAGUE' ? (p.leagueYellows || 0) : (p.cupYellows || 0);
    const cardEval = evaluateCardAccumulationSuspension(prevScopedYellows, yc, rc, scope);

    const newApp = p.appearances + 1;
    const newMins = (p.minutesPlayed || 0) + minsAdded;
    const gkBonus = p.pos === 'GK' ? (cleanSheet ? 0.85 : 0) + Math.min(0.6, sv * 0.12) : 0;
    const dfBonus = p.pos === 'DF' ? (cleanSheet ? 0.65 : 0) + Math.min(0.4, tk * 0.08) : 0;
    const matchRating = Math.min(
      9.9,
      Math.max(
        5.5,
        6.3 +
          g * 1.05 +
          a * 0.7 +
          c * 0.25 +
          gkBonus +
          dfBonus -
          rc * 1.1 +
          (input.wonMatch ? 0.35 : input.drewMatch ? 0.05 : -0.25)
      )
    );
    const newAvg =
      p.appearances > 0
        ? Math.round(((p.avgRating * p.appearances + matchRating) / newApp) * 10) / 10
        : Math.round(matchRating * 10) / 10;

    const chemDelta = input.wonMatch ? 2 : input.drewMatch ? 1 : -1;
    const newChem = clampSkill((p.chemistry ?? 75) + chemDelta, 35, 99);

    const liveFitness = input.liveFitnessById?.[p.id];
    const nextFitness =
      typeof liveFitness === 'number'
        ? Math.max(18, Math.min(100, Math.round(liveFitness)))
        : Math.max(42, p.fitness - (isStarter ? 14 : 5));
    let nextInjuryMatches = p.injuryMatchesLeft;
    let nextInjuryHistory = p.injuryHistory || [];
    const fatigueInjuryProb =
      nextFitness < 38 ? 0.18 : nextFitness < 55 ? Math.max(0.02, 0.055 - physioBonus * 0.006) : 0.008;
    if (injuredInLiveSet.has(p.id) || rng() < fatigueInjuryProb) {
      const types = ['Kelelahan Otot Berat', 'Cedera Hamstring', 'Engkel Terkilir'];
      const daysOut = Math.max(5, 7 + Math.floor(rng() * 14) - physioBonus);
      nextInjuryMatches = Math.max(1, Math.round(daysOut / 7));
      nextInjuryHistory = [
        ...nextInjuryHistory,
        {
          dateISO,
          type: types[Math.floor(rng() * types.length)],
          daysOut,
        },
      ];
    }

    const updatedCandidate: Player = {
      ...p,
      appearances: newApp,
      minutesPlayed: newMins,
      goals: p.goals + g,
      assists: p.assists + a,
      chancesCreated: (p.chancesCreated || 0) + c,
      avgRating: newAvg,
      statsExtra: {
        cleanSheets: (p.statsExtra?.cleanSheets || 0) + csDelta,
        saves: (p.statsExtra?.saves || 0) + sv,
        tackles: (p.statsExtra?.tackles || 0) + tk,
        yellowCards: (p.statsExtra?.yellowCards || 0) + yc,
        redCards: (p.statsExtra?.redCards || 0) + rc,
      },
      leagueYellows: scope === 'LEAGUE' ? cardEval.nextYellows : p.leagueYellows || 0,
      cupYellows: scope === 'CUP' ? cardEval.nextYellows : p.cupYellows || 0,
      suspendedMatchesLeft:
        scope === 'LEAGUE'
          ? (p.suspendedMatchesLeft || 0) + cardEval.banMatches
          : p.suspendedMatchesLeft || 0,
      cupSuspendedMatchesLeft:
        scope === 'CUP'
          ? (p.cupSuspendedMatchesLeft || 0) + cardEval.banMatches
          : p.cupSuspendedMatchesLeft || 0,
      fitness: nextFitness,
      chemistry: newChem,
      injuryMatchesLeft: nextInjuryMatches,
      injuryHistory: nextInjuryHistory,
    };

    // Gradual EXP accumulation based on exact match events:
    // - +0.0001 per minute played (1-90)
    // - +0.06 per goal scored
    // - +0.03 per assist
    // - +0.005 for match win
    const effectiveMatchMins = Math.min(90, Math.max(1, minsAdded));
    const eventExpDelta =
      effectiveMatchMins * EXP_CONSTANTS.PER_MINUTE_PLAYED +
      g * EXP_CONSTANTS.PER_GOAL +
      a * EXP_CONSTANTS.PER_ASSIST +
      (input.wonMatch ? EXP_CONSTANTS.MATCH_WIN : 0);

    // Slight role-focused attribute bonus distribution from match performance
    const attrDeltas: Partial<Record<TrackedAttrKey, number>> = {};
    if (p.pos === 'GK') {
      attrDeltas.ref = eventExpDelta + (sv > 0 ? sv * 0.015 : 0);
      attrDeltas.div = eventExpDelta + (cleanSheet ? 0.04 : 0);
      attrDeltas.han = eventExpDelta + (cleanSheet ? 0.03 : 0);
      attrDeltas.pos = eventExpDelta + (cleanSheet ? 0.03 : 0);
      attrDeltas.kic = eventExpDelta;
      attrDeltas.spd = eventExpDelta;
      attrDeltas.teamwork = eventExpDelta + (input.wonMatch ? 0.01 : 0);
    } else {
      attrDeltas.sho = eventExpDelta + g * 0.04;
      attrDeltas.pas = eventExpDelta + a * 0.04 + c * 0.008;
      attrDeltas.dri = eventExpDelta + c * 0.01 + g * 0.015;
      attrDeltas.def = eventExpDelta + tk * 0.012 + (cleanSheet && p.pos === 'DF' ? 0.03 : 0);
      attrDeltas.pac = eventExpDelta + (effectiveMatchMins >= 70 ? 0.008 : 0);
      attrDeltas.phy = eventExpDelta + (effectiveMatchMins >= 70 ? 0.008 : 0);
      attrDeltas.teamwork = eventExpDelta + a * 0.02 + (input.wonMatch ? 0.01 : 0);
    }

    const expRes = applyPlayerExpDelta(updatedCandidate, eventExpDelta, attrDeltas);
    const nextAttrs = expRes.player.attributes;
    const nextOvr = expRes.player.ovr;

    // Outfielder invariant
    if (p.pos !== 'GK') {
      nextAttrs.gkReflex = 10;
    }

    const nextMarketValue =
      nextOvr !== p.ovr
        ? computeRationalMarketValue(expRes.player, { clubReputation }).valueEurM
        : p.marketValueEurM;

    const existingHist: MarketValuePoint[] = p.marketValueHistory || [
      { label: 'Agu 26', valueEurM: p.marketValueEurM, ovr: p.ovr },
    ];
    const shouldAppendHist = nextOvr !== p.ovr;
    const labelMonth = dateISO.slice(0, 7);
    const nextHist = shouldAppendHist
      ? [
          ...existingHist.filter((h) => h.label !== labelMonth).slice(-11),
          { label: labelMonth, valueEurM: nextMarketValue, ovr: nextOvr },
        ]
      : existingHist;

    return {
      ...expRes.player,
      attributes: nextAttrs,
      ovr: nextOvr,
      potential: Math.max(p.potential, nextOvr),
      marketValueEurM: nextMarketValue,
      marketValueHistory: nextHist,
    };
  });
}

/**
 * Applies end-of-season player progression (age +1, dynamic OVR up/down/flat,
 * updated market value curve, reset seasonal match counters).
 */
export function applySquadSeasonProgression(
  squad: Player[],
  trainingFocus: TrainingFocus,
  club: ClubProfile,
  newSeasonLabel: string
): Player[] {
  return squad.map((p) => {
    const proj = computeDynamicPlayerPotential(p, trainingFocus, club.reputation);
    const stepDelta =
      proj.delta > 1 ? Math.min(3, Math.ceil(proj.delta * 0.7)) : proj.delta;
    const nextOvr = clampSkill(p.ovr + stepDelta, 50, 96);
    const nextAge = p.age + 1;
    const nextVal = computeMarketValueFromOvr(
      nextOvr,
      nextAge,
      Math.max(p.potential, nextOvr),
      p.goals,
      p.assists,
      club.reputation
    );
    const hist: MarketValuePoint[] = [
      ...(p.marketValueHistory || []).slice(-7),
      { label: newSeasonLabel, valueEurM: nextVal, ovr: nextOvr },
    ];

    return {
      ...p,
      age: nextAge,
      ovr: nextOvr,
      potential: nextAge >= 30 ? Math.max(nextOvr, p.potential - 1) : Math.max(p.potential, nextOvr),
      marketValueEurM: nextVal,
      marketValueHistory: hist,
      appearances: 0,
      minutesPlayed: 0,
      goals: 0,
      assists: 0,
      chancesCreated: 0,
      avgRating: 0,
      statsExtra: { cleanSheets: 0, saves: 0, tackles: 0, yellowCards: 0, redCards: 0 },
      leagueYellows: 0,
      cupYellows: 0,
      suspendedMatchesLeft: 0,
      cupSuspendedMatchesLeft: 0,
      injuryMatchesLeft: 0,
      fitness: 96,
    };
  });
}

/**
 * Official FIFA Men's World Ranking SUM formula (https://inside.fifa.com):
 * P_new = P_old + I * (W - W_e)
 * W_e = 1 / (10^(-dr / 600) + 1), where dr = P_old(team) - P_old(opponent)
 * In knockout rounds of final competitions, teams do not lose points (clamp delta >= 0).
 */
export function applyFifaMatchRankingUpdate(
  rankings: FifaCountry[],
  teamAName: string,
  teamBName: string,
  goalsA: number,
  goalsB: number,
  importanceI: 5 | 10 | 15 | 25 | 35 | 40 | 50 | 60 = 50,
  options?: { decidedByPenaltiesWinner?: 'A' | 'B'; isKnockoutStage?: boolean }
): FifaCountry[] {
  const idxA = rankings.findIndex((c) => c.name === teamAName);
  const idxB = rankings.findIndex((c) => c.name === teamBName);
  if (idxA < 0 || idxB < 0) return rankings;

  const teamA = rankings[idxA];
  const teamB = rankings[idxB];
  const drA = teamA.points - teamB.points;
  const drB = teamB.points - teamA.points;

  const weA = 1 / (Math.pow(10, -drA / 600) + 1);
  const weB = 1 / (Math.pow(10, -drB / 600) + 1);

  let wA = goalsA > goalsB ? 1 : goalsA < goalsB ? 0 : 0.5;
  let wB = goalsB > goalsA ? 1 : goalsB < goalsA ? 0 : 0.5;
  if (goalsA === goalsB && options?.decidedByPenaltiesWinner) {
    wA = options.decidedByPenaltiesWinner === 'A' ? 0.75 : 0.5;
    wB = options.decidedByPenaltiesWinner === 'B' ? 0.75 : 0.5;
  }

  let deltaA = importanceI * (wA - weA);
  let deltaB = importanceI * (wB - weB);
  if (options?.isKnockoutStage) {
    deltaA = Math.max(0, deltaA);
    deltaB = Math.max(0, deltaB);
  }

  const next = rankings.map((c, idx) => {
    if (idx === idxA) {
      return { ...c, points: Math.max(500, Math.round((c.points + deltaA) * 100) / 100) };
    }
    if (idx === idxB) {
      return { ...c, points: Math.max(500, Math.round((c.points + deltaB) * 100) / 100) };
    }
    return c;
  });

  return [...next]
    .sort((a, b) => b.points - a.points)
    .map((c, i) => ({ ...c, prevRank: c.rank, rank: i + 1 }));
}

/**
 * UEFA Annex D.5 League Phase bonus points (exact 2024/25+ scale, thousandth precision):
 * - UCL ranks 1-24: 12.000 down to 6.250 (-0.250/rank); 25-36: 6.000 base
 * - UEL ranks 1-24: 6.000 down to 0.250 (-0.250/rank); 25-36: 0
 * - UECL ranks 1-16: 4.000 down to 0.250 (-0.250/rank); 17-36: 0
 */
export function computeUefaLeaguePhaseBonus(
  compKey: CompetitionKey,
  rank: number
): number {
  if (compKey === 'UCL') {
    if (rank <= 24) return Math.round((12.25 - rank * 0.25) * 1000) / 1000;
    return 6.0;
  }
  if (compKey === 'UEL') {
    if (rank <= 24) return Math.round((6.25 - rank * 0.25) * 1000) / 1000;
    return 0;
  }
  if (compKey === 'UECL') {
    if (rank <= 16) return Math.round((4.25 - rank * 0.25) * 1000) / 1000;
    return 0;
  }
  return 0;
}

export interface ContinentalSlotQuota {
  leagueKey: string;
  leagueName: string;
  country: string;
  flag: string;
  continent: LeagueData['continent'];
  assocCoeff5Y: number;
  assocHistory: number[];
  primaryCupName: string;
  primaryDirect: number;
  primaryPlayoff: number;
  secondaryDirect: number;
  secondaryPlayoff: number;
  tertiaryDirect: number;
  tertiaryPlayoff: number;
  totalContinentalSlots: number;
}

/**
 * Aggregates League (Association) Coefficients and derives dynamic continental direct + playoff slots
 * (UCL/UEL/UECL in Europe, AFC Champions in Asia, Libertadores in Americas/Concacaf).
 */
export function computeContinentalSlotQuotas(
  leagues: Record<string, LeagueData>
): ContinentalSlotQuota[] {
  const list = Object.values(leagues).map((l) => {
    const history = l.assocCoeffHistory && l.assocCoeffHistory.length > 0 ? l.assocCoeffHistory : [2.5, 2.5, 2.5, 2.5, 2.5];
    const coeff5Y =
      typeof l.assocCoeff5Y === 'number'
        ? Math.round(l.assocCoeff5Y * 1000) / 1000
        : Math.round(history.reduce((s, v) => s + v, 0) * 1000) / 1000;
    return { league: l, coeff5Y, history };
  });

  list.sort((a, b) => b.coeff5Y - a.coeff5Y);

  // Separate ranking per confederation for realistic slot tiers
  const euroOrdered = list.filter((x) => x.league.continent === 'EROPA');
  const asiaOrdered = list.filter((x) => x.league.continent === 'ASIA');
  const amerOrdered = list.filter((x) => x.league.continent === 'AMERIKA');

  return list.map(({ league, coeff5Y, history }) => {
    if (league.continent === 'EROPA') {
      const confRank = euroOrdered.findIndex((x) => x.league.key === league.key) + 1;
      const primaryDirect = confRank <= 4 ? 4 : confRank === 5 ? 3 : 2;
      const primaryPlayoff = confRank <= 4 ? 0 : confRank <= 6 ? 1 : 2;
      const secondaryDirect = confRank <= 5 ? 2 : 1;
      const secondaryPlayoff = confRank <= 5 ? 0 : 1;
      const tertiaryDirect = confRank <= 4 ? 0 : 1;
      const tertiaryPlayoff = confRank <= 4 ? 1 : 1;
      return {
        leagueKey: league.key,
        leagueName: league.name,
        country: league.country,
        flag: league.flag,
        continent: league.continent,
        assocCoeff5Y: coeff5Y,
        assocHistory: history,
        primaryCupName: 'UCL / UEL / UECL',
        primaryDirect,
        primaryPlayoff,
        secondaryDirect,
        secondaryPlayoff,
        tertiaryDirect,
        tertiaryPlayoff,
        totalContinentalSlots:
          primaryDirect +
          primaryPlayoff +
          secondaryDirect +
          secondaryPlayoff +
          tertiaryDirect +
          tertiaryPlayoff,
      };
    }

    if (league.continent === 'ASIA') {
      const confRank = asiaOrdered.findIndex((x) => x.league.key === league.key) + 1;
      const primaryDirect = confRank === 1 ? 3 : confRank === 2 ? 2 : 1;
      const primaryPlayoff = confRank === 1 ? 1 : confRank <= 3 ? 1 : 1;
      return {
        leagueKey: league.key,
        leagueName: league.name,
        country: league.country,
        flag: league.flag,
        continent: league.continent,
        assocCoeff5Y: coeff5Y,
        assocHistory: history,
        primaryCupName: 'AFC Champions Elite',
        primaryDirect,
        primaryPlayoff,
        secondaryDirect: 1,
        secondaryPlayoff: confRank <= 2 ? 0 : 1,
        tertiaryDirect: 0,
        tertiaryPlayoff: 0,
        totalContinentalSlots: primaryDirect + primaryPlayoff + 1 + (confRank <= 2 ? 0 : 1),
      };
    }

    const confRank = amerOrdered.findIndex((x) => x.league.key === league.key) + 1;
    const isBrasil = league.key === 'brazil';
    const primaryDirect = confRank === 1 ? 4 : 3;
    const primaryPlayoff = confRank === 1 ? 2 : 1;
    return {
      leagueKey: league.key,
      leagueName: league.name,
      country: league.country,
      flag: league.flag,
      continent: league.continent,
      assocCoeff5Y: coeff5Y,
      assocHistory: history,
      primaryCupName: isBrasil ? 'Copa Libertadores' : 'CONCACAF Champions',
      primaryDirect,
      primaryPlayoff,
      secondaryDirect: isBrasil ? 4 : 1,
      secondaryPlayoff: 0,
      tertiaryDirect: 0,
      tertiaryPlayoff: 0,
      totalContinentalSlots: primaryDirect + primaryPlayoff + (isBrasil ? 4 : 1),
    };
  });
}

/**
 * Computes effective UEFA Annex D 5Y Club Coefficient (max of club 5Y sum and 20% association floor)
 * and tie-breaks strictly per Annex D.8:
 * 1) Effective 5Y Coeff -> 2) Most recent season coeff -> 3) Second most recent -> ... -> 4) Base OVR
 */
export function getEffectiveClubCoefficients(
  club: ClubProfile,
  leagueAssoc5Y = 0
): { coeff5Y: number; coeff10Y: number; history: number[] } {
  const hist = club.seasonCoeffHistory || [];
  const last5 = hist.slice(-5);
  const club5Y =
    typeof club.coeff5Y === 'number'
      ? club.coeff5Y
      : last5.reduce((s, v) => s + v, 0) + (club.seasonCoeffCurrent || 0);
  const floor20 = Math.round(leagueAssoc5Y * 0.2 * 1000) / 1000;
  const effective5Y = Math.round(Math.max(club5Y, floor20) * 1000) / 1000;
  const club10Y =
    typeof club.coeff10Y === 'number'
      ? club.coeff10Y
      : Math.round((hist.reduce((s, v) => s + v, 0) + (club.seasonCoeffCurrent || 0)) * 1000) / 1000;
  return {
    coeff5Y: effective5Y,
    coeff10Y: Math.max(effective5Y, club10Y),
    history: hist,
  };
}

export const GYM_PROGRAMS: {
  key: GymProgramKey;
  label: string;
  desc: string;
  targetStats: string;
}[] = [
  {
    key: 'KEKUATAN_STAMINA',
    label: 'Kekuatan & Ketahanan Gym',
    desc: 'Fokus beban inti, daya tahan fisik, dan pemulihan stamina.',
    targetStats: '+Kekuatan, +Fisik, +Stamina',
  },
  {
    key: 'KECEPATAN_KELINCAHAN',
    label: 'Sprint & Kelincahan',
    desc: 'Latihan eksplosif sprint pendek, kelincahan, dan kontrol bola cepat.',
    targetStats: '+Kecepatan, +Pace, +Dribbling',
  },
  {
    key: 'FINISHING_TEMBAKAN',
    label: 'Penyelesaian Akhir & Tembakan',
    desc: 'Latihan akurasi tembakan, kekuatan kaki, dan ketenangan di kotak penalti.',
    targetStats: '+Serangan, +Tembakan',
  },
  {
    key: 'VISI_UMPAN',
    label: 'Visi & Akurasi Umpan',
    desc: 'Rondo taktik, umpan progresif, dan kesadaran kolektif tim.',
    targetStats: '+Umpan, +Kerja Sama, +Dribbling',
  },
  {
    key: 'PERTAHANAN_DUEL',
    label: 'Pertahanan & Duel Udara',
    desc: 'Latihan tekel bersih, blok tembakan, dan kekuatan duel fisik.',
    targetStats: '+Bertahan, +Duel, +Kekuatan',
  },
  {
    key: 'REFLEK_KIPER',
    label: 'Reflek Kiper & Distribusi',
    desc: 'Latihan refleks reaksi khusus penjaga gawang & bola atas.',
    targetStats: '+Reflek Kiper (Khusus GK)',
  },
  {
    key: 'SEIMBANG',
    label: 'Program Gym Seimbang',
    desc: 'Peningkatan menyeluruh sesuai posisi utama masing-masing pemain.',
    targetStats: '+Atribut Utama Per Posisi',
  },
];

export function runGymTrainingForSquad(
  squad: Player[],
  program: GymProgramKey,
  gymLevel = 2,
  trainingLevel = 2,
  clubReputation = 75
): {
  squad: Player[];
  improvedPlayers: string[];
  ovrBoostCount: number;
  sessionSummary: GymSessionSummary;
} {
  const facilityBonusPct = Math.round(Math.max(0, gymLevel + trainingLevel - 4) * 12);
  const facilityBonusMult = 1 + Math.max(0, gymLevel + trainingLevel - 4) * 0.12;
  const baseExp = EXP_CONSTANTS.GYM_SESSION * facilityBonusMult;
  const focusBoost = baseExp * 2.2;
  const improvedPlayers: string[] = [];
  const playerGains: GymPlayerExpGain[] = [];
  let ovrBoostCount = 0;

  const updated = squad.map((p) => {
    if (p.injuryMatchesLeft > 0) return p;

    // Strict GK isolation:
    // - REFLEK_KIPER trains ONLY goalkeepers (outfielders never participate or gain EXP)
    // - All other gym programs train ONLY outfielders (goalkeepers only do GK sessions)
    if (program === 'REFLEK_KIPER' && p.pos !== 'GK') {
      return p;
    }
    if (program !== 'REFLEK_KIPER' && p.pos === 'GK') {
      return p;
    }

    const attrDeltas: Partial<Record<TrackedAttrKey, number>> = {};
    let roleMatched = false;
    let focusLabel = 'Seimbang';
    let focusExpApplied = baseExp;

    if (program === 'KEKUATAN_STAMINA') {
      attrDeltas.phy = focusBoost;
      attrDeltas.def = baseExp * 1.1;
      focusLabel = 'PHY & STAMINA';
      focusExpApplied = focusBoost;
      roleMatched = true;
    } else if (program === 'KECEPATAN_KELINCAHAN') {
      attrDeltas.pac = focusBoost;
      attrDeltas.dri = baseExp * 1.5;
      focusLabel = 'PAC & DRI';
      focusExpApplied = focusBoost;
      roleMatched = p.pos === 'FW' || p.pos === 'MF' || p.pos === 'DF';
    } else if (program === 'FINISHING_TEMBAKAN') {
      if (p.pos === 'FW' || p.pos === 'MF') {
        attrDeltas.sho = focusBoost;
        attrDeltas.dri = baseExp * 1.2;
        focusLabel = 'SHO & DRI';
        focusExpApplied = focusBoost;
        roleMatched = true;
      } else {
        attrDeltas.pas = baseExp * 1.2;
        focusLabel = 'PAS';
        focusExpApplied = baseExp * 1.2;
      }
    } else if (program === 'VISI_UMPAN') {
      attrDeltas.pas = focusBoost;
      attrDeltas.teamwork = focusBoost;
      attrDeltas.dri = baseExp * 1.2;
      focusLabel = 'PAS & TEAM';
      focusExpApplied = focusBoost;
      roleMatched = p.pos === 'MF' || p.pos === 'FW';
    } else if (program === 'PERTAHANAN_DUEL') {
      if (p.pos === 'DF' || p.pos === 'MF') {
        attrDeltas.def = focusBoost;
        attrDeltas.phy = focusBoost * 0.8;
        focusLabel = 'DEF & PHY';
        focusExpApplied = focusBoost;
        roleMatched = true;
      } else {
        attrDeltas.phy = baseExp * 1.3;
        attrDeltas.teamwork = baseExp * 1.3;
        focusLabel = 'PHY & TEAM';
        focusExpApplied = baseExp * 1.3;
      }
    } else if (program === 'REFLEK_KIPER') {
      attrDeltas.ref = focusBoost * 1.2;
      attrDeltas.div = focusBoost;
      attrDeltas.han = focusBoost;
      attrDeltas.pos = baseExp * 1.5;
      attrDeltas.spd = baseExp * 0.9;
      attrDeltas.kic = baseExp * 0.9;
      focusLabel = 'REF, DIV & HAN';
      focusExpApplied = focusBoost * 1.2;
      roleMatched = true;
    } else {
      focusLabel = 'ALL STATS';
      focusExpApplied = baseExp;
      roleMatched = true;
    }

    const expRes = applyPlayerExpDelta(p, baseExp, attrDeltas);
    const nextAttrs = { ...expRes.player.attributes };

    // Strict invariant: outfielders always keep gkReflex = 10
    if (p.pos !== 'GK') {
      nextAttrs.gkReflex = 10;
    }

    const nextOvr = expRes.player.ovr;
    const leveledUp = nextOvr > p.ovr;
    if (leveledUp) {
      ovrBoostCount += 1;
      improvedPlayers.push(`${p.name} (${p.ovr}→${nextOvr})`);
    } else if (roleMatched || expRes.attrsChanged > 0) {
      improvedPlayers.push(p.name);
    }

    const nextFitness =
      program === 'KEKUATAN_STAMINA'
        ? Math.min(100, p.fitness + 3 + gymLevel)
        : Math.max(65, p.fitness - 2);
    const nextValue =
      nextOvr !== p.ovr
        ? computeRationalMarketValue(expRes.player, { clubReputation }).valueEurM
        : p.marketValueEurM;

    playerGains.push({
      playerId: p.id,
      name: p.name,
      role: p.role,
      pos: p.pos,
      baseExp: Number(baseExp.toFixed(3)),
      focusExp: Number(focusExpApplied.toFixed(3)),
      focusLabel,
      ovrBefore: p.ovr,
      ovrAfter: nextOvr,
      fitnessBefore: p.fitness,
      fitnessAfter: nextFitness,
      attrsChanged: expRes.attrsChanged,
      leveledUp,
    });

    return {
      ...expRes.player,
      attributes: nextAttrs,
      ovr: nextOvr,
      potential: Math.max(p.potential, nextOvr),
      fitness: nextFitness,
      morale: Math.min(100, p.morale + 2),
      marketValueEurM: nextValue,
    };
  });

  const sortedGains = [...playerGains].sort(
    (a, b) =>
      Number(b.leveledUp) - Number(a.leveledUp) ||
      b.focusExp - a.focusExp ||
      b.attrsChanged - a.attrsChanged ||
      b.ovrAfter - a.ovrAfter
  );

  const totalExpPool = Number(
    playerGains.reduce((sum, g) => sum + g.baseExp + g.focusExp, 0).toFixed(2)
  );
  const programLabel = GYM_PROGRAMS.find((g) => g.key === program)?.label || program;

  const sessionSummary: GymSessionSummary = {
    program,
    programLabel,
    baseExpPerPlayer: Number(baseExp.toFixed(2)),
    focusExpPerPlayer: Number(focusBoost.toFixed(2)),
    totalExpPool,
    facilityBonusPct,
    trainedCount: playerGains.length,
    ovrBoostCount,
    gymLevel,
    trainingLevel,
    playerGains: sortedGains,
  };

  return { squad: updated, improvedPlayers, ovrBoostCount, sessionSummary };
}


