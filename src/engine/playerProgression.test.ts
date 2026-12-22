import assert from 'node:assert/strict';
import test from 'node:test';
import { Player } from '../types/game';
import {
  applyFifaMatchRankingUpdate,
  applyLiveMatchDevelopment,
  computeContinentalSlotQuotas,
  computeDynamicPlayerPotential,
  computeUefaLeaguePhaseBonus,
  evaluateCardAccumulationSuspension,
  getEffectiveClubCoefficients,
  runGymTrainingForSquad,
} from './playerProgression';
import { buildInitialLeaguesMap, INITIAL_FIFA_RANKINGS } from '../data/worldLeagues';

function makeMockPlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: 'test-p1',
    name: 'Talenta Muda',
    pos: 'FW',
    role: 'ST',
    age: 20,
    birthDateISO: '2006-05-12',
    nationality: 'Indonesia',
    heightCm: 179,
    weightKg: 73,
    foot: 'Kanan',
    leftFoot: 4,
    rightFoot: 5,
    ovr: 76,
    potential: 88,
    marketValueEurM: 18,
    marketValueHistory: [{ label: 'Agu 26', valueEurM: 18, ovr: 76 }],
    wageEurK: 45,
    contractUntil: 2030,
    fitness: 95,
    morale: 85,
    chemistry: 86,
    goals: 12,
    assists: 6,
    appearances: 16,
    minutesPlayed: 1320,
    chancesCreated: 24,
    avgRating: 7.7,
    injuryMatchesLeft: 0,
    injuryHistory: [],
    attributes: {
      pac: 84,
      sho: 78,
      pas: 74,
      dri: 82,
      def: 42,
      phy: 73,
      attack: 79,
      dribbling: 82,
      speed: 84,
      gkReflex: 10,
      defending: 42,
      strength: 73,
      teamwork: 82,
    },
    clubId: 'test-club',
    ...overrides,
  };
}

test('young high-performing player projects upward NAIK potential', () => {
  const wonderkid = makeMockPlayer();
  const proj = computeDynamicPlayerPotential(wonderkid, 'Finishing', 86);
  assert.equal(proj.trend, 'NAIK');
  assert.ok(proj.projectedOvr > wonderkid.ovr, 'Projected OVR should exceed current OVR');
  assert.ok(proj.delta >= 1);
  assert.ok(proj.reasons.length >= 1);
});

test('aging injured low-chemistry player projects downward TURUN potential', () => {
  const veteran = makeMockPlayer({
    age: 35,
    ovr: 82,
    potential: 82,
    goals: 0,
    assists: 0,
    appearances: 8,
    minutesPlayed: 120,
    chancesCreated: 1,
    chemistry: 48,
    injuryMatchesLeft: 2,
    injuryHistory: [
      { dateISO: '2026-09-10', type: 'Cedera Hamstring', daysOut: 21 },
      { dateISO: '2026-11-03', type: 'Cedera Lutut', daysOut: 28 },
    ],
    attributes: {
      pac: 64,
      sho: 80,
      pas: 78,
      dri: 74,
      def: 45,
      phy: 66,
      attack: 80,
      dribbling: 74,
      speed: 64,
      gkReflex: 10,
      defending: 45,
      strength: 66,
      teamwork: 65,
    },
  });

  const proj = computeDynamicPlayerPotential(veteran, 'Seimbang', 74);
  assert.equal(proj.trend, 'TURUN');
  assert.ok(proj.projectedOvr < veteran.ovr);
});

test('applyLiveMatchDevelopment can update OVR and marketValueHistory mid-season on standout form', () => {
  const striker = makeMockPlayer({ appearances: 3, goals: 4, assists: 2 });
  const after = applyLiveMatchDevelopment(
    [striker],
    {
      starterIds: [striker.id],
      goalsByName: { [striker.name]: 2 },
      assistsByName: {},
      chancesByName: { [striker.name]: 3 },
      wonMatch: true,
      drewMatch: false,
    },
    'Finishing',
    88,
    '2026-10-18',
    () => 0.1
  );

  const updated = after[0];
  assert.equal(updated.appearances, 4);
  assert.equal(updated.goals, 6);
  assert.ok(updated.minutesPlayed > striker.minutesPlayed);
  assert.ok((updated.ovrExp ?? 0) > 0, 'Mid-season OVR EXP should grow after standout match');
  assert.ok(updated.attributeExp && Object.keys(updated.attributeExp).length > 0, 'Attribute EXP bars must be initialized and updated');
  assert.equal(updated.ovr, striker.ovr, 'Single standout match should grant gradual EXP rather than instant +1 OVR');
  assert.ok(updated.marketValueHistory.length >= 1);
});

