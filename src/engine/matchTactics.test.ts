import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeActorTarget,
  isRealisticShotZone,
  chooseSmartPass,
  checkShotBlock,
  shouldAttemptBallDelay,
  shouldTriggerDrama,
  resolveAutoTacticalSystem,
  computeCornerActorTarget,
  computeFreeKickActorTarget,
  computeMatchSimRate,
} from './matchTactics';

test('computeActorTarget pushes attackers bravely into opponent penalty box during final-third attack', () => {
  const striker = {
    idx: 9,
    team: 'home' as const,
    role: 'FW' as const,
    baseX: 0.44,
    baseY: 0.5,
    nx: 0.65,
    ny: 0.5,
  };
  const targetTotal = computeActorTarget({
    actor: striker,
    ballX: 0.72,
    ballY: 0.46,
    isCarrier: false,
    isPresser: false,
    teamHasBall: true,
    mentalShift: 0.08,
    system: 'Total Menyerang',
    supportSlotIdx: -1,
    supportTotal: 0,
  });
  assert.ok(targetTotal.x >= 0.84, `Expected striker inside opponent box (>=0.84), got ${targetTotal.x}`);
});

test('computeActorTarget pulls defenders compactly into own penalty box when defending final third', () => {
  const cb = {
    idx: 2,
    team: 'home' as const,
    role: 'DF' as const,
    baseX: 0.20,
    baseY: 0.42,
    nx: 0.26,
    ny: 0.42,
  };
  const target = computeActorTarget({
    actor: cb,
    ballX: 0.14,
    ballY: 0.5,
    isCarrier: false,
    isPresser: false,
    teamHasBall: false,
    mentalShift: -0.02,
    system: 'Parkir Bus',
    supportSlotIdx: -1,
    supportTotal: 0,
  });
  assert.ok(target.x <= 0.16, `Expected CB defending inside own box (<=0.16), got ${target.x}`);
});

test('computeActorTarget creates distinct triangle/box support positioning around ball carrier', () => {
  const mateA = {
    idx: 6,
    team: 'home' as const,
    role: 'MF' as const,
    baseX: 0.35,
    baseY: 0.35,
    nx: 0.45,
    ny: 0.35,
  };
  const mateB = { ...mateA, idx: 7, baseY: 0.65, ny: 0.65 };
  const t0 = computeActorTarget({
    actor: mateA,
    ballX: 0.55,
    ballY: 0.5,
    isCarrier: false,
    isPresser: false,
    teamHasBall: true,
    mentalShift: 0.02,
    system: 'Segitiga',
    supportSlotIdx: 0,
    supportTotal: 2,
  });
  const t1 = computeActorTarget({
    actor: mateB,
    ballX: 0.55,
    ballY: 0.5,
    isCarrier: false,
    isPresser: false,
    teamHasBall: true,
    mentalShift: 0.02,
    system: 'Segitiga',
    supportSlotIdx: 1,
    supportTotal: 2,
  });
  assert.ok(Math.hypot(t0.x - t1.x, t0.y - t1.y) > 0.20, 'Triangle support teammates should spread apart cleanly');
});

test('isRealisticShotZone rejects absurd midfield shots and allows box attempts', () => {
  assert.equal(isRealisticShotZone(0.5, 0.5, true), false);
  assert.equal(isRealisticShotZone(0.35, 0.5, true), false);
  assert.equal(isRealisticShotZone(0.85, 0.48, true), true);
  assert.equal(isRealisticShotZone(0.14, 0.52, false), true);
  assert.equal(isRealisticShotZone(0.90, 0.05, true), false);
});

test('chooseSmartPass avoids blocked lanes and detects defender interception when tightly blocked', () => {
  const carrier = { idx: 5, team: 'home' as const, role: 'MF' as const, nx: 0.50, ny: 0.50, name: 'Modric' };
  const blockedMate = { idx: 9, team: 'home' as const, role: 'FW' as const, nx: 0.68, ny: 0.50, name: 'Mbappe' };
  const openMate = { idx: 8, team: 'home' as const, role: 'FW' as const, nx: 0.66, ny: 0.30, name: 'Rodrygo' };
  const oppOnLine = { idx: 14, team: 'away' as const, role: 'DF' as const, nx: 0.59, ny: 0.50, name: 'Bek' };

  const choiceOpen = chooseSmartPass({
    carrier,
    teammates: [blockedMate, openMate],
    opponents: [oppOnLine],
    system: 'Segitiga',
    rng: () => 0.5,
  });
  assert.ok(choiceOpen);
  assert.equal(choiceOpen.receiverIdx, openMate.idx);

  const forcedBlocked = chooseSmartPass({
    carrier,
    teammates: [blockedMate],
    opponents: [oppOnLine],
    system: 'Segitiga',
    rng: () => 0.1,
  });
  assert.ok(forcedBlocked);
  assert.equal(forcedBlocked.interceptedByIdx, oppOnLine.idx);
});

