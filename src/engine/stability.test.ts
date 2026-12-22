import assert from 'node:assert/strict';
import test from 'node:test';
import { ManagerProfile } from '../types/game';
import { formatDateID } from '../utils/format';
import {
  addDaysISO,
  allocateClubBudget,
  createNewCareerState,
  renewPlayerContract,
  updatePlayerShirtNumber,
} from './calendarAndFixtures';
import {
  adjustStaffWageCap,
  hydrateCareerState,
  resolveUserClubContext,
  updateLeagueRuleConfig,
} from './staffAndRules';

const TEST_MANAGER: ManagerProfile = {
  name: 'Coach Uji',
  nationality: 'Indonesia',
  age: 37,
  philosophy: 'Gegenpressing',
  preferredFormation: '4-3-3',
  coachingLicense: 'PRO',
  confederation: 'AFC',
  licenseSubTier: 'AFC Pro',
  appearance: {
    skinTone: '#e2a67d',
    hairStyle: 'short',
    hairColor: '#1e293b',
    suitColor: '#10b981',
    outfitStyle: 'suit',
    accessory: 'whistle',
    glasses: false,
    beard: true,
  },
  wins: 0,
  draws: 0,
  losses: 0,
  trophies: 0,
  reputation: 75,
};

test('hydrateCareerState and resolveUserClubContext recover invalid club references and lineups', () => {
  const base = createNewCareerState(TEST_MANAGER, 'spain', 0, 'real-madrid', 'EUR');
  const corrupted = {
    ...base,
    userLeagueKey: 'invalid-league-key',
    userDivIndex: 99,
    userClubId: 'missing-club-id',
    starterIds: [],
    benchIds: ['nonexistent-player-id'],
    currentDateISO: 'invalid-date',
    manager: undefined as unknown as ManagerProfile,
  };

  const healed = hydrateCareerState(corrupted);
  const ctx = resolveUserClubContext(healed);

  assert.ok(ctx.league, 'Fallback league must resolve');
  assert.ok(ctx.div, 'Fallback division must resolve');
  assert.ok(ctx.club, 'Fallback club must resolve');
  assert.equal(healed.userLeagueKey, ctx.league.key);
  assert.equal(healed.userClubId, ctx.club.id);
  assert.equal(healed.starterIds.length, 11);
  assert.ok(healed.manager?.name, 'Manager profile must be restored');
  assert.match(healed.currentDateISO, /^\d{4}-\d{2}-\d{2}$/);
});

test('numeric engine mutations reject NaN without corrupting state', () => {
  const career = createNewCareerState(TEST_MANAGER, 'spain', 0, 'real-madrid', 'EUR');
  const ctx = resolveUserClubContext(career);
  assert.ok(ctx.club);
  const firstPlayer = ctx.squad[0];
  assert.ok(firstPlayer);

  const afterBadShirt = updatePlayerShirtNumber(career, firstPlayer.id, Number.NaN, 'CLUB');
  const updatedPlayerAfterShirt = afterBadShirt.career.squads[ctx.club.id].find(
    (p) => p.id === firstPlayer.id
  )!;
  assert.ok(Number.isFinite(updatedPlayerAfterShirt.shirtNumber));

  const afterBadRenew = renewPlayerContract(
    career,
    firstPlayer.id,
    Number.NaN,
    Number.NaN
  );
  const updatedPlayerAfterRenew = afterBadRenew.squads[ctx.club.id].find(
    (p) => p.id === firstPlayer.id
  )!;
  assert.ok(Number.isFinite(updatedPlayerAfterRenew.wageEurK));
  assert.ok(Number.isFinite(updatedPlayerAfterRenew.contractUntil));

  const badAlloc = allocateClubBudget(career, Number.NaN);
  assert.equal(badAlloc.ok, false);
  const postAllocClub = resolveUserClubContext(badAlloc.career).club!;
  assert.ok(Number.isFinite(postAllocClub.transferBudgetEurM));

  const badCap = adjustStaffWageCap(career, Number.NaN);
  assert.ok(Number.isFinite(badCap.career.staffWageCapEurK));

  const badRule = updateLeagueRuleConfig(career, 'spain', {
    foreignPlayerLimit: Number.NaN,
    homegrownMin: Number.NaN,
    maxSubsPerMatch: Number.NaN,
    maxSubWindows: Number.NaN,
    salaryCapValue: Number.NaN,
  });
  const spainRule = badRule.career.leagues.spain.ruleConfig!;
  assert.ok(Number.isFinite(spainRule.foreignPlayerLimit));
  assert.ok(Number.isFinite(spainRule.homegrownMin));
  assert.ok(Number.isFinite(spainRule.maxSubsPerMatch));
  assert.ok(Number.isFinite(spainRule.maxSubWindows));
  assert.ok(Number.isFinite(spainRule.salaryCapValue));
});

test('formatDateID and addDaysISO safely handle invalid or empty date inputs', () => {
  assert.doesNotThrow(() => formatDateID(''));
  assert.doesNotThrow(() => formatDateID('not-a-date'));
  assert.doesNotThrow(() => formatDateID('99999999-99-99'));
  assert.equal(formatDateID('2026-07-01', false).includes('NaN'), false);

  const next = addDaysISO('invalid', 5);
  assert.match(next, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(addDaysISO('2026-07-01', Number.NaN), '2026-07-01');
});
