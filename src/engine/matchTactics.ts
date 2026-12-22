export type TacticalSystem =
  | 'Segitiga'
  | 'Segi Empat'
  | 'Gegenpressing'
  | 'Total Menyerang'
  | 'Parkir Bus';

export interface TacticalSystemConfig {
  id: TacticalSystem;
  shortLabel: string;
  attackLineShift: number;
  defendLineShift: number;
  widthSpread: number;
  pressersCount: number;
  pressRadius: number;
  passTempo: number;
  longPassWeight: number;
  boxCrashStrength: number;
  supportNodes: number;
  color: string;
}

export const TACTICAL_SYSTEMS: Record<TacticalSystem, TacticalSystemConfig> = {
  Segitiga: {
    id: 'Segitiga',
    shortLabel: 'Segitiga',
    attackLineShift: 0.14,
    defendLineShift: -0.06,
    widthSpread: 1.12,
    pressersCount: 2,
    pressRadius: 0.24,
    passTempo: 1.55,
    longPassWeight: 0.16,
    boxCrashStrength: 0.78,
    supportNodes: 2, // Carrier + 2 = triangle
    color: '#0ea5e9',
  },
  'Segi Empat': {
    id: 'Segi Empat',
    shortLabel: 'Segi 4',
    attackLineShift: 0.11,
    defendLineShift: -0.08,
    widthSpread: 1.08,
    pressersCount: 2,
    pressRadius: 0.22,
    passTempo: 1.38,
    longPassWeight: 0.24,
    boxCrashStrength: 0.72,
    supportNodes: 3, // Carrier + 3 = box/diamond
    color: '#6366f1',
  },
  Gegenpressing: {
    id: 'Gegenpressing',
    shortLabel: 'Gegenpress',
    attackLineShift: 0.18,
    defendLineShift: 0.04,
    widthSpread: 1.05,
    pressersCount: 3,
    pressRadius: 0.34,
    passTempo: 1.45,
    longPassWeight: 0.30,
    boxCrashStrength: 0.88,
    supportNodes: 2,
    color: '#f97316',
  },
  'Total Menyerang': {
    id: 'Total Menyerang',
    shortLabel: 'Total Atk',
    attackLineShift: 0.24,
    defendLineShift: 0.06,
    widthSpread: 1.24,
    pressersCount: 3,
    pressRadius: 0.32,
    passTempo: 1.5,
    longPassWeight: 0.32,
    boxCrashStrength: 1.0,
    supportNodes: 2,
    color: '#e11d48',
  },
  'Parkir Bus': {
    id: 'Parkir Bus',
    shortLabel: 'Parkir Bus',
    attackLineShift: -0.02,
    defendLineShift: -0.18,
    widthSpread: 0.82,
    pressersCount: 1,
    pressRadius: 0.16,
    passTempo: 0.95,
    longPassWeight: 0.56,
    boxCrashStrength: 0.42,
    supportNodes: 1,
    color: '#10b981',
  },
};

export const TACTICAL_SYSTEM_LIST: TacticalSystem[] = [
  'Segitiga',
  'Segi Empat',
  'Gegenpressing',
  'Total Menyerang',
  'Parkir Bus',
];

export interface TacticalActorInput {
  idx: number;
  team: 'home' | 'away';
  role: 'GK' | 'DF' | 'MF' | 'FW';
  baseX: number;
  baseY: number;
  nx: number;
  ny: number;
}

export interface TargetCalcParams {
  actor: TacticalActorInput;
  ballX: number;
  ballY: number;
  isCarrier: boolean;
  isPresser: boolean;
  teamHasBall: boolean;
  mentalShift: number;
  system: TacticalSystem;
  supportSlotIdx: number; // -1 if not a designated triangle/box support runner, 0..2 otherwise
  supportTotal: number;
}

export function clampPitch(nx: number, ny: number): { nx: number; ny: number } {
  return {
    nx: Math.max(0.038, Math.min(0.962, nx)),
    ny: Math.max(0.065, Math.min(0.935, ny)),
  };
}

