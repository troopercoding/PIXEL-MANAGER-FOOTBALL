export interface FoulResolutionInput {
  ballX: number;
  ballY: number;
  offenderX?: number;
  offenderY?: number;
  offenderName: string;
  victimName: string;
  defendingTeam: 'home' | 'away';
  isHardFoul: boolean;
  penaltiesAwardedInMatch?: number;
  allowPenaltyRoll?: boolean;
  rng?: () => number;
}

export interface FoulResolutionOutput {
  foulX: number;
  foulY: number;
  inPenaltyBox: boolean;
  isPenalty: boolean;
  offenderName: string;
  victimName: string;
  foulAction: string;
  bannerText: string;
  detailText: string;
}

const NORMAL_FOUL_ACTIONS = [
  'menarik jersey saat duel lari',
  'melakukan body charge terlalu keras dari sisi samping',
  'mengganjal kaki lawan yang hendak mengoper',
  'mendorong punggung lawan saat duel udara',
  'melakukan tekel terlambat memutus serangan balik',
];

const HARD_FOUL_ACTIONS = [
  'melakukan tekel gunting keras dari belakang',
  'menghantam pergelangan kaki lawan dengan tekel terlambat',
  'menarik bahu lawan yang sedang lolos dari pengawalan',
  'melakukan sikutan berbahaya dalam perebutan bola',
];

const BOX_PENALTY_ACTIONS = [
  'menjatuhkan lawan dengan tekel terlambat di dalam kotak penalti',
  'menarik jersey lawan hingga terjatuh di area kotak 16 meter',
  'melakukan handball saat mencoba memblok umpan di kotak penalti',
  'mendorong lawan dari belakang ketika hendak menembak di kotak terlarang',
];

/**
 * Checks strictly whether (nx, ny) lies inside the defending team's 18-yard penalty area.
 * Home defends left goal (nx <= 0.16), Away defends right goal (nx >= 0.84).
 * Vertical penalty box span is 0.22 <= ny <= 0.78.
 */
export function isInsidePenaltyBox(nx: number, ny: number, defendingSide: 'home' | 'away'): boolean {
  const inBoxY = ny >= 0.22 && ny <= 0.78;
  if (!inBoxY) return false;
  return defendingSide === 'home' ? nx <= 0.16 : nx >= 0.84;
}

/**
 * Resolves a foul strictly by actual play coordinates per IFAB Law 12,
 * while curbing unrealistic spam of in-box penalties during simulated match incidents.
 * When `allowPenaltyRoll` is enabled (live simulation), only rare tackles stay inside the box;
 * most perimeter duels happen just outside the 18-yard line so Penalty frequency stays realistic.
 */
export function resolveFoulDecision(input: FoulResolutionInput): FoulResolutionOutput {
  const rng = input.rng || Math.random;
  const baseX = input.offenderX !== undefined ? input.ballX * 0.7 + input.offenderX * 0.3 : input.ballX;
  const baseY = input.offenderY !== undefined ? input.ballY * 0.7 + input.offenderY * 0.3 : input.ballY;

  let foulX = Math.max(0.03, Math.min(0.97, baseX));
  let foulY = Math.max(0.06, Math.min(0.94, baseY));

  let inPenaltyBox = isInsidePenaltyBox(foulX, foulY, input.defendingTeam);

  if (inPenaltyBox && input.allowPenaltyRoll) {
    const existingPens = input.penaltiesAwardedInMatch ?? 0;
    const penChance = existingPens === 0 ? 0.14 : existingPens === 1 ? 0.03 : 0;
    if (rng() >= penChance) {
      // Shift tactical duel naturally outside the 18-yard box (midfield/edge of area free kick)
      foulX =
        input.defendingTeam === 'home'
          ? Math.max(0.18, Math.min(0.36, 0.19 + rng() * 0.12))
          : Math.min(0.82, Math.max(0.64, 0.81 - rng() * 0.12));
      foulY = foulY < 0.5 ? Math.max(0.1, foulY - 0.04) : Math.min(0.9, foulY + 0.04);
      inPenaltyBox = false;
    }
  }

  const isPenalty = inPenaltyBox; // Strict IFAB Law 12 invariant: inside box => Penalty; outside => Free kick

  const pool = isPenalty
    ? BOX_PENALTY_ACTIONS
    : input.isHardFoul
    ? HARD_FOUL_ACTIONS
    : NORMAL_FOUL_ACTIONS;
  const foulAction = pool[Math.floor(rng() * pool.length) % pool.length];

  if (isPenalty) {
    return {
      foulX,
      foulY,
      inPenaltyBox: true,
      isPenalty: true,
      offenderName: input.offenderName,
      victimName: input.victimName,
      foulAction,
      bannerText: `PENALTI! ${input.offenderName} ${foulAction} terhadap ${input.victimName}!`,
      detailText: `PENALTI! ${input.offenderName} melanggar ${input.victimName} (${foulAction}) di dalam kotak terlarang.`,
    };
  }

  return {
    foulX,
    foulY,
    inPenaltyBox: false,
    isPenalty: false,
    offenderName: input.offenderName,
    victimName: input.victimName,
    foulAction,
    bannerText: `PELANGGARAN: ${input.offenderName} melanggar ${input.victimName} (${foulAction}).`,
    detailText: `${input.offenderName} melanggar ${input.victimName} karena ${foulAction} di luar kotak penalti.`,
  };
}

