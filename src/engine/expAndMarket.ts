import { MarketValuePoint, Player, PlayerAttributes, PositionGroup } from '../types/game';

export type OutfieldAttrKey = 'pac' | 'sho' | 'pas' | 'dri' | 'def' | 'phy';
export type GkAttrKey = 'div' | 'han' | 'kic' | 'ref' | 'spd' | 'pos';
export type TrackedAttrKey = OutfieldAttrKey | GkAttrKey | 'teamwork';

export interface AttributeExpMap {
  [key: string]: number;
}

export const OUTFIELD_ATTR_KEYS: OutfieldAttrKey[] = ['pac', 'sho', 'pas', 'dri', 'def', 'phy'];
export const GK_ATTR_KEYS: GkAttrKey[] = ['div', 'han', 'kic', 'ref', 'spd', 'pos'];

export function getTrackedAttrKeys(pos: PositionGroup): TrackedAttrKey[] {
  return pos === 'GK'
    ? [...GK_ATTR_KEYS, 'teamwork']
    : [...OUTFIELD_ATTR_KEYS, 'teamwork'];
}

export const EXP_CONSTANTS = {
  MIN_BAR: 0,
  MAX_BAR: 100,
  PER_MINUTE_PLAYED: 0.0001,
  PER_GOAL: 0.06,
  PER_ASSIST: 0.03,
  MATCH_WIN: 0.005,
  LEAGUE_1ST: 3.0,
  LEAGUE_2ND: 1.5,
  LEAGUE_3RD: 0.5,
  BALLON_DOR_WINNER: 100,
  FIFA_BEST_WINNER: 100,
  BEST_XI: 20,
  LEAGUE_BEST_PLAYER: 10,
  TOP_SCORER_SEASON: 0.6,
  TOP_ASSIST_SEASON: 0.3,
  GYM_SESSION: 0.05,
  INJURY_PER_DAY: -0.004,
} as const;

export function getAgeBracketInfo(age: number, isAnomaly = false): {
  label: string;
  minDaily: number;
  maxDaily: number;
  description: string;
} {
  if (age <= 16) {
    return {
      label: 'Akademi (14–16)',
      minDaily: 0.002,
      maxDaily: 0.004,
      description: 'Perkembangan bertahap di tahap pembinaan akademi.',
    };
  }
  if (age <= 21) {
    if (isAnomaly) {
      return {
        label: 'Anomali Wonderkid (17–21)',
        minDaily: 0.014,
        maxDaily: 0.028,
        description: 'Talenta langka dengan lonjakan perkembangan luar biasa cepat.',
      };
    }
    return {
      label: 'Berkembang (17–21)',
      minDaily: 0.005,
      maxDaily: 0.007,
      description: 'Pertumbuhan stabil menuju usia emas.',
    };
  }
  if (age <= 27) {
    return {
      label: 'Usia Emas (22–27)',
      minDaily: 0.008,
      maxDaily: 0.015,
      description: 'Puncak perkembangan karier dengan laju tercepat.',
    };
  }
  if (age <= 31) {
    return {
      label: 'Usia Matang (28–31)',
      minDaily: -0.05,
      maxDaily: 0.003,
      description: 'Laju melambat signifikan dan mulai rawan stagnan.',
    };
  }
  if (age === 32) {
    return {
      label: 'Senior (32)',
      minDaily: -0.8,
      maxDaily: -0.1,
      description: 'Penurunan bertahap akibat faktor usia.',
    };
  }
  if (age === 33) {
    return {
      label: 'Veteran (33)',
      minDaily: -5,
      maxDaily: -1,
      description: 'Penurunan cepat mempengaruhi performa dan OVR.',
    };
  }
  return {
    label: 'Akhir Karier (34+)',
    minDaily: -15,
    maxDaily: -8,
    description: 'Penurunan tajam menjelang masa pensiun.',
  };
}

/**
 * Deterministic check for rare wonderkid anomaly (17–21 years old, ~2.5% rarity).
 */