/**
 * Computes active, wide-spreading, box-crashing, or compact-defending target positions
 * according to the team's tactical system.
 */
export function computeActorTarget(params: TargetCalcParams): { x: number; y: number } {
  const { actor, ballX, ballY, isCarrier, isPresser, teamHasBall, mentalShift, system } = params;
  const cfg = TACTICAL_SYSTEMS[system];
  const dir = actor.team === 'home' ? 1 : -1;

  if (actor.role === 'GK') {
    const gkX = actor.team === 'home' ? 0.048 : 0.952;
    const sweepOffset = teamHasBall && Math.abs(ballX - gkX) > 0.45 ? dir * 0.025 : 0;
    const gkY = Math.max(0.39, Math.min(0.61, 0.5 + (ballY - 0.5) * 0.28));
    return { x: gkX + sweepOffset, y: gkY };
  }

  if (isCarrier) {
    // Carrier actively drives toward space / opponent penalty box
    const goalX = actor.team === 'home' ? 0.91 : 0.09;
    const distGoal = Math.abs(goalX - actor.nx);
    const stepX = distGoal > 0.14 ? dir * 0.075 : dir * 0.025;
    // Cut slightly diagonally toward goal once in final third
    const cutTowardCenter = distGoal < 0.30 ? (0.5 - actor.ny) * 0.22 : (actor.baseY - actor.ny) * 0.12;
    const clamped = clampPitch(actor.nx + stepX, actor.ny + cutTowardCenter);
    return { x: clamped.nx, y: clamped.ny };
  }

  if (isPresser) {
    // Press closely from goal-side to block shots/passes
    const clamped = clampPitch(ballX - dir * 0.024, ballY + (actor.ny - ballY) * 0.25);
    return { x: clamped.nx, y: clamped.ny };
  }

  // How deep the ball is in the opponent's half from this team's perspective (0 = own goal, 1 = opp goal)
  const attackProgress = actor.team === 'home' ? ballX : 1 - ballX;

  // Dynamic support nodes for Triangle (Segitiga) or Box/Diamond (Segi Empat) around carrier
  if (teamHasBall && params.supportSlotIdx >= 0 && params.supportTotal > 0) {
    const slot = params.supportSlotIdx;
    const isTriangle = params.supportTotal === 2;
    let dx = 0;
    let dy = 0;
    if (isTriangle) {
      // One ahead-inside, one wide-level support creating crisp passing triangle
      dx = slot === 0 ? 0.10 : 0.03;
      dy = slot === 0 ? (ballY > 0.5 ? -0.14 : 0.14) : (ballY > 0.5 ? 0.14 : -0.14);
    } else {
      // 3 support teammates forming a Box / Diamond around carrier
      if (slot === 0) {
        dx = 0.12;
        dy = -0.11;
      } else if (slot === 1) {
        dx = 0.12;
        dy = 0.11;
      } else {
        dx = -0.07;
        dy = ballY > 0.5 ? -0.08 : 0.08;
      }
    }
    const clamped = clampPitch(ballX + dx * dir, ballY + dy);
    return { x: clamped.nx, y: clamped.ny };
  }

  // Base longitudinal push based on team role, ball phase, and tactical system
  let rolePush = 0;
  if (actor.role === 'FW') {
    rolePush = teamHasBall
      ? cfg.attackLineShift + 0.16 * cfg.boxCrashStrength
      : cfg.defendLineShift + 0.06;
  } else if (actor.role === 'MF') {
    rolePush = teamHasBall
      ? cfg.attackLineShift + 0.10 * cfg.boxCrashStrength
      : cfg.defendLineShift - 0.02;
  } else {
    // DF: push up to halfway when attacking, drop firmly into own box when defending!
    rolePush = teamHasBall
      ? cfg.attackLineShift * 0.72
      : cfg.defendLineShift - 0.12;
  }

  let targetX = actor.baseX + (rolePush + mentalShift) * dir + (ballX - 0.5) * 0.34;
  // Wide spread when attacking, compact narrow shell when defending
  const spreadFactor = teamHasBall ? cfg.widthSpread : Math.max(0.68, cfg.widthSpread * 0.74);
  let targetY = 0.5 + (actor.baseY - 0.5) * spreadFactor + (ballY - 0.5) * (teamHasBall ? 0.18 : 0.34);

  // Fearless PENALTY BOX CRASHING & WIDE SPREAD when attacking opponent half!
  if (teamHasBall && attackProgress > 0.50) {
    const oppBoxFront = actor.team === 'home' ? 0.85 : 0.15;
    const oppSixYard = actor.team === 'home' ? 0.94 : 0.06;
    const inFinalThird = attackProgress > 0.68;
    if (actor.role === 'FW') {
      // Strikers & wingers actively spread wide then invade the opponent penalty box!
      const isCentral = Math.abs(actor.baseY - 0.5) < 0.18;
      const boxDepth = isCentral ? oppSixYard - dir * 0.012 : oppBoxFront + dir * (inFinalThird ? 0.055 : 0.02);
      const blend = inFinalThird ? Math.min(0.85, cfg.boxCrashStrength * 0.78) : cfg.boxCrashStrength * 0.58;
      targetX = targetX * (1 - blend) + boxDepth * blend;
      // Hold width on the touchline during buildup, then slash inside toward penalty spot
      targetY = isCentral
        ? 0.5 + (actor.baseY - 0.5) * 0.42
        : inFinalThird
        ? 0.5 + (actor.baseY - 0.5) * 0.66
        : actor.baseY < 0.5
        ? Math.min(targetY, 0.14)
        : Math.max(targetY, 0.86);
    } else if (actor.role === 'MF' && attackProgress > 0.60) {
      // Late midfield runs crashing edge / inside the box!
      const edgeBoxX = oppBoxFront - dir * (cfg.boxCrashStrength > 0.82 ? -0.025 : 0.035);
      targetX = targetX * 0.42 + edgeBoxX * 0.58;
      targetY = 0.5 + (actor.baseY - 0.5) * 0.74;
    } else if (actor.role === 'DF' && (system === 'Total Menyerang' || system === 'Gegenpressing' || attackProgress > 0.68)) {
      // Overlapping fullbacks push wide into final third!
      const isWideBack = Math.abs(actor.baseY - 0.5) > 0.22;
      if (isWideBack) {
        targetX += dir * 0.14;
        targetY = actor.baseY < 0.5 ? 0.09 : 0.91;
      }
    }
  }

  // Active COMPACT DEFENDING inside own penalty box when opponent enters final third!
  if (!teamHasBall && attackProgress < 0.42) {
    const ownBoxX = actor.team === 'home' ? 0.12 : 0.88;
    if (actor.role === 'DF') {
      targetX = targetX * 0.42 + ownBoxX * 0.58;
      targetY = 0.5 + (actor.baseY - 0.5) * 0.55 + (ballY - 0.5) * 0.22;
    } else if (actor.role === 'MF') {
      const screenX = ownBoxX + dir * 0.12;
      targetX = targetX * 0.45 + screenX * 0.55;
      targetY = 0.5 + (actor.baseY - 0.5) * 0.60 + (ballY - 0.5) * 0.26;
    }
  }

  const clamped = clampPitch(targetX, targetY);
  return { x: clamped.nx, y: clamped.ny };
}

