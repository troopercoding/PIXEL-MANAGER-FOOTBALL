import React, { useEffect, useRef, useState } from 'react';
import { getDerbyInfo } from '../data/coachingAndRivalries';
import { computeStoppageMinutes } from '../engine/awardsAndNewspaper';
import { getEffectiveOvrForSlot, getSlotsForFormation } from '../engine/formations';
import {
  canPerformFifaSub,
  computePassXA,
  getCornerKickSpot,
  getFifaSubAllowance,
  getThrowInSpot,
  resolveFoulDecision,
  shouldTriggerGkEightSecondRule,
} from '../engine/matchRules';
import {
  TACTICAL_SYSTEMS,
  TacticalSystem,
  checkShotBlock,
  chooseSmartPass,
  computeActorTarget,
  computeCornerActorTarget,
  computeFreeKickActorTarget,
  computeMatchSimRate,
  isRealisticShotZone,
  resolveAutoTacticalSystem,
  shouldAttemptBallDelay,
  shouldTriggerDrama,
} from '../engine/matchTactics';
import {
  computeHeadCoachFamiliarity,
  computeStaffTrainingBonuses,
  resolveUserClubContext,
} from '../engine/staffAndRules';
import {
  CareerState,
  MatchBroadcastStats,
  MatchEvent,
  MatchFixture,
  PassingStyle,
  PositionGroup,
  TacticalMentality,
} from '../types/game';
import { soundEngine } from '../utils/audio';
import { formatDateID } from '../utils/format';
import { getShortDisplayName } from '../utils/playerDisplayName';
import { ClubCrest, getPlayerVisualTraits } from './PixelArtwork';

interface MatchEngine25DProps {
  career: CareerState;
  fixture: MatchFixture | null;
  onFinishMatch: (
    fixtureId: string,
    homeGoals: number,
    awayGoals: number,
    events: MatchEvent[],
    broadcastStats: MatchBroadcastStats,
    postMatchLive?: { fitnessById?: Record<string, number>; injuredIds?: string[] }
  ) => void;
  onUpdateTactics: (mentality: TacticalMentality, passing: PassingStyle) => void;
  onSwapSub: (starterId: string, benchId: string) => void;
  onBackToDashboard: () => void;
  onRegisterHeaderAction?: (label: string, action: () => void) => void;
}

interface SimActor {
  id: string;
  nx: number;
  ny: number;
  baseX: number;
  baseY: number;
  vx: number;
  vy: number;
  team: 'home' | 'away';
  role: PositionGroup;
  name: string;
  nationality?: string;
  ovr: number;
  stamina: number;
  injured?: boolean;
  sentOff?: boolean;
  stride: number;
  diveTimer?: number;
  diveDir?: number;
}

interface ConfettiDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
}

type VarProtocolReason =
  | 'GOAL_BUILDUP'
  | 'PENALTY_REVIEW'
  | 'DIRECT_RED'
  | 'MISTAKEN_IDENTITY'
  | 'CORNER_BUILDUP';

type BallActionKind =
  | 'SHORT_PASS'
  | 'LONG_PASS'
  | 'CROSS'
  | 'POWER_SHOT'
  | 'FINESSE_SHOT'
  | 'HEADER'
  | 'VOLLEY'
  | 'CHIP'
  | 'LONG_SHOT'
  | 'TAP_IN';

type ShotTechniqueKind =
  | 'POWER_SHOT'
  | 'FINESSE_SHOT'
  | 'HEADER'
  | 'VOLLEY'
  | 'CHIP'
  | 'LONG_SHOT'
  | 'TAP_IN';

const BALL_ACTION_LABEL: Record<BallActionKind, string> = {
  SHORT_PASS: 'Operan Pendek',
  LONG_PASS: 'Operan Jauh',
  CROSS: 'Umpan Silang',
  POWER_SHOT: 'Tendangan Kuat',
  FINESSE_SHOT: 'Tendangan Melengkung',
  HEADER: 'Sundulan',
  VOLLEY: 'Tendangan Voli',
  CHIP: 'Tendangan Chip',
  LONG_SHOT: 'Tendangan Jarak Jauh',
  TAP_IN: 'Tap-In',
};

function shortPlayerLabel(fullName: string | undefined, nationality?: string): string {
  const cleaned = (fullName || '').trim();
  if (!cleaned) return 'Pemain';
  return getShortDisplayName(cleaned, nationality) || cleaned;
}

const VAR_REASON_TITLE: Record<VarProtocolReason, string> = {
  GOAL_BUILDUP: 'VAR | Cek Gol',
  PENALTY_REVIEW: 'VAR | Cek Penalti',
  DIRECT_RED: 'VAR | Cek Merah',
  MISTAKEN_IDENTITY: 'VAR | Koreksi Kartu',
  CORNER_BUILDUP: 'VAR | Cek Pojok',
};