/**
 * Returns exact Throw-In set-piece placement OUTSIDE the touchline (`ny < 0` top or `ny > 1` bottom)
 * so the throw-in taker stands cleanly outside the white sideline per FIFA Laws of the Game Law 15.
 */
export function getThrowInSpot(rawNx: number, topSideline: boolean): {
  ballX: number;
  ballY: number;
  takerX: number;
  takerY: number;
  targetX: number;
  targetY: number;
} {
  const clampedX = Math.max(0.12, Math.min(0.88, rawNx));
  return {
    ballX: clampedX,
    ballY: topSideline ? -0.022 : 1.022,
    takerX: clampedX,
    takerY: topSideline ? -0.036 : 1.036,
    targetX: Math.max(0.12, Math.min(0.88, clampedX + 0.08)),
    targetY: topSideline ? 0.14 : 0.86,
  };
}

/**
 * Returns exact Corner Kick spot on the corner arc intersection (FIFA Law 17),
 * never inside the penalty area/box!
 */
export function getCornerKickSpot(attackingTeam: 'home' | 'away', topCorner: boolean): {
  ballX: number;
  ballY: number;
  takerX: number;
  takerY: number;
} {
  const isHome = attackingTeam === 'home';
  return {
    ballX: isHome ? 0.992 : 0.008,
    ballY: topCorner ? 0.012 : 0.988,
    takerX: isHome ? 1.006 : -0.006,
    takerY: topCorner ? -0.022 : 1.022,
  };
}

/**
 * Calibrates Expected Assists (xA) from a pass leading into a shot/chance.
 */
export function computePassXA(xg: number, isSetPiece: boolean, hasAssister: boolean): number {
  if (!hasAssister || isSetPiece) return 0;
  return Math.round(Math.max(0.02, Math.min(0.45, xg * 0.86)) * 100) / 100;
}

/**
 * Rare IFAB 8-second goalkeeper holding violation check.
 * Max 1 occurrence per match and low probability (~1.5% on eligible GK hold checks).
 */
export function shouldTriggerGkEightSecondRule(
  gkViolationsCount: number,
  roll: number
): boolean {
  if (gkViolationsCount >= 1) return false;
  return roll < 0.015;
}

export interface FifaSubAllowance {
  maxNormalSubs: number;
  maxWindows: number;
  maxConcussionSubs: number;
}

export function getFifaSubAllowance(params: {
  baseMaxSubs?: number;
  isKnockoutTie?: boolean;
  inExtraTime?: boolean;
}): FifaSubAllowance {
  const base = Math.max(3, Math.min(7, params.baseMaxSubs ?? 5));
  const extraBonus = params.isKnockoutTie && params.inExtraTime ? 1 : 0;
  return {
    maxNormalSubs: base + extraBonus,
    maxWindows: 3 + extraBonus,
    maxConcussionSubs: 1,
  };
}

export interface FifaSubCheckResult {
  allowed: boolean;
  reason?: string;
  consumesWindow: boolean;
  consumesConcussionSlot: boolean;
}

/**
 * Enforces official IFAB / FIFA substitution regulations:
 * - Red-carded players (`isSentOff`) can NEVER be substituted.
 * - Max 5 normal substitutions across max 3 substitution windows (halftime does NOT count as a window).
 * - Multiple subs batched in the same pause/minute count as 1 window (`sameWindowBatch`).
 * - Extra time in knockout ties grants +1 extra sub & +1 extra window.
 * - Concussion protocol allows +1 extra sub outside normal quota & windows.
 */
export function canPerformFifaSub(params: {
  subsUsed: number;
  subWindowsUsed: number;
  concussionSubsUsed: number;
  baseMaxSubs?: number;
  isHalftime: boolean;
  sameWindowBatch: boolean;
  isConcussionSub?: boolean;
  isSentOff?: boolean;
  isKnockoutTie?: boolean;
  inExtraTime?: boolean;
}): FifaSubCheckResult {
  if (params.isSentOff) {
    return {
      allowed: false,
      reason: 'Pemain kartu merah tidak dapat diganti.',
      consumesWindow: false,
      consumesConcussionSlot: false,
    };
  }

  const allowance = getFifaSubAllowance({
    baseMaxSubs: params.baseMaxSubs,
    isKnockoutTie: params.isKnockoutTie,
    inExtraTime: params.inExtraTime,
  });

  if (params.isConcussionSub) {
    if (params.concussionSubsUsed >= allowance.maxConcussionSubs) {
      return {
        allowed: false,
        reason: 'Kuota pergantian gegar otak (IFAB) sudah terpakai.',
        consumesWindow: false,
        consumesConcussionSlot: false,
      };
    }
    return {
      allowed: true,
      consumesWindow: false,
      consumesConcussionSlot: true,
    };
  }

  if (params.subsUsed >= allowance.maxNormalSubs) {
    return {
      allowed: false,
      reason: `Kuota pergantian habis (${allowance.maxNormalSubs}/${allowance.maxNormalSubs}).`,
      consumesWindow: false,
      consumesConcussionSlot: false,
    };
  }

  const consumesWindow = !params.isHalftime && !params.sameWindowBatch;
  if (consumesWindow && params.subWindowsUsed >= allowance.maxWindows) {
    return {
      allowed: false,
      reason: `Kesempatan pergantian (window) habis (${allowance.maxWindows}/${allowance.maxWindows}). Pergantian tetap bebas saat istirahat babak.`,
      consumesWindow: false,
      consumesConcussionSlot: false,
    };
  }

  return {
    allowed: true,
    consumesWindow,
    consumesConcussionSlot: false,
  };
}