/**
 * Only allows realistic shots near/inside the penalty box (no absurd midfield attempts).
 */
export function isRealisticShotZone(
  nx: number,
  ny: number,
  homeAttacks: boolean,
  allowRareLongShot = false
): boolean {
  const goalX = homeAttacks ? 0.985 : 0.015;
  const distGoal = Math.hypot(goalX - nx, 0.5 - ny);
  const inCorridor = ny >= 0.16 && ny <= 0.84;
  if (!inCorridor) return false;
  return distGoal <= (allowRareLongShot ? 0.36 : 0.28);
}

/**
 * Distance from point (px, py) to line segment (x1, y1)-(x2, y2), plus fraction t along segment.
 */
export function pointToSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): { dist: number; t: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) return { dist: Math.hypot(px - x1, py - y1), t: 0 };
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return { dist: Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)), t };
}

export interface PassChoiceActor {
  idx: number;
  team: 'home' | 'away';
  role: 'GK' | 'DF' | 'MF' | 'FW';
  nx: number;
  ny: number;
  name: string;
}

export interface SmartPassDecision {
  receiverIdx: number;
  targetX: number;
  targetY: number;
  kind: 'SHORT_PASS' | 'LONG_PASS';
  isError: boolean;
  interceptedByIdx?: number;
  interceptT?: number;
}