test('checkShotBlock catches defender directly in front of shot path', () => {
  const blocker = { idx: 15, team: 'away' as const, role: 'DF' as const, nx: 0.88, ny: 0.50, name: 'Rudiger' };
  const farDef = { idx: 16, team: 'away' as const, role: 'DF' as const, nx: 0.88, ny: 0.20, name: 'Fullback' };

  const hit = checkShotBlock(0.78, 0.50, 1.0, 0.50, [blocker, farDef], () => 0.1);
  assert.ok(hit);
  assert.equal(hit.idx, blocker.idx);

  const clear = checkShotBlock(0.78, 0.50, 1.0, 0.50, [farDef], () => 0.1);
  assert.equal(clear, null);
});

test('shouldAttemptBallDelay only triggers for leading teams late in the match', () => {
  assert.equal(
    shouldAttemptBallDelay({ minute: 40, homeGoals: 2, awayGoals: 0, carrierTeam: 'home', ballX: 0.8, ballY: 0.1, rng: () => 0.01 }),
    false
  );
  assert.equal(
    shouldAttemptBallDelay({ minute: 85, homeGoals: 0, awayGoals: 1, carrierTeam: 'home', ballX: 0.8, ballY: 0.1, rng: () => 0.01 }),
    false
  );
  assert.equal(
    shouldAttemptBallDelay({ minute: 85, homeGoals: 1, awayGoals: 0, carrierTeam: 'home', ballX: 0.85, ballY: 0.12, rng: () => 0.05 }),
    true
  );
});

test('shouldTriggerDrama respects max 2 scuffles per match and spikes on hard fouls or delays', () => {
  assert.equal(
    shouldTriggerDrama({ isDerby: true, strictReferee: true, isHardFoul: true, isDelaying: true, dramaCount: 2, rng: () => 0.01 }),
    false
  );
  assert.equal(
    shouldTriggerDrama({ isDerby: true, strictReferee: true, isHardFoul: true, isDelaying: false, dramaCount: 0, rng: () => 0.20 }),
    true
  );
});

test('resolveAutoTacticalSystem picks dynamic systems automatically based on match state', () => {
  assert.equal(
    resolveAutoTacticalSystem({ mentality: 'All-Out Attack', goalDiff: 0, minute: 30, isDerby: false, teamOvr: 80, oppOvr: 80 }),
    'Total Menyerang'
  );
  assert.equal(
    resolveAutoTacticalSystem({ mentality: 'Seimbang', goalDiff: -1, minute: 78, isDerby: false, teamOvr: 82, oppOvr: 82 }),
    'Total Menyerang'
  );
  assert.equal(
    resolveAutoTacticalSystem({ mentality: 'Seimbang', goalDiff: 1, minute: 82, isDerby: false, teamOvr: 82, oppOvr: 82 }),
    'Parkir Bus'
  );
  assert.equal(
    resolveAutoTacticalSystem({ mentality: 'Menyerang', goalDiff: 0, minute: 25, isDerby: true, teamOvr: 86, oppOvr: 84 }),
    'Gegenpressing'
  );
  assert.equal(
    resolveAutoTacticalSystem({ mentality: 'Seimbang', goalDiff: 0, minute: 20, isDerby: false, teamOvr: 88, oppOvr: 74 }),
    'Segitiga'
  );
});

test('computeCornerActorTarget places attackers inside box, rebound edge, and rest defense against counters', () => {
  const inBox = computeCornerActorTarget({ team: 'home', role: 'FW', slotOrder: 0, cornerTeam: 'home', cornerY: 0.04, isTaker: false, takerX: 0.99, takerY: 0.04 });
  const edge = computeCornerActorTarget({ team: 'home', role: 'MF', slotOrder: 5, cornerTeam: 'home', cornerY: 0.04, isTaker: false, takerX: 0.99, takerY: 0.04 });
  const restDef = computeCornerActorTarget({ team: 'home', role: 'DF', slotOrder: 8, cornerTeam: 'home', cornerY: 0.04, isTaker: false, takerX: 0.99, takerY: 0.04 });
  assert.ok(inBox.x >= 0.85, `Expected attacker inside box, got ${inBox.x}`);
  assert.ok(edge.x >= 0.72 && edge.x <= 0.84, `Expected rebound player outside box edge, got ${edge.x}`);
  assert.ok(restDef.x <= 0.54, `Expected anti-counter defender near halfway, got ${restDef.x}`);
});

test('computeFreeKickActorTarget forms a 3-player defensive wall between ball and goal', () => {
  const wallCenter = computeFreeKickActorTarget({ team: 'away', role: 'MF', slotOrder: 1, fkTeam: 'home', spotX: 0.76, spotY: 0.42, isTaker: false });
  assert.ok(wallCenter.x > 0.76 && wallCenter.x < 0.96, `Expected wall between ball and goal, got x=${wallCenter.x}`);
  assert.ok(wallCenter.y > 0.42 && wallCenter.y < 0.52, `Expected wall aligned toward goal center, got y=${wallCenter.y}`);
});

test('computeMatchSimRate slows down 1x speed and increases monotonically for 2x and 4x', () => {
  const r1 = computeMatchSimRate(1);
  const r2 = computeMatchSimRate(2);
  const r4 = computeMatchSimRate(4);
  assert.ok(r1 > 0 && r1 <= 1.25, `Expected calm 1x rate, got ${r1}`);
  assert.ok(r1 < r2 && r2 < r4, `Expected r1 < r2 < r4, got ${r1}, ${r2}, ${r4}`);
});

