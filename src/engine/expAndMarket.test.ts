import assert from 'node:assert/strict';
import test from 'node:test';
import { Player } from '../types/game';
import {
  applyDailyExpForPlayer,
  applyPlayerExpDelta,
  applySingleAttributeExp,
  appendMarketValueSnapshot,
  computeDailyAgeAndInjuryExpDelta,
  computeRationalMarketValue,
  EXP_CONSTANTS,
  getAgeBracketInfo,
  isBiMonthlyMarketUpdateDate,
} from './expAndMarket';

function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: 'exp-p1',
    name: 'Test Striker',
    pos: 'FW',
    role: 'ST',
    age: 24,
    birthDateISO: '2002-04-10',
    nationality: 'Spanyol',
    heightCm: 182,
    weightKg: 76,
    foot: 'Kanan',
    leftFoot: 4,
    rightFoot: 5,
    ovr: 82,
    ovrExp: 50,
    potential: 89,
    marketValueEurM: 45,
    marketValueHistory: [{ label: 'Agu 26', valueEurM: 45, ovr: 82 }],
    wageEurK: 90,
    contractUntil: 2030,
    fitness: 95,
    morale: 84,
    chemistry: 82,
    goals: 14,
    assists: 7,
    appearances: 18,
    minutesPlayed: 1480,
    chancesCreated: 22,
    avgRating: 7.5,
    injuryMatchesLeft: 0,
    injuryHistory: [],
    attributes: {
      pac: 84,
      sho: 85,
      pas: 76,
      dri: 83,
      def: 42,
      phy: 78,
      attack: 85,
      dribbling: 83,
      speed: 84,
      gkReflex: 10,
      defending: 42,
      strength: 78,
      teamwork: 79,
    },
    attributeExp: {
      pac: 50,
      sho: 50,
      pas: 50,
      dri: 50,
      def: 50,
      phy: 50,
      teamwork: 50,
    },
    clubId: 'test-club',
    ...overrides,
  };
}

test('applySingleAttributeExp rolls over at 100 (+1) and underflows at 0 (-1)', () => {
  const up = applySingleAttributeExp(80, 99.5, 1.0);
  assert.equal(up.stat, 81);
  assert.equal(up.statDelta, 1);
  assert.equal(up.exp, 0.5);

  const down = applySingleAttributeExp(80, 0.4, -1.0);
  assert.equal(down.stat, 79);
  assert.equal(down.statDelta, -1);
  assert.equal(down.exp, 99.4);
});

test('applyPlayerExpDelta enforces Ballon dOr (+100 EXP -> +1 OVR) and outfield gkReflex invariant', () => {
  const striker = makePlayer({ ovr: 84, ovrExp: 20 });
  const res = applyPlayerExpDelta(striker, EXP_CONSTANTS.BALLON_DOR_WINNER);
  assert.equal(res.ovrDelta, 1);
  assert.equal(res.player.ovr, 85);
  assert.equal(res.player.ovrExp, 20);
  assert.equal(res.player.attributes.gkReflex, 10);
});

test('daily age EXP brackets match requested progression and veteran decay', () => {
  const academy = makePlayer({ age: 15 });
  const youth = makePlayer({ age: 19, isAnomaly: false });
  const anomaly = makePlayer({ age: 19, isAnomaly: true });
  const prime = makePlayer({ age: 24 });
  const mature = makePlayer({ age: 30 });
  const age32 = makePlayer({ age: 32 });
  const age33 = makePlayer({ age: 33 });
  const age35 = makePlayer({ age: 35 });

  assert.equal(getAgeBracketInfo(15).minDaily, 0.002);
  assert.equal(getAgeBracketInfo(19, false).maxDaily, 0.007);
  assert.ok(getAgeBracketInfo(19, true).minDaily > getAgeBracketInfo(19, false).maxDaily);
  assert.ok(computeDailyAgeAndInjuryExpDelta(prime, () => 0.5) > computeDailyAgeAndInjuryExpDelta(youth, () => 0.5));
  assert.ok(computeDailyAgeAndInjuryExpDelta(prime, () => 0.5) > computeDailyAgeAndInjuryExpDelta(academy, () => 0.5));
  assert.ok(computeDailyAgeAndInjuryExpDelta(anomaly, () => 0.5) > computeDailyAgeAndInjuryExpDelta(youth, () => 0.5));
  assert.ok(computeDailyAgeAndInjuryExpDelta(mature, () => 0.2) < 0);
  assert.ok(computeDailyAgeAndInjuryExpDelta(age32, () => 0.5) <= -0.1);
  assert.ok(computeDailyAgeAndInjuryExpDelta(age33, () => 0.5) <= -1);
  assert.ok(computeDailyAgeAndInjuryExpDelta(age35, () => 0.5) <= -8);

  // Injury penalty: -0.004 EXP/day
  const healthyPrimeDelta = computeDailyAgeAndInjuryExpDelta(prime, () => 0.5);
  const injuredPrimeDelta = computeDailyAgeAndInjuryExpDelta({ ...prime, injuryMatchesLeft: 2 }, () => 0.5);
  assert.ok(Math.abs(injuredPrimeDelta - (healthyPrimeDelta - 0.004)) < 0.0001);

  // Rapid drop for 35yo player
  const decayed = applyDailyExpForPlayer(makePlayer({ age: 35, ovr: 80, ovrExp: 4 }), () => 0.5);
  assert.equal(decayed.ovrDelta, -1);
  assert.equal(decayed.player.ovr, 79);
});

