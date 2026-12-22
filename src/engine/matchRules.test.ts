import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canPerformFifaSub,
  computePassXA,
  getFifaSubAllowance,
  isInsidePenaltyBox,
  resolveFoulDecision,
  shouldTriggerGkEightSecondRule,
} from './matchRules';

test('isInsidePenaltyBox strictly checks 18-yard boundaries for both defending sides', () => {
  // Home defends left box (nx <= 0.16, 0.22 <= ny <= 0.78)
  assert.equal(isInsidePenaltyBox(0.10, 0.50, 'home'), true);
  assert.equal(isInsidePenaltyBox(0.16, 0.22, 'home'), true);
  assert.equal(isInsidePenaltyBox(0.17, 0.50, 'home'), false); // just outside 18-yard line
  assert.equal(isInsidePenaltyBox(0.10, 0.15, 'home'), false); // outside box width (corner area)
  assert.equal(isInsidePenaltyBox(0.90, 0.50, 'home'), false); // opposite end

  // Away defends right box (nx >= 0.84, 0.22 <= ny <= 0.78)
  assert.equal(isInsidePenaltyBox(0.91, 0.45, 'away'), true);
  assert.equal(isInsidePenaltyBox(0.84, 0.78, 'away'), true);
  assert.equal(isInsidePenaltyBox(0.83, 0.50, 'away'), false);
  assert.equal(isInsidePenaltyBox(0.92, 0.85, 'away'), false);
});

test('resolveFoulDecision never awards penalty for midfield or outside-box fouls', () => {
  const res = resolveFoulDecision({
    ballX: 0.5,
    ballY: 0.5,
    offenderX: 0.51,
    offenderY: 0.49,
    offenderName: 'Sergio Ramos',
    victimName: 'Vinicius Jr',
    defendingTeam: 'away',
    isHardFoul: true,
    rng: () => 0.2,
  });

  assert.equal(res.isPenalty, false);
  assert.equal(res.inPenaltyBox, false);
  assert.equal(res.offenderName, 'Sergio Ramos');
  assert.equal(res.victimName, 'Vinicius Jr');
  assert.ok(res.bannerText.includes('Sergio Ramos'));
  assert.ok(res.bannerText.includes('Vinicius Jr'));
  assert.ok(res.foulAction.length > 5);
});

test('resolveFoulDecision strictly awards penalty for fouls inside defending box with detailed actor & reason', () => {
  const res = resolveFoulDecision({
    ballX: 0.90,
    ballY: 0.48,
    offenderX: 0.91,
    offenderY: 0.51,
    offenderName: 'Ruben Dias',
    victimName: 'Bukayo Saka',
    defendingTeam: 'away',
    isHardFoul: false,
    rng: () => 0.0,
  });

  assert.equal(res.inPenaltyBox, true);
  assert.equal(res.isPenalty, true);
  assert.ok(res.bannerText.startsWith('PENALTI!'));
  assert.ok(res.detailText.includes('Ruben Dias'));
  assert.ok(res.detailText.includes('Bukayo Saka'));
  assert.ok(res.detailText.includes(res.foulAction));
});

test('computePassXA generates expected assist for open-play passes and 0 for set-pieces or unassisted shots', () => {
  const xaOpen = computePassXA(0.30, false, true);
  assert.equal(xaOpen, 0.26);
  assert.equal(computePassXA(0.40, true, true), 0);
  assert.equal(computePassXA(0.40, false, false), 0);
});

test('shouldTriggerGkEightSecondRule enforces rare probability and max 1 per match', () => {
  assert.equal(shouldTriggerGkEightSecondRule(0, 0.005), true);
  assert.equal(shouldTriggerGkEightSecondRule(0, 0.05), false);
  assert.equal(shouldTriggerGkEightSecondRule(1, 0.001), false);
});

test('FIFA substitution rules enforce 5 subs / 3 windows, free halftime, batching, extra time, concussion, and red-card block', () => {
  // Red carded player can NEVER be substituted
  const redRes = canPerformFifaSub({
    subsUsed: 0,
    subWindowsUsed: 0,
    concussionSubsUsed: 0,
    isHalftime: false,
    sameWindowBatch: false,
    isSentOff: true,
  });
  assert.equal(redRes.allowed, false);

  // Halftime sub does NOT consume a window
  const htRes = canPerformFifaSub({
    subsUsed: 1,
    subWindowsUsed: 2,
    concussionSubsUsed: 0,
    isHalftime: true,
    sameWindowBatch: false,
  });
  assert.equal(htRes.allowed, true);
  assert.equal(htRes.consumesWindow, false);

  // Multi-sub batching in same minute/pause consumes 0 extra windows
  const batchRes = canPerformFifaSub({
    subsUsed: 2,
    subWindowsUsed: 3,
    concussionSubsUsed: 0,
    isHalftime: false,
    sameWindowBatch: true,
  });
  assert.equal(batchRes.allowed, true);
  assert.equal(batchRes.consumesWindow, false);

  // 4th separate window in normal time is blocked
  const windowFull = canPerformFifaSub({
    subsUsed: 3,
    subWindowsUsed: 3,
    concussionSubsUsed: 0,
    isHalftime: false,
    sameWindowBatch: false,
  });
  assert.equal(windowFull.allowed, false);

  // Extra time in knockout tie grants +1 sub (6) and +1 window (4)
  const etAllowance = getFifaSubAllowance({ baseMaxSubs: 5, isKnockoutTie: true, inExtraTime: true });
  assert.equal(etAllowance.maxNormalSubs, 6);
  assert.equal(etAllowance.maxWindows, 4);
  const etRes = canPerformFifaSub({
    subsUsed: 5,
    subWindowsUsed: 3,
    concussionSubsUsed: 0,
    isHalftime: false,
    sameWindowBatch: false,
    isKnockoutTie: true,
    inExtraTime: true,
  });
  assert.equal(etRes.allowed, true);
  assert.equal(etRes.consumesWindow, true);

  // Concussion sub allowed outside normal quota & windows (max 1)
  const concRes = canPerformFifaSub({
    subsUsed: 5,
    subWindowsUsed: 3,
    concussionSubsUsed: 0,
    isHalftime: false,
    sameWindowBatch: false,
    isConcussionSub: true,
  });
  assert.equal(concRes.allowed, true);
  assert.equal(concRes.consumesConcussionSlot, true);
  assert.equal(concRes.consumesWindow, false);
  const concExhausted = canPerformFifaSub({
    subsUsed: 5,
    subWindowsUsed: 3,
    concussionSubsUsed: 1,
    isHalftime: false,
    sameWindowBatch: false,
    isConcussionSub: true,
  });
  assert.equal(concExhausted.allowed, false);
});