function shortClubLabel(club: { name: string; shortName?: string }): string {
  if (club.shortName && club.shortName.trim().length <= 5) {
    return club.shortName.trim().toUpperCase();
  }
  const parts = club.name.trim().split(/\s+/);
  const last = parts[parts.length - 1];
  return last.length <= 10 ? last : last.slice(0, 3).toUpperCase();
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [128, 128, 128];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function colorDist(a: string, b: string): number {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

function pickDistinctGkKits(homePrimary: string, awayPrimary: string): { home: string; away: string } {
  const palette = ['#f59e0b', '#06b6d4', '#ec4899', '#84cc16', '#a855f7', '#f97316'];
  const home =
    palette.find((c) => colorDist(c, homePrimary) > 115 && colorDist(c, awayPrimary) > 115) ||
    '#f59e0b';
  const away =
    palette.find(
      (c) =>
        c !== home &&
        colorDist(c, homePrimary) > 115 &&
        colorDist(c, awayPrimary) > 115 &&
        colorDist(c, home) > 95
    ) || '#06b6d4';
  return { home, away };
}

function ensureGkFirst<T extends { pos: PositionGroup; ovr: number }>(rawSquad: T[]): T[] {
  if (rawSquad.length === 0) return [];
  const gks = [...rawSquad].filter((p) => p.pos === 'GK').sort((a, b) => b.ovr - a.ovr);
  const outfield = [...rawSquad].filter((p) => p.pos !== 'GK').sort((a, b) => b.ovr - a.ovr);
  if (gks.length > 0) {
    return [gks[0], ...outfield.slice(0, 10)];
  }
  return rawSquad.slice(0, 11);
}

function drawRoundedPill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

interface CriticalVarCandidate {
  id: string;
  varReason: VarProtocolReason;
  injuredTeam: 'home' | 'away'; // Team aggrieved by decision that can protest
  decisionTeam: 'home' | 'away'; // Team benefiting from original decision
  playerName: string;
  assister?: string;
  decisionShouldStand: boolean; // true = VAR upholds original call, false = overturns
  baseMin: number;
  addedMin: number;
  summary: string;
  expiresIn: number;
}

interface PendingShotFlight {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  maxArcZ: number;
  endZ: number;
  curveY: number;
  elapsed: number;
  duration: number;
  kind: ShotTechniqueKind;
  missKind: 'GOAL' | 'SAVE' | 'WIDE_TOP' | 'WIDE_BOTTOM' | 'OVER';
  homeAttacks: boolean;
  onTarget: boolean;
  isGoal: boolean;
  isSetPiece: boolean;
  scorerName: string;
  assister?: string;
  gkName: string;
  xg: number;
  baseMin: number;
  addedMin: number;
  blockedByName?: string;
  blockAtFrac?: number;
}

const EMPTY_STATS: MatchBroadcastStats = {
  homePoss: 50,
  homeShots: 0,
  awayShots: 0,
  homeOnTarget: 0,
  awayOnTarget: 0,
  homeOffTarget: 0,
  awayOffTarget: 0,
  homeXG: 0,
  awayXG: 0,
  homeXA: 0,
  awayXA: 0,
  homeCorners: 0,
  awayCorners: 0,
  homeFouls: 0,
  awayFouls: 0,
  homeOffsides: 0,
  awayOffsides: 0,
  homeYellows: 0,
  awayYellows: 0,
  homeReds: 0,
  awayReds: 0,
  homeSaves: 0,
  awaySaves: 0,
};

function project25D(
  nx: number,
  ny: number,
  nz: number,
  w: number,
  h: number
): { x: number; y: number; scale: number } {
  const topY = h * 0.22;
  const botY = h * 0.91;
  const y = topY + ny * (botY - topY) - nz * 38;
  const halfWidthTop = w * 0.36;
  const halfWidthBot = w * 0.46;
  const halfW = halfWidthTop + ny * (halfWidthBot - halfWidthTop);
  const x = w * 0.5 + (nx - 0.5) * 2 * halfW;
  const scale = 0.72 + ny * 0.38;
  return { x, y, scale };
}

function formatEventClock(ev: MatchEvent): string {
  if (ev.addedMinute && ev.addedMinute > 0) {
    return `${ev.minute}+${ev.addedMinute}'`;
  }
  return `${ev.minute}'`;
}

export const MatchEngine25D: React.FC<MatchEngine25DProps> = ({
  career,
  fixture,
  onFinishMatch,
  onUpdateTactics,
  onSwapSub,
  onBackToDashboard,
  onRegisterHeaderAction,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [matchStatus, setMatchStatus] = useState<
    'ready' | 'live' | 'paused' | 'halftime' | 'finished'
  >('ready');
  const [half, setHalf] = useState<1 | 2>(1);
  const [speed, setSpeed] = useState<1 | 2 | 4>(2);
  const [clockLabel, setClockLabel] = useState("00'");
  const [addedBadge, setAddedBadge] = useState<number>(0);
  const [score, setScore] = useState({ home: 0, away: 0 });
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [stats, setStats] = useState<MatchBroadcastStats>(EMPTY_STATS);
  const [subsUsed, setSubsUsed] = useState(0);
  const [subWindowsUsed, setSubWindowsUsed] = useState(0);
  const [concussionSubsUsed, setConcussionSubsUsed] = useState(0);
  const [concussionMode, setConcussionMode] = useState(false);
  const [subErrorMsg, setSubErrorMsg] = useState<string | null>(null);
  const [sentOffIds, setSentOffIds] = useState<string[]>([]);
  const [selectedStarterId, setSelectedStarterId] = useState<string | null>(null);
  const [setPieceBanner, setSetPieceBanner] = useState<string | null>(null);
  const [ballActionLabel, setBallActionLabel] = useState<string>('Operan Pendek');
  const [userVarQuota, setUserVarQuota] = useState<number>(2);
  const [varPrompt, setVarPrompt] = useState<CriticalVarCandidate | null>(null);
  const [actorFitness, setActorFitness] = useState<Record<string, number>>({});
  const [injuredActorIds, setInjuredActorIds] = useState<string[]>([]);
  const [refereeTrait, setRefereeTrait] = useState<'Normal' | 'Ketat'>('Normal');
  const [isDerbyMatch, setIsDerbyMatch] = useState(false);
  const [rivalryLabel, setRivalryLabel] = useState<string | null>(null);
  const [panelTab, setPanelTab] = useState<'stats' | 'events' | 'subs'>('stats');
  const [showAllEvents, setShowAllEvents] = useState(false);
  const [ceremonyKind, setCeremonyKind] = useState<
    'none' | 'walkout1' | 'ht_tunnel' | 'walkout2' | 'ft_handshake' | 'ft_tunnel'
  >('none');
  const [cardOverlay, setCardOverlay] = useState<{
    cardType: 'YELLOW' | 'RED' | 'VAR';
    playerName: string;
    teamName: string;
    detail: string;
    suspensionInfo?: string;
  } | null>(null);
  const [subOverlay, setSubOverlay] = useState<{
    inName: string;
    outName: string;
    teamName: string;
    isAi: boolean;
  } | null>(null);

  const { league: activeLeague, div } = resolveUserClubContext(career);
  const activeFixture =
    fixture ||
    div?.fixtures.find(
      (f) => !f.played && (f.homeClubId === career.userClubId || f.awayClubId === career.userClubId)
    ) ||
    null;
  const activeRuleMaxSubs = activeLeague?.ruleConfig?.maxSubsPerMatch ?? 5;
  const isKnockoutTie =
    activeFixture?.competitionKey === 'DOMESTIC_CUP' ||
    activeFixture?.competitionKey === 'UCL' ||
    activeFixture?.competitionKey === 'UEL' ||
    activeFixture?.competitionKey === 'UECL' ||
    activeFixture?.competitionKey === 'CWC' ||
    activeFixture?.competitionKey === 'WC';
  const subAllowance = getFifaSubAllowance({
    baseMaxSubs: activeRuleMaxSubs,
    isKnockoutTie,
    inExtraTime: false,
  });
  const MAX_SUBS = subAllowance.maxNormalSubs;
  const MAX_SUB_WINDOWS = subAllowance.maxWindows;
  const hcInfo = computeHeadCoachFamiliarity(career);
  const staffBonuses = computeStaffTrainingBonuses(career);
  const isDelegatedHC = career.directCoachingMode === false && Boolean(hcInfo.headCoach);

  const fallbackClub = {
    id: career.userClubId || 'fallback-club',
    name: 'Klub Manager',
    shortName: 'KLM',
    primaryColor: '#10b981',
    secondaryColor: '#ffffff',
    kitPattern: 'solid' as const,
    baseOvr: 72,
    reputation: 70,
    transferBudgetEurM: 10,
    wageBudgetEurK: 150,
    divIndex: career.userDivIndex,
    facilities: {
      stadiumName: 'Stadion Utama',
      stadiumCapacity: 25000,
      stadiumLevel: 2,
      trainingLevel: 2,
      youthLevel: 2,
    },
  };

  const homeClub = activeFixture
    ? div?.clubs.find((c) => c.id === activeFixture.homeClubId) || div?.clubs[0] || fallbackClub
    : div?.clubs[0] || fallbackClub;
  const awayClub = activeFixture
    ? div?.clubs.find((c) => c.id === activeFixture.awayClubId) ||
      div?.clubs.find((c) => c.id !== homeClub.id) ||
      div?.clubs[1] ||
      homeClub
    : div?.clubs[1] || homeClub;

  const isUserHome = homeClub.id === career.userClubId;
  const userSquad = career.squads[career.userClubId] || [];
  const starters = career.starterIds
    .map((id) => userSquad.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const bench = career.benchIds
    .map((id) => userSquad.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const captainName = userSquad.find((p) => p.id === career.duties?.captainId)?.name;
  const penaltyTaker = userSquad.find((p) => p.id === career.duties?.penaltyId)?.name;
  const freeKickTaker = userSquad.find((p) => p.id === career.duties?.freeKickId)?.name;
  const cornerTaker = userSquad.find((p) => p.id === career.duties?.cornerId)?.name;

  const simRef = useRef({
    minuteFloat: 0,
    half: 1 as 1 | 2,
    addedMinutes1: 0,
    addedMinutes2: 0,
    subsUsed: 0,
    aiSubsUsed: 0,
    aiUsedBenchIds: new Set<string>(),
    subWindowsUsed: 0,
    concussionSubsUsed: 0,
    lastSubWindowKey: '',
    lastPasser: null as null | {
      idx: number;
      name: string;
      team: 'home' | 'away';
      kind: 'SHORT_PASS' | 'LONG_PASS' | 'CROSS';
    },
    homeGoals: 0,
    awayGoals: 0,
    possessionTicksHome: 1,
    possessionTicksAway: 1,
    homeShots: 0,
    awayShots: 0,
    homeOnTarget: 0,
    awayOnTarget: 0,
    homeOffTarget: 0,
    awayOffTarget: 0,
    homeXG: 0,
    awayXG: 0,
    homeXA: 0,
    awayXA: 0,
    homeCorners: 0,
    awayCorners: 0,
    homeFouls: 0,
    awayFouls: 0,
    homeOffsides: 0,
    awayOffsides: 0,
    homeYellows: 0,
    awayYellows: 0,
    homeReds: 0,
    awayReds: 0,
    homeSaves: 0,
    awaySaves: 0,
    gkEightSecViolations: 0,
    penaltiesAwarded: 0,
    ball: { nx: 0.5, ny: 0.5, nz: 0, vx: 0.002, vy: 0.001, vz: 0, ownerIdx: 9 },
    ballTrail: [] as { nx: number; ny: number; nz: number }[],
    setPieceTimer: 0,
    setPieceLabel: '',
    goalFlashTimer: 0,
    netRippleTimer: 0,
    netRippleSide: 'right' as 'left' | 'right',
    foulPauseTimer: 0,
    ceremony: {
      kind: 'none' as 'none' | 'walkout1' | 'ht_tunnel' | 'walkout2' | 'ft_handshake' | 'ft_tunnel',
      timer: 0,
      duration: 0,
    },
    isDerby: false,
    strictReferee: false,
    foulsByActor: {} as Record<string, number>,
    yellowsByActor: {} as Record<string, number>,
    varQuota: { home: 2, away: 2 },
    varCandidate: null as CriticalVarCandidate | null,
    pendingShot: null as PendingShotFlight | null,
    pendingFreeKick: null as null | {
      team: 'home' | 'away';
      spotX: number;
      spotY: number;
      takerName: string;
      baseMin: number;
      addedMin: number;
    },
    passFlight: null as null | {
      startX: number;
      startY: number;
      targetX: number;
      targetY: number;
      maxArcZ: number;
      elapsed: number;
      duration: number;
      kind: 'SHORT_PASS' | 'LONG_PASS' | 'CROSS';
      passerIdx?: number;
      passerName?: string;
      receiverIdx?: number;
      isError?: boolean;
      interceptedByIdx?: number;
      interceptT?: number;
    },
    dramaSequence: null as null | {
      timer: number;
      duration: number;
      spotX: number;
      spotY: number;
      participants: number[];
      offenderIdx: number;
      offenderName: string;
      victimName: string;
      team: 'home' | 'away';
      reason: string;
    },
    dramaCount: 0,
    delayTimer: 0,
    supportLinks: [] as { x1: number; y1: number; x2: number; y2: number; color: string }[],
    throwInSequence: null as null | {
      phase: 'setup' | 'releasing';
      timer: number;
      team: 'home' | 'away';
      takerIdx: number;
      takerName: string;
      spotX: number;
      takerY: number;
      ballY: number;
      targetX: number;
      targetY: number;
      targetIdx: number;
    },
    cornerSequence: null as null | {
      timer: number;
      team: 'home' | 'away';
      takerIdx: number;
      takerName: string;
      takerX: number;
      takerY: number;
      ballX: number;
      ballY: number;
    },
    freeKickSequence: null as null | {
      timer: number;
      team: 'home' | 'away';
      takerIdx: number;
      takerName: string;
      spotX: number;
      spotY: number;
      baseMin: number;
      addedMin: number;
    },
    varSequence: null as null | {
      timer: number;
      varReason: VarProtocolReason;
      team: 'home' | 'away';
      requestedByCaptain: string;
      playerName: string;
      altPlayerName?: string;
      assister?: string;
      decisionValid: boolean;
      fromPostGoal?: boolean;
      baseMin: number;
      addedMin: number;
      resolved: boolean;
    },
    penaltySequence: null as null | {
      phase: 'setup' | 'kicking' | 'result';
      timer: number;
      team: 'home' | 'away';
      takerName: string;
      takerIdx: number;
      gkIdx: number;
      targetX: number;
      targetY: number;
      targetZ: number;
      outcome: 'GOAL' | 'SAVE' | 'POST';
      gkDiveDir: number;
      baseMin: number;
      addedMin: number;
      resolved: boolean;
    },
    referee: {
      nx: 0.5,
      ny: 0.28,
      targetX: 0.5,
      targetY: 0.5,
      state: 'idle' as 'idle' | 'walking' | 'showing_card' | 'var_check',
      timer: 0,
      cardType: 'YELLOW' as 'YELLOW' | 'RED',
      offenderName: '',
      teamName: '',
    },
    kickoffSequence: null as null | {
      timer: number;
      concedingTeam: 'home' | 'away';
    },
    subBoard: null as null | {
      timer: number;
      inName: string;
      outName: string;
      teamName: string;
      team: 'home' | 'away';
    },
    linesmanTopFlagTimer: 0,
    linesmanBotFlagTimer: 0,
    confetti: [] as ConfettiDot[],
    actors: [] as SimActor[],
    events: [] as MatchEvent[],
    lastTickStep: -1,
  });

  const speedRef = useRef(speed);
  speedRef.current = speed;
  const statusRef = useRef(matchStatus);
  statusRef.current = matchStatus;
  const mentalityRef = useRef(career.mentality);
  mentalityRef.current = career.mentality;
  const startersRef = useRef(starters);
  startersRef.current = starters;
  const benchRef = useRef(bench);
  benchRef.current = bench;
  const performSubRef = useRef<(starterId: string, benchId: string, coachActorName?: string) => void>(
    () => {}
  );
  const finishSubmittedRef = useRef(false);

  // Crowd ambience activates strictly while match is actively playing ('live'), silent in ready/paused/halftime/finished
  useEffect(() => {
    soundEngine.setMatchAudioFocus(matchStatus === 'live');
    return () => {
      soundEngine.setMatchAudioFocus(false);
    };
  }, [matchStatus]);

  useEffect(() => {
    if (!subOverlay) return;
    const t = window.setTimeout(() => setSubOverlay(null), 3800);
    return () => window.clearTimeout(t);
  }, [subOverlay]);

  const syncStatsToState = () => {
    const sim = simRef.current;
    const totalPoss = Math.max(1, sim.possessionTicksHome + sim.possessionTicksAway);
    setStats({
      homePoss: Math.round((sim.possessionTicksHome / totalPoss) * 100),
      homeShots: sim.homeShots,
      awayShots: sim.awayShots,
      homeOnTarget: sim.homeOnTarget,
      awayOnTarget: sim.awayOnTarget,
      homeOffTarget: sim.homeOffTarget,
      awayOffTarget: sim.awayOffTarget,
      homeXG: sim.homeXG,
      awayXG: sim.awayXG,
      homeXA: sim.homeXA,
      awayXA: sim.awayXA,
      homeCorners: sim.homeCorners,
      awayCorners: sim.awayCorners,
      homeFouls: sim.homeFouls,
      awayFouls: sim.awayFouls,
      homeOffsides: sim.homeOffsides,
      awayOffsides: sim.awayOffsides,
      homeYellows: sim.homeYellows,
      awayYellows: sim.awayYellows,
      homeReds: sim.homeReds,
      awayReds: sim.awayReds,
      homeSaves: sim.homeSaves,
      awaySaves: sim.awaySaves,
    });
  };

  // Initialize 22 pixel actors for this fixture
  useEffect(() => {
    const rawHomeSquad = career.squads[homeClub.id] || [];
    const rawAwaySquad = career.squads[awayClub.id] || [];

    const homeSquad = isUserHome
      ? starters.length === 11
        ? ensureGkFirst(starters)
        : ensureGkFirst(rawHomeSquad)
      : ensureGkFirst(rawHomeSquad);
    const awaySquad = !isUserHome
      ? starters.length === 11
        ? ensureGkFirst(starters)
        : ensureGkFirst(rawAwaySquad)
      : ensureGkFirst(rawAwaySquad);

    const userSlots = getSlotsForFormation(career.formation, career.customFormationSlots);
    const aiSlots = getSlotsForFormation('4-3-3');

    const mapSlotToField = (slotIdx: number, slots: typeof userSlots, side: 'home' | 'away') => {
      const s = slots[slotIdx] || { x: 50, y: 50, roleLabel: 'CM' };
      const depth =
        slotIdx === 0
          ? 0.045
          : Math.max(0.14, Math.min(0.45, 0.08 + ((100 - s.y) / 100) * 0.41));
      const nx = side === 'home' ? depth : 1 - depth;
      const spreadY = slotIdx === 0 ? 0.5 : 0.11 + (s.x / 100) * 0.78;
      const ny = side === 'home' ? spreadY : 1 - spreadY;
      const role: PositionGroup =
        slotIdx === 0 ? 'GK' : s.y >= 65 ? 'DF' : s.y >= 34 ? 'MF' : 'FW';
      return { nx, ny, role };
    };

    const actors: SimActor[] = [];
    const initFitness: Record<string, number> = {};
    for (let idx = 0; idx < 11; idx++) {
      const slotsForHome = isUserHome ? userSlots : aiSlots;
      const pos = mapSlotToField(idx, slotsForHome, 'home');
      const p = homeSquad[idx];
      const pid = p?.id || `h-actor-${idx}`;
      const stam = p?.fitness ?? 90;
      initFitness[pid] = stam;
      const effOvr = p
        ? isUserHome
          ? getEffectiveOvrForSlot(p, slotsForHome[idx]?.roleLabel || p.role).effectiveOvr
          : p.ovr
        : homeClub.baseOvr;
      actors.push({
        id: pid,
        nx: pos.nx,
        ny: pos.ny,
        baseX: pos.nx,
        baseY: pos.ny,
        vx: 0,
        vy: 0,
        team: 'home',
        role: idx === 0 ? 'GK' : p?.pos === 'GK' ? pos.role : p?.pos || pos.role,
        name: p?.name || `H${idx + 1}`,
        nationality: p?.nationality,
        ovr: effOvr,
        stamina: stam,
        injured: false,
        sentOff: false,
        stride: idx * 0.6,
        diveTimer: 0,
        diveDir: 0,
      });
    }
    for (let idx = 0; idx < 11; idx++) {
      const slotsForAway = !isUserHome ? userSlots : aiSlots;
      const pos = mapSlotToField(idx, slotsForAway, 'away');
      const p = awaySquad[idx];
      const pid = p?.id || `a-actor-${idx}`;
      const stam = p?.fitness ?? 90;
      initFitness[pid] = stam;
      const effOvr = p
        ? !isUserHome
          ? getEffectiveOvrForSlot(p, slotsForAway[idx]?.roleLabel || p.role).effectiveOvr
          : p.ovr
        : awayClub.baseOvr;
      actors.push({
        id: pid,
        nx: pos.nx,
        ny: pos.ny,
        baseX: pos.nx,
        baseY: pos.ny,
        vx: 0,
        vy: 0,
        team: 'away',
        role: idx === 0 ? 'GK' : p?.pos === 'GK' ? pos.role : p?.pos || pos.role,
        name: p?.name || `A${idx + 1}`,
        nationality: p?.nationality,
        ovr: effOvr,
        stamina: stam,
        injured: false,
        sentOff: false,
        stride: idx * 0.6,
        diveTimer: 0,
        diveDir: 0,
      });
    }

    const knownDerby = getDerbyInfo(homeClub.name, awayClub.name);
    const fixtureDerby = Boolean(activeFixture?.isDerby || knownDerby.isDerby);
    const derbyTitle = activeFixture?.rivalryName || knownDerby.rivalryName || null;
    const derbyFlag =
      fixtureDerby ||
      Math.abs(homeClub.baseOvr - awayClub.baseOvr) <= 3 ||
      (homeClub.reputation >= 84 && awayClub.reputation >= 84);
    const strictFlag = Math.random() < (fixtureDerby ? 0.24 : 0.14);

    simRef.current = {
      minuteFloat: 0,
      half: 1,
      addedMinutes1: 0,
      addedMinutes2: 0,
      subsUsed: 0,
      aiSubsUsed: 0,
      aiUsedBenchIds: new Set<string>(),
      subWindowsUsed: 0,
      concussionSubsUsed: 0,
      lastSubWindowKey: '',
      lastPasser: null,
      homeGoals: 0,
      awayGoals: 0,
      possessionTicksHome: 1,
      possessionTicksAway: 1,
      homeShots: 0,
      awayShots: 0,
      homeOnTarget: 0,
      awayOnTarget: 0,
      homeOffTarget: 0,
      awayOffTarget: 0,
      homeXG: 0,
      awayXG: 0,
      homeXA: 0,
      awayXA: 0,
      homeCorners: 0,
      awayCorners: 0,
      homeFouls: 0,
      awayFouls: 0,
      homeOffsides: 0,
      awayOffsides: 0,
      homeYellows: 0,
      awayYellows: 0,
      homeReds: 0,
      awayReds: 0,
      homeSaves: 0,
      awaySaves: 0,
      gkEightSecViolations: 0,
      penaltiesAwarded: 0,
      ball: { nx: 0.5, ny: 0.5, nz: 0, vx: 0, vy: 0, vz: 0, ownerIdx: 9 },
      ballTrail: [],
      setPieceTimer: 0,
      setPieceLabel: '',
      goalFlashTimer: 0,
      netRippleTimer: 0,
      netRippleSide: 'right',
      foulPauseTimer: 0,
      ceremony: { kind: 'none', timer: 0, duration: 0 },
      isDerby: derbyFlag,
      strictReferee: strictFlag,
      foulsByActor: {},
      yellowsByActor: {},
      varQuota: { home: 2, away: 2 },
      varCandidate: null,
      pendingShot: null,
      pendingFreeKick: null,
      passFlight: null,
      dramaSequence: null,
      dramaCount: 0,
      delayTimer: 0,
      supportLinks: [],
      throwInSequence: null,
      cornerSequence: null,
      freeKickSequence: null,
      varSequence: null,
      penaltySequence: null,
      referee: {
        nx: 0.5,
        ny: 0.28,
        targetX: 0.5,
        targetY: 0.5,
        state: 'idle',
        timer: 0,
        cardType: 'YELLOW',
        offenderName: '',
        teamName: '',
      },
      kickoffSequence: null,
      subBoard: null,
      linesmanTopFlagTimer: 0,
      linesmanBotFlagTimer: 0,
      confetti: [],
      actors,
      events: [],
      lastTickStep: -1,
    };
    setIsDerbyMatch(derbyFlag);
    setRivalryLabel(derbyTitle);
    setRefereeTrait(strictFlag ? 'Ketat' : 'Normal');
    setHalf(1);
    setClockLabel("00'");
    setAddedBadge(0);
    setScore({ home: 0, away: 0 });
    setEvents([]);
    setStats(EMPTY_STATS);
    setMatchStatus('ready');
    setSubsUsed(0);
    setSubWindowsUsed(0);
    setConcussionSubsUsed(0);
    setConcussionMode(false);
    setSubErrorMsg(null);
    setSentOffIds([]);
    setSetPieceBanner(null);
    setBallActionLabel('Operan Pendek');
    setUserVarQuota(2);
    setVarPrompt(null);
    setActorFitness(initFitness);
    setInjuredActorIds([]);
    setCardOverlay(null);
  }, [activeFixture?.id, homeClub.id, awayClub.id]);

  // Helper to resolve 1 simulated minute of incidents (stamina drain, fatigue injuries, shots, fouls, cards, goals)
  const simulateMinuteIncident = (baseMin: number, addedMin: number, canvas: HTMLCanvasElement | null) => {
    const sim = simRef.current;

    // 1. Per-minute Stamina Drain & Fatigue Injury Risk
    const paceDrain =
      mentalityRef.current === 'All-Out Attack'
        ? 0.85
        : mentalityRef.current === 'Menyerang'
        ? 0.72
        : mentalityRef.current === 'Bertahan'
        ? 0.54
        : 0.62;
    const focusFactor = career.trainingFocus === 'Fisik' ? 0.88 : 1;
    const nextFitness: Record<string, number> = {};
    const newInjured: string[] = [];

    sim.actors.forEach((a) => {
      if (!a.sentOff && !a.injured) {
        const roleDrain =
          a.role === 'GK' ? 0.16 : a.role === 'DF' ? 0.54 : a.role === 'MF' ? 0.72 : 0.66;
        const jitter = 0.82 + Math.random() * 0.36;
        const isUserTeam = (isUserHome && a.team === 'home') || (!isUserHome && a.team === 'away');
        const mult = (isUserTeam ? paceDrain : 0.62) / 0.62;
        a.stamina = Math.max(14, Number((a.stamina - roleDrain * mult * focusFactor * jitter).toFixed(1)));

        // Continuous play without rest raises injury risk when stamina drops below 42%
        if (a.role !== 'GK' && a.stamina < 42) {
          const risk = a.stamina < 26 ? 0.042 : 0.016;
          if (Math.random() < risk) {
            a.injured = true;
            a.stamina = Math.max(14, Math.round(a.stamina - 6));
            newInjured.push(a.id);
            const ev: MatchEvent = {
              minute: baseMin,
              addedMinute: addedMin || undefined,
              type: 'FOUL',
              teamSide: a.team,
              playerName: a.name,
              detail: `CEDERA KELELAHAN! ${a.name} kelelahan berat (${Math.round(a.stamina)}%) dan perlu segera diganti.`,
            };
            sim.events = [ev, ...sim.events];
            setEvents([...sim.events]);
            if (isUserTeam) {
              setSetPieceBanner(`CEDERA KELELAHAN: ${a.name} membutuhkan pergantian!`);
            }
          }
        }
      }
      nextFitness[a.id] = Math.round(a.stamina);
    });
    setActorFitness((prev) => ({ ...prev, ...nextFitness }));
    if (newInjured.length > 0) {
      setInjuredActorIds((prev) => Array.from(new Set([...prev, ...newInjured])));
    }

    // Delegated Head Coach Automatic Substitutions (~62' & ~76')
    if (
      isDelegatedHC &&
      (baseMin === 62 || baseMin === 76) &&
      addedMin === 0 &&
      sim.subsUsed < MAX_SUBS &&
      sim.subWindowsUsed < MAX_SUB_WINDOWS &&
      benchRef.current.length > 0
    ) {
      const liveStamMap = new Map(sim.actors.map((act) => [act.id, act.stamina]));
      const sentOffSet = new Set(sim.actors.filter((a) => a.sentOff).map((a) => a.id));
      const tiredUser = startersRef.current
        .filter((p) => p.pos !== 'GK' && !sentOffSet.has(p.id))
        .sort(
          (a, b) =>
            (liveStamMap.get(a.id) ?? a.fitness) - (liveStamMap.get(b.id) ?? b.fitness)
        )[0];
      const tiredStam = tiredUser
        ? (liveStamMap.get(tiredUser.id) ?? tiredUser.fitness)
        : 100;
      if (tiredUser && tiredStam < 68) {
        const bestBench = [...benchRef.current].sort(
          (a, b) =>
            (b.pos === tiredUser.pos ? 6 : 0) + b.ovr - ((a.pos === tiredUser.pos ? 6 : 0) + a.ovr)
        )[0];
        if (bestBench) {
          performSubRef.current(tiredUser.id, bestBench.id, hcInfo.headCoach?.name);
        }
      }
    }

    // AI Opponent realistic substitutions (minutes 55-85, up to MAX_SUBS)
    if (
      (baseMin === 58 || baseMin === 66 || baseMin === 74 || baseMin === 80 || baseMin === 85) &&
      addedMin === 0 &&
      sim.aiSubsUsed < MAX_SUBS
    ) {
      const aiSide: 'home' | 'away' = isUserHome ? 'away' : 'home';
      const aiClub = aiSide === 'home' ? homeClub : awayClub;
      const aiFullSquad = career.squads[aiClub.id] || [];
      const activeIds = new Set(sim.actors.filter((a) => a.team === aiSide).map((a) => a.id));
      const aiBenchPool = aiFullSquad.filter(
        (p) => p.pos !== 'GK' && !activeIds.has(p.id) && !sim.aiUsedBenchIds.has(p.id)
      );
      const aiOutCandidates = sim.actors
        .filter((a) => a.team === aiSide && a.role !== 'GK' && !a.sentOff)
        .sort((a, b) => {
          const aY = (sim.yellowsByActor[a.name] || 0) * 18;
          const bY = (sim.yellowsByActor[b.name] || 0) * 18;
          return a.stamina - aY - (b.stamina - bY);
        });
      const aiOut = aiOutCandidates[0];
      if (aiOut && aiBenchPool.length > 0 && (aiOut.stamina < 80 || (sim.yellowsByActor[aiOut.name] || 0) > 0 || baseMin >= 74)) {
        const bestAiIn = [...aiBenchPool].sort(
          (a, b) =>
            (b.pos === aiOut.role ? 7 : 0) + b.ovr - ((a.pos === aiOut.role ? 7 : 0) + a.ovr)
        )[0];
        if (bestAiIn) {
          sim.aiUsedBenchIds.add(bestAiIn.id);
          sim.aiSubsUsed += 1;
          sim.actors = sim.actors.map((a) =>
            a.id === aiOut.id && a.team === aiSide
              ? {
                  ...a,
                  id: bestAiIn.id,
                  name: bestAiIn.name,
                  ovr: bestAiIn.ovr,
                  stamina: Math.max(85, bestAiIn.fitness),
                  injured: false,
                  sentOff: false,
                }
              : a
          );
          const aiSubEv: MatchEvent = {
            minute: baseMin,
            type: 'SUB',
            teamSide: aiSide,
            playerName: bestAiIn.name,
            detail: `Pergantian Lawan (${sim.aiSubsUsed}/${MAX_SUBS}): ${bestAiIn.name} masuk menggantikan ${aiOut.name}.`,
          };
          sim.events = [aiSubEv, ...sim.events];
          setEvents([...sim.events]);
          sim.subBoard = {
            timer: 4.0,
            inName: shortPlayerLabel(bestAiIn.name, bestAiIn.nationality),
            outName: shortPlayerLabel(aiOut.name, aiOut.nationality),
            teamName: shortClubLabel(aiClub),
            team: aiSide,
          };
          setSubOverlay({
            inName: shortPlayerLabel(bestAiIn.name, bestAiIn.nationality),
            outName: shortPlayerLabel(aiOut.name, aiOut.nationality),
            teamName: shortClubLabel(aiClub),
            isAi: true,
          });
          soundEngine.playClick();
        }
      }
    }

    const avgStaminaBias = (side: 'home' | 'away') => {
      const pool = sim.actors.filter((a) => a.team === side && !a.sentOff);
      const mean = pool.reduce((s, a) => s + a.stamina, 0) / Math.max(1, pool.length);
      return mean < 60 ? -(60 - mean) * 0.12 : 0;
    };
    const staffOvrEdge =
      (staffBonuses.attackBonus + staffBonuses.defenseBonus + staffBonuses.midfieldBonus) * 0.35 +
      (hcInfo.familiarityPct - 75) * 0.06;
    const homeBase =
      homeClub.baseOvr +
      avgStaminaBias('home') +
      (isUserHome
        ? staffOvrEdge +
          (mentalityRef.current === 'Menyerang' ? 2 : mentalityRef.current === 'All-Out Attack' ? 3 : 0)
        : 0);
    const awayBase =
      awayClub.baseOvr +
      avgStaminaBias('away') +
      (!isUserHome
        ? staffOvrEdge +
          (mentalityRef.current === 'Menyerang' ? 2 : mentalityRef.current === 'All-Out Attack' ? 3 : 0)
        : 0);
    if (
      sim.varSequence ||
      sim.penaltySequence ||
      sim.pendingShot ||
      sim.cornerSequence ||
      sim.freeKickSequence ||
      sim.throwInSequence
    ) {
      return;
    }

    const getTeamCaptainName = (side: 'home' | 'away'): string => {
      const isUser = (side === 'home' && isUserHome) || (side === 'away' && !isUserHome);
      if (isUser && captainName) return captainName;
      const best = sim.actors
        .filter((a) => a.team === side && !a.sentOff)
        .sort((a, b) => b.ovr - a.ovr)[0];
      return best?.name || (side === 'home' ? `Kapten ${homeClub.name}` : `Kapten ${awayClub.name}`);
    };

    const launchCaptainVarCheck = (params: {
      varReason: VarProtocolReason;
      requestingTeam: 'home' | 'away';
      decisionTeam: 'home' | 'away';
      playerName: string;
      decisionValid: boolean;
      summary: string;
      assister?: string;
    }) => {
      if (sim.varQuota[params.requestingTeam] <= 0 || sim.varSequence) return false;
      sim.varQuota[params.requestingTeam] -= 1;
      const userSide: 'home' | 'away' = isUserHome ? 'home' : 'away';
      if (params.requestingTeam === userSide) {
        setUserVarQuota(sim.varQuota[userSide]);
      }
      const capName = getTeamCaptainName(params.requestingTeam);
      const reqClubName = params.requestingTeam === 'home' ? homeClub.name : awayClub.name;
      soundEngine.playWhistle('foul');
      sim.varSequence = {
        timer: 2.3,
        varReason: params.varReason,
        team: params.decisionTeam,
        requestedByCaptain: `${capName} (${reqClubName})`,
        playerName: params.playerName,
        assister: params.assister,
        decisionValid: params.decisionValid,
        baseMin,
        addedMin,
        resolved: false,
      };
      sim.referee = {
        nx: 0.5,
        ny: 0.52,
        targetX: 0.5,
        targetY: 0.92,
        state: 'var_check',
        timer: 2.3,
        cardType: params.varReason === 'DIRECT_RED' ? 'RED' : 'YELLOW',
        offenderName: params.playerName,
        teamName: reqClubName,
      };
      setSetPieceBanner(`VAR | ${shortClubLabel(params.requestingTeam === 'home' ? homeClub : awayClub)}`);
      setCardOverlay({
        cardType: 'VAR',
        playerName: params.playerName.split(' ').pop() || params.playerName,
        teamName: shortClubLabel(params.requestingTeam === 'home' ? homeClub : awayClub),
        detail: VAR_REASON_TITLE[params.varReason],
      });
      return true;
    };

    const launchShotFlight = (
      homeAttacks: boolean,
      sx: number,
      sy: number,
      isSetPiece: boolean,
      customTaker?: string
    ) => {
      const attackers = sim.actors.filter(
        (a) => a.team === (homeAttacks ? 'home' : 'away') && (a.role === 'FW' || a.role === 'MF') && !a.sentOff
      );
      // Select a real attacker who is actually positioned near/inside the opponent box (no absurd midfield shots!)
      const goalXRaw = homeAttacks ? 0.985 : 0.015;
      const inBoxAttackers = attackers.filter((a) => isRealisticShotZone(a.nx, a.ny, homeAttacks, true));
      const shooter =
        (isSetPiece
          ? attackers.find((a) => customTaker && a.name === customTaker)
          : inBoxAttackers.length > 0
          ? [...inBoxAttackers].sort(
              (a, b) => Math.hypot(a.nx - goalXRaw, a.ny - 0.5) - Math.hypot(b.nx - goalXRaw, b.ny - 0.5)
            )[0]
          : [...attackers].sort(
              (a, b) => Math.hypot(a.nx - sx, a.ny - sy) - Math.hypot(b.nx - sx, b.ny - sy)
            )[0]) || attackers[0];
      const launchX = isSetPiece
        ? sx
        : shooter && isRealisticShotZone(shooter.nx, shooter.ny, homeAttacks, true)
        ? Math.max(0.08, Math.min(0.92, shooter.nx))
        : sx;
      const launchY = isSetPiece
        ? sy
        : shooter && isRealisticShotZone(shooter.nx, shooter.ny, homeAttacks, true)
        ? Math.max(0.16, Math.min(0.84, shooter.ny))
        : sy;
      // Avoid absurd long-range shots outside penalty corridor on open play
      if (!isSetPiece && !isRealisticShotZone(launchX, launchY, homeAttacks, true)) {
        return;
      }
      if (shooter) {
        const sIdx = sim.actors.indexOf(shooter);
        if (sIdx >= 0) sim.ball.ownerIdx = sIdx;
      }
      const goalX = homeAttacks ? 0.988 : 0.012;
      const distGoal = Math.hypot(goalX - launchX, 0.5 - launchY);
      const anglePenalty = Math.abs(launchY - 0.5) * 0.72;
      const atkSide: 'home' | 'away' = homeAttacks ? 'home' : 'away';
      const lastPass =
        !isSetPiece &&
        sim.lastPasser &&
        sim.lastPasser.team === atkSide &&
        sim.lastPasser.name !== (customTaker || shooter?.name)
          ? sim.lastPasser
          : null;
      const shotRoll = Math.random();
      const shotKind: ShotTechniqueKind = isSetPiece
        ? distGoal > 0.24
          ? 'POWER_SHOT'
          : 'FINESSE_SHOT'
        : lastPass?.kind === 'CROSS'
        ? shotRoll < 0.62
          ? 'HEADER'
          : 'VOLLEY'
        : lastPass?.kind === 'LONG_PASS' && distGoal < 0.24 && shotRoll < 0.45
        ? 'VOLLEY'
        : distGoal < 0.105 && shotRoll < 0.55
        ? 'TAP_IN'
        : distGoal > 0.25
        ? 'LONG_SHOT'
        : distGoal > 0.14 && shotRoll < 0.16
        ? 'CHIP'
        : shotRoll < 0.58
        ? 'POWER_SHOT'
        : 'FINESSE_SHOT';
      setBallActionLabel(BALL_ACTION_LABEL[shotKind]);

      const calibratedXG = Number(
        Math.max(
          0.03,
          Math.min(0.45, 0.40 - distGoal * 1.12 - anglePenalty * 0.25 + (shooter?.ovr || 75) * 0.0012)
        ).toFixed(2)
      );

      const isUserAttacking = (homeAttacks && isUserHome) || (!homeAttacks && !isUserHome);
      const defSide = homeAttacks ? 'away' : 'home';
      const isUserDefending = (defSide === 'home' && isUserHome) || (defSide === 'away' && !isUserHome);
      const defSquad = career.squads[defSide === 'home' ? homeClub.id : awayClub.id] || [];
      const defGK = defSquad.find((p) => p.pos === 'GK');
      const gkAbility = defGK
        ? ((defGK.attributes.ref ?? defGK.ovr) * 0.4 +
            (defGK.attributes.div ?? defGK.ovr) * 0.3 +
            (defGK.attributes.pos ?? defGK.ovr) * 0.3)
        : 74;
      const gkBonusMod = isUserDefending ? staffBonuses.gkBonus * 0.008 : 0;
      const setPieceMod = isSetPiece && isUserAttacking ? staffBonuses.setPieceBonus * 0.01 : 0;

      const scorerName =
        customTaker ||
        (isUserAttacking && isSetPiece
          ? freeKickTaker || shooter?.name || 'Penyerang'
          : shooter?.name || 'Penyerang');

      // Use the ACTUAL previous passer so commentary & assist credits stay 100% synced!
      const assister =
        lastPass && lastPass.name !== scorerName ? lastPass.name : undefined;
      sim.lastPasser = null;
      const passXA = computePassXA(calibratedXG, isSetPiece, Boolean(assister));

      if (homeAttacks) {
        sim.homeShots++;
        sim.homeXG = Number((sim.homeXG + calibratedXG).toFixed(2));
        if (passXA > 0) sim.homeXA = Number((sim.homeXA + passXA).toFixed(2));
      } else {
        sim.awayShots++;
        sim.awayXG = Number((sim.awayXG + calibratedXG).toFixed(2));
        if (passXA > 0) sim.awayXA = Number((sim.awayXA + passXA).toFixed(2));
      }

      const accuracyThreshold = Math.max(0.32, Math.min(0.68, 0.62 - distGoal * 0.68 - anglePenalty * 0.2));
      const onTarget = Math.random() < accuracyThreshold;

      const goalProb = Math.max(
        0.10,
        Math.min(
          0.42,
          calibratedXG * 0.90 +
            setPieceMod -
            Math.max(0, (gkAbility - 74) * 0.004) -
            gkBonusMod +
            (homeAttacks ? diff * 0.007 : -diff * 0.007)
        )
      );
      const isGoal = onTarget && Math.random() < goalProb;

      let missKind: 'GOAL' | 'SAVE' | 'WIDE_TOP' | 'WIDE_BOTTOM' | 'OVER';
      let targetX: number;
      let targetY: number;
      let endZ: number;
      let maxArcZ: number;
      if (isGoal) {
        missKind = 'GOAL';
        targetX = homeAttacks ? 1.015 : -0.015;
        targetY = 0.42 + Math.random() * 0.16;
        endZ = 0.08 + Math.random() * 0.18;
        maxArcZ = Math.max(endZ + 0.06, shotKind === 'POWER_SHOT' ? 0.22 : 0.34);
      } else if (onTarget) {
        missKind = 'SAVE';
        targetX = homeAttacks ? 0.96 : 0.04;
        targetY = 0.41 + Math.random() * 0.18;
        endZ = 0.08 + Math.random() * 0.18;
        maxArcZ = Math.max(endZ + 0.05, shotKind === 'POWER_SHOT' ? 0.20 : 0.30);
      } else {
        const missRoll = Math.random();
        targetX = homeAttacks ? 1.015 : -0.015;
        if (missRoll < 0.36) {
          missKind = 'WIDE_TOP';
          targetY = 0.08 + Math.random() * 0.11;
          endZ = 0.06;
          maxArcZ = 0.14;
        } else if (missRoll < 0.72) {
          missKind = 'WIDE_BOTTOM';
          targetY = 0.81 + Math.random() * 0.11;
          endZ = 0.06;
          maxArcZ = 0.14;
        } else {
          missKind = 'OVER';
          targetY = 0.41 + Math.random() * 0.18;
          endZ = 0.68;
          maxArcZ = 0.84;
        }
      }
      const speedNorm =
        shotKind === 'POWER_SHOT' || shotKind === 'LONG_SHOT'
          ? 0.92
          : shotKind === 'VOLLEY' || shotKind === 'HEADER'
          ? 0.84
          : shotKind === 'CHIP'
          ? 0.56
          : shotKind === 'TAP_IN'
          ? 0.78
          : 0.68;
      const duration = Math.max(0.22, Math.min(0.62, distGoal / speedNorm));
      const defGkActor = sim.actors.find((a) => a.team === defSide && a.role === 'GK');

      // Realistic defender shot blocking check!
      const defCandidates = sim.actors
        .map((a, idx) => ({ idx, team: a.team, role: a.role, nx: a.nx, ny: a.ny, name: a.name }))
        .filter((a) => a.team === defSide && !sim.actors[a.idx].sentOff);
      const blocker = !isSetPiece
        ? checkShotBlock(launchX, launchY, targetX, targetY, defCandidates, Math.random)
        : null;
      const blockAtFrac = blocker
        ? Math.max(0.22, Math.min(0.72, Math.hypot(blocker.nx - launchX, blocker.ny - launchY) / Math.max(0.05, Math.hypot(targetX - launchX, targetY - launchY))))
        : undefined;

      sim.ball.nx = launchX;
      sim.ball.ny = launchY;
      sim.ball.vx = 0;
      sim.ball.vy = 0;
      sim.ballTrail = [];
      sim.passFlight = null;
      sim.pendingShot = {
        startX: launchX,
        startY: launchY,
        targetX,
        targetY,
        endZ,
        maxArcZ:
          shotKind === 'CHIP'
            ? Math.max(endZ + 0.14, 0.46)
            : shotKind === 'HEADER'
            ? Math.max(endZ + 0.08, 0.30)
            : shotKind === 'LONG_SHOT'
            ? Math.max(endZ + 0.06, 0.25)
            : maxArcZ,
        curveY:
          shotKind === 'FINESSE_SHOT' && missKind !== 'OVER'
            ? launchY < 0.5
              ? 0.055
              : -0.055
            : 0,
        elapsed: 0,
        duration,
        kind: shotKind,
        missKind,
        homeAttacks,
        onTarget: blocker ? false : onTarget,
        isGoal: blocker ? false : isGoal,
        isSetPiece,
        scorerName,
        assister,
        gkName: defGkActor?.name.split(' ').pop() || defGK?.name.split(' ').pop() || 'Kiper',
        xg: calibratedXG,
        baseMin,
        addedMin,
        blockedByName: blocker?.name,
        blockAtFrac,
      };
      soundEngine.playKick();
    };

    const diff = homeBase + 2 - awayBase;
    const roll = Math.random();
    const userSide: 'home' | 'away' = isUserHome ? 'home' : 'away';
    const aiSide: 'home' | 'away' = isUserHome ? 'away' : 'home';

    if (sim.pendingFreeKick) {
      const fk = sim.pendingFreeKick;
      sim.pendingFreeKick = null;
      const homeFk = fk.team === 'home';
      const foundTakerIdx = sim.actors.findIndex(
        (a) => a.team === fk.team && !a.sentOff && a.name === fk.takerName
      );
      const fallbackIdx = sim.actors.findIndex(
        (a) => a.team === fk.team && !a.sentOff && a.role !== 'GK'
      );
      const takerIdx = foundTakerIdx >= 0 ? foundTakerIdx : fallbackIdx >= 0 ? fallbackIdx : homeFk ? 9 : 20;
      sim.ball.nx = fk.spotX;
      sim.ball.ny = fk.spotY;
      sim.ball.nz = 0;
      sim.ball.vx = 0;
      sim.ball.vy = 0;
      sim.ball.ownerIdx = takerIdx;
      sim.passFlight = null;
      sim.pendingShot = null;
      sim.freeKickSequence = {
        timer: 0.92,
        team: fk.team,
        takerIdx,
        takerName: sim.actors[takerIdx]?.name || fk.takerName,
        spotX: fk.spotX,
        spotY: fk.spotY,
        baseMin: fk.baseMin,
        addedMin: fk.addedMin,
      };
      sim.setPieceTimer = 1.1;
      sim.setPieceLabel = `Tendangan Bebas | ${shortClubLabel(homeFk ? homeClub : awayClub)}`;
      setSetPieceBanner(`Tendangan Bebas | ${shortClubLabel(homeFk ? homeClub : awayClub)}`);
      return;
    }

    if (roll < 0.19) {
      const homeAttacks = Math.random() < 0.5 + diff * 0.015;
      const isDirectSetPiece = Math.random() < 0.14;
      const sx = isDirectSetPiece
        ? homeAttacks ? 0.74 + Math.random() * 0.08 : 0.18 + Math.random() * 0.08
        : homeAttacks ? 0.80 + Math.random() * 0.11 : 0.09 + Math.random() * 0.11;
      const sy = 0.30 + Math.random() * 0.40;
      launchShotFlight(homeAttacks, sx, sy, isDirectSetPiece);
    } else if (roll < 0.255) {
      // Realistic IFAB Law 12 Foul Resolution: ~6.5% per minute (~5-7 fouls/match, no spam!)
      // Hard/heavy tackles ONLY happen in desperate situations (late trailing, derby, last-man edge).
      const foulFreqBoost = sim.isDerby || sim.strictReferee ? 1 : 0;
      const homeFoulsCommit = Math.random() < 0.5;
      const defendingTeam: 'home' | 'away' = homeFoulsCommit ? 'home' : 'away';
      const attackingTeam: 'home' | 'away' = homeFoulsCommit ? 'away' : 'home';
      const defTrailingLate =
        baseMin >= 74 &&
        (defendingTeam === 'home' ? sim.homeGoals < sim.awayGoals : sim.awayGoals < sim.homeGoals);
      const isLastManZone =
        defendingTeam === 'home' ? sim.ball.nx < 0.24 : sim.ball.nx > 0.76;
      const isDesperateMoment = defTrailingLate || (isLastManZone && Math.random() < 0.35);

      if (homeFoulsCommit) sim.homeFouls++;
      else sim.awayFouls++;
      sim.lastPasser = null;

      const defenders = sim.actors.filter(
        (a) => a.team === defendingTeam && a.role !== 'GK' && !a.sentOff
      );
      const offendersNearBall = [...defenders].sort(
        (a, b) =>
          Math.hypot(a.nx - sim.ball.nx, a.ny - sim.ball.ny) -
          Math.hypot(b.nx - sim.ball.nx, b.ny - sim.ball.ny)
      );
      const offenderActor =
        offendersNearBall[Math.floor(Math.random() * Math.min(2, offendersNearBall.length))] ||
        defenders[0];
      const offender = offenderActor?.name || 'Bek';
      const offenderId = offenderActor?.id || offender;

      const attackingOutfielders = sim.actors.filter(
        (a) => a.team === attackingTeam && !a.sentOff && a.role !== 'GK'
      );
      const victimActor =
        [...attackingOutfielders].sort(
          (a, b) =>
            Math.hypot(a.nx - sim.ball.nx, a.ny - sim.ball.ny) -
            Math.hypot(b.nx - sim.ball.nx, b.ny - sim.ball.ny)
        )[0] || attackingOutfielders[0];
      const victimName = victimActor?.name || 'Penyerang Lawan';

      const defTeamName = defendingTeam === 'home' ? homeClub.name : awayClub.name;
      const atkTeamName = attackingTeam === 'home' ? homeClub.name : awayClub.name;

      sim.foulsByActor[offenderId] = (sim.foulsByActor[offenderId] || 0) + 1;
      const actorFouls = sim.foulsByActor[offenderId];
      const actorYellows = sim.yellowsByActor[offenderId] || 0;
      const cardRoll = Math.random();

      const isDomesticCup = activeFixture?.competitionKey === 'DOMESTIC_CUP';
      const offenderPlayerObj = (
        career.squads[defendingTeam === 'home' ? homeClub.id : awayClub.id] || []
      ).find((p) => p.name === offender);

      const directRedChance =
        0.0018 +
        (isDesperateMoment ? 0.003 : 0) +
        (sim.isDerby ? 0.0025 : 0) +
        (sim.strictReferee ? 0.002 : 0);
      const isDirectRed =
        (isDesperateMoment || sim.isDerby) &&
        cardRoll < directRedChance &&
        sim.homeReds + sim.awayReds < 2;
      const tacticalYellowChance =
        0.038 + foulFreqBoost * 0.032 + (isDesperateMoment ? 0.05 : 0);
      const isYellow = !isDirectRed && (actorFouls > 2 || cardRoll < tacticalYellowChance);

      const foulDecision = resolveFoulDecision({
        ballX: sim.ball.nx,
        ballY: sim.ball.ny,
        offenderX: offenderActor?.nx,
        offenderY: offenderActor?.ny,
        offenderName: offender,
        victimName,
        defendingTeam,
        isHardFoul: isDirectRed || (isYellow && isDesperateMoment),
        penaltiesAwardedInMatch: sim.penaltiesAwarded,
        allowPenaltyRoll: true,
        rng: Math.random,
      });

      const foulX = foulDecision.foulX;
      const foulY = foulDecision.foulY;
      const isPenaltyFoul = foulDecision.isPenalty;

      if (isPenaltyFoul) {
        sim.penaltiesAwarded += 1;
        const homePen = attackingTeam === 'home';
        const isUserPen = attackingTeam === userSide;
        let takerIdx = sim.actors.findIndex(
          (a) => a.team === attackingTeam && !a.sentOff && isUserPen && penaltyTaker && a.name === penaltyTaker
        );
        if (takerIdx < 0) {
          takerIdx = sim.actors.findIndex(
            (a) => a.team === attackingTeam && !a.sentOff && (a.role === 'FW' || a.role === 'MF')
          );
        }
        if (takerIdx < 0) takerIdx = homePen ? 9 : 20;
        const gkIdx = sim.actors.findIndex((a) => a.team === defendingTeam && a.role === 'GK');
        const taker = sim.actors[takerIdx]?.name || 'Eksekutor Penalti';

        const outRoll = Math.random();
        const outcome: 'GOAL' | 'SAVE' | 'POST' =
          outRoll < 0.73 ? 'GOAL' : outRoll < 0.91 ? 'SAVE' : 'POST';

        sim.ball.nx = homePen ? 0.88 : 0.12;
        sim.ball.ny = 0.5;
        sim.ball.nz = 0;
        sim.ball.vx = 0;
        sim.ball.vy = 0;
        sim.ball.vz = 0;
        sim.ball.ownerIdx = takerIdx;
        sim.setPieceTimer = 2.6;
        sim.setPieceLabel = `Penalti | ${shortClubLabel(attackingTeam === 'home' ? homeClub : awayClub)}`;
        setSetPieceBanner(`Penalti | ${taker.split(' ').pop() || taker}`);

        const penFoulEv: MatchEvent = {
          minute: baseMin,
          addedMinute: addedMin || undefined,
          type: 'PENALTY',
          teamSide: attackingTeam,
          playerName: offender,
          offenderName: offender,
          victimName,
          foulReason: foulDecision.foulAction,
          detail: `${foulDecision.detailText} Penalti untuk ${atkTeamName} (eksekutor: ${taker}).`,
        };
        sim.events = [penFoulEv, ...sim.events];
        setEvents([...sim.events]);

        if (isDirectRed || (isYellow && actorYellows >= 1)) {
          if (homeFoulsCommit) sim.homeReds++;
          else sim.awayReds++;
          if (offenderActor) offenderActor.sentOff = true;
          setSentOffIds((prev) => Array.from(new Set([...prev, offenderId])));
          setSelectedStarterId((prev) => (prev === offenderId ? null : prev));
          const cardEv: MatchEvent = {
            minute: baseMin,
            addedMinute: addedMin || undefined,
            type: 'RED',
            teamSide: defendingTeam,
            playerName: offender,
            offenderName: offender,
            victimName,
            foulReason: foulDecision.foulAction,
            detail: `KARTU MERAH untuk ${offender} karena ${foulDecision.foulAction} terhadap ${victimName} di kotak penalti!`,
          };
          sim.events = [cardEv, ...sim.events];
          setEvents([...sim.events]);
        } else if (isYellow) {
          sim.yellowsByActor[offenderId] = actorYellows + 1;
          if (homeFoulsCommit) sim.homeYellows++;
          else sim.awayYellows++;
          const cardEv: MatchEvent = {
            minute: baseMin,
            addedMinute: addedMin || undefined,
            type: 'YELLOW',
            teamSide: defendingTeam,
            playerName: offender,
            offenderName: offender,
            victimName,
            foulReason: foulDecision.foulAction,
            detail: `Kartu Kuning untuk ${offender} akibat ${foulDecision.foulAction} terhadap ${victimName} di kotak penalti.`,
          };
          sim.events = [cardEv, ...sim.events];
          setEvents([...sim.events]);
        }

        sim.penaltySequence = {
          phase: 'setup',
          timer: 0.72,
          team: attackingTeam,
          takerName: taker,
          takerIdx,
          gkIdx: gkIdx >= 0 ? gkIdx : homePen ? 11 : 0,
          targetX: homePen ? 0.985 : 0.015,
          targetY: Math.random() < 0.5 ? 0.42 : 0.58,
          targetZ: outcome === 'POST' ? 0.44 : 0.24,
          outcome,
          gkDiveDir: Math.random() < 0.5 ? -1 : 1,
          baseMin,
          addedMin,
          resolved: false,
        };
        soundEngine.playWhistle('foul');

        if (defendingTeam === aiSide && sim.varQuota[aiSide] > 0 && Math.random() < 0.12) {
          launchCaptainVarCheck({
            varReason: 'PENALTY_REVIEW',
            requestingTeam: aiSide,
            decisionTeam: attackingTeam,
            playerName: taker,
            decisionValid: Math.random() < 0.65,
            summary: `Cek insiden kotak penalti (${offender} vs ${victimName})`,
          });
        } else if (defendingTeam === userSide && sim.varQuota[userSide] > 0) {
          const cand: CriticalVarCandidate = {
            id: `var-pen-${baseMin}-${Date.now()}`,
            varReason: 'PENALTY_REVIEW',
            injuredTeam: userSide,
            decisionTeam: attackingTeam,
            playerName: taker,
            decisionShouldStand: Math.random() < 0.62,
            baseMin,
            addedMin,
            summary: `Protes Penalti (${offender} vs ${victimName})`,
            expiresIn: 4.0,
          };
          sim.varCandidate = cand;
          setVarPrompt(cand);
        }
        return;
      }

      // Foul OUTSIDE Penalty Box -> ALWAYS Normal Foul / Free Kick
      sim.ball.nx = foulX;
      sim.ball.ny = foulY;
      sim.ball.vx = 0;
      sim.ball.vy = 0;
      sim.passFlight = null;

      const isUserAttackingFk = attackingTeam === userSide;
      const attackers = sim.actors.filter(
        (a) => a.team === attackingTeam && !a.sentOff && a.role !== 'GK'
      );
      const takerName =
        (isUserAttackingFk ? freeKickTaker : undefined) ||
        attackers[0]?.name ||
        'Eksekutor';

      if (isDirectRed || (isYellow && actorYellows >= 1)) {
        if (homeFoulsCommit) sim.homeReds++;
        else sim.awayReds++;
        if (offenderActor) offenderActor.sentOff = true;
        setSentOffIds((prev) => Array.from(new Set([...prev, offenderId])));
        setSelectedStarterId((prev) => (prev === offenderId ? null : prev));
        soundEngine.playWhistle('foul');
        sim.foulPauseTimer = 2.2;
        sim.referee = {
          nx: Math.max(0.14, Math.min(0.86, foulX - 0.12)),
          ny: Math.max(0.14, Math.min(0.86, foulY - 0.18)),
          targetX: foulX,
          targetY: foulY,
          state: 'walking',
          timer: 2.2,
          cardType: 'RED',
          offenderName: offender,
          teamName: defTeamName,
        };
        const detail = isDirectRed
          ? `KARTU MERAH LANGSUNG! ${offender} ${foulDecision.foulAction} terhadap ${victimName} — Tendangan bebas untuk ${atkTeamName}.`
          : `KARTU KUNING KEDUA → MERAH! ${offender} diusir setelah ${foulDecision.foulAction} terhadap ${victimName} (${actorFouls}x foul).`;
        setCardOverlay({
          cardType: 'RED',
          playerName: offender.split(' ').pop() || offender,
          teamName: shortClubLabel(defendingTeam === 'home' ? homeClub : awayClub),
          detail: isDirectRed ? 'Pelanggaran berat' : 'Kuning kedua',
          suspensionInfo: 'Skors laga berikutnya',
        });
        const ev: MatchEvent = {
          minute: baseMin,
          addedMinute: addedMin || undefined,
          type: 'RED',
          teamSide: defendingTeam,
          playerName: offender,
          offenderName: offender,
          victimName,
          foulReason: foulDecision.foulAction,
          detail,
        };
        sim.events = [ev, ...sim.events];
        setEvents([...sim.events]);

        if (isDirectRed) {
          if (defendingTeam === aiSide && sim.varQuota[aiSide] > 0 && Math.random() < 0.14) {
            launchCaptainVarCheck({
              varReason: 'DIRECT_RED',
              requestingTeam: aiSide,
              decisionTeam: defendingTeam,
              playerName: offender,
              decisionValid: Math.random() < 0.65,
              summary: `Tinjau Kartu Merah (${offender} vs ${victimName})`,
            });
          } else if (defendingTeam === userSide && sim.varQuota[userSide] > 0) {
            const cand: CriticalVarCandidate = {
              id: `var-red-${baseMin}-${Date.now()}`,
              varReason: 'DIRECT_RED',
              injuredTeam: userSide,
              decisionTeam: defendingTeam,
              playerName: offender,
              decisionShouldStand: Math.random() < 0.62,
              baseMin,
              addedMin,
              summary: `Tinjau Kartu Merah (${offender} vs ${victimName})`,
              expiresIn: 4.5,
            };
            sim.varCandidate = cand;
            setVarPrompt(cand);
          }
        }
      } else if (isYellow) {
        sim.yellowsByActor[offenderId] = actorYellows + 1;
        if (homeFoulsCommit) sim.homeYellows++;
        else sim.awayYellows++;
        soundEngine.playWhistle('foul');
        sim.foulPauseTimer = 2.0;
        sim.referee = {
          nx: Math.max(0.14, Math.min(0.86, foulX - 0.12)),
          ny: Math.max(0.14, Math.min(0.86, foulY - 0.18)),
          targetX: foulX,
          targetY: foulY,
          state: 'walking',
          timer: 2.0,
          cardType: 'YELLOW',
          offenderName: offender,
          teamName: defTeamName,
        };
        const nextCount = isDomesticCup
          ? (offenderPlayerObj?.cupYellows || 0) + 1
          : (offenderPlayerObj?.leagueYellows || 0) + 1;
        const hitsCupBan = isDomesticCup && nextCount >= 3 && nextCount % 2 === 1;
        const hitsLeagueBan = !isDomesticCup && [5, 10, 15, 20].includes(nextCount);
        const suspensionInfo = hitsLeagueBan
          ? `Akumulasi ke-${nextCount} Liga: Terkena skorsing (${nextCount === 5 ? 1 : nextCount === 10 ? 2 : 3} laga)!`
          : hitsCupBan
          ? `Akumulasi ke-${nextCount} Piala: Terkena skorsing 1 laga piala!`
          : `Pelanggaran ke-${actorFouls} | Akumulasi kartu ${isDomesticCup ? 'Piala' : 'Liga'}: ${nextCount}`;
        const detail = `Kartu Kuning untuk ${offender}: ${foulDecision.foulAction} terhadap ${victimName}. Tendangan bebas untuk ${atkTeamName}.`;
        const shortSuspension = hitsLeagueBan
          ? `Skors ${nextCount === 5 ? 1 : nextCount === 10 ? 2 : 3} laga`
          : hitsCupBan
          ? 'Skors 1 laga piala'
          : `Kartu ke-${nextCount}`;
        setCardOverlay({
          cardType: 'YELLOW',
          playerName: offender.split(' ').pop() || offender,
          teamName: shortClubLabel(defendingTeam === 'home' ? homeClub : awayClub),
          detail: actorFouls > 2 ? 'Akumulasi pelanggaran' : 'Pelanggaran taktis',
          suspensionInfo: shortSuspension,
        });
        const ev: MatchEvent = {
          minute: baseMin,
          addedMinute: addedMin || undefined,
          type: 'YELLOW',
          teamSide: defendingTeam,
          playerName: offender,
          offenderName: offender,
          victimName,
          foulReason: foulDecision.foulAction,
          detail,
        };
        sim.events = [ev, ...sim.events];
        setEvents([...sim.events]);

        // Chance of heated confrontation / pitch scuffle drama after a tough foul!
        if (
          shouldTriggerDrama({
            isDerby: sim.isDerby,
            strictReferee: sim.strictReferee,
            isHardFoul: true,
            isDelaying: sim.delayTimer > 0,
            dramaCount: sim.dramaCount,
          })
        ) {
          const nearby = sim.actors
            .map((a, i) => ({ i, d: Math.hypot(a.nx - foulX, a.ny - foulY), role: a.role, sentOff: a.sentOff }))
            .filter((x) => !x.sentOff && x.role !== 'GK')
            .sort((a, b) => a.d - b.d)
            .slice(0, 5)
            .map((x) => x.i);
          sim.dramaCount += 1;
          sim.dramaSequence = {
            timer: 2.3,
            duration: 2.3,
            spotX: foulX,
            spotY: foulY,
            participants: nearby,
            offenderIdx: offenderActor ? sim.actors.indexOf(offenderActor) : -1,
            offenderName: offender,
            victimName,
            team: defendingTeam,
            reason: `Adu mulut panas antara ${offender.split(' ').pop()} & ${victimName.split(' ').pop()}!`,
          };
          sim.foulPauseTimer = 0;
          soundEngine.playWhistle('foul');
          setSetPieceBanner(`Keributan! ${offender.split(' ').pop()} vs ${victimName.split(' ').pop()}`);
        }
      } else {
        soundEngine.playWhistle('foul');
        sim.foulPauseTimer = 0.7;
        sim.setPieceTimer = 1.05;
        sim.setPieceLabel = `Tendangan Bebas | ${shortClubLabel(attackingTeam === 'home' ? homeClub : awayClub)}`;
        setSetPieceBanner(`Tendangan Bebas | ${shortClubLabel(attackingTeam === 'home' ? homeClub : awayClub)}`);
        sim.referee = {
          nx: Math.max(0.14, Math.min(0.86, foulX - 0.08)),
          ny: Math.max(0.14, Math.min(0.86, foulY - 0.14)),
          targetX: foulX,
          targetY: foulY,
          state: 'walking',
          timer: 0.7,
          cardType: 'YELLOW',
          offenderName: '',
          teamName: defTeamName,
        };
        const ev: MatchEvent = {
          minute: baseMin,
          addedMinute: addedMin || undefined,
          type: 'FOUL',
          teamSide: defendingTeam,
          playerName: offender,
          offenderName: offender,
          victimName,
          foulReason: foulDecision.foulAction,
          detail: `${foulDecision.detailText} Tendangan bebas untuk ${atkTeamName}.`,
        };
        sim.events = [ev, ...sim.events];
        setEvents([...sim.events]);
      }

      if (
        (attackingTeam === 'home' && foulX >= 0.48) ||
        (attackingTeam === 'away' && foulX <= 0.52)
      ) {
        sim.pendingFreeKick = {
          team: attackingTeam,
          spotX: foulX,
          spotY: foulY,
          takerName,
          baseMin,
          addedMin,
        };
      }
    } else if (roll < 0.42) {
      const homeSide = Math.random() < 0.5 + diff * 0.01;
      const sideActors = sim.actors.filter(
        (a) => a.team === (homeSide ? 'home' : 'away') && a.role !== 'GK' && !a.sentOff
      );
      const actorName = sideActors[Math.floor(Math.random() * sideActors.length)]?.name || 'Penyerang';
      const subRoll = Math.random();
      const atkTeam: 'home' | 'away' = homeSide ? 'home' : 'away';
      const launchCornerKick = (detailText: string, gkPlayerName?: string) => {
        if (homeSide) sim.homeCorners++;
        else sim.awayCorners++;
        const topCorner = Math.random() < 0.5;
        const cSpot = getCornerKickSpot(atkTeam, topCorner);
        const takerIdx =
          sim.actors.findIndex(
            (a) =>
              a.team === atkTeam &&
              !a.sentOff &&
              ((atkTeam === userSide && cornerTaker && a.name === cornerTaker) || a.role !== 'GK')
          ) ?? (homeSide ? 9 : 20);
        const resolvedTakerIdx = takerIdx >= 0 ? takerIdx : homeSide ? 9 : 20;
        const takerActor = sim.actors[resolvedTakerIdx];
        sim.ball.nx = cSpot.ballX;
        sim.ball.ny = cSpot.ballY;
        sim.ball.nz = 0;
        sim.ball.vx = 0;
        sim.ball.vy = 0;
        sim.ball.ownerIdx = resolvedTakerIdx;
        sim.passFlight = null;
        sim.pendingShot = null;
        sim.cornerSequence = {
          timer: 1.15,
          team: atkTeam,
          takerIdx: resolvedTakerIdx,
          takerName: takerActor?.name || actorName,
          takerX: cSpot.takerX,
          takerY: cSpot.takerY,
          ballX: cSpot.ballX,
          ballY: cSpot.ballY,
        };
        sim.setPieceTimer = 1.15;
        sim.setPieceLabel = `Sepak Pojok | ${shortClubLabel(homeSide ? homeClub : awayClub)}`;
        setSetPieceBanner(`Sepak Pojok | ${shortClubLabel(homeSide ? homeClub : awayClub)}`);
        const ev: MatchEvent = {
          minute: baseMin,
          addedMinute: addedMin || undefined,
          type: 'CORNER',
          teamSide: atkTeam,
          playerName: gkPlayerName || takerActor?.name || actorName,
          detail: detailText,
        };
        sim.events = [ev, ...sim.events];
        setEvents([...sim.events]);
      };

      const launchThrowIn = (sideline?: 'TOP' | 'BOTTOM', rawX?: number) => {
        const sideChoice: 'TOP' | 'BOTTOM' =
          sideline || (sim.ball.ny < 0.5 ? 'TOP' : 'BOTTOM');
        const tSpot = getThrowInSpot(rawX ?? sim.ball.nx, sideChoice === 'TOP');
        const takerIdx = sim.actors.findIndex(
          (a) => a.team === atkTeam && !a.sentOff && a.role === 'DF'
        );
        const fallbackIdx = sim.actors.findIndex(
          (a) => a.team === atkTeam && !a.sentOff && a.role !== 'GK'
        );
        const resolvedTakerIdx = takerIdx >= 0 ? takerIdx : fallbackIdx >= 0 ? fallbackIdx : 2;
        const takerActor = sim.actors[resolvedTakerIdx];
        const mate =
          sim.actors
            .map((a, i) => ({ a, i, d: Math.hypot(a.nx - tSpot.ballX, a.ny - tSpot.ballY) }))
            .filter(({ a, i }) => a.team === atkTeam && !a.sentOff && i !== resolvedTakerIdx && a.role !== 'GK')
            .sort((x, y) => x.d - y.d)[0] || { a: takerActor, i: resolvedTakerIdx };
        sim.ball.nx = tSpot.takerX;
        sim.ball.ny = tSpot.takerY;
        sim.ball.nz = 0.2;
        sim.ball.vx = 0;
        sim.ball.vy = 0;
        sim.ball.ownerIdx = resolvedTakerIdx;
        sim.passFlight = null;
        sim.pendingShot = null;
        const targetX = Math.max(0.1, Math.min(0.9, mate?.a?.nx ?? tSpot.ballX + (homeSide ? 0.08 : -0.08)));
        const targetY = sideChoice === 'TOP' ? Math.max(0.12, Math.min(0.28, mate?.a?.ny ?? 0.16)) : Math.min(0.88, Math.max(0.72, mate?.a?.ny ?? 0.84));
        sim.throwInSequence = {
          phase: 'setup',
          timer: 0.75,
          team: atkTeam,
          takerIdx: resolvedTakerIdx,
          takerName: takerActor?.name || actorName,
          spotX: tSpot.ballX,
          takerY: tSpot.takerY,
          ballY: tSpot.ballY,
          targetX,
          targetY,
          targetIdx: mate.i,
        };
        sim.setPieceTimer = 1.05;
        sim.setPieceLabel = `Lemparan | ${shortClubLabel(homeSide ? homeClub : awayClub)}`;
        setSetPieceBanner(`Lemparan | ${shortClubLabel(homeSide ? homeClub : awayClub)}`);
      };

      if (subRoll < 0.36) {
        if (homeSide) sim.homeOffsides++;
        else sim.awayOffsides++;
        if (sim.ball.ny < 0.5) sim.linesmanTopFlagTimer = 2.1;
        else sim.linesmanBotFlagTimer = 2.1;
        soundEngine.playWhistle('foul');
        sim.setPieceTimer = 0.9;
        sim.setPieceLabel = `Offside | ${actorName.split(' ').pop()}`;
        const ev: MatchEvent = {
          minute: baseMin,
          addedMinute: addedMin || undefined,
          type: 'OFFSIDE',
          teamSide: atkTeam,
          playerName: actorName,
          detail: `Offside! ${actorName} terperangkap garis pertahanan tinggi lawan.`,
        };
        sim.events = [ev, ...sim.events];
        setEvents([...sim.events]);
      } else if (subRoll < 0.68) {
        launchThrowIn();
      } else if (
        subRoll >= 0.94 &&
        shouldTriggerGkEightSecondRule(sim.gkEightSecViolations, Math.random())
      ) {
        sim.gkEightSecViolations += 1;
        const defTeamName = homeSide ? awayClub.name : homeClub.name;
        const gkActor = sim.actors.find(
          (a) => a.team === (homeSide ? 'away' : 'home') && a.role === 'GK'
        );
        soundEngine.playWhistle('foul');
        launchCornerKick(
          `Aturan 8 Detik IFAB (jarang): Kiper ${gkActor?.name || defTeamName} menahan bola >8 detik — sepak pojok untuk ${
            homeSide ? homeClub.name : awayClub.name
          }!`,
          gkActor?.name || 'Kiper'
        );
      } else {
        launchCornerKick(
          `Sepak pojok untuk ${homeSide ? homeClub.name : awayClub.name} setelah umpan silang diblok.`
        );
      }
    }
  };

  // Main 2.5D Render & Simulation Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let cancelled = false;

    const stepAndRender = (now: number) => {
      if (cancelled) return;
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.08);

      const sim = simRef.current;
      const canvas = canvasRef.current;

      // Always decay visual feedback timers every frame
      if (sim.netRippleTimer > 0) sim.netRippleTimer = Math.max(0, sim.netRippleTimer - dt);
      sim.actors.forEach((a) => {
        if (a.diveTimer && a.diveTimer > 0) {
          a.diveTimer = Math.max(0, a.diveTimer - dt);
          if (a.diveTimer === 0) a.diveDir = 0;
        }
      });

      // Handle Tunnel Walkouts, Halftime Tunnel, and Post-Match Handshake Ceremonies
      if (sim.ceremony.kind !== 'none') {
        const c = sim.ceremony;
        c.timer = Math.max(0, c.timer - dt);
        const progress = c.duration > 0 ? Math.min(1, 1 - c.timer / c.duration) : 1;

        if (c.kind === 'walkout1' || c.kind === 'walkout2') {
          sim.actors.forEach((a, idx) => {
            if (a.sentOff) return;
            const slotOrder = idx % 11;
            const delay = slotOrder * 0.035;
            const localP = Math.max(0, Math.min(1, (progress - delay) / Math.max(0.25, 0.72 - delay)));
            if (localP < 0.35) {
              const step = localP / 0.35;
              const laneX = a.team === 'home' ? 0.48 : 0.52;
              a.nx += (laneX - a.nx) * Math.min(1, dt * 8);
              a.ny += ((-0.02 + step * 0.42) - a.ny) * Math.min(1, dt * 8);
            } else {
              const targetX = a.team === 'home' ? Math.min(0.46, Math.max(0.045, a.baseX)) : Math.max(0.54, Math.min(0.955, a.baseX));
              const targetY = a.baseY;
              a.nx += (targetX - a.nx) * Math.min(1, dt * 4.8);
              a.ny += (targetY - a.ny) * Math.min(1, dt * 4.8);
            }
            a.stride += dt * 13;
          });
          sim.ball.nx = 0.5;
          sim.ball.ny = 0.5;
          sim.ball.nz = 0;
          sim.referee.nx += (0.5 - sim.referee.nx) * Math.min(1, dt * 5);
          sim.referee.ny += (0.38 - sim.referee.ny) * Math.min(1, dt * 5);
          if (c.timer === 0) {
            sim.ceremony = { kind: 'none', timer: 0, duration: 0 };
            setCeremonyKind('none');
            soundEngine.playWhistle();
            sim.setPieceTimer = 1.0;
            sim.setPieceLabel = c.kind === 'walkout1' ? 'Kick-Off Babak 1' : 'Kick-Off Babak 2';
            setSetPieceBanner(c.kind === 'walkout1' ? 'Kick-Off Babak 1' : 'Kick-Off Babak 2');
          }
        } else if (c.kind === 'ht_tunnel' || c.kind === 'ft_tunnel') {
          sim.actors.forEach((a) => {
            if (a.sentOff) return;
            const laneX = a.team === 'home' ? 0.485 : 0.515;
            const targetY = -0.04;
            a.nx += (laneX - a.nx) * Math.min(1, dt * 3.4);
            a.ny += (targetY - a.ny) * Math.min(1, dt * 2.8);
            a.stride += dt * 14;
          });
          sim.referee.nx += (0.5 - sim.referee.nx) * Math.min(1, dt * 3.2);
          sim.referee.ny += (-0.03 - sim.referee.ny) * Math.min(1, dt * 2.6);
          if (c.timer === 0) {
            sim.ceremony = { kind: 'none', timer: 0, duration: 0 };
            setCeremonyKind('none');
          }
        } else if (c.kind === 'ft_handshake') {
          const homeAct = sim.actors.filter((a) => a.team === 'home' && !a.sentOff);
          const awayAct = sim.actors.filter((a) => a.team === 'away' && !a.sentOff);
          homeAct.forEach((a, i) => {
            const targetY = 0.22 + (i / Math.max(1, homeAct.length - 1)) * 0.56;
            a.nx += (0.47 - a.nx) * Math.min(1, dt * 4.2);
            a.ny += (targetY - a.ny) * Math.min(1, dt * 4.2);
            a.stride = Math.sin(now * 0.012 + i) * 0.5;
          });
          awayAct.forEach((a, i) => {
            const targetY = 0.22 + (i / Math.max(1, awayAct.length - 1)) * 0.56;
            a.nx += (0.53 - a.nx) * Math.min(1, dt * 4.2);
            a.ny += (targetY - a.ny) * Math.min(1, dt * 4.2);
            a.stride = Math.sin(now * 0.012 + i + Math.PI) * 0.5;
          });
          sim.referee.nx += (0.5 - sim.referee.nx) * Math.min(1, dt * 4);
          sim.referee.ny += (0.14 - sim.referee.ny) * Math.min(1, dt * 4);
          if (c.timer === 0) {
            sim.ceremony = { kind: 'ft_tunnel', timer: 2.0, duration: 2.0 };
            setCeremonyKind('ft_tunnel');
            if (canvas) {
              for (let k = 0; k < 28; k++) {
                sim.confetti.push({
                  x: canvas.width * (0.2 + Math.random() * 0.6),
                  y: canvas.height * 0.22,
                  vx: (Math.random() - 0.5) * 180,
                  vy: -60 - Math.random() * 140,
                  color: k % 2 === 0 ? homeClub.primaryColor : awayClub.primaryColor,
                  life: 1.7,
                });
              }
            }
          }
        }
      }

      if (statusRef.current === 'live' && sim.ceremony.kind === 'none') {
        if (sim.linesmanTopFlagTimer > 0) sim.linesmanTopFlagTimer = Math.max(0, sim.linesmanTopFlagTimer - dt);
        if (sim.linesmanBotFlagTimer > 0) sim.linesmanBotFlagTimer = Math.max(0, sim.linesmanBotFlagTimer - dt);
        if (sim.subBoard) {
          sim.subBoard.timer = Math.max(0, sim.subBoard.timer - dt);
          if (sim.subBoard.timer === 0) sim.subBoard = null;
        }
        if (sim.dramaSequence) {
          // Animated Pitch Scuffle / Heated Confrontation!
          const d = sim.dramaSequence;
          d.timer = Math.max(0, d.timer - dt);
          d.participants.forEach((pIdx, rank) => {
            const act = sim.actors[pIdx];
            if (!act || act.sentOff) return;
            const angle = (rank / Math.max(1, d.participants.length)) * Math.PI * 2 + now * 0.008;
            const rad = 0.022 + (rank % 2) * 0.008;
            const tx = d.spotX + Math.cos(angle) * rad;
            const ty = d.spotY + Math.sin(angle) * rad;
            act.nx += (tx - act.nx) * Math.min(1, dt * 6.5);
            act.ny += (ty - act.ny) * Math.min(1, dt * 6.5);
            act.stride = Math.sin(now * 0.03 + rank) * 2;
          });
          // Referee sprints right into the middle to separate players
          sim.referee.nx += (d.spotX - sim.referee.nx) * Math.min(1, dt * 7);
          sim.referee.ny += ((d.spotY - 0.015) - sim.referee.ny) * Math.min(1, dt * 7);
          sim.referee.state = d.timer < 0.9 ? 'showing_card' : 'walking';
          if (d.timer === 0) {
            const dramaEv: MatchEvent = {
              minute: Math.max(1, Math.min(90, Math.floor(sim.minuteFloat))),
              type: 'YELLOW',
              teamSide: d.team,
              playerName: d.offenderName,
              detail: `Keributan mereda! Wasit memisahkan pemain setelah ${d.reason}`,
            };
            sim.events = [dramaEv, ...sim.events];
            setEvents([...sim.events]);
            sim.referee.state = 'idle';
            sim.dramaSequence = null;
            setCardOverlay(null);
            setSetPieceBanner(null);
          }
        } else if (sim.varSequence && !sim.varSequence.resolved) {
          // Active VAR Offside Review Sequence
          const v = sim.varSequence;
          v.timer = Math.max(0, v.timer - dt);
          const rdx = 0.5 - sim.referee.nx;
          const rdy = 0.92 - sim.referee.ny;
          const rdist = Math.hypot(rdx, rdy);
          if (rdist > 0.02) {
            sim.referee.nx += (rdx / rdist) * Math.min(rdist, dt * 0.42);
            sim.referee.ny += (rdy / rdist) * Math.min(rdist, dt * 0.42);
          }

          if (v.timer === 0) {
            v.resolved = true;
            setCardOverlay(null);
            sim.referee.state = 'idle';
            sim.referee.offenderName = '';

            if (v.varReason === 'PENALTY_REVIEW') {
              if (v.decisionValid) {
                const homePen = v.team === 'home';
                const takerIdx = sim.actors.findIndex((a) => a.name === v.playerName && a.team === v.team);
                const gkIdx = sim.actors.findIndex((a) => a.team !== v.team && a.role === 'GK');
                const outRoll = Math.random();
                const outcome: 'GOAL' | 'SAVE' | 'POST' =
                  outRoll < 0.74 ? 'GOAL' : outRoll < 0.91 ? 'SAVE' : 'POST';
                sim.penaltySequence = {
                  phase: 'setup',
                  timer: 0.68,
                  team: v.team,
                  takerName: v.playerName,
                  takerIdx: takerIdx >= 0 ? takerIdx : homePen ? 9 : 20,
                  gkIdx: gkIdx >= 0 ? gkIdx : homePen ? 11 : 0,
                  targetX: homePen ? 0.985 : 0.015,
                  targetY: Math.random() < 0.5 ? 0.42 : 0.58,
                  targetZ: outcome === 'POST' ? 0.44 : 0.24,
                  outcome,
                  gkDiveDir: Math.random() < 0.5 ? -1 : 1,
                  baseMin: v.baseMin,
                  addedMin: v.addedMin,
                  resolved: false,
                };
                soundEngine.playWhistle();
                setSetPieceBanner(`VAR MENGONFIRMASI PENALTI! (${v.playerName})`);
                const ev: MatchEvent = {
                  minute: v.baseMin,
                  addedMinute: v.addedMin || undefined,
                  type: 'VAR',
                  teamSide: v.team,
                  playerName: v.playerName,
                  detail: `VAR (Diminta ${v.requestedByCaptain}): Penalti di kotak 16m disahkan untuk ${v.team === 'home' ? homeClub.name : awayClub.name}!`,
                };
                sim.events = [ev, ...sim.events];
                setEvents([...sim.events]);
              } else {
                // Cancel active penalty if VAR overturns it!
                sim.penaltySequence = null;
                soundEngine.playWhistle();
                setSetPieceBanner(`VAR: Penalti dibatalkan!`);
                const ev: MatchEvent = {
                  minute: v.baseMin,
                  addedMinute: v.addedMin || undefined,
                  type: 'VAR',
                  teamSide: v.team,
                  playerName: v.playerName,
                  detail: `VAR MEMBATALKAN PENALTI! (Diminta ${v.requestedByCaptain}) — Kontak bersih / di luar kotak.`,
                };
                sim.events = [ev, ...sim.events];
                setEvents([...sim.events]);
              }
            } else if (v.varReason === 'DIRECT_RED') {
              const targetActor = sim.actors.find((a) => a.name === v.playerName && a.team === v.team);
              if (v.decisionValid) {
                soundEngine.playWhistle('foul');
                setSetPieceBanner(`VAR: KARTU MERAH TETAP SAH (${v.playerName})`);
                const ev: MatchEvent = {
                  minute: v.baseMin,
                  addedMinute: v.addedMin || undefined,
                  type: 'VAR',
                  teamSide: v.team,
                  playerName: v.playerName,
                  detail: `VAR (Diminta ${v.requestedByCaptain}): Kartu Merah ${v.playerName} dinyatakan sah!`,
                };
                sim.events = [ev, ...sim.events];
                setEvents([...sim.events]);
              } else {
                if (v.team === 'home' && sim.homeReds > 0) sim.homeReds--;
                if (v.team === 'away' && sim.awayReds > 0) sim.awayReds--;
                if (targetActor) targetActor.sentOff = false;
                if (v.team === 'home') sim.homeYellows++;
                else sim.awayYellows++;
                soundEngine.playWhistle('foul');
                setSetPieceBanner(`VAR: Kartu Merah dibatalkan → Kartu Kuning (${v.playerName})`);
                const ev: MatchEvent = {
                  minute: v.baseMin,
                  addedMinute: v.addedMin || undefined,
                  type: 'YELLOW',
                  teamSide: v.team,
                  playerName: v.playerName,
                  detail: `VAR MENURUNKAN HUKUMAN (Diminta ${v.requestedByCaptain}): Kartu Merah ${v.playerName} dibatalkan menjadi Kartu Kuning.`,
                };
                sim.events = [ev, ...sim.events];
                setEvents([...sim.events]);
              }
            } else if (v.varReason === 'MISTAKEN_IDENTITY') {
              const correctedName = v.altPlayerName || v.playerName;
              const correctedActor = sim.actors.find((a) => a.name === correctedName && a.team === v.team);
              const cId = correctedActor?.id || correctedName;
              sim.yellowsByActor[cId] = (sim.yellowsByActor[cId] || 0) + 1;
              if (v.team === 'home') sim.homeYellows++;
              else sim.awayYellows++;
              soundEngine.playWhistle('foul');
              setSetPieceBanner(`VAR Koreksi Identitas: Kartu Kuning dialihkan ke ${correctedName}`);
              const ev: MatchEvent = {
                minute: v.baseMin,
                addedMinute: v.addedMin || undefined,
                type: 'YELLOW',
                teamSide: v.team,
                playerName: correctedName,
                detail: `VAR KOREKSI IDENTITAS: Kartu kuning dibatalkan dari ${v.playerName} dan diberikan ke ${correctedName}.`,
              };
              sim.events = [ev, ...sim.events];
              setEvents([...sim.events]);
            } else if (v.decisionValid) {
              if (!v.fromPostGoal) {
                if (v.team === 'home') sim.homeGoals++;
                else sim.awayGoals++;
                sim.ball.nx = v.team === 'home' ? 0.985 : 0.015;
                sim.ball.ny = 0.5;
                sim.ball.nz = 0.25;
                sim.goalFlashTimer = 1.35;
                soundEngine.playGoalFanfare();
                const ev: MatchEvent = {
                  minute: v.baseMin,
                  addedMinute: v.addedMin || undefined,
                  type: 'GOAL',
                  teamSide: v.team,
                  playerName: v.playerName,
                  assistPlayerName: v.assister,
                  detail: `VAR MENGESAHKAN GOL! (Diminta ${v.requestedByCaptain}) ${v.playerName} terbukti onside!`,
                };
                sim.events = [ev, ...sim.events];
              } else {
                const ev: MatchEvent = {
                  minute: v.baseMin,
                  addedMinute: v.addedMin || undefined,
                  type: 'VAR',
                  teamSide: v.team,
                  playerName: v.playerName,
                  detail: `VAR MENGESAHKAN GOL! (Diminta ${v.requestedByCaptain}) Tidak ada offside maupun pelanggaran pada proses gol ${v.playerName}.`,
                };
                sim.events = [ev, ...sim.events];
              }
              setSetPieceBanner(`VAR: GOL DISAHKAN (${v.playerName})!`);
              setScore({ home: sim.homeGoals, away: sim.awayGoals });
              setEvents([...sim.events]);
              sim.pendingShot = null;
              sim.passFlight = null;
              sim.ballTrail = [];
              sim.kickoffSequence = {
                timer: 1.55,
                concedingTeam: v.team === 'home' ? 'away' : 'home',
              };
            } else {
              if (v.fromPostGoal) {
                if (v.team === 'home' && sim.homeGoals > 0) sim.homeGoals--;
                if (v.team === 'away' && sim.awayGoals > 0) sim.awayGoals--;
              }
              if (v.varReason === 'GOAL_BUILDUP') {
                if (v.team === 'home') sim.homeOffsides++;
                else sim.awayOffsides++;
              }
              soundEngine.playWhistle('foul');
              sim.ball.nx = v.team === 'home' ? 0.86 : 0.14;
              sim.ball.ny = 0.5;
              sim.ball.nz = 0;
              setSetPieceBanner(`VAR: GOL DIANULIR (${v.playerName})`);
              setScore({ home: sim.homeGoals, away: sim.awayGoals });
              const ev: MatchEvent = {
                minute: v.baseMin,
                addedMinute: v.addedMin || undefined,
                type: 'VAR',
                teamSide: v.team,
                playerName: v.playerName,
                detail: `GOL DIANULIR VAR! (Diminta ${v.requestedByCaptain}) — ${v.playerName} offside tipis / pelanggaran build-up.`,
              };
              sim.events = [ev, ...sim.events];
              setEvents([...sim.events]);
            }
            syncStatsToState();
            sim.varSequence = null;
          }
        } else if (sim.penaltySequence && !sim.penaltySequence.resolved) {
          // Slow Cinematic Penalty Kick: ONLY taker & GK inside box; ALL 20 others outside!
          const p = sim.penaltySequence;
          p.timer = Math.max(0, p.timer - dt);
          const homePen = p.team === 'home';
          const spotX = homePen ? 0.88 : 0.12;
          const lineX = homePen ? 0.985 : 0.015;
          const boxEdgeX = homePen ? 0.77 : 0.23;

          sim.actors.forEach((a, idx) => {
            if (a.sentOff) return;
            if (idx === p.takerIdx) {
              const targetTakerX = p.phase === 'setup' ? (homePen ? 0.83 : 0.17) : spotX;
              a.nx += (targetTakerX - a.nx) * Math.min(1, dt * 6);
              a.ny += (0.5 - a.ny) * Math.min(1, dt * 6);
            } else if (idx === p.gkIdx) {
              a.nx += (lineX - a.nx) * Math.min(1, dt * 8);
              const targetGkY =
                p.phase === 'setup'
                  ? 0.5
                  : Math.max(0.40, Math.min(0.60, 0.5 + p.gkDiveDir * 0.095));
              a.ny += (targetGkY - a.ny) * Math.min(1, dt * (p.phase === 'kicking' ? 8.5 : 4.5));
              if (p.phase === 'kicking' && (!a.diveTimer || a.diveTimer <= 0)) {
                a.diveTimer = 0.72;
                a.diveDir = p.gkDiveDir || (p.targetY < 0.5 ? -1 : 1);
              }
            } else {
              // Strictly keep ALL 20 other players OUTSIDE the penalty area!
              const rowOrder = idx % 10;
              const spreadY = 0.20 + (rowOrder / 9) * 0.60;
              const targetOutX = homePen
                ? Math.min(boxEdgeX - 0.02 - (idx % 3) * 0.02, Math.max(0.45, boxEdgeX - 0.02))
                : Math.max(boxEdgeX + 0.02 + (idx % 3) * 0.02, Math.min(0.55, boxEdgeX + 0.02));
              a.nx += (targetOutX - a.nx) * Math.min(1, dt * 5);
              a.ny += (spreadY - a.ny) * Math.min(1, dt * 5);
            }
            a.stride += dt * 12;
          });

          if (p.phase === 'setup' && p.timer === 0) {
            p.phase = 'kicking';
            p.timer = 0.42;
            soundEngine.playKick();
            if (homePen) {
              sim.homeShots++;
              sim.homeOnTarget++;
              sim.homeXG = Number((sim.homeXG + 0.78).toFixed(2));
            } else {
              sim.awayShots++;
              sim.awayOnTarget++;
              sim.awayXG = Number((sim.awayXG + 0.78).toFixed(2));
            }
          } else if (p.phase === 'kicking') {
            const frac = 1 - p.timer / 0.42;
            const endPenX = p.outcome === 'GOAL' ? (homePen ? 1.015 : -0.015) : p.targetX;
            sim.ball.nx = spotX + (endPenX - spotX) * frac;
            sim.ball.ny = 0.5 + (p.targetY - 0.5) * frac;
            sim.ball.nz = Math.sin(frac * Math.PI * 0.75) * p.targetZ;
            sim.ballTrail.push({ nx: sim.ball.nx, ny: sim.ball.ny, nz: sim.ball.nz });
            if (sim.ballTrail.length > 5) sim.ballTrail.shift();

            if (p.timer === 0) {
              sim.ballTrail = [];
              p.phase = 'result';
              p.timer = 0.50;
              if (p.outcome === 'GOAL') {
                if (homePen) sim.homeGoals++;
                else sim.awayGoals++;
                sim.goalFlashTimer = 1.4;
                sim.netRippleTimer = 0.9;
                sim.netRippleSide = homePen ? 'right' : 'left';
                soundEngine.playGoalFanfare();
                if (canvas) {
                  for (let c = 0; c < 28; c++) {
                    sim.confetti.push({
                      x: canvas.width * (homePen ? 0.85 : 0.15),
                      y: canvas.height * 0.45,
                      vx: (Math.random() - 0.5) * 260,
                      vy: -80 - Math.random() * 180,
                      color: homePen ? homeClub.primaryColor : awayClub.primaryColor,
                      life: 1.4,
                    });
                  }
                }
                const ev: MatchEvent = {
                  minute: p.baseMin,
                  addedMinute: p.addedMin || undefined,
                  type: 'GOAL',
                  teamSide: p.team,
                  playerName: p.takerName,
                  detail: `GOL PENALTI! Eksekusi tenang ${p.takerName} menaklukkan kiper!`,
                };
                sim.events = [ev, ...sim.events];
                setScore({ home: sim.homeGoals, away: sim.awayGoals });
                setEvents([...sim.events]);
              } else if (p.outcome === 'SAVE') {
                if (homePen) sim.awaySaves++;
                else sim.homeSaves++;
                soundEngine.playWhistle();
                // Rebound back toward penalty spot for scramble!
                sim.ball.vx = homePen ? -0.025 : 0.025;
                sim.ball.vy = (Math.random() - 0.5) * 0.02;
                sim.ball.vz = 0.28;
                const ev: MatchEvent = {
                  minute: p.baseMin,
                  addedMinute: p.addedMin || undefined,
                  type: 'PENALTY',
                  teamSide: p.team,
                  playerName: p.takerName,
                  detail: `PENALTI DITEPIS! Kiper menepis tembakan ${p.takerName}, bola muntah diperebutkan di kotak penalti!`,
                };
                sim.events = [ev, ...sim.events];
                setEvents([...sim.events]);
                setSetPieceBanner(`BOLA MUNTAH PENALTI! Pemain berebut rebound!`);
              } else {
                // Hit Post rebound
                soundEngine.playKick();
                sim.ball.vx = homePen ? -0.032 : 0.032;
                sim.ball.vy = (Math.random() - 0.5) * 0.026;
                sim.ball.vz = 0.35;
                const ev: MatchEvent = {
                  minute: p.baseMin,
                  addedMinute: p.addedMin || undefined,
                  type: 'PENALTY',
                  teamSide: p.team,
                  playerName: p.takerName,
                  detail: `TIANG GAWANG! Eksekusi ${p.takerName} membentur tiang dan memantul kembali ke kotak penalti!`,
                };
                sim.events = [ev, ...sim.events];
                setEvents([...sim.events]);
                setSetPieceBanner(`TIANG GAWANG! Rebound cepat di depan gawang!`);
              }
              syncStatsToState();
            }
          } else if (p.phase === 'result' && p.timer === 0) {
            p.resolved = true;
            const wasGoal = p.outcome === 'GOAL';
            const conceding: 'home' | 'away' = p.team === 'home' ? 'away' : 'home';
            sim.penaltySequence = null;
            setSetPieceBanner(null);
            if (wasGoal) {
              sim.pendingShot = null;
              sim.passFlight = null;
              sim.ballTrail = [];
              sim.kickoffSequence = { timer: 1.55, concedingTeam: conceding };
            }
          }
        } else if (sim.kickoffSequence) {
          // Post-goal center kickoff reset: both teams return to own halves, ball centered!
          const ko = sim.kickoffSequence;
          ko.timer = Math.max(0, ko.timer - dt);
          const kickerIdx = sim.actors.findIndex(
            (a) => a.team === ko.concedingTeam && !a.sentOff && a.role === 'FW'
          );
          const fallbackKickerIdx =
            kickerIdx >= 0
              ? kickerIdx
              : sim.actors.findIndex((a) => a.team === ko.concedingTeam && !a.sentOff && a.role !== 'GK');
          sim.actors.forEach((a, idx) => {
            if (a.sentOff) return;
            if (idx === fallbackKickerIdx) {
              const targetX = ko.concedingTeam === 'home' ? 0.492 : 0.508;
              a.nx += (targetX - a.nx) * Math.min(1, dt * 6.5);
              a.ny += (0.5 - a.ny) * Math.min(1, dt * 6.5);
            } else {
              const targetX =
                a.team === 'home'
                  ? Math.min(0.46, Math.max(0.045, a.baseX))
                  : Math.max(0.54, Math.min(0.955, a.baseX));
              a.nx += (targetX - a.nx) * Math.min(1, dt * 5.2);
              a.ny += (a.baseY - a.ny) * Math.min(1, dt * 5.2);
            }
            a.stride += dt * 11;
          });
          sim.ball.nx += (0.5 - sim.ball.nx) * Math.min(1, dt * 8);
          sim.ball.ny += (0.5 - sim.ball.ny) * Math.min(1, dt * 8);
          sim.ball.nz = 0;
          sim.ball.vx = 0;
          sim.ball.vy = 0;
          sim.referee.nx += (0.5 - sim.referee.nx) * Math.min(1, dt * 5);
          sim.referee.ny += (0.38 - sim.referee.ny) * Math.min(1, dt * 5);
          if (ko.timer === 0) {
            if (fallbackKickerIdx >= 0) sim.ball.ownerIdx = fallbackKickerIdx;
            sim.ball.nx = 0.5;
            sim.ball.ny = 0.5;
            sim.kickoffSequence = null;
            soundEngine.playWhistle();
            sim.setPieceTimer = 1.0;
            sim.setPieceLabel = 'Kick-Off!';
            setSetPieceBanner('Kick-Off!');
          }
        } else if (sim.foulPauseTimer > 0) {
          // Briefly pause clock & ball while referee walks to player and issues card
          sim.foulPauseTimer = Math.max(0, sim.foulPauseTimer - dt);
          sim.referee.timer = Math.max(0, sim.referee.timer - dt);
          const rdx = sim.referee.targetX - 0.025 - sim.referee.nx;
          const rdy = sim.referee.targetY - sim.referee.ny;
          const rdist = Math.hypot(rdx, rdy);
          if (rdist > 0.015) {
            sim.referee.nx += (rdx / rdist) * Math.min(rdist, dt * 0.34);
            sim.referee.ny += (rdy / rdist) * Math.min(rdist, dt * 0.34);
          } else if (sim.referee.offenderName) {
            sim.referee.state = 'showing_card';
          }
          if (sim.foulPauseTimer === 0) {
            sim.referee.state = 'idle';
            sim.referee.offenderName = '';
            setCardOverlay(null);
          }
        } else if (sim.throwInSequence) {
          // Throw-in strictly from OUTSIDE the white touchline, with nearby support & marking!
          const ti = sim.throwInSequence;
          ti.timer = Math.max(0, ti.timer - dt);
          const isTop = ti.takerY < 0.5;
          const nearbyMates = sim.actors
            .map((a, i) => ({ a, i, d: Math.hypot(a.nx - ti.spotX, a.ny - ti.ballY) }))
            .filter(({ a, i }) => a.team === ti.team && !a.sentOff && i !== ti.takerIdx && a.role !== 'GK')
            .sort((x, y) => x.d - y.d)
            .slice(0, 2);
          const nearbyOpps = sim.actors
            .map((a, i) => ({ a, i, d: Math.hypot(a.nx - ti.spotX, a.ny - ti.ballY) }))
            .filter(({ a }) => a.team !== ti.team && !a.sentOff && a.role !== 'GK')
            .sort((x, y) => x.d - y.d)
            .slice(0, 2);
          const taker = sim.actors[ti.takerIdx];
          if (taker) {
            taker.nx += (ti.spotX - taker.nx) * Math.min(1, dt * 10);
            taker.ny += (ti.takerY - taker.ny) * Math.min(1, dt * 10);
          }
          nearbyMates.forEach(({ a }, k) => {
            const ox = ti.spotX + (k === 0 ? 0.06 : -0.05) * (ti.team === 'home' ? 1 : -1);
            const oy = isTop ? 0.14 + k * 0.07 : 0.86 - k * 0.07;
            a.nx += (Math.max(0.06, Math.min(0.94, ox)) - a.nx) * Math.min(1, dt * 6);
            a.ny += (oy - a.ny) * Math.min(1, dt * 6);
            a.stride += dt * 10;
          });
          nearbyOpps.forEach(({ a }, k) => {
            const mate = nearbyMates[k]?.a;
            if (mate) {
              const mx = mate.nx + (ti.team === 'home' ? 0.025 : -0.025);
              const my = mate.ny + (isTop ? 0.025 : -0.025);
              a.nx += (Math.max(0.06, Math.min(0.94, mx)) - a.nx) * Math.min(1, dt * 6);
              a.ny += (Math.max(0.08, Math.min(0.92, my)) - a.ny) * Math.min(1, dt * 6);
              a.stride += dt * 10;
            }
          });
          sim.ball.nx = ti.spotX;
          sim.ball.ny = ti.takerY;
          sim.ball.nz = 0.28;
          sim.ball.vx = 0;
          sim.ball.vy = 0;
          if (ti.timer === 0) {
            const receiver = nearbyMates[0];
            setBallActionLabel('Lemparan ke Dalam');
            sim.passFlight = {
              startX: ti.spotX,
              startY: ti.takerY,
              targetX: receiver ? receiver.a.nx : ti.targetX,
              targetY: receiver ? receiver.a.ny : ti.targetY,
              maxArcZ: 0.18,
              elapsed: 0,
              duration: 0.36,
              kind: 'SHORT_PASS',
              receiverIdx: receiver ? receiver.i : ti.targetIdx,
            };
            soundEngine.playKick();
            sim.throwInSequence = null;
          }
        } else if (sim.cornerSequence) {
          // Realistic Corner Kick formation: all 22 actors move into box, rebound edge, or counter-attack cover!
          const ck = sim.cornerSequence;
          ck.timer = Math.max(0, ck.timer - dt);
          let atkSlot = 0;
          let defSlot = 0;
          let primaryBoxIdx = -1;
          sim.actors.forEach((a, idx) => {
            if (a.sentOff) return;
            const isTaker = idx === ck.takerIdx;
            let slotOrder = 0;
            if (!isTaker && a.role !== 'GK') {
              if (a.team === ck.team) slotOrder = atkSlot++;
              else slotOrder = defSlot++;
              if (a.team === ck.team && slotOrder === 1) primaryBoxIdx = idx;
            }
            const pos = computeCornerActorTarget({
              team: a.team,
              role: a.role,
              slotOrder,
              cornerTeam: ck.team,
              cornerY: ck.ballY,
              isTaker,
              takerX: ck.takerX,
              takerY: ck.takerY,
            });
            const lerpRate = isTaker ? 9 : 6.2;
            a.nx += (pos.x - a.nx) * Math.min(1, dt * lerpRate);
            a.ny += (pos.y - a.ny) * Math.min(1, dt * lerpRate);
            a.stride += dt * 11;
          });
          sim.ball.nx = ck.ballX;
          sim.ball.ny = ck.ballY;
          sim.ball.nz = 0;
          sim.ball.vx = 0;
          sim.ball.vy = 0;
          if (ck.timer === 0) {
            const targetIdx = primaryBoxIdx >= 0 ? primaryBoxIdx : ck.takerIdx;
            const targetActor = sim.actors[targetIdx];
            const boxX = targetActor ? targetActor.nx : ck.team === 'home' ? 0.91 : 0.09;
            const boxY = targetActor ? targetActor.ny : 0.44 + Math.random() * 0.14;
            setBallActionLabel('Sepak Pojok');
            sim.passFlight = {
              startX: ck.ballX,
              startY: ck.ballY,
              targetX: boxX,
              targetY: boxY,
              maxArcZ: 0.34,
              elapsed: 0,
              duration: 0.44,
              kind: 'LONG_PASS',
              receiverIdx: targetIdx,
            };
            soundEngine.playKick();
            sim.cornerSequence = null;
          }
        } else if (sim.freeKickSequence) {
          // Realistic Free Kick formation: 3-man wall between ball & goal + box marking + anti-counter cover!
          const fk = sim.freeKickSequence;
          fk.timer = Math.max(0, fk.timer - dt);
          let atkSlot = 0;
          let defSlot = 0;
          let boxTargetIdx = -1;
          sim.actors.forEach((a, idx) => {
            if (a.sentOff) return;
            const isTaker = idx === fk.takerIdx;
            let slotOrder = 0;
            if (!isTaker && a.role !== 'GK') {
              if (a.team === fk.team) slotOrder = atkSlot++;
              else slotOrder = defSlot++;
              if (a.team === fk.team && slotOrder === 2) boxTargetIdx = idx;
            }
            const pos = computeFreeKickActorTarget({
              team: a.team,
              role: a.role,
              slotOrder,
              fkTeam: fk.team,
              spotX: fk.spotX,
              spotY: fk.spotY,
              isTaker,
            });
            const lerpRate = isTaker ? 9 : 6.4;
            a.nx += (pos.x - a.nx) * Math.min(1, dt * lerpRate);
            a.ny += (pos.y - a.ny) * Math.min(1, dt * lerpRate);
            a.stride += dt * 10;
          });
          sim.ball.nx = fk.spotX;
          sim.ball.ny = fk.spotY;
          sim.ball.nz = 0;
          sim.ball.vx = 0;
          sim.ball.vy = 0;
          if (fk.timer === 0) {
            const homeFk = fk.team === 'home';
            const goalX = homeFk ? 0.99 : 0.01;
            const fkDist = Math.hypot(goalX - fk.spotX, 0.5 - fk.spotY);
            if (fkDist <= 0.36) {
              const xg = Math.max(0.06, Math.min(0.24, 0.32 - fkDist * 0.55));
              if (homeFk) {
                sim.homeShots++;
                sim.homeXG = Number((sim.homeXG + xg).toFixed(2));
              } else {
                sim.awayShots++;
                sim.awayXG = Number((sim.awayXG + xg).toFixed(2));
              }
              const onTarget = Math.random() < 0.56;
              const isGoal = onTarget && Math.random() < 0.28;
              const missKind: 'GOAL' | 'SAVE' | 'WIDE_TOP' | 'WIDE_BOTTOM' | 'OVER' = isGoal
                ? 'GOAL'
                : onTarget
                ? 'SAVE'
                : Math.random() < 0.5
                ? 'OVER'
                : fk.spotY < 0.5
                ? 'WIDE_TOP'
                : 'WIDE_BOTTOM';
              const targetX = onTarget && !isGoal ? (homeFk ? 0.96 : 0.04) : homeFk ? 1.015 : -0.015;
              const targetY =
                missKind === 'WIDE_TOP'
                  ? 0.14
                  : missKind === 'WIDE_BOTTOM'
                  ? 0.86
                  : 0.42 + Math.random() * 0.16;
              const endZ = missKind === 'OVER' ? 0.66 : 0.16;
              const defGk = sim.actors.find((a) => a.team !== fk.team && a.role === 'GK');
              setBallActionLabel('Tendangan Bebas');
              sim.pendingShot = {
                startX: fk.spotX,
                startY: fk.spotY,
                targetX,
                targetY,
                endZ,
                maxArcZ: missKind === 'OVER' ? 0.82 : 0.34,
                curveY: fk.spotY < 0.5 ? 0.055 : -0.055,
                elapsed: 0,
                duration: Math.max(0.26, Math.min(0.48, fkDist / 0.72)),
                kind: 'FINESSE_SHOT',
                missKind,
                homeAttacks: homeFk,
                onTarget,
                isGoal,
                isSetPiece: true,
                scorerName: fk.takerName,
                gkName: defGk?.name.split(' ').pop() || 'Kiper',
                xg,
                baseMin: fk.baseMin,
                addedMin: fk.addedMin,
              };
            } else {
              const targetIdx = boxTargetIdx >= 0 ? boxTargetIdx : fk.takerIdx;
              const mate = sim.actors[targetIdx];
              const destX = mate ? mate.nx : homeFk ? Math.min(0.88, fk.spotX + 0.24) : Math.max(0.12, fk.spotX - 0.24);
              const destY = mate ? mate.ny : 0.34 + Math.random() * 0.32;
              setBallActionLabel(BALL_ACTION_LABEL.LONG_PASS);
              sim.passFlight = {
                startX: fk.spotX,
                startY: fk.spotY,
                targetX: destX,
                targetY: destY,
                maxArcZ: 0.32,
                elapsed: 0,
                duration: 0.46,
                kind: 'LONG_PASS',
                receiverIdx: targetIdx,
              };
            }
            soundEngine.playKick();
            sim.freeKickSequence = null;
          }
        } else {
        // Tick Captain VAR candidate expiry window
        if (sim.varCandidate) {
          sim.varCandidate.expiresIn -= dt;
          if (sim.varCandidate.expiresIn <= 0) {
            sim.varCandidate = null;
            setVarPrompt(null);
          }
        }

        const simRate = computeMatchSimRate(speedRef.current);
        const prevStep = Math.floor(sim.minuteFloat);
        sim.minuteFloat += dt * simRate;
        const curStep = Math.floor(sim.minuteFloat);

        if (sim.setPieceTimer > 0) {
          sim.setPieceTimer = Math.max(0, sim.setPieceTimer - dt);
          if (sim.setPieceTimer === 0) setSetPieceBanner(null);
        }

        // Calibrated Smooth Ball Physics: Shot Flights -> Pass Flights -> Turf Rolling
        const ball = sim.ball;
        if (sim.pendingShot) {
          const shot = sim.pendingShot;
          shot.elapsed += dt;
          const frac = Math.min(1, shot.elapsed / shot.duration);
          const curveOffset = Math.sin(frac * Math.PI) * shot.curveY;
          ball.nx = shot.startX + (shot.targetX - shot.startX) * frac;
          ball.ny = Math.max(0.04, Math.min(0.96, shot.startY + (shot.targetY - shot.startY) * frac + curveOffset));
          // Exact parabolic arc ending cleanly at shot.endZ so OVER shots visibly clear the crossbar
          const arcLift = Math.sin(frac * Math.PI) * Math.max(0, shot.maxArcZ - shot.endZ * 0.65);
          ball.nz = shot.endZ * frac + arcLift;
          sim.ballTrail.push({ nx: ball.nx, ny: ball.ny, nz: ball.nz });
          if (sim.ballTrail.length > 5) sim.ballTrail.shift();

          // Check real-time defender shot block!
          if (shot.blockedByName && shot.blockAtFrac !== undefined && frac >= shot.blockAtFrac) {
            sim.pendingShot = null;
            sim.ballTrail = [];
            soundEngine.playKick();
            ball.vx = shot.homeAttacks ? -0.18 : 0.18;
            ball.vy = (Math.random() - 0.5) * 0.22;
            ball.nz = 0.06;
            const blockerLast = shot.blockedByName.split(' ').pop() || 'Bek';
            sim.setPieceTimer = 1.05;
            sim.setPieceLabel = `Diblok! | ${blockerLast}`;
            setSetPieceBanner(`Diblok! | ${blockerLast}`);
            if (Math.random() < 0.52) {
              if (shot.homeAttacks) sim.homeCorners++;
              else sim.awayCorners++;
            }
            const evBlock: MatchEvent = {
              minute: shot.baseMin,
              addedMinute: shot.addedMin || undefined,
              type: 'SAVE',
              teamSide: shot.homeAttacks ? 'away' : 'home',
              playerName: shot.blockedByName,
              detail: `Blok krusial! ${shot.blockedByName} memblok tendangan ${shot.scorerName}!`,
            };
            sim.events = [evBlock, ...sim.events];
            setEvents([...sim.events]);
            syncStatsToState();
          } else {
            // Defending GK reflex slide & lunge toward shot.targetY!
            const defTeam: 'home' | 'away' = shot.homeAttacks ? 'away' : 'home';
            const defGk = sim.actors.find((a) => a.team === defTeam && a.role === 'GK');
            if (defGk) {
              const clampedY = Math.max(0.39, Math.min(0.61, shot.targetY));
              defGk.ny += (clampedY - defGk.ny) * Math.min(1, dt * (shot.missKind === 'SAVE' ? 11 : 7.5));
              if (frac > 0.28 && shot.missKind !== 'WIDE_TOP' && shot.missKind !== 'WIDE_BOTTOM' && (!defGk.diveTimer || defGk.diveTimer <= 0)) {
                defGk.diveTimer = 0.58;
                defGk.diveDir = shot.targetY < defGk.ny - 0.01 ? -1 : 1;
              }
            }

            if (frac >= 1) {
              sim.pendingShot = null;
              sim.ballTrail = [];
            if (shot.onTarget && shot.isGoal) {
              if (shot.homeAttacks) {
                sim.homeGoals++;
                sim.homeOnTarget++;
              } else {
                sim.awayGoals++;
                sim.awayOnTarget++;
              }
              sim.goalFlashTimer = 1.35;
              sim.netRippleTimer = 0.9;
              sim.netRippleSide = shot.homeAttacks ? 'right' : 'left';
              soundEngine.playGoalFanfare();
              if (canvas) {
                for (let c = 0; c < 26; c++) {
                  sim.confetti.push({
                    x: canvas.width * (shot.homeAttacks ? 0.85 : 0.15),
                    y: canvas.height * 0.45,
                    vx: (Math.random() - 0.5) * 260,
                    vy: -80 - Math.random() * 180,
                    color: shot.homeAttacks ? homeClub.primaryColor : awayClub.primaryColor,
                    life: 1.4,
                  });
                }
              }
              const shotDescMap: Record<ShotTechniqueKind, string> = {
                POWER_SHOT: 'Tendangan kuat',
                FINESSE_SHOT: 'Tendangan melengkung',
                HEADER: 'Sundulan tajam',
                VOLLEY: 'Tendangan voli keras',
                CHIP: 'Tendangan chip cantik',
                LONG_SHOT: 'Tembakan roket jarak jauh',
                TAP_IN: 'Tap-in jarak dekat',
              };
              const shotDesc = shotDescMap[shot.kind] || 'Tendangan terukur';
              const sName = shortPlayerLabel(shot.scorerName);
              const aName = shot.assister ? shortPlayerLabel(shot.assister) : '';
              setBallActionLabel(`GOL | ${shotDesc} ${sName}`);
              const ev: MatchEvent = {
                minute: shot.baseMin,
                addedMinute: shot.addedMin || undefined,
                type: 'GOAL',
                teamSide: shot.homeAttacks ? 'home' : 'away',
                playerName: shot.scorerName,
                assistPlayerName: shot.assister,
                detail: shot.isSetPiece
                  ? `GOL TENDANGAN BEBAS! ${shotDesc} ${shot.scorerName} bersarang di pojok gawang!`
                  : shot.assister
                  ? `GOL! Umpan ${aName} dituntaskan lewat ${shotDesc.toLowerCase()} ${shot.scorerName}!`
                  : `GOL! ${shotDesc} terukur ${shot.scorerName} merobek jala gawang!`,
              };
              sim.events = [ev, ...sim.events];
              setScore({ home: sim.homeGoals, away: sim.awayGoals });
              setEvents([...sim.events]);

              // Rare AI opponent captain emergency VAR check (~10%) OR enable User Captain VAR challenge
              const atkSide = shot.homeAttacks ? 'home' : 'away';
              const defSide = shot.homeAttacks ? 'away' : 'home';
              const userSide: 'home' | 'away' = isUserHome ? 'home' : 'away';
              const aiSide: 'home' | 'away' = isUserHome ? 'away' : 'home';
              if (defSide === aiSide && sim.varQuota[aiSide] > 0 && Math.random() < 0.10) {
                sim.varQuota[aiSide] -= 1;
                const oppCap =
                  sim.actors.filter((a) => a.team === aiSide && !a.sentOff).sort((a, b) => b.ovr - a.ovr)[0]
                    ?.name || 'Kapten Lawan';
                const teamLabel = aiSide === 'home' ? homeClub.name : awayClub.name;
                soundEngine.playWhistle('foul');
                sim.varSequence = {
                  timer: 2.3,
                  varReason: 'GOAL_BUILDUP',
                  team: atkSide,
                  requestedByCaptain: `${oppCap} (${teamLabel})`,
                  playerName: shot.scorerName,
                  assister: shot.assister,
                  decisionValid: Math.random() < 0.62,
                  fromPostGoal: true,
                  baseMin: shot.baseMin,
                  addedMin: shot.addedMin,
                  resolved: false,
                };
                sim.referee = {
                  nx: 0.5,
                  ny: 0.52,
                  targetX: 0.5,
                  targetY: 0.92,
                  state: 'var_check',
                  timer: 2.3,
                  cardType: 'YELLOW',
                  offenderName: shot.scorerName,
                  teamName: teamLabel,
                };
                setSetPieceBanner(`VAR | Cek Gol`);
                if (shot.targetY < 0.5) sim.linesmanTopFlagTimer = 2.3;
                else sim.linesmanBotFlagTimer = 2.3;
                setCardOverlay({
                  cardType: 'VAR',
                  playerName: shot.scorerName.split(' ').pop() || shot.scorerName,
                  teamName: shortClubLabel(aiSide === 'home' ? homeClub : awayClub),
                  detail: 'Cek gol & offside',
                });
              } else {
                // Reset to center kickoff after open-play / free-kick goal
                sim.passFlight = null;
                sim.ballTrail = [];
                sim.kickoffSequence = { timer: 1.8, concedingTeam: defSide };
                if (defSide === userSide && sim.varQuota[userSide] > 0) {
                  const cand: CriticalVarCandidate = {
                    id: `var-goal-${shot.baseMin}-${Date.now()}`,
                    varReason: 'GOAL_BUILDUP',
                    injuredTeam: userSide,
                    decisionTeam: atkSide,
                    playerName: shot.scorerName,
                    assister: shot.assister,
                    decisionShouldStand: Math.random() < 0.58,
                    baseMin: shot.baseMin,
                    addedMin: shot.addedMin,
                    summary: `Cek Gol/Offside (${shot.scorerName})`,
                    expiresIn: 4.5,
                  };
                  sim.varCandidate = cand;
                  setVarPrompt(cand);
                }
              }
            } else if (shot.onTarget) {
              if (shot.homeAttacks) {
                sim.homeOnTarget++;
                sim.awaySaves++;
              } else {
                sim.awayOnTarget++;
                sim.homeSaves++;
              }
              soundEngine.play('crowdMiss');
              ball.vx = shot.homeAttacks ? -0.18 : 0.18;
              ball.vy = (Math.random() - 0.5) * 0.14;
              ball.nz = 0.08;
              sim.setPieceTimer = 1.0;
              sim.setPieceLabel = `Tepis! | ${shot.gkName}`;
              setSetPieceBanner(`Tepis! | ${shot.gkName}`);
              if (Math.random() < 0.58) {
                if (shot.homeAttacks) sim.homeCorners++;
                else sim.awayCorners++;
                const atkTeam: 'home' | 'away' = shot.homeAttacks ? 'home' : 'away';
                const cSpot = getCornerKickSpot(atkTeam, Math.random() < 0.5);
                ball.nx = cSpot.ballX;
                ball.ny = cSpot.ballY;
                ball.nz = 0;
                ball.vx = 0;
                ball.vy = 0;
                const cTakerIdx = sim.actors.findIndex(
                  (a) => a.team === atkTeam && !a.sentOff && a.role !== 'GK'
                );
                const resolvedIdx = cTakerIdx >= 0 ? cTakerIdx : shot.homeAttacks ? 9 : 20;
                const cTaker = sim.actors[resolvedIdx];
                sim.cornerSequence = {
                  timer: 1.15,
                  team: atkTeam,
                  takerIdx: resolvedIdx,
                  takerName: cTaker?.name || shot.scorerName,
                  takerX: cSpot.takerX,
                  takerY: cSpot.takerY,
                  ballX: cSpot.ballX,
                  ballY: cSpot.ballY,
                };
                sim.setPieceTimer = 1.05;
                sim.setPieceLabel = `Sepak Pojok | ${shortClubLabel(shot.homeAttacks ? homeClub : awayClub)}`;
                setSetPieceBanner(`Sepak Pojok | ${shortClubLabel(shot.homeAttacks ? homeClub : awayClub)}`);
              }
              const ev: MatchEvent = {
                minute: shot.baseMin,
                addedMinute: shot.addedMin || undefined,
                type: 'SAVE',
                teamSide: shot.homeAttacks ? 'home' : 'away',
                playerName: shot.scorerName,
                detail: `${BALL_ACTION_LABEL[shot.kind]} ${shot.scorerName} (xG ${shot.xg.toFixed(2)}) berhasil ditepis kiper ${shot.gkName}!`,
              };
              sim.events = [ev, ...sim.events];
              setEvents([...sim.events]);
            } else {
              if (shot.homeAttacks) sim.homeOffTarget++;
              else sim.awayOffTarget++;
              soundEngine.play('crowdMiss');
              const missLabel = shot.missKind === 'OVER' ? 'Melambung!' : 'Melebar!';
              sim.setPieceTimer = 0.95;
              sim.setPieceLabel = `${missLabel} | ${shot.scorerName.split(' ').pop()}`;
              setSetPieceBanner(`${missLabel} | ${shot.scorerName.split(' ').pop()}`);
              ball.nx = shot.homeAttacks ? 0.90 : 0.10;
              ball.ny = 0.5;
              ball.nz = 0;
              ball.vx = 0;
              ball.vy = 0;
              if (Math.random() < 0.35) {
                if (shot.homeAttacks) sim.homeCorners++;
                else sim.awayCorners++;
              }
            }
            syncStatsToState();
            }
          }
        } else if (sim.passFlight) {
          const pf = sim.passFlight;
          pf.elapsed += dt;
          const frac = Math.min(1, pf.elapsed / pf.duration);
          const receiver = pf.receiverIdx !== undefined ? sim.actors[pf.receiverIdx] : undefined;
          const endX = receiver ? receiver.nx : pf.targetX;
          const endY = receiver ? receiver.ny : pf.targetY;
          ball.nx = pf.startX + (endX - pf.startX) * frac;
          ball.ny = pf.startY + (endY - pf.startY) * frac;
          ball.nz = pf.maxArcZ > 0 ? Math.sin(frac * Math.PI) * pf.maxArcZ : 0;

          // Real-time pass interception by opposing defender!
          if (pf.interceptedByIdx !== undefined && pf.interceptT !== undefined && frac >= pf.interceptT) {
            const interceptor = sim.actors[pf.interceptedByIdx];
            ball.ownerIdx = pf.interceptedByIdx;
            ball.nz = 0;
            ball.vx = 0;
            ball.vy = 0;
            sim.passFlight = null;
            sim.lastPasser = null;
            soundEngine.playKick();
            sim.setPieceTimer = 0.75;
            sim.setPieceLabel = pf.isError
              ? `Salah Oper! | ${shortPlayerLabel(interceptor?.name || 'Lawan')}`
              : `Diputus! | ${shortPlayerLabel(interceptor?.name || 'Bek')}`;
            setSetPieceBanner(sim.setPieceLabel);
          } else if (frac >= 1) {
            ball.nz = 0;
            ball.vx = 0;
            ball.vy = 0;
            if (pf.receiverIdx !== undefined) {
              ball.ownerIdx = pf.receiverIdx;
              const rec = sim.actors[pf.receiverIdx];
              if (rec && pf.passerName && pf.passerIdx !== undefined && !pf.isError) {
                const passerActor = sim.actors[pf.passerIdx];
                if (passerActor && passerActor.team === rec.team) {
                  sim.lastPasser = {
                    idx: pf.passerIdx,
                    name: pf.passerName,
                    team: passerActor.team,
                    kind: pf.kind,
                  };
                }
              }
            }
            sim.passFlight = null;
          }
        } else {
          // Smoothly attach ball to carrier feet during dribbling so it never jumps/drifts randomly
          const activeCarrier = sim.actors[ball.ownerIdx];
          if (activeCarrier && !activeCarrier.sentOff && Math.hypot(ball.vx, ball.vy) < 0.035) {
            const cDir = activeCarrier.team === 'home' ? 1 : -1;
            const dribbleBob = Math.sin(activeCarrier.stride * 1.4) * 0.003;
            const footX = Math.max(0.03, Math.min(0.97, activeCarrier.nx + cDir * 0.014 + dribbleBob));
            const footY = Math.max(0.06, Math.min(0.94, activeCarrier.ny + 0.006));
            const attachAlpha = Math.min(1, dt * 11);
            ball.nx += (footX - ball.nx) * attachAlpha;
            ball.ny += (footY - ball.ny) * attachAlpha;
            ball.nz += (0 - ball.nz) * attachAlpha;
            ball.vx = 0;
            ball.vy = 0;
            ball.vz = 0;
          } else {
            ball.nx += ball.vx * dt;
            ball.ny += ball.vy * dt;
            if (ball.nz > 0 || ball.vz !== 0) {
              ball.nz += ball.vz * dt * 2.2;
              ball.vz -= dt * 2.8;
              if (ball.nz <= 0) {
                ball.nz = 0;
                ball.vz = Math.abs(ball.vz) > 0.25 ? -ball.vz * 0.35 : 0;
              }
            }
            const damp = Math.pow(0.14, dt);
            ball.vx *= damp;
            ball.vy *= damp;
            if (ball.nx < 0.03) { ball.nx = 0.03; ball.vx = Math.abs(ball.vx) * 0.45; }
            if (ball.nx > 0.97) { ball.nx = 0.97; ball.vx = -Math.abs(ball.vx) * 0.45; }
            if (ball.ny < 0.06) { ball.ny = 0.06; ball.vy = Math.abs(ball.vy) * 0.45; }
            if (ball.ny > 0.94) { ball.ny = 0.94; ball.vy = -Math.abs(ball.vy) * 0.45; }
          }
        }

        // Keep referee trailing play near ball center during active play
        const refFollowX = Math.max(0.16, Math.min(0.84, ball.nx * 0.65 + 0.175));
        const refFollowY = Math.max(0.18, Math.min(0.75, ball.ny * 0.55 + 0.15));
        sim.referee.nx += (refFollowX - sim.referee.nx) * Math.min(1, dt * 1.6);
        sim.referee.ny += (refFollowY - sim.referee.ny) * Math.min(1, dt * 1.6);

        const carrier = sim.actors[ball.ownerIdx] || sim.actors[9];
        const attackingTeam = carrier?.team || 'home';
        const defendingTeam = attackingTeam === 'home' ? 'away' : 'home';
        const userSide: 'home' | 'away' = isUserHome ? 'home' : 'away';
        const curMin = Math.floor(sim.minuteFloat);
        const homeSystem = resolveAutoTacticalSystem({
          mentality: isUserHome ? mentalityRef.current : 'Seimbang',
          goalDiff: sim.homeGoals - sim.awayGoals,
          minute: curMin,
          isDerby: sim.isDerby,
          teamOvr: homeClub.baseOvr,
          oppOvr: awayClub.baseOvr,
        });
        const awaySystem = resolveAutoTacticalSystem({
          mentality: !isUserHome ? mentalityRef.current : 'Seimbang',
          goalDiff: sim.awayGoals - sim.homeGoals,
          minute: curMin,
          isDerby: sim.isDerby,
          teamOvr: awayClub.baseOvr,
          oppOvr: homeClub.baseOvr,
        });
        const atkSystem: TacticalSystem = attackingTeam === 'home' ? homeSystem : awaySystem;
        const defSystem: TacticalSystem = defendingTeam === 'home' ? homeSystem : awaySystem;
        const atkCfg = TACTICAL_SYSTEMS[atkSystem];
        const defCfg = TACTICAL_SYSTEMS[defSystem];

        // Multi-player dynamic pressing (1 in Parkir Bus, 2 in Segitiga/Segi 4, 3 in Gegenpressing/Total Menyerang!)
        const presserIdxs = new Set<number>();
        const defCandidatesByDist = sim.actors
          .map((a, idx) => ({ idx, a, d: Math.hypot(ball.nx - a.nx, ball.ny - a.ny) }))
          .filter(({ a }) => !a.sentOff && a.role !== 'GK' && a.team === defendingTeam)
          .sort((x, y) => x.d - y.d);
        defCandidatesByDist.slice(0, defCfg.pressersCount).forEach(({ idx, d }) => {
          if (d < defCfg.pressRadius) presserIdxs.add(idx);
        });

        // Designate nearest teammates for Triangle / Box support around carrier
        const supportIdxs = sim.actors
          .map((a, idx) => ({ idx, a, d: Math.hypot(ball.nx - a.nx, ball.ny - a.ny) }))
          .filter(({ a, idx }) => !a.sentOff && a.role !== 'GK' && a.team === attackingTeam && idx !== ball.ownerIdx)
          .sort((x, y) => x.d - y.d)
          .slice(0, atkCfg.supportNodes)
          .map((x) => x.idx);

        // Save subtle passing-lane lines for grass visualization in Segitiga / Segi Empat!
        if (carrier && !sim.pendingShot && !sim.passFlight && (atkSystem === 'Segitiga' || atkSystem === 'Segi Empat')) {
          const links: { x1: number; y1: number; x2: number; y2: number; color: string }[] = [];
          supportIdxs.forEach((sIdx) => {
            const mate = sim.actors[sIdx];
            if (mate && Math.hypot(mate.nx - carrier.nx, mate.ny - carrier.ny) < 0.34) {
              links.push({ x1: carrier.nx, y1: carrier.ny, x2: mate.nx, y2: mate.ny, color: atkCfg.color });
            }
          });
          if (supportIdxs.length >= 2) {
            const m0 = sim.actors[supportIdxs[0]];
            const m1 = sim.actors[supportIdxs[1]];
            if (m0 && m1 && Math.hypot(m0.nx - m1.nx, m0.ny - m1.ny) < 0.34) {
              links.push({ x1: m0.nx, y1: m0.ny, x2: m1.nx, y2: m1.ny, color: atkCfg.color });
            }
          }
          sim.supportLinks = links;
        } else {
          sim.supportLinks = [];
        }

        const mentalShift =
          mentalityRef.current === 'Bertahan'
            ? -0.05
            : mentalityRef.current === 'Menyerang'
            ? 0.06
            : mentalityRef.current === 'All-Out Attack'
            ? 0.11
            : 0.01;

        // Loose-ball chasing: if ball is moving freely or separated from carrier, nearest outfielder sprints to claim it!
        const activeCarrierCheck = sim.actors[ball.ownerIdx];
        const ballSpeedNow = Math.hypot(ball.vx, ball.vy);
        const carrierDist = activeCarrierCheck ? Math.hypot(activeCarrierCheck.nx - ball.nx, activeCarrierCheck.ny - ball.ny) : 99;
        let looseBallChaserIdx = -1;
        if (!sim.passFlight && !sim.pendingShot && (ballSpeedNow >= 0.035 || carrierDist > 0.055)) {
          let bestDist = Infinity;
          sim.actors.forEach((act, idx) => {
            if (act.sentOff || act.role === 'GK') return;
            const d = Math.hypot(act.nx - ball.nx, act.ny - ball.ny);
            if (d < bestDist) {
              bestDist = d;
              looseBallChaserIdx = idx;
            }
          });
          if (looseBallChaserIdx >= 0 && bestDist <= 0.034) {
            ball.ownerIdx = looseBallChaserIdx;
            ball.vx *= 0.25;
            ball.vy *= 0.25;
            looseBallChaserIdx = -1;
          }
        }

        sim.actors.forEach((a, idx) => {
          if (a.sentOff) {
            a.nx += (0.5 - a.nx) * Math.min(1, dt * 0.5);
            a.ny += (0.01 - a.ny) * Math.min(1, dt * 0.8);
            return;
          }
          const isUserTeam = a.team === userSide;
          const teamSystem = a.team === 'home' ? homeSystem : awaySystem;
          const teamHasBall = a.team === attackingTeam;
          const target =
            idx === looseBallChaserIdx
              ? { x: ball.nx, y: ball.ny }
              : computeActorTarget({
                  actor: { idx, team: a.team, role: a.role, baseX: a.baseX, baseY: a.baseY, nx: a.nx, ny: a.ny },
                  ballX: ball.nx,
                  ballY: ball.ny,
                  isCarrier: idx === ball.ownerIdx && !sim.passFlight && !sim.pendingShot,
                  isPresser: presserIdxs.has(idx),
                  teamHasBall,
                  mentalShift: isUserTeam ? mentalShift : 0.01,
                  system: teamSystem,
                  supportSlotIdx: supportIdxs.indexOf(idx),
                  supportTotal: atkCfg.supportNodes,
                });

          const fatigueScale = a.injured ? 0.42 : Math.max(0.60, 0.70 + (a.stamina / 100) * 0.30);
          const dx = target.x - a.nx;
          const dy = target.y - a.ny;
          const spd =
            (a.role === 'GK'
              ? 0.34
              : idx === looseBallChaserIdx
              ? 0.72
              : presserIdxs.has(idx)
              ? 0.64
              : idx === ball.ownerIdx
              ? 0.52
              : 0.48) * fatigueScale;
          const stepAlpha = Math.min(1, spd * dt * 4.4);
          a.vx = dx * stepAlpha;
          a.vy = dy * stepAlpha;
          a.nx += a.vx;
          a.ny += a.vy;
          a.stride += Math.hypot(a.vx, a.vy) * 56;
        });

        // Tick ball-delay timer
        if (sim.delayTimer > 0) {
          sim.delayTimer = Math.max(0, sim.delayTimer - dt);
        }

        // Smart Tactical Passing (lane-aware, interceptions, occasional human error, and late ball delaying!)
        const passChance = dt * atkCfg.passTempo * (speedRef.current * 0.44);
        if (!sim.pendingShot && !sim.passFlight && sim.delayTimer <= 0 && Math.random() < passChance) {
          const curCarrier = sim.actors[ball.ownerIdx] || sim.actors[9];
          const isHomeCarrier = curCarrier.team === 'home';
          if (isHomeCarrier) sim.possessionTicksHome++;
          else sim.possessionTicksAway++;

          // Late-game time-wasting / ball shielding when leading!
          if (
            shouldAttemptBallDelay({
              minute: sim.minuteFloat,
              homeGoals: sim.homeGoals,
              awayGoals: sim.awayGoals,
              carrierTeam: curCarrier.team,
              ballX: ball.nx,
              ballY: ball.ny,
            })
          ) {
            sim.delayTimer = 1.45;
            setBallActionLabel('Tahan Bola');
            sim.setPieceTimer = 1.2;
            sim.setPieceLabel = `Delay! | ${curCarrier.name.split(' ').pop()}`;
            setSetPieceBanner(`Buang Waktu | ${curCarrier.name.split(' ').pop()}`);
            // Frustration can occasionally spark a scuffle!
            if (
              shouldTriggerDrama({
                isDerby: sim.isDerby,
                strictReferee: sim.strictReferee,
                isHardFoul: false,
                isDelaying: true,
                dramaCount: sim.dramaCount,
              })
            ) {
              const oppNear = sim.actors
                .map((a, i) => ({ i, d: Math.hypot(a.nx - ball.nx, a.ny - ball.ny), team: a.team, sentOff: a.sentOff, role: a.role }))
                .filter((x) => !x.sentOff && x.role !== 'GK')
                .sort((a, b) => a.d - b.d)
                .slice(0, 4)
                .map((x) => x.i);
              sim.dramaCount += 1;
              sim.dramaSequence = {
                timer: 2.1,
                duration: 2.1,
                spotX: ball.nx,
                spotY: ball.ny,
                participants: oppNear,
                offenderIdx: ball.ownerIdx,
                offenderName: curCarrier.name,
                victimName: 'Lawan',
                team: curCarrier.team,
                reason: `Lawan kesal melihat ${curCarrier.name.split(' ').pop()} menunda bola!`,
              };
              setSetPieceBanner(`Keributan! Protes Buang Waktu`);
            }
          } else {
            const teammates = sim.actors
              .map((act, idx) => ({ idx, team: act.team, role: act.role, nx: act.nx, ny: act.ny, name: act.name }))
              .filter((x) => !sim.actors[x.idx].sentOff && x.team === curCarrier.team);
            const opponents = sim.actors
              .map((act, idx) => ({ idx, team: act.team, role: act.role, nx: act.nx, ny: act.ny, name: act.name }))
              .filter((x) => !sim.actors[x.idx].sentOff && x.team !== curCarrier.team);
            const passPlan = chooseSmartPass({
              carrier: { idx: ball.ownerIdx, team: curCarrier.team, role: curCarrier.role, nx: curCarrier.nx, ny: curCarrier.ny, name: curCarrier.name },
              teammates,
              opponents,
              system: atkSystem,
            });
            if (passPlan) {
              const dist = Math.hypot(passPlan.targetX - ball.nx, passPlan.targetY - ball.ny);
              const atkProgress = curCarrier.team === 'home' ? curCarrier.nx : 1 - curCarrier.nx;
              const isFlankCross =
                passPlan.kind === 'LONG_PASS' &&
                atkProgress > 0.64 &&
                (curCarrier.ny < 0.28 || curCarrier.ny > 0.72) &&
                Math.abs(passPlan.targetY - 0.5) < 0.26;
              const finalPassKind: 'SHORT_PASS' | 'LONG_PASS' | 'CROSS' = isFlankCross
                ? 'CROSS'
                : passPlan.kind;
              const speedPerSec = finalPassKind === 'CROSS' ? 0.74 : finalPassKind === 'LONG_PASS' ? 0.78 : 0.62;
              const travelDur = Math.max(0.20, Math.min(0.56, dist / speedPerSec));
              setBallActionLabel(
                passPlan.isError
                  ? `Salah Oper | ${shortPlayerLabel(curCarrier.name)}`
                  : `${BALL_ACTION_LABEL[finalPassKind]} | ${shortPlayerLabel(curCarrier.name)}`
              );
              sim.passFlight = {
                startX: ball.nx,
                startY: ball.ny,
                targetX: passPlan.targetX,
                targetY: passPlan.targetY,
                maxArcZ:
                  finalPassKind === 'CROSS'
                    ? 0.34
                    : finalPassKind === 'LONG_PASS'
                    ? 0.28 + Math.min(0.14, dist * 0.24)
                    : 0.025,
                elapsed: 0,
                duration: travelDur,
                kind: finalPassKind,
                passerIdx: ball.ownerIdx,
                passerName: curCarrier.name,
                receiverIdx: passPlan.isError ? passPlan.interceptedByIdx ?? passPlan.receiverIdx : passPlan.receiverIdx,
                isError: passPlan.isError,
                interceptedByIdx: passPlan.interceptedByIdx,
                interceptT: passPlan.interceptT,
              };
              soundEngine.playKick();
            }
          }
        }

        // Minute step checks & FIFA stoppage time handling
        if (curStep > prevStep && curStep > 0) {
          if (sim.half === 1) {
            if (curStep === 45 && sim.addedMinutes1 === 0) {
              sim.addedMinutes1 = computeStoppageMinutes(
                1,
                sim.homeFouls + sim.awayFouls,
                sim.homeYellows + sim.awayYellows + sim.homeReds + sim.awayReds,
                sim.homeGoals + sim.awayGoals,
                sim.subsUsed
              );
              setAddedBadge(sim.addedMinutes1);
            }
            const isExtra = sim.minuteFloat > 45;
            const baseMin = isExtra ? 45 : curStep;
            const addedMin = isExtra ? Math.max(1, Math.min(sim.addedMinutes1 || 1, curStep - 45)) : 0;
            simulateMinuteIncident(baseMin, addedMin, canvas);

            setClockLabel(isExtra ? `45+${addedMin}'` : `${String(curStep).padStart(2, '0')}'`);
            syncStatsToState();

            if (sim.minuteFloat >= 45 + (sim.addedMinutes1 || 1)) {
              sim.minuteFloat = 45;
              sim.setPieceTimer = 0;
              sim.setPieceLabel = '';
              sim.pendingShot = null;
              sim.pendingFreeKick = null;
              sim.freeKickSequence = null;
              sim.cornerSequence = null;
              sim.throwInSequence = null;
              sim.passFlight = null;
              sim.ballTrail = [];
              setSetPieceBanner(null);
              soundEngine.playWhistle();
              setClockLabel(`45+${sim.addedMinutes1 || 1}' (HT)`);
              sim.ceremony = { kind: 'ht_tunnel', timer: 2.2, duration: 2.2 };
              setCeremonyKind('ht_tunnel');
              setMatchStatus('halftime');
            }
          } else {
            if (curStep === 90 && sim.addedMinutes2 === 0) {
              sim.addedMinutes2 = computeStoppageMinutes(
                2,
                sim.homeFouls + sim.awayFouls,
                sim.homeYellows + sim.awayYellows + sim.homeReds + sim.awayReds,
                sim.homeGoals + sim.awayGoals,
                sim.subsUsed
              );
              setAddedBadge(sim.addedMinutes2);
            }
            const isExtra = sim.minuteFloat > 90;
            const baseMin = isExtra ? 90 : curStep;
            const addedMin = isExtra ? Math.max(1, Math.min(sim.addedMinutes2 || 2, curStep - 90)) : 0;
            simulateMinuteIncident(baseMin, addedMin, canvas);

            setClockLabel(isExtra ? `90+${addedMin}'` : `${String(curStep).padStart(2, '0')}'`);
            syncStatsToState();

            if (sim.minuteFloat >= 90 + (sim.addedMinutes2 || 2)) {
              sim.minuteFloat = 90 + (sim.addedMinutes2 || 2);
              sim.setPieceTimer = 0;
              sim.setPieceLabel = '';
              sim.pendingShot = null;
              sim.pendingFreeKick = null;
              sim.freeKickSequence = null;
              sim.cornerSequence = null;
              sim.throwInSequence = null;
              sim.passFlight = null;
              sim.ballTrail = [];
              setSetPieceBanner(null);
              soundEngine.playWhistle();
              setClockLabel(`90+${sim.addedMinutes2 || 2}' (FT)`);
              sim.ceremony = { kind: 'ft_handshake', timer: 2.6, duration: 2.6 };
              setCeremonyKind('ft_handshake');
              setMatchStatus('finished');
            }
          }
        }
        }
      }

      if (sim.goalFlashTimer > 0) sim.goalFlashTimer = Math.max(0, sim.goalFlashTimer - dt);
      sim.confetti.forEach((c) => {
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vy += 320 * dt;
        c.life -= dt;
      });
      sim.confetti = sim.confetti.filter((c) => c.life > 0);

      // Render 2.5D Stadium Canvas
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(300, Math.round(rect.width));
        const h = Math.max(240, Math.round(rect.height || 380));
        if (Math.abs(canvas.width - w) > 1 || Math.abs(canvas.height - h) > 1) {
          canvas.width = w;
          canvas.height = h;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          // Bright sunny stadium sky
          const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.25);
          skyGrad.addColorStop(0, '#0ea5e9');
          skyGrad.addColorStop(0.55, '#7dd3fc');
          skyGrad.addColorStop(1, '#fef9c3');
          ctx.fillStyle = skyGrad;
          ctx.fillRect(0, 0, w, h);

          // Soft sunlit glow & drifting clouds
          const sunX = w * 0.82;
          const sunY = h * 0.05;
          const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, w * 0.24);
          sunGlow.addColorStop(0, 'rgba(255, 251, 200, 0.85)');
          sunGlow.addColorStop(1, 'rgba(255, 251, 200, 0)');
          ctx.fillStyle = sunGlow;
          ctx.fillRect(0, 0, w, h * 0.25);

          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          for (let ci = 0; ci < 3; ci++) {
            const cx = ((w * (0.18 + ci * 0.34) + now * (0.008 + ci * 0.003)) % (w + 100)) - 50;
            const cy = h * (0.035 + (ci % 2) * 0.025);
            ctx.beginPath();
            ctx.ellipse(cx, cy, 26, 7, 0, 0, Math.PI * 2);
            ctx.ellipse(cx + 16, cy - 3, 18, 6, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          // Sunlit stadium roof & upper stand tiers
          const standTop = h * 0.055;
          const standBot = h * 0.195;
          const roofGrad = ctx.createLinearGradient(0, standTop - 8, 0, standTop + 8);
          roofGrad.addColorStop(0, '#f8fafc');
          roofGrad.addColorStop(1, '#bae6fd');
          ctx.fillStyle = roofGrad;
          ctx.beginPath();
          ctx.moveTo(w * 0.03, standTop + 2);
          ctx.lineTo(w * 0.1, standTop - 8);
          ctx.lineTo(w * 0.9, standTop - 8);
          ctx.lineTo(w * 0.97, standTop + 2);
          ctx.closePath();
          ctx.fill();

          // Bright tiered grandstand base
          const tierGrad = ctx.createLinearGradient(0, standTop, 0, standBot);
          tierGrad.addColorStop(0, '#1e3a8a');
          tierGrad.addColorStop(0.5, '#0284c7');
          tierGrad.addColorStop(1, '#0369a1');
          ctx.fillStyle = tierGrad;
          ctx.fillRect(0, standTop, w, standBot - standTop);

          // Concrete horizontal tier dividers
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.fillRect(0, standTop + (standBot - standTop) * 0.45, w, 2);
          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          ctx.fillRect(0, standTop, w, 2);

          // Animated colorful cheering crowd & waving flags
          const excitement = sim.goalFlashTimer > 0 ? 4.2 : 1.1;
          const crowdStepX = Math.max(10, Math.round(w / 54));
          const crowdStepY = Math.max(8, Math.round((standBot - standTop) / 4.2));
          const neutralPalette = ['#facc15', '#fb7185', '#34d399', '#f8fafc', '#a78bfa'];
          for (let sx = 4; sx < w - 4; sx += crowdStepX) {
            const wavePhase = now * (sim.goalFlashTimer > 0 ? 0.022 : 0.0045) + sx * 0.06;
            for (let sy = standTop + 4; sy < standBot - 5; sy += crowdStepY) {
              const seed = Math.abs(Math.floor(sx * 13 + sy * 7)) % 9;
              const bob = Math.sin(wavePhase + sy * 0.3) * excitement;
              ctx.fillStyle =
                sx < w * 0.46
                  ? seed < 4
                    ? homeClub.primaryColor
                    : neutralPalette[seed % neutralPalette.length]
                  : sx > w * 0.54
                  ? seed < 4
                    ? awayClub.primaryColor
                    : neutralPalette[(seed + 1) % neutralPalette.length]
                  : neutralPalette[seed % neutralPalette.length];
              ctx.fillRect(Math.round(sx), Math.round(sy + bob), 5, 4);
              // Tiny spectator head
              ctx.fillStyle = seed % 2 === 0 ? '#fde68a' : '#fed7aa';
              ctx.fillRect(Math.round(sx + 1), Math.round(sy - 2 + bob), 3, 2);
            }
          }

          // Waving supporter flags in the stands
          for (let fi = 0; fi < 6; fi++) {
            const fx = w * (0.09 + fi * 0.16);
            const fy = standTop + (standBot - standTop) * 0.35;
            const sway = Math.sin(now * 0.006 + fi * 1.4) * 4;
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(fx, fy + 10);
            ctx.lineTo(fx, fy - 5);
            ctx.stroke();
            ctx.fillStyle = fi < 3 ? homeClub.primaryColor : awayClub.primaryColor;
            ctx.beginPath();
            ctx.moveTo(fx, fy - 5);
            ctx.lineTo(fx + 10 + sway, fy - 2);
            ctx.lineTo(fx, fy + 2);
            ctx.closePath();
            ctx.fill();
          }

          // Bright scrolling LED perimeter ad board
          const adH = Math.max(8, Math.round(h * 0.025));
          const adY = standBot - adH;
          const adColors = ['#10b981', '#0ea5e9', '#f59e0b', '#ec4899'];
          const adSegW = 68;
          const scrollOffset = (now * 0.03) % (adSegW * adColors.length);
          for (let ax = -adSegW * adColors.length; ax < w + adSegW; ax += adSegW) {
            const colorIdx = Math.abs(Math.floor(ax / adSegW)) % adColors.length;
            ctx.fillStyle = adColors[colorIdx];
            ctx.fillRect(Math.round(ax + scrollOffset), Math.round(adY), adSegW - 2, adH);
          }

          // Central Players' Tunnel (LORONG) archway & Team Dugouts on top touchline
          const tunW = Math.max(44, Math.round(w * 0.095));
          const tunH = Math.max(20, Math.round(h * 0.075));
          const tunX = Math.round(w * 0.5 - tunW / 2);
          const tunY = Math.round(standBot - tunH + 4);
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.moveTo(tunX, tunY + tunH);
          ctx.lineTo(tunX, tunY + 8);
          ctx.quadraticCurveTo(w * 0.5, tunY - 6, tunX + tunW, tunY + 8);
          ctx.lineTo(tunX + tunW, tunY + tunH);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          ctx.font = '800 8px "Plus Jakarta Sans", sans-serif';
          ctx.fillStyle = '#fde047';
          ctx.textAlign = 'center';
          ctx.fillText('LORONG', w * 0.5, tunY + 12);

          // Home & Away Dugout benches flanking the tunnel
          [-1, 1].forEach((side) => {
            const bx = side < 0 ? tunX - Math.round(w * 0.11) - 8 : tunX + tunW + 8;
            const bw = Math.round(w * 0.11);
            const bh = Math.max(10, Math.round(h * 0.032));
            ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
            ctx.fillRect(bx, standBot - bh, bw, bh);
            ctx.fillStyle = side < 0 ? homeClub.primaryColor : awayClub.primaryColor;
            ctx.fillRect(bx, standBot - bh, bw, 3);
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1;
            ctx.strokeRect(bx, standBot - bh, bw, bh);
          });

          // Lush bright sunny outer turf surround
          const outerTurf = ctx.createLinearGradient(0, standBot, 0, h);
          outerTurf.addColorStop(0, '#16a34a');
          outerTurf.addColorStop(1, '#15803d');
          ctx.fillStyle = outerTurf;
          ctx.fillRect(0, standBot, w, h - standBot);

          const tl = project25D(0, 0, 0, w, h);
          const tr = project25D(1, 0, 0, w, h);
          const br = project25D(1, 1, 0, w, h);
          const bl = project25D(0, 1, 0, w, h);

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(tl.x, tl.y);
          ctx.lineTo(tr.x, tr.y);
          ctx.lineTo(br.x, br.y);
          ctx.lineTo(bl.x, bl.y);
          ctx.closePath();
          ctx.clip();

          const stripes = 12;
          for (let i = 0; i < stripes; i++) {
            const p1t = project25D(i / stripes, 0, 0, w, h);
            const p2t = project25D((i + 1) / stripes, 0, 0, w, h);
            const p2b = project25D((i + 1) / stripes, 1, 0, w, h);
            const p1b = project25D(i / stripes, 1, 0, w, h);
            ctx.fillStyle = i % 2 === 0 ? '#22c55e' : '#16a34a';
            ctx.beginPath();
            ctx.moveTo(p1t.x, p1t.y);
            ctx.lineTo(p2t.x, p2t.y);
            ctx.lineTo(p2b.x, p2b.y);
            ctx.lineTo(p1b.x, p1b.y);
            ctx.closePath();
            ctx.fill();
          }
          // Subtle sunlit sheen across pitch
          const pitchLight = ctx.createRadialGradient(w * 0.68, h * 0.36, 10, w * 0.5, h * 0.55, w * 0.6);
          pitchLight.addColorStop(0, 'rgba(254, 249, 195, 0.22)');
          pitchLight.addColorStop(1, 'rgba(22, 163, 74, 0)');
          ctx.fillStyle = pitchLight;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();

          ctx.strokeStyle = 'rgba(255,255,255,0.92)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(tl.x, tl.y);
          ctx.lineTo(tr.x, tr.y);
          ctx.lineTo(br.x, br.y);
          ctx.lineTo(bl.x, bl.y);
          ctx.closePath();
          ctx.stroke();

          const midT = project25D(0.5, 0, 0, w, h);
          const midB = project25D(0.5, 1, 0, w, h);
          ctx.beginPath();
          ctx.moveTo(midT.x, midT.y);
          ctx.lineTo(midB.x, midB.y);
          ctx.stroke();

          const ctr = project25D(0.5, 0.5, 0, w, h);
          ctx.beginPath();
          ctx.ellipse(ctr.x, ctr.y, w * 0.065, h * 0.085, 0, 0, Math.PI * 2);
          ctx.stroke();

          const drawBox = (x1: number, x2: number) => {
            const a = project25D(x1, 0.22, 0, w, h);
            const b = project25D(x2, 0.22, 0, w, h);
            const c = project25D(x2, 0.78, 0, w, h);
            const d = project25D(x1, 0.78, 0, w, h);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.lineTo(c.x, c.y);
            ctx.lineTo(d.x, d.y);
            ctx.stroke();
          };
          drawBox(0, 0.16);
          drawBox(1, 0.84);

          // 4 Corner Quarter Arcs & Corner Flags
          const cornerAnchors: [number, number][] = [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ];
          cornerAnchors.forEach(([cx, cy]) => {
            const pCorner = project25D(cx, cy, 0, w, h);
            const dx = cx === 0 ? 1 : -1;
            const dy = cy === 0 ? 1 : -1;
            const arcPts = [0, 0.25, 0.5, 0.75, 1].map((t) => {
              const ang = (t * Math.PI) / 2;
              return project25D(cx + dx * Math.cos(ang) * 0.018, cy + dy * Math.sin(ang) * 0.028, 0, w, h);
            });
            ctx.strokeStyle = 'rgba(255,255,255,0.75)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            arcPts.forEach((pt, idx) => {
              if (idx === 0) ctx.moveTo(pt.x, pt.y);
              else ctx.lineTo(pt.x, pt.y);
            });
            ctx.stroke();

            // Corner Flagpost
            const topPole = project25D(cx, cy, 0.16, w, h);
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(pCorner.x, pCorner.y);
            ctx.lineTo(topPole.x, topPole.y);
            ctx.stroke();
            ctx.fillStyle = '#facc15';
            ctx.beginPath();
            ctx.moveTo(topPole.x, topPole.y);
            ctx.lineTo(topPole.x + 7 * pCorner.scale, topPole.y + 2.5 * pCorner.scale);
            ctx.lineTo(topPole.x, topPole.y + 5 * pCorner.scale);
            ctx.closePath();
            ctx.fill();
          });

          const gkKits = pickDistinctGkKits(homeClub.primaryColor, awayClub.primaryColor);

          const drawGoal = (gx: number, depthOffset: number, side: 'left' | 'right') => {
            const isRippling = sim.netRippleTimer > 0 && sim.netRippleSide === side;
            const rippleAmt = isRippling
              ? Math.sin(now * 0.045) * 0.014 * (sim.netRippleTimer / 0.9) * (side === 'right' ? 1 : -1)
              : 0;
            const backX = gx + depthOffset + rippleAmt;
            const gTopFront = project25D(gx, 0.38, 0.42, w, h);
            const gBotFront = project25D(gx, 0.62, 0.42, w, h);
            const gTopBase = project25D(gx, 0.38, 0, w, h);
            const gBotBase = project25D(gx, 0.62, 0, w, h);
            const gTopBack = project25D(backX, 0.38, 0, w, h);
            const gBotBack = project25D(backX, 0.62, 0, w, h);
            const gTopBackTop = project25D(backX, 0.38, 0.40, w, h);
            const gBotBackTop = project25D(backX, 0.62, 0.40, w, h);

            ctx.fillStyle = isRippling ? 'rgba(254, 249, 195, 0.34)' : 'rgba(255,255,255,0.20)';
            ctx.beginPath();
            ctx.moveTo(gTopFront.x, gTopFront.y);
            ctx.lineTo(gBotFront.x, gBotFront.y);
            ctx.lineTo(gBotBack.x, gBotBack.y);
            ctx.lineTo(gTopBack.x, gTopBack.y);
            ctx.closePath();
            ctx.fill();

            // Net mesh lines (visibly flexes on goal!)
            ctx.strokeStyle = isRippling ? 'rgba(253, 224, 71, 0.85)' : 'rgba(255,255,255,0.48)';
            ctx.lineWidth = 0.85;
            for (let ni = 1; ni <= 5; ni++) {
              const frac = ni / 6;
              const nyVal = 0.38 + frac * 0.24;
              const p1 = project25D(gx, nyVal, 0.41, w, h);
              const p2 = project25D(backX, nyVal, 0, w, h);
              ctx.beginPath();
              ctx.moveTo(p1.x, p1.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.stroke();
            }
            for (let nz = 0.1; nz <= 0.35; nz += 0.12) {
              const p1 = project25D(backX, 0.38, nz, w, h);
              const p2 = project25D(backX, 0.62, nz, w, h);
              ctx.beginPath();
              ctx.moveTo(p1.x, p1.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.stroke();
            }
            // Top net back edge
            ctx.strokeStyle = 'rgba(248, 250, 252, 0.65)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(gTopFront.x, gTopFront.y);
            ctx.lineTo(gTopBackTop.x, gTopBackTop.y);
            ctx.lineTo(gBotBackTop.x, gBotBackTop.y);
            ctx.lineTo(gBotFront.x, gBotFront.y);
            ctx.stroke();

            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.moveTo(gTopBase.x, gTopBase.y);
            ctx.lineTo(gTopFront.x, gTopFront.y);
            ctx.lineTo(gBotFront.x, gBotFront.y);
            ctx.lineTo(gBotBase.x, gBotBase.y);
            ctx.stroke();
          };
          drawGoal(0, -0.03, 'left');
          drawGoal(1, 0.03, 'right');

          // Subtle Triangle / Box Tactical Organization lines on grass
          if (sim.supportLinks.length > 0 && sim.ceremony.kind === 'none' && !sim.dramaSequence) {
            ctx.save();
            ctx.setLineDash([4, 4]);
            ctx.lineWidth = 1.6;
            sim.supportLinks.forEach((lnk) => {
              const p1 = project25D(lnk.x1, lnk.y1, 0, w, h);
              const p2 = project25D(lnk.x2, lnk.y2, 0, w, h);
              ctx.strokeStyle = 'rgba(254, 240, 138, 0.58)';
              ctx.beginPath();
              ctx.moveTo(p1.x, p1.y);
              ctx.lineTo(p2.x, p2.y);
              ctx.stroke();
            });
            ctx.restore();
          }

          type RenderItem =
            | { kind: 'actor'; ny: number; actor: SimActor; isCarrier: boolean }
            | { kind: 'ball'; ny: number };

          const items: RenderItem[] = sim.actors.map((actor, idx) => ({
            kind: 'actor',
            ny: actor.ny,
            actor,
            isCarrier: idx === sim.ball.ownerIdx && sim.ceremony.kind === 'none',
          }));
          items.push({ kind: 'ball', ny: sim.ball.ny });
          items.sort((a, b) => a.ny - b.ny);

          items.forEach((item) => {
            if (item.kind === 'actor') {
              const a = item.actor;
              if (a.ny < -0.015) return; // Fully entered the tunnel
              const p = project25D(a.nx, Math.max(0, a.ny), 0, w, h);
              const s = p.scale;
              const isGk = a.role === 'GK';
              const clubObj = a.team === 'home' ? homeClub : awayClub;
              const kit = isGk ? (a.team === 'home' ? gkKits.home : gkKits.away) : clubObj.primaryColor;
              const sec = isGk ? '#0f172a' : clubObj.secondaryColor;
              const pat = isGk ? 'solid' : clubObj.kitPattern || 'solid';
              const traits = getPlayerVisualTraits(a.name, a.nationality);
              const isDiving = Boolean(a.diveTimer && a.diveTimer > 0 && isGk);
              const diveAngle = isDiving ? ((a.diveDir || 1) * 0.92 * Math.min(1, (a.diveTimer || 0) * 3.5)) : 0;

              ctx.save();
              ctx.fillStyle = 'rgba(0,0,0,0.40)';
              ctx.beginPath();
              ctx.ellipse(p.x, p.y, (isDiving ? 11 : 7) * s, 3 * s, 0, 0, Math.PI * 2);
              ctx.fill();

              if (item.isCarrier) {
                ctx.strokeStyle = '#facc15';
                ctx.lineWidth = 1.6;
                ctx.beginPath();
                ctx.ellipse(p.x, p.y, 9.5 * s, 4.5 * s, 0, 0, Math.PI * 2);
                ctx.stroke();
              }

              if (a.ny < 0.04) {
                ctx.globalAlpha = Math.max(0.15, (a.ny + 0.015) / 0.055);
              }

              ctx.translate(p.x, p.y - (isDiving ? 5 * s : 0));
              if (diveAngle !== 0) {
                ctx.rotate(diveAngle);
              }

              const bob = isDiving ? 0 : Math.abs(Math.sin(a.stride)) * 2.2 * s;
              const legSwing = isDiving ? 0 : Math.sin(a.stride) * 2.4 * s;
              // Shorts & boots
              ctx.fillStyle = sec === kit ? '#0f172a' : sec;
              ctx.fillRect(Math.round(-4 * s), Math.round(-7 * s - bob), Math.round(8 * s), Math.round(3 * s));
              ctx.fillStyle = '#0f172a';
              ctx.fillRect(Math.round(-3 * s), Math.round(-4.5 * s + legSwing * 0.4), Math.round(2.5 * s), Math.round(4.5 * s));
              ctx.fillRect(Math.round(0.5 * s), Math.round(-4.5 * s - legSwing * 0.4), Math.round(2.5 * s), Math.round(4.5 * s));

              // Torso with authentic Club Kit Pattern (or high-contrast GK jersey)
              const tx = Math.round(-4.5 * s);
              const ty = Math.round(-14 * s - bob);
              const tw = Math.round(9 * s);
              const th = Math.round(7.5 * s);
              ctx.fillStyle = kit;
              ctx.fillRect(tx, ty, tw, th);
              if (isGk) {
                // High-contrast collar & bold shoulder stripe so GK stands out unmistakably
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(tx, ty, tw, Math.max(1.5, Math.round(th * 0.22)));
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(tx + Math.round(tw * 0.36), ty + Math.round(th * 0.32), Math.max(2, Math.round(tw * 0.28)), Math.max(2, Math.round(th * 0.45)));
              } else {
                ctx.fillStyle = sec;
                if (pat === 'stripes') {
                  ctx.fillRect(tx + Math.round(tw * 0.2), ty, Math.max(1, Math.round(tw * 0.18)), th);
                  ctx.fillRect(tx + Math.round(tw * 0.62), ty, Math.max(1, Math.round(tw * 0.18)), th);
                } else if (pat === 'hoops') {
                  ctx.fillRect(tx, ty + Math.round(th * 0.28), tw, Math.max(1, Math.round(th * 0.22)));
                  ctx.fillRect(tx, ty + Math.round(th * 0.66), tw, Math.max(1, Math.round(th * 0.2)));
                } else if (pat === 'halves') {
                  ctx.fillRect(tx + Math.round(tw * 0.5), ty, Math.ceil(tw * 0.5), th);
                } else if (pat === 'sash') {
                  ctx.beginPath();
                  ctx.moveTo(tx, ty);
                  ctx.lineTo(tx + Math.round(tw * 0.35), ty);
                  ctx.lineTo(tx + tw, ty + th);
                  ctx.lineTo(tx + Math.round(tw * 0.65), ty + th);
                  ctx.closePath();
                  ctx.fill();
                } else if (pat === 'chevron') {
                  ctx.fillRect(tx, ty + Math.round(th * 0.35), tw, Math.max(1, Math.round(th * 0.25)));
                } else {
                  ctx.fillRect(tx + Math.round(tw * 0.25), ty, Math.round(tw * 0.5), Math.max(1, Math.round(th * 0.18)));
                }
              }

              // Goalkeeper gloves (outstretched when diving!)
              if (isGk) {
                const gloveOffY = isDiving ? -18 * s : -10.5 * s - bob;
                const gloveSpread = isDiving ? 5.2 * s : 6.2 * s;
                ctx.fillStyle = '#ffffff';
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = 0.8;
                ctx.beginPath();
                ctx.arc(-gloveSpread, gloveOffY, 2.2 * s, 0, Math.PI * 2);
                ctx.arc(gloveSpread, gloveOffY, 2.2 * s, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
              }

              // Unique Face (skin tone + optional beard + hair)
              const fx = Math.round(-3 * s);
              const fy = Math.round(-20 * s - bob);
              const fw = Math.round(6 * s);
              const fh = Math.round(5.5 * s);
              ctx.fillStyle = traits.skin;
              ctx.fillRect(fx, fy, fw, fh);
              if (traits.hasBeardFull) {
                ctx.fillStyle = traits.hair;
                ctx.fillRect(fx, fy + Math.round(fh * 0.65), fw, Math.max(1, Math.round(fh * 0.35)));
              }
              ctx.fillStyle = traits.hair;
              const hairH = traits.hairStyleIndex === 3 ? Math.round(1.4 * s) : Math.round(2.4 * s);
              ctx.fillRect(fx, fy - Math.round(1.2 * s), fw, hairH);

              ctx.restore();

              if (item.isCarrier) {
                ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
                ctx.fillStyle = '#f8fafc';
                ctx.textAlign = 'center';
                ctx.fillText(a.name.split(' ').pop() || '', p.x, p.y - 24 * s);
              }
            } else {
              // Subtle fading motion trail during shots / penalties
              if (sim.ballTrail.length > 0) {
                sim.ballTrail.forEach((pt, tIdx) => {
                  const tp = project25D(pt.nx, pt.ny, pt.nz, w, h);
                  const alpha = ((tIdx + 1) / sim.ballTrail.length) * 0.48;
                  ctx.fillStyle = `rgba(254, 240, 138, ${alpha.toFixed(2)})`;
                  ctx.beginPath();
                  ctx.arc(tp.x, tp.y - 3, (1.8 + tIdx * 0.45) * tp.scale, 0, Math.PI * 2);
                  ctx.fill();
                });
              }
              const bGround = project25D(sim.ball.nx, sim.ball.ny, 0, w, h);
              const bAir = project25D(sim.ball.nx, sim.ball.ny, sim.ball.nz, w, h);
              ctx.fillStyle = 'rgba(0,0,0,0.45)';
              ctx.beginPath();
              ctx.ellipse(
                bGround.x,
                bGround.y,
                Math.max(2, (5 - sim.ball.nz * 2) * bGround.scale),
                Math.max(1.2, (2.4 - sim.ball.nz) * bGround.scale),
                0,
                0,
                Math.PI * 2
              );
              ctx.fill();
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(bAir.x, bAir.y - 3, 4.5 * bAir.scale, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 1.2;
              ctx.stroke();
            }
          });

          // Golden handshake sparkles during post-match sportsmanship ceremony
          if (sim.ceremony.kind === 'ft_handshake') {
            for (let hi = 0; hi < 11; hi++) {
              const hy = 0.22 + (hi / 10) * 0.56;
              const hp = project25D(0.5, hy, 0.14, w, h);
              const pulse = 2.5 + Math.abs(Math.sin(now * 0.012 + hi)) * 2.2;
              ctx.fillStyle = '#fde047';
              ctx.beginPath();
              ctx.arc(hp.x, hp.y, pulse, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // Animated scuffle sparks & exclamation indicator during pitch drama!
          if (sim.dramaSequence) {
            const dp = project25D(sim.dramaSequence.spotX, sim.dramaSequence.spotY, 0.34, w, h);
            const pulseR = 14 + Math.sin(now * 0.025) * 4;
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(dp.x, dp.y + 8, pulseR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#fef08a';
            ctx.strokeStyle = '#b91c1c';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.arc(dp.x, dp.y - 10, 9, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.font = '900 12px "Plus Jakarta Sans", sans-serif';
            ctx.fillStyle = '#b91c1c';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('!', dp.x, dp.y - 9.5);
            ctx.textBaseline = 'alphabetic';
          }

          sim.confetti.forEach((c) => {
            ctx.fillStyle = c.color;
            ctx.fillRect(Math.round(c.x), Math.round(c.y), 5, 5);
          });

          // Draw Pixel Referee on pitch & animated card raising when walking/showing_card
          const refP = project25D(sim.referee.nx, sim.referee.ny, 0, w, h);
          const rs = refP.scale;
          const refWalkPhase = sim.referee.state === 'walking' ? Math.sin(now * 0.025) * 3 * rs : 0;
          ctx.fillStyle = 'rgba(0,0,0,0.42)';
          ctx.beginPath();
          ctx.ellipse(refP.x, refP.y, 7 * rs, 3 * rs, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(Math.round(refP.x - 3 * rs), Math.round(refP.y - 5 * rs + refWalkPhase * 0.3), Math.round(2.5 * rs), Math.round(5 * rs));
          ctx.fillRect(Math.round(refP.x + 0.5 * rs), Math.round(refP.y - 5 * rs - refWalkPhase * 0.3), Math.round(2.5 * rs), Math.round(5 * rs));
          // Referee neon-yellow/black shirt
          ctx.fillStyle = '#06b6d4';
          ctx.fillRect(Math.round(refP.x - 4.5 * rs), Math.round(refP.y - 13 * rs), Math.round(9 * rs), Math.round(8 * rs));
          ctx.fillStyle = '#f5d0b5';
          ctx.fillRect(Math.round(refP.x - 3 * rs), Math.round(refP.y - 19 * rs), Math.round(6 * rs), Math.round(5.5 * rs));
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(Math.round(refP.x - 3 * rs), Math.round(refP.y - 20 * rs), Math.round(6 * rs), Math.round(2 * rs));

          if (sim.referee.state !== 'idle' && sim.referee.offenderName) {
            ctx.font = '700 10px "Plus Jakarta Sans", sans-serif';
            ctx.fillStyle = '#e2e8f0';
            ctx.textAlign = 'center';
            ctx.fillText('WASIT', refP.x, refP.y + 11);

            if (sim.referee.state === 'showing_card') {
              // Raised arm & Yellow/Red card sprite
              ctx.fillStyle = '#f5d0b5';
              ctx.fillRect(Math.round(refP.x + 4 * rs), Math.round(refP.y - 23 * rs), Math.round(2.5 * rs), Math.round(10 * rs));
              ctx.fillStyle = sim.referee.cardType === 'RED' ? '#ef4444' : '#facc15';
              ctx.fillRect(Math.round(refP.x + 3 * rs), Math.round(refP.y - 31 * rs), Math.round(6 * rs), Math.round(8 * rs));
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1;
              ctx.strokeRect(Math.round(refP.x + 3 * rs), Math.round(refP.y - 31 * rs), Math.round(6 * rs), Math.round(8 * rs));
            }
          }

          // Render 2 Linesmen (Assistant Referees / Offside Refs) running along top & bottom touchlines
          const drawLinesman = (lx: number, ly: number, flagUp: boolean, flipX: number) => {
            const lp = project25D(lx, ly, 0, w, h);
            const ls = lp.scale * 0.92;
            const stride = Math.sin(now * 0.018 + (ly < 0.5 ? 0 : Math.PI)) * 2.2 * ls;
            ctx.fillStyle = 'rgba(0,0,0,0.34)';
            ctx.beginPath();
            ctx.ellipse(lp.x, lp.y, 5.5 * ls, 2.4 * ls, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(Math.round(lp.x - 2.4 * ls), Math.round(lp.y - 4.5 * ls + stride * 0.2), Math.round(2 * ls), Math.round(4.5 * ls));
            ctx.fillRect(Math.round(lp.x + 0.4 * ls), Math.round(lp.y - 4.5 * ls - stride * 0.2), Math.round(2 * ls), Math.round(4.5 * ls));
            ctx.fillStyle = '#facc15';
            ctx.fillRect(Math.round(lp.x - 3.8 * ls), Math.round(lp.y - 11.5 * ls), Math.round(7.6 * ls), Math.round(7 * ls));
            ctx.fillStyle = '#f5d0b5';
            ctx.fillRect(Math.round(lp.x - 2.5 * ls), Math.round(lp.y - 16.5 * ls), Math.round(5 * ls), Math.round(4.5 * ls));
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(Math.round(lp.x - 2.5 * ls), Math.round(lp.y - 17.5 * ls), Math.round(5 * ls), Math.round(1.8 * ls));
            // Offside checkered flag
            const poleX = lp.x + flipX * 4.5 * ls;
            const poleTopY = flagUp ? lp.y - 25 * ls : lp.y - 12 * ls;
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = Math.max(1, 1.3 * ls);
            ctx.beginPath();
            ctx.moveTo(poleX, lp.y - 9 * ls);
            ctx.lineTo(poleX, poleTopY);
            ctx.stroke();
            const fw = 5.5 * ls;
            const fh = 4 * ls;
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(Math.round(poleX), Math.round(poleTopY), Math.round(fw), Math.round(fh));
            ctx.fillStyle = '#facc15';
            ctx.fillRect(Math.round(poleX), Math.round(poleTopY), Math.round(fw / 2), Math.round(fh / 2));
            ctx.fillRect(Math.round(poleX + fw / 2), Math.round(poleTopY + fh / 2), Math.round(fw / 2), Math.round(fh / 2));
          };
          const lmTopX = Math.max(0.08, Math.min(0.5, sim.ball.nx * 0.65 + 0.08));
          const lmBotX = Math.max(0.5, Math.min(0.92, sim.ball.nx * 0.65 + 0.27));
          drawLinesman(lmTopX, 0.015, sim.linesmanTopFlagTimer > 0, -1);
          drawLinesman(lmBotX, 0.985, sim.linesmanBotFlagTimer > 0, 1);

          // Render 4th Official (Substitution Referee) holding glowing LED board during subs
          const foP = project25D(0.5, 0.985, 0, w, h);
          const fos = foP.scale * 0.94;
          ctx.fillStyle = 'rgba(0,0,0,0.34)';
          ctx.beginPath();
          ctx.ellipse(foP.x, foP.y, 5.5 * fos, 2.4 * fos, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(Math.round(foP.x - 2.4 * fos), Math.round(foP.y - 4.5 * fos), Math.round(2 * fos), Math.round(4.5 * fos));
          ctx.fillRect(Math.round(foP.x + 0.4 * fos), Math.round(foP.y - 4.5 * fos), Math.round(2 * fos), Math.round(4.5 * fos));
          ctx.fillStyle = '#0891b2';
          ctx.fillRect(Math.round(foP.x - 3.8 * fos), Math.round(foP.y - 11.5 * fos), Math.round(7.6 * fos), Math.round(7 * fos));
          ctx.fillStyle = '#f5d0b5';
          ctx.fillRect(Math.round(foP.x - 2.5 * fos), Math.round(foP.y - 16.5 * fos), Math.round(5 * fos), Math.round(4.5 * fos));
          if (sim.subBoard) {
            // Glowing LED Sub Board (Red OUT / Green IN)
            const bx = foP.x - 9 * fos;
            const by = foP.y - 28 * fos;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(Math.round(bx), Math.round(by), Math.round(18 * fos), Math.round(10 * fos));
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 1;
            ctx.strokeRect(Math.round(bx), Math.round(by), Math.round(18 * fos), Math.round(10 * fos));
            ctx.fillStyle = '#ef4444';
            ctx.fillRect(Math.round(bx + 2 * fos), Math.round(by + 2 * fos), Math.round(6 * fos), Math.round(6 * fos));
            ctx.fillStyle = '#22c55e';
            ctx.fillRect(Math.round(bx + 10 * fos), Math.round(by + 2 * fos), Math.round(6 * fos), Math.round(6 * fos));
          }

          const drawTopPill = (text: string, bg: string, border: string, fg: string) => {
            ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
            const textW = ctx.measureText(text).width;
            const pillW = Math.min(w - 24, textW + 22);
            const pillH = 22;
            const px = (w - pillW) / 2;
            const py = 10;
            drawRoundedPill(ctx, px, py, pillW, pillH, 11);
            ctx.fillStyle = bg;
            ctx.fill();
            ctx.strokeStyle = border;
            ctx.lineWidth = 1.4;
            ctx.stroke();
            ctx.fillStyle = fg;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(text, w / 2, py + pillH / 2 + 0.5);
            ctx.textBaseline = 'alphabetic';
          };

          if (sim.dramaSequence) {
            drawTopPill(
              'Keributan di Lapangan!',
              'rgba(220, 38, 38, 0.94)',
              '#fef08a',
              '#ffffff'
            );
          } else if (sim.ceremony.kind !== 'none') {
            const cLabel =
              sim.ceremony.kind === 'walkout1'
                ? 'Pemain Masuk Lapangan'
                : sim.ceremony.kind === 'ht_tunnel'
                ? 'Istirahat | Menuju Lorong'
                : sim.ceremony.kind === 'walkout2'
                ? 'Babak 2 | Keluar Lorong'
                : sim.ceremony.kind === 'ft_handshake'
                ? 'Salaman Sportivitas'
                : 'Masuk Lorong | Laga Selesai';
            drawTopPill(cLabel, 'rgba(15, 23, 42, 0.88)', '#fde047', '#fef9c3');
          } else if (sim.varSequence && !sim.varSequence.resolved) {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
            ctx.fillRect(0, 0, w, h);
            drawTopPill(
              VAR_REASON_TITLE[sim.varSequence.varReason] || 'VAR | Cek',
              'rgba(14, 165, 233, 0.94)',
              '#e0f2fe',
              '#ffffff'
            );
          } else if (sim.penaltySequence && !sim.penaltySequence.resolved) {
            const penText =
              sim.penaltySequence.phase === 'setup'
                ? `Penalti | ${sim.penaltySequence.takerName.split(' ').pop()}`
                : sim.penaltySequence.phase === 'kicking'
                ? 'Eksekusi Penalti'
                : sim.penaltySequence.outcome === 'GOAL'
                ? 'Gol Penalti!'
                : sim.penaltySequence.outcome === 'SAVE'
                ? 'Ditepis!'
                : 'Tiang!';
            drawTopPill(penText, 'rgba(245, 158, 11, 0.95)', '#fef3c7', '#1e293b');
          } else if (sim.goalFlashTimer > 0) {
            ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
            ctx.fillRect(0, 0, w, h);
            ctx.font = '800 32px "Barlow Condensed", sans-serif';
            ctx.strokeStyle = '#065f46';
            ctx.lineWidth = 5;
            ctx.textAlign = 'center';
            ctx.strokeText('GOL!', w / 2, h * 0.47);
            ctx.fillStyle = '#fef08a';
            ctx.fillText('GOL!', w / 2, h * 0.47);
          } else if (sim.setPieceTimer > 0 && sim.setPieceLabel) {
            drawTopPill(
              sim.setPieceLabel,
              'rgba(255, 255, 255, 0.92)',
              '#0ea5e9',
              '#0c4a6e'
            );
          }
        }
      }

      const shouldContinue =
        statusRef.current === 'live' ||
        sim.ceremony.kind !== 'none' ||
        sim.netRippleTimer > 0 ||
        sim.goalFlashTimer > 0 ||
        sim.confetti.length > 0;
      if (shouldContinue && !cancelled) {
        rafId = requestAnimationFrame(stepAndRender);
      }
    };

    rafId = requestAnimationFrame(stepAndRender);
    const canvas = canvasRef.current;
    const ro =
      typeof ResizeObserver !== 'undefined' && canvas
        ? new ResizeObserver(() => {
            if (!cancelled && statusRef.current !== 'live') {
              lastTime = performance.now();
              cancelAnimationFrame(rafId);
              rafId = requestAnimationFrame(stepAndRender);
            }
          })
        : null;
    if (ro && canvas) ro.observe(canvas);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [homeClub, awayClub, isUserHome, matchStatus]);

  const skipCeremony = () => {
    const sim = simRef.current;
    const prevKind = sim.ceremony.kind;
    sim.ceremony = { kind: 'none', timer: 0, duration: 0 };
    setCeremonyKind('none');
    if (prevKind === 'walkout1' || prevKind === 'walkout2') {
      sim.actors.forEach((a) => {
        if (a.sentOff) return;
        a.vx = 0;
        a.vy = 0;
        a.nx = a.team === 'home' ? Math.min(0.46, Math.max(0.045, a.baseX)) : Math.max(0.54, Math.min(0.955, a.baseX));
        a.ny = a.baseY;
      });
      sim.ball.nx = 0.5;
      sim.ball.ny = 0.5;
      sim.ball.nz = 0;
      sim.ball.vx = 0;
      sim.ball.vy = 0;
      sim.ball.vz = 0;
      sim.pendingFreeKick = null;
      sim.freeKickSequence = null;
      sim.lastPasser = null;
      sim.referee.nx = 0.5;
      sim.referee.ny = 0.36;
      soundEngine.playWhistle();
    } else if (prevKind === 'ht_tunnel' || prevKind === 'ft_tunnel' || prevKind === 'ft_handshake') {
      sim.actors.forEach((a) => {
        if (a.sentOff) return;
        a.nx = 0.5;
        a.ny = -0.04;
      });
    }
  };

  const handleKickOff = () => {
    const sim = simRef.current;
    sim.actors.forEach((a, idx) => {
      if (a.sentOff) return;
      a.nx = a.team === 'home' ? 0.48 : 0.52;
      a.ny = -0.02 - (idx % 11) * 0.015;
    });
    sim.ceremony = { kind: 'walkout1', timer: 2.3, duration: 2.3 };
    setCeremonyKind('walkout1');
    setSetPieceBanner(null);
    if (isDerbyMatch) soundEngine.cheerBurst();
    setMatchStatus('live');
  };

  const handleStartSecondHalf = () => {
    const sim = simRef.current;
    sim.half = 2;
    sim.minuteFloat = 45;
    sim.lastTickStep = -1;
    sim.addedMinutes2 = 0;
    sim.pendingShot = null;
    sim.pendingFreeKick = null;
    sim.passFlight = null;
    sim.ballTrail = [];
    sim.throwInSequence = null;
    sim.cornerSequence = null;
    sim.freeKickSequence = null;
    sim.varSequence = null;
    sim.penaltySequence = null;
    sim.foulPauseTimer = 0;
    sim.delayTimer = 0;
    sim.dramaSequence = null;
    sim.lastPasser = null;
    sim.varCandidate = null;
    setVarPrompt(null);
    setCardOverlay(null);

    const kickoffIdx = sim.actors.findIndex(
      (a) => a.team === 'away' && !a.sentOff && (a.role === 'FW' || a.role === 'MF')
    );
    const resolvedKickoffIdx = kickoffIdx >= 0 ? kickoffIdx : 20;
    sim.actors.forEach((a, idx) => {
      if (a.sentOff) return;
      a.vx = 0;
      a.vy = 0;
      a.nx = a.team === 'home' ? 0.48 : 0.52;
      a.ny = -0.02 - (idx % 11) * 0.015;
    });

    sim.ball = {
      nx: 0.5,
      ny: 0.5,
      nz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      ownerIdx: resolvedKickoffIdx,
    };
    sim.referee = {
      ...sim.referee,
      nx: 0.5,
      ny: -0.02,
      targetX: 0.5,
      targetY: 0.5,
      state: 'idle',
      timer: 0,
      cardType: 'YELLOW',
      offenderName: '',
    };
    sim.ceremony = { kind: 'walkout2', timer: 2.1, duration: 2.1 };
    setCeremonyKind('walkout2');
    sim.setPieceTimer = 0;
    sim.setPieceLabel = '';
    setSetPieceBanner(null);
    setBallActionLabel('Kick-Off Tengah');
    setHalf(2);
    setAddedBadge(0);
    setClockLabel("45'");
    setMatchStatus('live');
  };

  const performSubstitution = (
    starterId: string,
    benchId: string,
    coachActorName?: string,
    isConcussionSub = false
  ) => {
    if (statusRef.current === 'finished') return;
    const sim = simRef.current;
    const outPlayer = startersRef.current.find((p) => p.id === starterId);
    const inPlayer = benchRef.current.find((p) => p.id === benchId);
    if (!outPlayer || !inPlayer) return;

    const actorObj = sim.actors.find((a) => a.id === outPlayer.id || a.name === outPlayer.name);
    const isSentOff = Boolean(actorObj?.sentOff || sentOffIds.includes(outPlayer.id));
    const isHalftime = statusRef.current === 'halftime';
    const curMinKey = isHalftime ? 'HT' : `${sim.half}-${Math.floor(sim.minuteFloat)}`;
    const sameWindowBatch = !isHalftime && sim.lastSubWindowKey === curMinKey;

    const check = canPerformFifaSub({
      subsUsed: sim.subsUsed,
      subWindowsUsed: sim.subWindowsUsed,
      concussionSubsUsed: sim.concussionSubsUsed,
      baseMaxSubs: activeRuleMaxSubs,
      isHalftime,
      sameWindowBatch,
      isConcussionSub,
      isSentOff,
      isKnockoutTie,
      inExtraTime: false,
    });

    if (!check.allowed) {
      if (!coachActorName) {
        setSubErrorMsg(check.reason || 'Pergantian tidak diizinkan oleh regulasi FIFA.');
      }
      return;
    }

    setSubErrorMsg(null);
    onSwapSub(starterId, benchId);

    if (check.consumesConcussionSlot) {
      sim.concussionSubsUsed += 1;
      setConcussionSubsUsed(sim.concussionSubsUsed);
      setConcussionMode(false);
    } else {
      sim.subsUsed += 1;
      setSubsUsed(sim.subsUsed);
      if (check.consumesWindow) {
        sim.subWindowsUsed += 1;
        setSubWindowsUsed(sim.subWindowsUsed);
      }
      sim.lastSubWindowKey = curMinKey;
    }
    setSelectedStarterId(null);
    setInjuredActorIds((prev) => prev.filter((id) => id !== outPlayer.id));

    sim.actors = sim.actors.map((a) =>
      a.id === outPlayer.id || a.name === outPlayer.name
        ? {
            ...a,
            id: inPlayer.id,
            name: inPlayer.name,
            ovr: inPlayer.ovr,
            stamina: inPlayer.fitness,
            injured: false,
            sentOff: false,
          }
        : a
    );
    setActorFitness((prev) => ({ ...prev, [inPlayer.id]: inPlayer.fitness }));

    const curBase = Math.max(1, Math.min(90, Math.floor(sim.minuteFloat)));
    const tag = check.consumesConcussionSlot
      ? 'Pergantian Gegar Otak (IFAB)'
      : isHalftime
      ? `Pergantian Jeda Babak (${sim.subsUsed}/${MAX_SUBS})`
      : `Pergantian (${sim.subsUsed}/${MAX_SUBS} | Kesempatan ${sim.subWindowsUsed}/${MAX_SUB_WINDOWS})`;
    const subEvent: MatchEvent = {
      minute: curBase,
      type: 'SUB',
      teamSide: isUserHome ? 'home' : 'away',
      playerName: inPlayer.name,
      detail: coachActorName
        ? `${tag} | ${coachActorName}: ${inPlayer.name} masuk menggantikan ${outPlayer.name}.`
        : `${tag}: ${inPlayer.name} masuk menggantikan ${outPlayer.name}.`,
    };
    sim.events = [subEvent, ...sim.events];
    setEvents([...sim.events]);
    const userClubNow = isUserHome ? homeClub : awayClub;
    const inShort = shortPlayerLabel(inPlayer.name, inPlayer.nationality);
    const outShort = shortPlayerLabel(outPlayer.name, outPlayer.nationality);
    sim.subBoard = {
      timer: 4.0,
      inName: inShort,
      outName: outShort,
      teamName: shortClubLabel(userClubNow),
      team: isUserHome ? 'home' : 'away',
    };
    setSubOverlay({
      inName: inShort,
      outName: outShort,
      teamName: shortClubLabel(userClubNow),
      isAi: false,
    });
    soundEngine.playClick();
  };
  performSubRef.current = performSubstitution;

  const submitFinishMatch = () => {
    if (!activeFixture || finishSubmittedRef.current) return;
    finishSubmittedRef.current = true;
    onFinishMatch(activeFixture.id, score.home, score.away, events, stats, {
      fitnessById: actorFitness,
      injuredIds: injuredActorIds,
    });
  };

  // Sync top header "Main" button directly with active match action without thrashing every render
  const headerActionCbsRef = useRef({
    onRegisterHeaderAction,
    handleKickOff,
    handleStartSecondHalf,
    submitFinishMatch,
  });
  headerActionCbsRef.current = {
    onRegisterHeaderAction,
    handleKickOff,
    handleStartSecondHalf,
    submitFinishMatch,
  };
  useEffect(() => {
    const reg = headerActionCbsRef.current.onRegisterHeaderAction;
    if (!reg) return;
    if (matchStatus === 'ready') reg('Kick-Off', () => headerActionCbsRef.current.handleKickOff());
    else if (matchStatus === 'live') reg('Jeda', () => setMatchStatus('paused'));
    else if (matchStatus === 'paused') reg('Lanjut', () => setMatchStatus('live'));
    else if (matchStatus === 'halftime') reg('Babak 2', () => headerActionCbsRef.current.handleStartSecondHalf());
    else reg('Simpan', () => headerActionCbsRef.current.submitFinishMatch());
  }, [matchStatus]);

  const handleAutoSub = () => {
    if (starters.length === 0 || bench.length === 0) return;
    const sentOffSet = new Set(simRef.current.actors.filter((a) => a.sentOff).map((a) => a.id));
    const eligible = starters.filter((p) => p.pos !== 'GK' && !sentOffSet.has(p.id));
    // Prioritize injured starter first (mandatory substitution rule!)
    const injuredStarter = eligible.find((p) => injuredActorIds.includes(p.id));
    const targetOut =
      injuredStarter ||
      [...(eligible.length ? eligible : starters.filter((p) => !sentOffSet.has(p.id)))].sort(
        (a, b) => (actorFitness[a.id] ?? a.fitness) - (actorFitness[b.id] ?? b.fitness) || a.ovr - b.ovr
      )[0];
    if (!targetOut) return;
    const bestBench = [...bench].sort(
      (a, b) => (b.pos === targetOut.pos ? 6 : 0) + b.ovr - ((a.pos === targetOut.pos ? 6 : 0) + a.ovr)
    )[0];
    if (bestBench) {
      performSubstitution(
        targetOut.id,
        bestBench.id,
        undefined,
        Boolean(injuredStarter && concussionMode && concussionSubsUsed < subAllowance.maxConcussionSubs)
      );
    }
  };

  const handleUserCaptainVarRequest = () => {
    const sim = simRef.current;
    const cand = sim.varCandidate;
    if (!cand || sim.varSequence) return;
    const userSide: 'home' | 'away' = isUserHome ? 'home' : 'away';
    if (sim.varQuota[userSide] <= 0) return;

    sim.varQuota[userSide] -= 1;
    setUserVarQuota(sim.varQuota[userSide]);
    const capName = captainName || (isUserHome ? 'Kapten Tuan Rumah' : 'Kapten Tamu');
    const userTeamName = isUserHome ? homeClub.name : awayClub.name;

    soundEngine.playWhistle('foul');
    if (cand.varReason === 'GOAL_BUILDUP') {
      sim.kickoffSequence = null;
    }
    sim.varSequence = {
      timer: 2.35,
      varReason: cand.varReason,
      team: cand.decisionTeam,
      requestedByCaptain: `${capName} (${userTeamName})`,
      playerName: cand.playerName,
      assister: cand.assister,
      decisionValid: cand.decisionShouldStand,
      fromPostGoal: cand.varReason === 'GOAL_BUILDUP',
      baseMin: cand.baseMin,
      addedMin: cand.addedMin,
      resolved: false,
    };
    sim.referee = {
      nx: 0.5,
      ny: 0.52,
      targetX: 0.5,
      targetY: 0.92,
      state: 'var_check',
      timer: 2.35,
      cardType: 'YELLOW',
      offenderName: cand.playerName,
      teamName: userTeamName,
    };
    sim.varCandidate = null;
    setVarPrompt(null);
    setSetPieceBanner(`VAR | ${shortClubLabel(isUserHome ? homeClub : awayClub)}`);
    setCardOverlay({
      cardType: 'VAR',
      playerName: cand.playerName.split(' ').pop() || cand.playerName,
      teamName: shortClubLabel(isUserHome ? homeClub : awayClub),
      detail: VAR_REASON_TITLE[cand.varReason],
    });
  };

  if (!activeFixture) {
    return (
      <div className="pxf-card rounded-xl p-8 text-center space-y-4">
        <h2 className="font-display text-2xl font-bold text-[var(--pxf-text)]">
          Semua Jadwal Musim Ini Telah Selesai
        </h2>
        <p className="text-sm text-[var(--pxf-text-muted)]">
          Lihat klasemen akhir di tab Peringkat atau lanjutkan ke musim berikutnya di Dashboard.
        </p>
        <button
          type="button"
          onClick={onBackToDashboard}
          className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
        >
          Kembali
        </button>
      </div>
    );
  }

  const showBroadcastSummary = matchStatus === 'halftime' || matchStatus === 'finished';

  const visibleEvents = showAllEvents ? events : events.slice(0, 6);

  return (
    <div className="space-y-2.5 sm:space-y-3" data-status={matchStatus} data-half={half}>
      {/* Compact Colorful Scoreboard */}
      <div className="pxf-card rounded-2xl p-2.5 sm:p-3.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-4 bg-gradient-to-r from-sky-500/12 via-white/85 to-emerald-500/12 dark:from-sky-900/40 dark:via-slate-900/80 dark:to-emerald-900/40">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
          <ClubCrest
            name={homeClub.name}
            primaryColor={homeClub.primaryColor}
            secondaryColor={homeClub.secondaryColor}
            size={30}
          />
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-extrabold text-[var(--pxf-text)] truncate">
              <span className="sm:hidden">{shortClubLabel(homeClub)}</span>
              <span className="hidden sm:inline">{homeClub.name}</span>
            </p>
            <p className="text-[10px] text-sky-600 dark:text-sky-300 font-mono-num font-semibold">
              OVR {homeClub.baseOvr}{isUserHome ? ' | ANDA' : ''}
            </p>
          </div>
        </div>

        <div className="text-center px-2 sm:px-3">
          <div className="font-display text-2xl sm:text-4xl font-extrabold text-amber-500 font-mono-num leading-none">
            {score.home} - {score.away}
          </div>
          <div className="flex items-center justify-center gap-1.5 mt-1 flex-wrap">
            <span
              data-testid="match-clock-label"
              className="text-[11px] font-mono-num font-extrabold text-emerald-600 dark:text-emerald-400"
            >
              {clockLabel}
            </span>
            {addedBadge > 0 && (
              <span className="text-[10px] font-mono-num font-bold text-amber-600 dark:text-amber-300">
                +{addedBadge}&apos;
              </span>
            )}
            <span className="hidden sm:inline text-[10px] font-semibold text-sky-600 dark:text-sky-300">
              | {ballActionLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-1.5 sm:gap-2.5 min-w-0">
          <div className="text-right min-w-0">
            <p className="text-xs sm:text-sm font-extrabold text-[var(--pxf-text)] truncate">
              <span className="sm:hidden">{shortClubLabel(awayClub)}</span>
              <span className="hidden sm:inline">{awayClub.name}</span>
            </p>
            <p className="text-[10px] text-emerald-600 dark:text-emerald-300 font-mono-num font-semibold">
              OVR {awayClub.baseOvr}{!isUserHome ? ' | ANDA' : ''}
            </p>
          </div>
          <ClubCrest
            name={awayClub.name}
            primaryColor={awayClub.primaryColor}
            secondaryColor={awayClub.secondaryColor}
            size={30}
          />
        </div>
      </div>

      {/* Single-row Compact Controls Bar */}
      <div className="pxf-card rounded-2xl px-2.5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="px-2.5 py-1.5 rounded-xl pxf-card-alt text-[var(--pxf-text)] hover:border-sky-500 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Kembali
          </button>
          {matchStatus === 'ready' && (
            <button
              type="button"
              onClick={handleKickOff}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white text-xs font-bold whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
            >
              Kick-Off
            </button>
          )}
          {matchStatus === 'live' && (
            <button
              type="button"
              onClick={() => setMatchStatus('paused')}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white text-xs font-bold whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
            >
              Jeda
            </button>
          )}
          {matchStatus === 'paused' && (
            <button
              type="button"
              onClick={() => setMatchStatus('live')}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white text-xs font-bold whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
            >
              Lanjut
            </button>
          )}
          {matchStatus === 'halftime' && (
            <button
              type="button"
              onClick={handleStartSecondHalf}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-bold whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
            >
              Babak 2 →
            </button>
          )}
          {matchStatus === 'finished' && (
            <button
              type="button"
              onClick={submitFinishMatch}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white text-xs font-bold whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
            >
              Simpan &amp; Tutup
            </button>
          )}

          {ceremonyKind !== 'none' && (
            <button
              type="button"
              onClick={skipCeremony}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-amber-300 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Lewati
            </button>
          )}

          {varPrompt && userVarQuota > 0 && matchStatus === 'live' && (
            <button
              type="button"
              onClick={handleUserCaptainVarRequest}
              className="px-2.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-[11px] font-bold whitespace-nowrap shrink-0 animate-pulse cursor-pointer"
            >
              Cek VAR ({userVarQuota}/2)
            </button>
          )}
        </div>

        <div className="hidden sm:flex items-center gap-2 text-[11px] text-[var(--pxf-text-muted)] font-semibold">
          <span>Kecepatan &amp; Taktik berada di sisi lapangan</span>
        </div>
      </div>

      {/* Main 2.5D Bright Stadium Canvas + Side Rail Controls (Speed & Mentality) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        <div className="lg:col-span-8 min-w-0 flex flex-col sm:flex-row gap-2 items-stretch">
          <div className="relative flex-1 min-w-0 rounded-2xl overflow-hidden border-2 border-sky-400/50 bg-[#38bdf8] shadow-lg">
            <canvas
              ref={canvasRef}
              data-testid="match-25d-canvas"
              className="w-full block h-[215px] sm:h-[340px] lg:h-[390px]"
            />
            {subOverlay && (
              <div
                data-testid="substitution-hud-banner"
                className="absolute left-2 top-2 sm:left-3 sm:top-3 z-20 rounded-xl bg-slate-950/90 border border-emerald-400/60 px-2.5 py-1.5 shadow-lg flex items-center gap-2 text-[11px]"
              >
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-[10px] uppercase whitespace-nowrap">
                  {subOverlay.isAi ? `Ganti ${subOverlay.teamName}` : 'Ganti Pemain'}
                </span>
                <span className="text-rose-400 font-bold">↓ {subOverlay.outName}</span>
                <span className="text-emerald-400 font-bold">↑ {subOverlay.inName}</span>
              </div>
            )}
            {cardOverlay && (
              <div
                data-testid="referee-card-layer"
                className="absolute inset-x-2 bottom-2 sm:inset-x-3 sm:bottom-3 z-20 rounded-xl bg-white/95 dark:bg-slate-950/92 border-2 px-2.5 py-1.5 sm:px-3.5 sm:py-2 flex items-center justify-between gap-2 shadow-xl"
                style={{
                  borderColor:
                    cardOverlay.cardType === 'RED'
                      ? '#e11d48'
                      : cardOverlay.cardType === 'VAR'
                      ? '#0ea5e9'
                      : '#f59e0b',
                }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-4 h-5 rounded-[3px] shrink-0 border border-white/70 flex items-center justify-center text-[7px] font-black text-white ${
                      cardOverlay.cardType === 'RED'
                        ? 'bg-rose-600'
                        : cardOverlay.cardType === 'VAR'
                        ? 'bg-sky-500'
                        : 'bg-amber-400 text-slate-950'
                    }`}
                  >
                    {cardOverlay.cardType === 'VAR' ? 'V' : ''}
                  </span>
                  <div className="min-w-0 flex flex-wrap items-center gap-x-1.5 text-[11px] sm:text-xs">
                    <span
                      className={`font-extrabold uppercase whitespace-nowrap ${
                        cardOverlay.cardType === 'RED'
                          ? 'text-rose-600 dark:text-rose-400'
                          : cardOverlay.cardType === 'VAR'
                          ? 'text-sky-600 dark:text-sky-300'
                          : 'text-amber-600 dark:text-amber-300'
                      }`}
                    >
                      {cardOverlay.cardType === 'RED'
                        ? 'Merah'
                        : cardOverlay.cardType === 'VAR'
                        ? 'VAR'
                        : 'Kuning'}
                    </span>
                    <span className="font-bold text-[var(--pxf-text)] truncate">
                      {cardOverlay.playerName} ({cardOverlay.teamName})
                    </span>
                    <span className="text-[var(--pxf-text-muted)] truncate">
                      | {cardOverlay.detail}
                    </span>
                  </div>
                </div>
                {cardOverlay.suspensionInfo && (
                  <span className="hidden sm:inline text-[10px] font-bold text-amber-600 dark:text-amber-300 whitespace-nowrap shrink-0">
                    {cardOverlay.suspensionInfo}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Side Controls Rail (Vertical on desktop/tablet, compact row on mobile) */}
          <div
            data-testid="match-side-controls"
            className="pxf-card rounded-2xl p-2 flex flex-row sm:flex-col items-center sm:items-stretch justify-between gap-2 sm:w-[92px] shrink-0"
          >
            <div className="flex flex-row sm:flex-col gap-1">
              <span className="hidden sm:block text-[9px] font-bold uppercase tracking-wider text-center text-[var(--pxf-text-muted)]">
                Laju
              </span>
              {([1, 2, 4] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSpeed(s)}
                  className={`px-2.5 py-1.5 rounded-xl font-mono-num text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
                    speed === s
                      ? 'bg-gradient-to-r from-sky-500 to-indigo-500 text-white shadow-sm'
                      : 'pxf-card-alt text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>

            <div className="hidden sm:block h-px bg-[var(--pxf-border)]" />

            <div className="flex flex-row sm:flex-col gap-1 min-w-0">
              <span className="hidden sm:block text-[9px] font-bold uppercase tracking-wider text-center text-[var(--pxf-text-muted)]">
                Taktik
              </span>
              <div className="hidden sm:flex flex-col gap-1">
                {(['Bertahan', 'Seimbang', 'Menyerang', 'All-Out Attack'] as TacticalMentality[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onUpdateTactics(m, career.passingStyle)}
                    className={`px-1.5 py-1.5 rounded-lg text-[10px] font-bold leading-tight text-center cursor-pointer transition ${
                      career.mentality === m
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'pxf-card-alt text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
                    }`}
                  >
                    {m === 'All-Out Attack' ? 'All-Out' : m}
                  </button>
                ))}
              </div>
              <select
                aria-label="Mentalitas Taktik"
                value={career.mentality}
                onChange={(e) =>
                  onUpdateTactics(e.target.value as TacticalMentality, career.passingStyle)
                }
                className="sm:hidden px-2 py-1.5 rounded-xl pxf-input text-[11px] font-semibold"
              >
                <option value="Bertahan">Bertahan</option>
                <option value="Seimbang">Seimbang</option>
                <option value="Menyerang">Menyerang</option>
                <option value="All-Out Attack">All-Out</option>
              </select>
            </div>
          </div>
        </div>

        {/* Mobile/Tablet Segmented Tabs to avoid deep scrolling */}
        <div className="lg:hidden grid grid-cols-3 gap-1.5 pxf-card p-1 rounded-2xl">
          {(
            [
              { id: 'stats', label: 'Statistik' },
              { id: 'events', label: `Kejadian (${events.length})` },
              { id: 'subs', label: `Ganti (${subsUsed}/${MAX_SUBS})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setPanelTab(t.id)}
              className={`py-2 px-2 rounded-xl text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                panelTab === t.id
                  ? t.id === 'stats'
                    ? 'bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-sm'
                    : t.id === 'events'
                    ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-sm'
                  : 'text-[var(--pxf-text-muted)] hover:bg-sky-500/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Right column (desktop shows unified Statistik Laga + Kejadian; mobile shows active tab) */}
        <div className="lg:col-span-4 min-w-0 space-y-3">
          <div
            data-testid={showBroadcastSummary ? 'tv-broadcast-summary' : 'match-stats-panel'}
            className={`${panelTab === 'stats' ? 'block' : 'hidden'} lg:block pxf-card rounded-2xl p-3.5 space-y-2.5 text-xs ${
              showBroadcastSummary ? 'border-2 border-emerald-500/50' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-sky-600 dark:text-sky-300 uppercase tracking-wider text-[11px]">
                {matchStatus === 'halftime'
                  ? 'Statistik | Istirahat'
                  : matchStatus === 'finished'
                  ? 'Statistik | Akhir Laga'
                  : 'Statistik Laga'}
              </h3>
              {(isDerbyMatch || refereeTrait === 'Ketat') && (
                <span className="text-[10px] font-bold text-rose-600 dark:text-rose-300 truncate">
                  {isDerbyMatch ? rivalryLabel || 'Big Match' : 'Wasit Ketat'}
                </span>
              )}
            </div>

            {setPieceBanner && !showBroadcastSummary && (
              <div className="px-2 py-1 rounded-lg bg-sky-500/10 border border-sky-500/30 text-[11px] font-bold text-sky-700 dark:text-sky-300 truncate">
                {setPieceBanner}
              </div>
            )}

            <div className="space-y-1.5 font-mono-num">
              {[
                { label: 'Penguasaan Bola', h: `${stats.homePoss}%`, a: `${100 - stats.homePoss}%`, pct: stats.homePoss },
                { label: 'Tembakan (Tepat / Keluar)', h: `${stats.homeShots} (${stats.homeOnTarget}/${stats.homeOffTarget})`, a: `${stats.awayShots} (${stats.awayOnTarget}/${stats.awayOffTarget})`, pct: (stats.homeShots / Math.max(1, stats.homeShots + stats.awayShots)) * 100 },
                { label: 'xG', h: stats.homeXG.toFixed(2), a: stats.awayXG.toFixed(2), pct: (stats.homeXG / Math.max(0.01, stats.homeXG + stats.awayXG)) * 100 },
                { label: 'xA', h: (stats.homeXA ?? 0).toFixed(2), a: (stats.awayXA ?? 0).toFixed(2), pct: ((stats.homeXA ?? 0) / Math.max(0.01, (stats.homeXA ?? 0) + (stats.awayXA ?? 0))) * 100 },
                { label: 'Sepak Pojok', h: stats.homeCorners, a: stats.awayCorners, pct: (stats.homeCorners / Math.max(1, stats.homeCorners + stats.awayCorners)) * 100 },
                { label: 'Pelanggaran', h: stats.homeFouls, a: stats.awayFouls, pct: (stats.homeFouls / Math.max(1, stats.homeFouls + stats.awayFouls)) * 100 },
                { label: 'Offside', h: stats.homeOffsides, a: stats.awayOffsides, pct: (stats.homeOffsides / Math.max(1, stats.homeOffsides + stats.awayOffsides)) * 100 },
                { label: 'Penyelamatan Kiper', h: stats.homeSaves, a: stats.awaySaves, pct: (stats.homeSaves / Math.max(1, stats.homeSaves + stats.awaySaves)) * 100 },
                { label: 'Kartu (K/M)', h: `${stats.homeYellows}/${stats.homeReds}`, a: `${stats.awayYellows}/${stats.awayReds}`, pct: ((stats.homeYellows + stats.homeReds) / Math.max(1, stats.homeYellows + stats.homeReds + stats.awayYellows + stats.awayReds)) * 100 },
              ].map((row) => (
                <div key={row.label} className="space-y-0.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">{row.h}</span>
                    <span className="font-sans text-[var(--pxf-text-muted)] text-center truncate">{row.label}</span>
                    <span className="font-bold text-sky-600 dark:text-sky-400">{row.a}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-sky-400/25 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all duration-300"
                      style={{ width: `${Math.max(8, Math.min(92, row.pct))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {showBroadcastSummary && (
              <div className="pt-2 border-t border-[var(--pxf-border)]">
                {matchStatus === 'halftime' ? (
                  <button
                    type="button"
                    onClick={handleStartSecondHalf}
                    className="w-full px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 text-white text-xs font-bold cursor-pointer"
                  >
                    Lanjutkan Babak Kedua →
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={submitFinishMatch}
                    className="w-full px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 text-white text-xs font-bold cursor-pointer"
                  >
                    Simpan &amp; Tutup Laporan →
                  </button>
                )}
              </div>
            )}
          </div>

          <div className={`${panelTab === 'events' ? 'block' : 'hidden'} lg:block pxf-card rounded-2xl p-3.5 space-y-2`}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-amber-600 dark:text-amber-300 uppercase tracking-wider text-[11px]">
                Kejadian Laga
              </h3>
              {events.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllEvents((v) => !v)}
                  className="text-[11px] font-bold text-sky-600 dark:text-sky-300 hover:underline cursor-pointer"
                >
                  {showAllEvents ? 'Ringkas' : `Semua (${events.length})`}
                </button>
              )}
            </div>
            <div className="space-y-1.5 text-xs">
              {visibleEvents.length === 0 ? (
                <p className="text-[var(--pxf-text-muted)]">
                  {matchStatus === 'ready'
                    ? 'Siap kick-off di stadion cerah!'
                    : 'Laga berlangsung sengit di lini tengah.'}
                </p>
              ) : (
                visibleEvents.map((ev, i) => (
                  <div
                    key={`${ev.minute}-${ev.type}-${i}`}
                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] leading-snug ${
                      ev.type === 'GOAL'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-200'
                        : ev.type === 'PENALTY' || ev.type === 'VAR'
                        ? 'bg-sky-500/15 border-sky-500/40 text-sky-700 dark:text-sky-200'
                        : ev.type === 'RED'
                        ? 'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-200'
                        : ev.type === 'YELLOW'
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-800 dark:text-amber-200'
                        : 'pxf-card-alt text-[var(--pxf-text)]'
                    }`}
                  >
                    <span className="font-mono-num font-bold mr-1.5">{formatEventClock(ev)}</span>
                    <span>{ev.detail}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Live Substitutions Panel (Official FIFA Rules + Mandatory Injury Prompt + Red-Card Block) */}
      <div className={`${panelTab === 'subs' ? 'block' : 'hidden'} lg:block pxf-card rounded-2xl p-3.5 space-y-2.5`}>
        {injuredActorIds.some((id) => starters.some((s) => s.id === id) && !sentOffIds.includes(id)) && (
          <div
            data-testid="mandatory-injury-sub-alert"
            className="rounded-xl border border-rose-500/60 bg-rose-500/15 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span className="font-bold text-rose-700 dark:text-rose-200">
              ⚠ Wajib Ganti Pemain Cedera:{' '}
              {starters
                .filter((s) => injuredActorIds.includes(s.id) && !sentOffIds.includes(s.id))
                .map((s) => shortPlayerLabel(s.name, s.nationality))
                .join(', ')}
            </span>
            <button
              type="button"
              onClick={handleAutoSub}
              className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
            >
              Ganti Sekarang
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold text-emerald-600 dark:text-emerald-300">
              Ganti Pemain ({subsUsed}/{MAX_SUBS})
            </h3>
            <span
              data-testid="fifa-sub-windows-badge"
              className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/35 text-[10.5px] font-bold text-sky-700 dark:text-sky-300"
            >
              Kesempatan: {subWindowsUsed}/{MAX_SUB_WINDOWS} {matchStatus === 'halftime' ? '| Jeda Bebas' : ''}
            </span>
            {injuredActorIds.length > 0 && concussionSubsUsed < subAllowance.maxConcussionSubs && (
              <button
                type="button"
                onClick={() => setConcussionMode((v) => !v)}
                className={`px-2 py-0.5 rounded-md border text-[10.5px] font-bold cursor-pointer ${
                  concussionMode
                    ? 'bg-violet-600 text-white border-violet-500'
                    : 'bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/40'
                }`}
              >
                {concussionMode ? 'Gegar Otak: Aktif (+1)' : 'Gegar Otak IFAB (+1)'}
              </button>
            )}
            <button
              type="button"
              disabled={matchStatus === 'finished' || (subsUsed >= MAX_SUBS && !concussionMode)}
              onClick={handleAutoSub}
              className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:opacity-40 text-white text-[11px] font-bold cursor-pointer"
            >
              Otomatis
            </button>
          </div>
          <span className="text-[11px] text-[var(--pxf-text-muted)]">
            {subErrorMsg
              ? subErrorMsg
              : subsUsed >= MAX_SUBS && !concussionMode
              ? 'Kuota habis'
              : selectedStarterId
              ? 'Pilih cadangan'
              : 'Pilih pemain inti dulu'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1">
            <p className="text-[10px] font-bold text-sky-600 dark:text-sky-300 uppercase">Inti (XI)</p>
            <div className="flex flex-wrap gap-1.5">
              {starters.map((p) => {
                const liveStamina = actorFitness[p.id] ?? p.fitness;
                const isInj = injuredActorIds.includes(p.id);
                const actorObj = simRef.current.actors.find((a) => a.id === p.id || a.name === p.name);
                const isSentOff = Boolean(actorObj?.sentOff || sentOffIds.includes(p.id));
                const disablePick = isSentOff || matchStatus === 'finished' || (subsUsed >= MAX_SUBS && !concussionMode);
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={disablePick}
                    title={isSentOff ? 'Kartu merah — tidak boleh diganti (Aturan FIFA)' : isInj ? 'Cedera — wajib segera diganti' : undefined}
                    onClick={() => {
                      setSubErrorMsg(null);
                      setSelectedStarterId(p.id === selectedStarterId ? null : p.id);
                    }}
                    className={`px-2 py-1 rounded-lg border text-left text-[11px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      isSentOff
                        ? 'bg-rose-950/30 border-rose-600/70 text-rose-500 line-through'
                        : selectedStarterId === p.id
                        ? 'bg-amber-500/20 border-amber-500 text-amber-700 dark:text-amber-200 font-bold'
                        : isInj
                        ? 'bg-rose-500/15 border-rose-500/70 text-rose-700 dark:text-rose-200 ring-1 ring-rose-500/50'
                        : 'pxf-card-alt text-[var(--pxf-text)] hover:border-sky-500/60'
                    }`}
                  >
                    <span className="font-mono-num text-sky-600 dark:text-sky-400 mr-1">{p.role}</span>
                    <span>{shortPlayerLabel(p.name, p.nationality)}</span>
                    <span
                      className={`ml-1 font-mono-num font-bold ${
                        isSentOff || isInj || liveStamina < 40
                          ? 'text-rose-500'
                          : liveStamina < 65
                          ? 'text-amber-500'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {isSentOff ? 'KM' : isInj ? 'CED' : `${liveStamina}%`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-[10px] font-bold text-amber-600 dark:text-amber-300 uppercase">Cadangan</p>
            <div className="flex flex-wrap gap-1.5">
              {bench.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  disabled={!selectedStarterId || matchStatus === 'finished' || (subsUsed >= MAX_SUBS && !concussionMode)}
                  onClick={() => {
                    if (selectedStarterId) {
                      performSubstitution(selectedStarterId, p.id, undefined, concussionMode);
                    }
                  }}
                  className="px-2 py-1 rounded-lg border text-[11px] pxf-card-alt text-[var(--pxf-text)] hover:border-emerald-500 disabled:opacity-45 cursor-pointer"
                >
                  <span className="font-mono-num text-sky-600 dark:text-sky-400 mr-1">{p.role}</span>
                  <span>{shortPlayerLabel(p.name, p.nationality)}</span>
                  <span className="ml-1 font-mono-num text-amber-600 dark:text-amber-400">{p.ovr}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