test('computeRationalMarketValue reflects position, age, contract, injury, and media hype', () => {
  const baseFw = makePlayer({ pos: 'FW', role: 'ST', age: 23, contractUntil: 2031, injuryHistory: [] });
  const baseDf = makePlayer({ pos: 'DF', role: 'CB', age: 23, contractUntil: 2031, injuryHistory: [] });
  const expiring = makePlayer({ pos: 'FW', role: 'ST', age: 23, contractUntil: 2026, injuryHistory: [] });
  const injuredOld = makePlayer({
    pos: 'FW',
    role: 'ST',
    age: 34,
    contractUntil: 2027,
    injuryMatchesLeft: 3,
    injuryHistory: [
      { dateISO: '2026-09-01', type: 'ACL', daysOut: 40 },
      { dateISO: '2026-11-01', type: 'Hamstring', daysOut: 21 },
    ],
  });

  const valFw = computeRationalMarketValue(baseFw, { currentYear: 2026, clubReputation: 88, leaguePrestige: 1.15 });
  const valDf = computeRationalMarketValue(baseDf, { currentYear: 2026, clubReputation: 88, leaguePrestige: 1.15 });
  const valExp = computeRationalMarketValue(expiring, { currentYear: 2026, clubReputation: 88, leaguePrestige: 1.15 });
  const valOld = computeRationalMarketValue(injuredOld, { currentYear: 2026, clubReputation: 88, leaguePrestige: 1.15 });
  const valHype = computeRationalMarketValue(baseFw, {
    currentYear: 2026,
    clubReputation: 88,
    leaguePrestige: 1.15,
    mediaHypeMultiplier: 1.25,
  });

  assert.ok(valFw.valueEurM > valDf.valueEurM, 'Forwards should command higher value than equal defenders');
  assert.ok(valFw.valueEurM > valExp.valueEurM, 'Longer contract should raise value');
  assert.ok(valFw.valueEurM > valOld.valueEurM * 3, 'Young healthy star should vastly exceed aging injured player');
  assert.ok(valHype.valueEurM > valFw.valueEurM, 'Media hype should elevate market valuation');
});

test('bi-monthly market schedule triggers strictly every 2 months and appends history points', () => {
  assert.equal(isBiMonthlyMarketUpdateDate('2026-09-01'), true);
  assert.equal(isBiMonthlyMarketUpdateDate('2026-11-01'), true);
  assert.equal(isBiMonthlyMarketUpdateDate('2027-01-01'), true);
  assert.equal(isBiMonthlyMarketUpdateDate('2027-03-01'), true);
  assert.equal(isBiMonthlyMarketUpdateDate('2027-05-01'), true);
  assert.equal(isBiMonthlyMarketUpdateDate('2027-07-01'), true);
  assert.equal(isBiMonthlyMarketUpdateDate('2026-10-01'), false);
  assert.equal(isBiMonthlyMarketUpdateDate('2026-12-15'), false);

  const hist = appendMarketValueSnapshot(
    [{ label: 'Agu 26', valueEurM: 45, ovr: 82 }],
    '2026-09-01',
    48.5,
    82
  );
  assert.equal(hist.length, 2);
  assert.equal(hist[1].label, 'Sep 26');
  assert.equal(hist[1].valueEurM, 48.5);
});