export function detectAnomalyWonderkid(player: Pick<Player, 'id' | 'name' | 'age' | 'potential' | 'ovr' | 'isAnomaly' | 'wonderkid'>): boolean {
  if (typeof player.isAnomaly === 'boolean') return player.isAnomaly;
  if (player.age < 17 || player.age > 21) return false;
  if (player.wonderkid && player.potential - player.ovr >= 10) {
    const hash = Array.from(player.id + player.name).reduce((s, c) => s + c.charCodeAt(0), 0);
    return hash % 10 === 0;
  }
  const hash = Array.from(player.id + player.name).reduce((s, c) => s + c.charCodeAt(0), 0);
  return hash % 43 === 0 && player.potential >= 84;
}

export function createInitialAttributeExp(player: Pick<Player, 'id' | 'pos' | 'ovr' | 'age' | 'attributeExp'>): AttributeExpMap {
  if (player.attributeExp && Object.keys(player.attributeExp).length > 0) {
    const copy: AttributeExpMap = {};
    for (const k of getTrackedAttrKeys(player.pos)) {
      const v = player.attributeExp[k];
      copy[k] = Number.isFinite(v) ? clampExp(v) : seededBaseExp(player.id, k);
    }
    return copy;
  }
  const map: AttributeExpMap = {};
  for (const k of getTrackedAttrKeys(player.pos)) {
    map[k] = seededBaseExp(player.id, k);
  }
  return map;
}

function seededBaseExp(id: string, key: string): number {
  let h = 0;
  const s = `${id}:${key}`;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) % 10000;
  }
  // Seed between 12 and 68 so players already show meaningful partial progress bars
  return Math.round((12 + (h % 5600) / 100) * 100) / 100;
}

export function clampExp(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val * 10000) / 10000));
}

export function clampStat(val: number, min = 35, max = 99): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

/**
 * Computes weighted OVR from current player attributes.
 */