/**
 * Chooses a realistic teammate pass along open passing lanes (no absurd random kicks!),
 * with occasional defender interceptions and small human pass errors.
 */
export function chooseSmartPass(params: {
  carrier: PassChoiceActor;
  teammates: PassChoiceActor[];
  opponents: PassChoiceActor[];
  system: TacticalSystem;
  rng?: () => number;
}): SmartPassDecision | null {
  const { carrier, teammates, opponents, system } = params;
  const rng = params.rng || Math.random;
  const cfg = TACTICAL_SYSTEMS[system];
  const dir = carrier.team === 'home' ? 1 : -1;

  const validMates = teammates.filter((m) => {
    if (m.idx === carrier.idx) return false;
    const d = Math.hypot(m.nx - carrier.nx, m.ny - carrier.ny);
    return d >= 0.065 && d <= 0.50;
  });
  if (validMates.length === 0) return null;

  const scored = validMates.map((m) => {
    const dist = Math.hypot(m.nx - carrier.nx, m.ny - carrier.ny);
    const forwardGain = (m.nx - carrier.nx) * dir;
    // Check lane openness against opponents
    let minOppDist = Infinity;
    let laneBlocker: { idx: number; t: number } | undefined;
    for (const opp of opponents) {
      const seg = pointToSegmentDistance(opp.nx, opp.ny, carrier.nx, carrier.ny, m.nx, m.ny);
      if (seg.t > 0.14 && seg.t < 0.88 && seg.dist < minOppDist) {
        minOppDist = seg.dist;
        laneBlocker = { idx: opp.idx, t: seg.t };
      }
    }
    const isLong = dist > 0.25;
    let score = 0;
    score += forwardGain * 2.6; // Reward progressive passes
    score += Math.min(0.18, minOppDist) * 8.0; // Reward open passing lanes
    if (isLong) {
      score += (cfg.longPassWeight - 0.22) * 1.4;
      if (m.role === 'FW') score += 0.35; // Great long ball to striker
    } else {
      score += (0.28 - Math.abs(dist - 0.15)) * 2.2; // Crisp triangle spacing
    }
    // Slight reward for feeding players near/inside opponent penalty box
    const mateProgress = carrier.team === 'home' ? m.nx : 1 - m.nx;
    if (mateProgress > 0.80 && m.ny >= 0.22 && m.ny <= 0.78) score += 0.7;
    // Avoid passing straight back to GK unless under pressure
    if (m.role === 'GK') score -= 0.9;
    // Small organic variety
    score += (rng() - 0.5) * 0.35;
    return { m, dist, isLong, minOppDist, laneBlocker, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const choice = scored[0];
  if (!choice) return null;

  // Occasional realistic human error (~6.5%): slightly misplaced pass!
  const isError = rng() < 0.065;
  let targetX = choice.m.nx;
  let targetY = choice.m.ny;
  if (isError) {
    targetX += (rng() - 0.5) * 0.09;
    targetY += (rng() - 0.5) * 0.11;
  } else {
    // Slight lead ahead of teammate so pass looks fluent
    targetX += dir * 0.015;
  }
  const clamped = clampPitch(targetX, targetY);

  // Interception / block if defender sits tight on a ground short pass lane
  let interceptedByIdx: number | undefined;
  let interceptT: number | undefined;
  if (
    choice.laneBlocker &&
    !choice.isLong &&
    choice.minOppDist < (isError ? 0.055 : 0.028) &&
    rng() < (isError ? 0.75 : 0.38)
  ) {
    interceptedByIdx = choice.laneBlocker.idx;
    interceptT = choice.laneBlocker.t;
  }

  return {
    receiverIdx: choice.m.idx,
    targetX: clamped.nx,
    targetY: clamped.ny,
    kind: choice.isLong ? 'LONG_PASS' : 'SHORT_PASS',
    isError,
    interceptedByIdx,
    interceptT,
  };
}

/**
 * Checks if an opposing outfield defender stands directly on the shot trajectory to block it.
 */
export function checkShotBlock(
  startX: number,
  startY: number,
  targetX: number,
  targetY: number,
  defenders: PassChoiceActor[],
  rng: () => number = Math.random
): PassChoiceActor | null {
  const candidates = defenders
    .filter((d) => d.role !== 'GK')
    .map((d) => ({ d, seg: pointToSegmentDistance(d.nx, d.ny, startX, startY, targetX, targetY) }))
    .filter(({ seg }) => seg.t > 0.10 && seg.t < 0.78 && seg.dist < 0.036)
    .sort((a, b) => a.seg.t - b.seg.t);

  if (candidates.length === 0) return null;
  // Realistic block chance when defender puts body on the line
  return rng() < 0.42 ? candidates[0].d : null;
}

/**
 * Determines whether a leading team might waste time / shield the ball late in the game.
 */
export function shouldAttemptBallDelay(params: {
  minute: number;
  homeGoals: number;
  awayGoals: number;
  carrierTeam: 'home' | 'away';
  ballX: number;
  ballY: number;
  rng?: () => number;
}): boolean {
  const rng = params.rng || Math.random;
  if (params.minute < 74) return false;
  const lead =
    params.carrierTeam === 'home'
      ? params.homeGoals - params.awayGoals
      : params.awayGoals - params.homeGoals;
  if (lead <= 0) return false;
  const nearFlank = params.ballY < 0.24 || params.ballY > 0.76;
  const chance = lead === 1 ? (nearFlank ? 0.28 : 0.09) : 0.06;
  return rng() < chance;
}

/**
 * Determines whether a heated confrontation / scuffle drama breaks out on the pitch.
 */
export function shouldTriggerDrama(params: {
  isDerby: boolean;
  strictReferee: boolean;
  isHardFoul: boolean;
  isDelaying: boolean;
  dramaCount: number;
  rng?: () => number;
}): boolean {
  const rng = params.rng || Math.random;
  if (params.dramaCount >= 2) return false;
  let chance = 0.04;
  if (params.isHardFoul) chance += 0.22;
  if (params.isDerby) chance += 0.14;
  if (params.strictReferee) chance += 0.06;
  if (params.isDelaying) chance += 0.20;
  return rng() < chance;
}

/**
 * Automatically selects the best tactical system for either team's AI
 * based on mentality, score state, match minute, derby intensity, and club OVR.
 */
export function resolveAutoTacticalSystem(params: {
  mentality: string;
  goalDiff: number; // teamGoals - oppGoals
  minute: number;
  isDerby: boolean;
  teamOvr: number;
  oppOvr: number;
}): TacticalSystem {
  const { mentality, goalDiff, minute, isDerby, teamOvr, oppOvr } = params;
  // Explicit mentality overrides
  if (mentality === 'All-Out Attack') return 'Total Menyerang';
  if (mentality === 'Bertahan' && goalDiff >= 0) return 'Parkir Bus';

  // Late-game score-state intelligence
  if (minute >= 70 && goalDiff < 0) return 'Total Menyerang';
  if (minute >= 76 && goalDiff > 0 && goalDiff === 1) return 'Parkir Bus';

  // Derby or attacking mentality triggers fierce high press
  if (isDerby || mentality === 'Menyerang') {
    return teamOvr >= oppOvr ? 'Gegenpressing' : 'Segi Empat';
  }

  // Quality-based organic club identity
  if (teamOvr - oppOvr >= 6) return 'Segitiga';
  if (oppOvr - teamOvr >= 8) return 'Parkir Bus';
  return (teamOvr + oppOvr) % 2 === 0 ? 'Segitiga' : 'Segi Empat';
}

export interface SetPieceActorPosition {
  x: number;
  y: number;
}

/**
 * Computes realistic Corner Kick formations:
 * - Taker at the corner flag/arc
 * - Attackers: 5 inside the penalty box, 2 outside edge for rebounds, 2-3 back at midfield to stop counter-attacks
 * - Defenders: GK on goal line, 6 packed inside the box marking, 2 at edge of box, 1-2 outlets upfield for counters
 */
export function computeCornerActorTarget(params: {
  team: 'home' | 'away';
  role: 'GK' | 'DF' | 'MF' | 'FW';
  slotOrder: number; // 0..9 for outfielders in their team
  cornerTeam: 'home' | 'away';
  cornerY: number; // 0.04 (top) or 0.96 (bottom)
  isTaker: boolean;
  takerX: number;
  takerY: number;
}): SetPieceActorPosition {
  const { team, role, slotOrder, cornerTeam, cornerY, isTaker, takerX, takerY } = params;
  const attackingRight = cornerTeam === 'home';
  const isAttacking = team === cornerTeam;
  const sideTop = cornerY < 0.5 ? -1 : 1;

  if (isTaker) return { x: takerX, y: takerY };

  if (role === 'GK') {
    if (isAttacking) {
      return { x: attackingRight ? 0.055 : 0.945, y: 0.5 };
    }
    return { x: attackingRight ? 0.96 : 0.04, y: 0.5 + sideTop * 0.015 };
  }

  if (isAttacking) {
    // 0..4 (5 players): crash INSIDE the opponent penalty box!
    if (slotOrder < 5) {
      const spots = [
        { d: 0.06, y: 0.42 }, // near post 6-yard
        { d: 0.09, y: 0.50 }, // penalty spot
        { d: 0.06, y: 0.58 }, // far post 6-yard
        { d: 0.13, y: 0.36 }, // box top corner run
        { d: 0.13, y: 0.64 }, // box bottom corner run
      ];
      const sp = spots[slotOrder];
      return { x: attackingRight ? 1 - sp.d : sp.d, y: sp.y };
    }
    // 5..6 (2 players): wait OUTSIDE the penalty box for rebound / short corner option
    if (slotOrder < 7) {
      const isShort = slotOrder === 5;
      return {
        x: attackingRight ? 0.78 : 0.22,
        y: isShort ? (cornerY < 0.5 ? 0.26 : 0.74) : 0.50,
      };
    }
    // 7..9 (3 players): stay back near halfway line to prevent counter-attacks!
    const restY = [0.30, 0.50, 0.70][(slotOrder - 7) % 3];
    return { x: attackingRight ? 0.48 : 0.52, y: restY };
  }

  // DEFENDING TEAM
  // 0..5 (6 defenders): pack tightly INSIDE their own penalty box marking attackers & posts
  if (slotOrder < 6) {
    const spots = [
      { d: 0.045, y: 0.39 }, // front post guard
      { d: 0.055, y: 0.50 }, // center 6-yard
      { d: 0.045, y: 0.61 }, // back post guard
      { d: 0.10, y: 0.40 },  // marker 1
      { d: 0.11, y: 0.52 },  // marker 2
      { d: 0.10, y: 0.63 },  // marker 3
    ];
    const sp = spots[slotOrder];
    return { x: attackingRight ? 1 - sp.d : sp.d, y: sp.y };
  }
  // 6..7 (2 defenders): screen the edge of the penalty box
  if (slotOrder < 8) {
    return {
      x: attackingRight ? 0.80 : 0.20,
      y: slotOrder === 6 ? 0.34 : 0.66,
    };
  }
  // 8..9 (2 attackers): stay higher near halfway ready for fast counter-attacks!
  return {
    x: attackingRight ? 0.56 : 0.44,
    y: slotOrder === 8 ? 0.36 : 0.64,
  };
}

/**
 * Computes realistic Free Kick formations:
 * - Taker at the ball spot
 * - Defending team forms a 3-player wall between ball & goal + marks inside the penalty box
 * - Attacking team packs the box / edge for rebounds & keeps 2 back against counters
 */
export function computeFreeKickActorTarget(params: {
  team: 'home' | 'away';
  role: 'GK' | 'DF' | 'MF' | 'FW';
  slotOrder: number;
  fkTeam: 'home' | 'away';
  spotX: number;
  spotY: number;
  isTaker: boolean;
}): SetPieceActorPosition {
  const { team, role, slotOrder, fkTeam, spotX, spotY, isTaker } = params;
  const attackingRight = fkTeam === 'home';
  const dir = attackingRight ? 1 : -1;
  const isAttacking = team === fkTeam;
  const goalX = attackingRight ? 0.98 : 0.02;

  if (isTaker) {
    return { x: Math.max(0.05, Math.min(0.95, spotX - dir * 0.02)), y: spotY };
  }

  if (role === 'GK') {
    if (isAttacking) return { x: attackingRight ? 0.055 : 0.945, y: 0.5 };
    // Defending GK shifts slightly opposite the wall side
    const shiftY = spotY < 0.5 ? 0.035 : -0.035;
    return { x: attackingRight ? 0.96 : 0.04, y: 0.5 + shiftY };
  }

  const distToGoal = Math.hypot(goalX - spotX, 0.5 - spotY);
  const isDirectRange = distToGoal <= 0.38;

  if (isAttacking) {
    if (isDirectRange && slotOrder < 5) {
      // Crowd penalty box & edge for rebounds / deflections
      const boxY = [0.32, 0.42, 0.50, 0.58, 0.68][slotOrder];
      return { x: attackingRight ? 0.87 : 0.13, y: boxY };
    }
    if (slotOrder < 7) {
      return {
        x: Math.max(0.18, Math.min(0.82, spotX + dir * (slotOrder === 5 ? 0.06 : -0.08))),
        y: Math.max(0.14, Math.min(0.86, spotY + (slotOrder === 5 ? 0.12 : -0.14))),
      };
    }
    // Rest defense against counter-attacks
    return {
      x: attackingRight ? 0.44 : 0.56,
      y: [0.30, 0.50, 0.70][(slotOrder - 7) % 3],
    };
  }

  // DEFENDING TEAM
  if (isDirectRange && slotOrder < 3) {
    // Crisp 3-man Defensive Wall standing cleanly at realistic 10-yard (~0.095 normalized) distance from ball toward goal!
    const dx = goalX - spotX;
    const dy = 0.5 - spotY;
    const dist = Math.max(0.01, Math.hypot(dx, dy));
    const ux = dx / dist;
    const uy = dy / dist;
    // Perpendicular unit vector so wall faces the ball cleanly even from wide angles
    const px = -uy;
    const py = ux;
    const wallDist = Math.min(Math.max(0.055, dist * 0.48), 0.095);
    const baseWallX = spotX + ux * wallDist;
    const baseWallY = spotY + uy * wallDist;
    const perpOffset = (slotOrder - 1) * 0.024;
    return clampPitchPair(baseWallX + px * perpOffset, baseWallY + py * perpOffset);
  }
  if (slotOrder < 7) {
    // Mark attackers inside/near penalty box
    const defY = [0.34, 0.45, 0.55, 0.66][(slotOrder - 3 + 4) % 4];
    return { x: attackingRight ? 0.90 : 0.10, y: defY };
  }
  // Counter-attack outlets near halfway
  return {
    x: attackingRight ? 0.58 : 0.42,
    y: [0.32, 0.50, 0.68][(slotOrder - 7) % 3],
  };
}

/**
 * Computes realistic simulation clock speed (minutes per real second).
 * 1x is intentionally unhurried so players build attacks, press, and defend creatively.
 */
export function computeMatchSimRate(speed: 1 | 2 | 4): number {
  if (speed === 1) return 1.15;
  if (speed === 2) return 2.35;
  return 4.5;
}

function clampPitchPair(nx: number, ny: number): SetPieceActorPosition {
  return {
    x: Math.max(0.04, Math.min(0.96, nx)),
    y: Math.max(0.07, Math.min(0.93, ny)),
  };
}