test('evaluateCardAccumulationSuspension enforces League 5/10/15/20 and Cup odd thresholds', () => {
  assert.deepEqual(evaluateCardAccumulationSuspension(4, 1, 0, 'LEAGUE'), {
    nextYellows: 5,
    banMatches: 1,
  });
  assert.deepEqual(evaluateCardAccumulationSuspension(9, 1, 0, 'LEAGUE'), {
    nextYellows: 10,
    banMatches: 2,
  });
  assert.deepEqual(evaluateCardAccumulationSuspension(14, 1, 0, 'LEAGUE'), {
    nextYellows: 15,
    banMatches: 3,
  });
  assert.deepEqual(evaluateCardAccumulationSuspension(19, 1, 0, 'LEAGUE'), {
    nextYellows: 20,
    banMatches: 4,
  });

  // Cup rules: 3, then odd accumulation 5, 7, ...
  assert.deepEqual(evaluateCardAccumulationSuspension(2, 1, 0, 'CUP'), {
    nextYellows: 3,
    banMatches: 1,
  });
  assert.deepEqual(evaluateCardAccumulationSuspension(3, 1, 0, 'CUP'), {
    nextYellows: 4,
    banMatches: 0,
  });
  assert.deepEqual(evaluateCardAccumulationSuspension(4, 1, 0, 'CUP'), {
    nextYellows: 5,
    banMatches: 1,
  });
});

test('applyLiveMatchDevelopment preserves live fitness, fatigue injury, and scoped suspensions', () => {
  const player = makeMockPlayer({ leagueYellows: 4 });
  const after = applyLiveMatchDevelopment(
    [player],
    {
      starterIds: [player.id],
      goalsByName: {},
      assistsByName: {},
      chancesByName: {},
      yellowByName: { [player.name]: 1 },
      liveFitnessById: { [player.id]: 34 },
      liveInjuredIds: [player.id],
      competitionScope: 'LEAGUE',
      wonMatch: false,
      drewMatch: true,
    },
    'Seimbang',
    80,
    '2026-11-22',
    () => 0.9
  );

  const updated = after[0];
  assert.equal(updated.fitness, 34);
  assert.ok(updated.injuryMatchesLeft >= 1, 'Fatigue injury from live match must persist');
  assert.equal(updated.leagueYellows, 5);
  assert.equal(updated.suspendedMatchesLeft, 1);
  assert.equal(updated.cupSuspendedMatchesLeft, 0);
  assert.equal(updated.attributes.gkReflex, 10, 'Outfielders must preserve gkReflex = 10 after match progression');
});

test('FIFA SUM formula, UEFA Annex D.5 bonus, and Continental Slot Quotas compute accurately', () => {
  // FIFA SUM ranking update: upset wins earn more points; knockout losers don't drop points
  const updatedFifa = applyFifaMatchRankingUpdate(
    INITIAL_FIFA_RANKINGS,
    'Indonesia',
    'Spanyol',
    2,
    1,
    50,
    { isKnockoutStage: true }
  );
  const indoBefore = INITIAL_FIFA_RANKINGS.find((c) => c.name === 'Indonesia')!;
  const indoAfter = updatedFifa.find((c) => c.name === 'Indonesia')!;
  const spainBefore = INITIAL_FIFA_RANKINGS.find((c) => c.name === 'Spanyol')!;
  const spainAfter = updatedFifa.find((c) => c.name === 'Spanyol')!;
  assert.ok(indoAfter.points > indoBefore.points + 30, 'Underdog upset at WC should earn large ELO gain');
  assert.equal(spainAfter.points, spainBefore.points, 'Knockout losses must not subtract FIFA points');

  // UEFA Annex D.5 bonus precision
  assert.equal(computeUefaLeaguePhaseBonus('UCL', 1), 12.0);
  assert.equal(computeUefaLeaguePhaseBonus('UCL', 24), 6.25);
  assert.equal(computeUefaLeaguePhaseBonus('UCL', 25), 6.0);
  assert.equal(computeUefaLeaguePhaseBonus('UEL', 1), 6.0);
  assert.equal(computeUefaLeaguePhaseBonus('UECL', 1), 4.0);

  // League association quotas & effective Annex D club coefficient
  const leagues = buildInitialLeaguesMap();
  const quotas = computeContinentalSlotQuotas(leagues);
  assert.equal(quotas.length, Object.keys(leagues).length);
  const topEuro = quotas.find((q) => q.continent === 'EROPA')!;
  assert.equal(topEuro.primaryDirect, 4);
  const club = leagues.england.divisions[0].clubs[0];
  const coeff = getEffectiveClubCoefficients(club, leagues.england.assocCoeff5Y);
  assert.ok(coeff.coeff5Y > 0);
  assert.ok(coeff.coeff10Y >= coeff.coeff5Y);
});