export function calculateOvrFromAttrs(pos: PositionGroup, a: PlayerAttributes): number {
  if (pos === 'GK') {
    const div = a.div ?? clampStat(a.gkReflex + 1);
    const han = a.han ?? clampStat(a.gkReflex - 1);
    const kic = a.kic ?? clampStat(a.pas);
    const ref = a.ref ?? clampStat(a.gkReflex + 1);
    const spd = a.spd ?? clampStat(a.pac);
    const gkPos = a.pos ?? clampStat(a.def);
    return clampStat(
      div * 0.21 + han * 0.2 + kic * 0.12 + ref * 0.23 + spd * 0.06 + gkPos * 0.18,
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

  if (pos === 'DF') {
    return clampStat(
      def * 0.36 + phy * 0.24 + pac * 0.16 + pas * 0.14 + dri * 0.07 + sho * 0.03,
      45,
      96
    );
  }
  if (pos === 'MF') {
    return clampStat(
      pas * 0.28 + dri * 0.24 + phy * 0.14 + sho * 0.14 + pac * 0.11 + def * 0.09,
      45,
      96
    );
  }
  return clampStat(
    sho * 0.32 + pac * 0.24 + dri * 0.24 + pas * 0.1 + phy * 0.08 + def * 0.02,
    45,
    96
  );
}

/**
 * Applies a delta to a single 0–100 attribute EXP bar.
 * - Reaching >= 100 increases stat by +1 and wraps EXP back to remainder (0..).
 * - Dropping <= 0 decreases stat by -1 and wraps EXP back to 100 + remainder.
 */
export function applySingleAttributeExp(
  statValue: number,
  currentExp: number,
  deltaExp: number,
  minStat = 35,
  maxStat = 99
): { stat: number; exp: number; statDelta: number } {
  let stat = statValue;
  let exp = (Number.isFinite(currentExp) ? currentExp : 0) + (Number.isFinite(deltaExp) ? deltaExp : 0);
  let statDelta = 0;

  let guard = 0;
  while (exp >= 100 && guard < 15) {
    guard++;
    if (stat < maxStat) {
      stat += 1;
      statDelta += 1;
      exp -= 100;
    } else {
      exp = 100;
      break;
    }
  }

  guard = 0;
  while (exp <= 0 && deltaExp < 0 && guard < 15) {
    guard++;
    if (stat > minStat) {
      stat -= 1;
      statDelta -= 1;
      exp += 100;
    } else {
      exp = 0;
      break;
    }
  }

  if (exp < 0) exp = 0;
  if (exp > 100) exp = 100;

  return {
    stat: clampStat(stat, minStat, maxStat),
    exp: Math.round(exp * 10000) / 10000,
    statDelta,
  };
}

function getAttrValue(pos: PositionGroup, a: PlayerAttributes, key: TrackedAttrKey): number {
  if (key === 'teamwork') return a.teamwork;
  if (pos === 'GK') {
    if (key === 'div') return a.div ?? clampStat(a.gkReflex + 1);
    if (key === 'han') return a.han ?? clampStat(a.gkReflex - 1);
    if (key === 'kic') return a.kic ?? a.pas;
    if (key === 'ref') return a.ref ?? a.gkReflex;
    if (key === 'spd') return a.spd ?? a.pac;
    if (key === 'pos') return a.pos ?? a.def;
  }
  const val = a[key as OutfieldAttrKey];
  if (typeof val === 'number') return val;
  if (key === 'pac') return a.speed;
  if (key === 'sho') return a.attack;
  if (key === 'pas') return a.teamwork;
  if (key === 'dri') return a.dribbling;
  if (key === 'def') return a.defending;
  return a.strength;
}

function setAttrValue(pos: PositionGroup, a: PlayerAttributes, key: TrackedAttrKey, value: number): PlayerAttributes {
  const v = clampStat(value);
  const next: PlayerAttributes = { ...a };
  if (key === 'teamwork') {
    next.teamwork = v;
  } else if (pos === 'GK') {
    if (key === 'div') next.div = v;
    if (key === 'han') next.han = v;
    if (key === 'kic') {
      next.kic = v;
      next.pas = v;
    }
    if (key === 'ref') {
      next.ref = v;
      next.gkReflex = v;
    }
    if (key === 'spd') {
      next.spd = v;
      next.pac = v;
      next.speed = v;
    }
    if (key === 'pos') {
      next.pos = v;
      next.def = v;
      next.defending = v;
    }
  } else {
    if (key === 'pac') {
      next.pac = v;
      next.speed = v;
    } else if (key === 'sho') {
      next.sho = v;
      next.attack = v;
    } else if (key === 'pas') {
      next.pas = v;
    } else if (key === 'dri') {
      next.dri = v;
      next.dribbling = v;
    } else if (key === 'def') {
      next.def = v;
      next.defending = v;
    } else if (key === 'phy') {
      next.phy = v;
      next.strength = v;
    }
    // Strict invariant: outfielders always keep gkReflex === 10
    next.gkReflex = 10;
  }
  return next;
}

/**
 * Applies EXP deltas to a player's attributes AND overall OVR EXP bar.
 * Returns updated player plus whether OVR changed.
 */
export function applyPlayerExpDelta(
  player: Player,
  ovrDeltaExp: number,
  attrDeltas?: Partial<Record<TrackedAttrKey, number>>
): { player: Player; ovrDelta: number; attrsChanged: number } {
  const expMap = createInitialAttributeExp(player);
  const trackedKeys = getTrackedAttrKeys(player.pos);
  let nextAttrs = { ...player.attributes };
  let attrsChanged = 0;

  for (const key of trackedKeys) {
    const d = attrDeltas && typeof attrDeltas[key] === 'number' ? attrDeltas[key]! : ovrDeltaExp;
    const curVal = getAttrValue(player.pos, nextAttrs, key);
    const res = applySingleAttributeExp(curVal, expMap[key] ?? 0, d, 35, 99);
    expMap[key] = res.exp;
    if (res.statDelta !== 0) {
      nextAttrs = setAttrValue(player.pos, nextAttrs, key, res.stat);
      attrsChanged += res.statDelta;
    }
  }

  // Track OVR EXP bar independently (0–100 roll up -> +1 OVR / roll down -> -1 OVR)
  const currentOvrExp = Number.isFinite(player.ovrExp) ? (player.ovrExp as number) : seededBaseExp(player.id, 'ovr');
  const ovrRes = applySingleAttributeExp(player.ovr, currentOvrExp, ovrDeltaExp, 45, 96);
  const nextOvr = ovrRes.stat;
  const ovrDelta = ovrRes.statDelta;

  return {
    player: {
      ...player,
      ovr: nextOvr,
      potential: Math.max(player.potential, nextOvr),
      ovrExp: ovrRes.exp,
      attributes: nextAttrs,
      attributeExp: expMap,
      isAnomaly: player.isAnomaly ?? detectAnomalyWonderkid(player),
    },
    ovrDelta,
    attrsChanged,
  };
}

/**
 * Computes daily automatic age-based + injury EXP delta for a player.
 */
export function computeDailyAgeAndInjuryExpDelta(
  player: Pick<Player, 'id' | 'name' | 'age' | 'potential' | 'ovr' | 'isAnomaly' | 'wonderkid' | 'injuryMatchesLeft' | 'minutesPlayed' | 'appearances'>,
  rng: () => number = Math.random
): number {
  const anomaly = detectAnomalyWonderkid(player);
  const bracket = getAgeBracketInfo(player.age, anomaly);
  const baseDaily = bracket.minDaily + rng() * (bracket.maxDaily - bracket.minDaily);

  // Subtle stall modifier if healthy player sits completely unused all season (only softens positive growth)
  let effectiveDaily = baseDaily;
  if (effectiveDaily > 0 && player.appearances >= 8 && player.minutesPlayed < 120) {
    effectiveDaily *= 0.25;
  }

  // Injury penalty: -0.004 EXP per day injured
  if (player.injuryMatchesLeft > 0) {
    effectiveDaily += EXP_CONSTANTS.INJURY_PER_DAY;
  }

  return Math.round(effectiveDaily * 100000) / 100000;
}

export function applyDailyExpForPlayer(player: Player, rng: () => number = Math.random): { player: Player; ovrDelta: number } {
  const dailyDelta = computeDailyAgeAndInjuryExpDelta(player, rng);
  const res = applyPlayerExpDelta(player, dailyDelta);
  return { player: res.player, ovrDelta: res.ovrDelta };
}

/**
 * Multi-factor rational Market Value calculation (in EUR millions).
 * Incorporates:
 * 1. OVR base curve
 * 2. Age & potential gap
 * 3. Performance & minutes played (consistency, goals, assists, chances, rating)
 * 4. Position premium (forwards & creative mids higher than defenders/GK)
 * 5. Remaining contract duration
 * 6. League & club prestige
 * 7. National team status & nationality prestige
 * 8. Injury history penalty
 * 9. Commercial value / popularity
 * 10. Media hype & transfer interest multiplier
 */
export interface MarketValueFactorContext {
  clubReputation?: number;
  leaguePrestige?: number; // 0.60 - 1.25
  currentYear?: number;
  mediaHypeMultiplier?: number; // e.g., 0.90 - 1.35
  nationalityPrestige?: number; // 0.90 - 1.18
  hasNationalCap?: boolean;
}

const HIGH_PRESTIGE_NATIONS = new Set([
  'Inggris', 'Prancis', 'Spanyol', 'Brasil', 'Argentina', 'Jerman', 'Portugal',
  'Belanda', 'Italia', 'Belgia', 'Kroasia', 'Uruguay', 'Kolombia', 'England',
  'France', 'Spain', 'Brazil', 'Germany', 'Netherlands', 'Italy', 'Belgium',
]);

const MID_PRESTIGE_NATIONS = new Set([
  'Jepang', 'Korea Selatan', 'Maroko', 'Senegal', 'Nigeria', 'Amerika Serikat',
  'Meksiko', 'Denmark', 'Swiss', 'Norwegia', 'Swedia', 'Polandia', 'Turki', 'Mesir',
  'Japan', 'South Korea', 'Morocco', 'USA', 'Mexico', 'Norway', 'Sweden', 'Turkey',
]);

export function getNationalityPrestige(nationality: string): number {
  if (HIGH_PRESTIGE_NATIONS.has(nationality)) return 1.14;
  if (MID_PRESTIGE_NATIONS.has(nationality)) return 1.05;
  return 0.95;
}

export function getPositionValueMultiplier(pos: PositionGroup, role?: string): number {
  const r = (role || '').toUpperCase();
  if (pos === 'FW') {
    if (r === 'ST' || r === 'CF') return 1.18;
    return 1.14; // LW, RW, wingers
  }
  if (pos === 'MF') {
    if (r === 'CAM' || r === 'AM') return 1.12;
    if (r === 'CM' || r === 'LM' || r === 'RM') return 1.04;
    return 0.98; // CDM
  }
  if (pos === 'DF') {
    return r === 'LB' || r === 'RB' || r === 'LWB' || r === 'RWB' ? 0.94 : 0.9;
  }
  return 0.82; // GK
}

export function computeRationalMarketValue(
  player: Player,
  ctx: MarketValueFactorContext = {}
): { valueEurM: number; commercialValueEurM: number; breakdown: Record<string, number> } {
  const ovr = player.ovr;
  // 1. OVR nonlinear base curve
  const ovrBase =
    ovr >= 90
      ? 140 + (ovr - 90) * 32
      : ovr >= 86
      ? 72 + (ovr - 86) * 17
      : ovr >= 82
      ? 34 + (ovr - 82) * 9.5
      : ovr >= 78
      ? 15 + (ovr - 78) * 4.75
      : ovr >= 72
      ? 3.2 + (ovr - 72) * 1.95
      : Math.max(0.15, 0.25 + Math.max(0, ovr - 58) * 0.21);

  // 2. Age & potential headroom
  const ageFactor =
    player.age <= 18
      ? 1.12
      : player.age <= 21
      ? 1.28
      : player.age <= 25
      ? 1.22
      : player.age <= 27
      ? 1.1
      : player.age <= 29
      ? 0.92
      : player.age <= 31
      ? 0.68
      : player.age <= 33
      ? 0.44
      : 0.22;
  const potGap = Math.max(0, player.potential - ovr);
  const potentialFactor = 1 + Math.min(0.45, potGap * (player.age <= 22 ? 0.042 : 0.022));

  // 3. Performance & minutes consistency
  const mins = player.minutesPlayed || 0;
  const minutesFactor = mins >= 1200 ? 1.09 : mins >= 600 ? 1.04 : mins >= 200 ? 1.0 : 0.94;
  const contribRaw =
    player.pos === 'GK'
      ? (player.statsExtra?.cleanSheets || 0) * 0.025 + Math.max(0, (player.avgRating || 6.8) - 6.7) * 0.14
      : player.goals * 0.016 +
        player.assists * 0.013 +
        (player.chancesCreated || 0) * 0.002 +
        Math.max(0, (player.avgRating || 6.8) - 6.8) * 0.1;
  const performanceFactor = Math.max(0.88, Math.min(1.38, (1 + contribRaw) * minutesFactor));

  // 4. Position multiplier
  const positionFactor = getPositionValueMultiplier(player.pos, player.role);

  // 5. Remaining contract duration
  const year = ctx.currentYear ?? 2026;
  const yearsLeft = Math.max(0, (player.contractUntil ?? year + 2) - year);
  const contractFactor =
    yearsLeft >= 4 ? 1.14 : yearsLeft === 3 ? 1.06 : yearsLeft === 2 ? 0.98 : yearsLeft === 1 ? 0.78 : 0.55;

  // 6. League & club prestige
  const clubRep = ctx.clubReputation ?? 75;
  const leaguePrestige = ctx.leaguePrestige ?? 1.0;
  const prestigeFactor = (0.78 + (clubRep / 100) * 0.36) * leaguePrestige;

  // 7. National team status & nationality prestige
  const natBase = ctx.nationalityPrestige ?? getNationalityPrestige(player.nationality);
  const hasNat = ctx.hasNationalCap ?? (typeof player.nationalShirtNumber === 'number' || ovr >= 80);
  const nationalFactor = natBase * (hasNat ? 1.06 : 0.98);

  // 8. Injury history penalty
  const injCount = (player.injuryHistory || []).length;
  const injuryFactor = Math.max(
    0.72,
    1 - injCount * 0.045 - (player.injuryMatchesLeft > 0 ? 0.05 : 0)
  );

  // 9. Commercial popularity bonus (awards + reputation)
  const awardsCount = (player.awards || []).length;
  const commercialFactor = 1 + Math.min(0.28, awardsCount * 0.07 + (ovr >= 85 ? 0.08 : ovr >= 80 ? 0.03 : 0));

  // 10. Media hype / club interest
  const mediaFactor = Math.max(0.85, Math.min(1.4, ctx.mediaHypeMultiplier ?? 1.0));

  const rawValue =
    ovrBase *
    ageFactor *
    potentialFactor *
    performanceFactor *
    positionFactor *
    contractFactor *
    prestigeFactor *
    nationalFactor *
    injuryFactor *
    commercialFactor *
    mediaFactor;

  const valueEurM =
    rawValue < 1
      ? Math.max(0.1, Math.round(rawValue * 20) / 20)
      : Math.max(0.2, Math.round(rawValue * 10) / 10);

  const commercialValueEurM = Math.max(
    0.05,
    Math.round(valueEurM * (0.22 + awardsCount * 0.05 + (ovr >= 86 ? 0.08 : 0)) * 10) / 10
  );

  return {
    valueEurM,
    commercialValueEurM,
    breakdown: {
      ovrBase: Math.round(ovrBase * 10) / 10,
      ageFactor,
      potentialFactor: Math.round(potentialFactor * 100) / 100,
      performanceFactor: Math.round(performanceFactor * 100) / 100,
      positionFactor,
      contractFactor,
      prestigeFactor: Math.round(prestigeFactor * 100) / 100,
      nationalFactor: Math.round(nationalFactor * 100) / 100,
      injuryFactor: Math.round(injuryFactor * 100) / 100,
      commercialFactor: Math.round(commercialFactor * 100) / 100,
      mediaFactor,
    },
  };
}

/**
 * Checks whether a date triggers the bi-monthly (every 2 months) market value update.
 * Triggered on the 1st of odd months: Jan 1, Mar 1, May 1, Jul 1, Sep 1, Nov 1.
 */
export function isBiMonthlyMarketUpdateDate(dateISO: string): boolean {
  const mmdd = dateISO.slice(5, 10);
  return (
    mmdd === '01-01' ||
    mmdd === '03-01' ||
    mmdd === '05-01' ||
    mmdd === '07-01' ||
    mmdd === '09-01' ||
    mmdd === '11-01'
  );
}

const SHORT_MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function formatMonthPointLabel(dateISO: string): string {
  const yy = dateISO.slice(2, 4);
  const m = Number(dateISO.slice(5, 7));
  const mName = SHORT_MONTHS_ID[Math.max(0, Math.min(11, m - 1))] || 'Agu';
  return `${mName} ${yy}`;
}

export function appendMarketValueSnapshot(
  existing: MarketValuePoint[] | undefined,
  dateISO: string,
  valueEurM: number,
  ovr: number,
  maxPoints = 12
): MarketValuePoint[] {
  const label = formatMonthPointLabel(dateISO);
  const base = Array.isArray(existing) ? existing : [];
  const filtered = base.filter((pt) => pt.label !== label);
  return [...filtered.slice(-(maxPoints - 1)), { label, valueEurM, ovr }];
}