test('runGymTrainingForSquad boosts player stats and preserves outfielder gkReflex === 10', () => {
  const outfield = makeMockPlayer({ id: 'out-1', pos: 'MF', role: 'CM', ovr: 74, potential: 86 });
  const gk = makeMockPlayer({
    id: 'gk-1',
    name: 'Kiper Utama',
    pos: 'GK',
    role: 'GK',
    ovr: 76,
    potential: 85,
    attributes: {
      pac: 55,
      sho: 45,
      pas: 68,
      dri: 52,
      def: 55,
      phy: 75,
      attack: 45,
      dribbling: 52,
      speed: 55,
      gkReflex: 80,
      defending: 55,
      strength: 75,
      teamwork: 74,
    },
  });

  const res = runGymTrainingForSquad([outfield, gk], 'KEKUATAN_STAMINA', 4, 4, 80);
  const nextOut = res.squad.find((p) => p.id === 'out-1')!;
  const nextGk = res.squad.find((p) => p.id === 'gk-1')!;
  assert.equal(nextOut.attributes.gkReflex, 10);
  assert.ok(nextOut.attributes.strength >= outfield.attributes.strength);
  assert.ok(nextGk.attributes.gkReflex >= 80);
  assert.ok(res.improvedPlayers.length >= 1);
});

test('runGymTrainingForSquad isolates REFLEK_KIPER strictly to GK and excludes GK from outfield programs', () => {
  const outfield = makeMockPlayer({ id: 'out-iso', pos: 'FW', role: 'ST', ovr: 75, potential: 88, ovrExp: 10 });
  const gk = makeMockPlayer({
    id: 'gk-iso',
    name: 'Kiper Fokus',
    pos: 'GK',
    role: 'GK',
    ovr: 76,
    potential: 88,
    ovrExp: 10,
    attributes: {
      pac: 55, sho: 45, pas: 68, dri: 52, def: 55, phy: 75,
      attack: 45, dribbling: 52, speed: 55, gkReflex: 80, defending: 55, strength: 75, teamwork: 74,
    },
  });

  const gkRes = runGymTrainingForSquad([outfield, gk], 'REFLEK_KIPER', 4, 4, 80);
  const outAfterGk = gkRes.squad.find((p) => p.id === 'out-iso')!;
  const gkAfterGk = gkRes.squad.find((p) => p.id === 'gk-iso')!;
  assert.equal(outAfterGk.ovrExp, outfield.ovrExp, 'Outfielder must not gain EXP in REFLEK_KIPER');
  assert.equal(outAfterGk.attributes.pac, outfield.attributes.pac);
  assert.ok((gkAfterGk.ovrExp ?? 0) > (gk.ovrExp ?? 0) || gkAfterGk.ovr > gk.ovr, 'GK must gain EXP/OVR in REFLEK_KIPER');

  const outRes = runGymTrainingForSquad([outfield, gk], 'KEKUATAN_STAMINA', 4, 4, 80);
  const outAfterOut = outRes.squad.find((p) => p.id === 'out-iso')!;
  const gkAfterOut = outRes.squad.find((p) => p.id === 'gk-iso')!;
  assert.equal(gkAfterOut.ovrExp, gk.ovrExp, 'GK must not gain EXP in outfield gym programs');
  assert.ok((outAfterOut.ovrExp ?? 0) > (outfield.ovrExp ?? 0) || outAfterOut.ovr > outfield.ovr, 'Outfielder must gain EXP/OVR in outfield gym programs');
});

