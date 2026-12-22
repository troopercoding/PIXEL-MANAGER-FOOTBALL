import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyDirectTransferToCareer,
  createNewCareerState,
  recordUserMatchResult,
  updateClubTicketPrices,
} from './calendarAndFixtures';
import {
  computeFinancialOverview,
  extractMatchFinanceReports,
  getFairTicketPrices,
  projectMatchAttendanceAndRevenue,
} from './stadiumEconomics';
import { ManagerProfile } from '../types/game';

const TEST_MANAGER: ManagerProfile = {
  name: 'Coach Budi',
  nationality: 'Indonesia',
  age: 35,
  philosophy: 'Gegenpressing',
  preferredFormation: '4-3-3',
  appearance: {
    skinTone: '#e2a67d',
    hairStyle: 'short',
    hairColor: '#1e293b',
    suitColor: '#10b981',
    outfitStyle: 'suit',
    accessory: 'whistle',
    glasses: false,
    beard: false,
  },
  wins: 0,
  draws: 0,
  losses: 0,
  trophies: 0,
  reputation: 70,
};

test('free agent signing costs Rp 0 / EUR 0 and updates market value for new club', () => {
  const career = createNewCareerState(TEST_MANAGER, 'england', 0, 'arsenal', 'IDR');
  const clubBefore = career.leagues.england.divisions[0].clubs.find((c) => c.id === 'arsenal')!;
  const freeAgent = career.transferPool[0];
  assert.equal(freeAgent.clubId, 'free-market');

  const startingBudget = clubBefore.transferBudgetEurM;
  const startingPoolMarketValue = freeAgent.marketValueEurM;

  const updated = applyDirectTransferToCareer(
    career,
    freeAgent,
    99, // even if nonzero passed, free agent must be coerced to 0
    'PERMANENT',
    freeAgent.wageEurK + 5,
    4
  );

  const clubAfter = updated.leagues.england.divisions[0].clubs.find((c) => c.id === 'arsenal')!;
  assert.equal(clubAfter.transferBudgetEurM, startingBudget);

  const signedPlayer = updated.squads['arsenal'].find((p) => p.name === freeAgent.name)!;
  assert.ok(signedPlayer);
  assert.equal(signedPlayer.clubId, 'arsenal');
  assert.ok(signedPlayer.marketValueEurM > 0);
  assert.ok((signedPlayer.marketValueHistory?.length || 0) >= 1);
  assert.equal(updated.transferHistory[0].feeEurM, 0);
  assert.notEqual(updated.finances[0].amountEurM, -99);
  assert.ok(signedPlayer.marketValueEurM >= Math.min(0.4, startingPoolMarketValue));
});

test('ticket price elasticity rewards winning streaks and punishes absurdly expensive prices', () => {
  const career = createNewCareerState(TEST_MANAGER, 'england', 0, 'arsenal', 'EUR');
  const club = career.leagues.england.divisions[0].clubs.find((c) => c.id === 'arsenal')!;
  const fair = getFairTicketPrices(club);

  const winStreakProj = projectMatchAttendanceAndRevenue({
    club,
    prices: fair,
    form: ['W', 'W', 'W', 'W', 'W'],
    leaguePos: 1,
    totalClubs: 20,
    opponentRep: 85,
    isHomeMatch: true,
  });

  const slumpProj = projectMatchAttendanceAndRevenue({
    club,
    prices: fair,
    form: ['L', 'L', 'L', 'L', 'L'],
    leaguePos: 16,
    totalClubs: 20,
    opponentRep: 72,
    isHomeMatch: true,
  });

  const gougedProj = projectMatchAttendanceAndRevenue({
    club,
    prices: {
      regularEur: fair.regularEur * 3,
      vipEur: fair.vipEur * 3,
      vvipEur: fair.vvipEur * 3,
    },
    form: ['W', 'W', 'W', 'W', 'W'],
    leaguePos: 1,
    totalClubs: 20,
    opponentRep: 85,
    isHomeMatch: true,
  });

  assert.ok(winStreakProj.attendance > slumpProj.attendance);
  assert.ok(winStreakProj.fillRatePct >= 85);
  assert.equal(gougedProj.pricingVerdict, 'TIDAK_MASUK_AKAL');
  assert.ok(gougedProj.attendance < winStreakProj.attendance * 0.45);
});

test('updateClubTicketPrices persists custom prices and recordUserMatchResult logs ticket & merch reports', () => {
  let career = createNewCareerState(TEST_MANAGER, 'england', 0, 'arsenal', 'EUR');
  const priceUpdate = updateClubTicketPrices(career, { regularEur: 28, vipEur: 75, vvipEur: 180 });
  assert.equal(priceUpdate.ok, true);
  career = priceUpdate.career;

  const club = career.leagues.england.divisions[0].clubs.find((c) => c.id === 'arsenal')!;
  assert.deepEqual(club.facilities.ticketPrices, { regularEur: 28, vipEur: 75, vvipEur: 180 });

  const div = career.leagues.england.divisions[0];
  const userHomeFixture = div.fixtures.find((f) => f.homeClubId === 'arsenal' && !f.played)!;
  const afterMatch = recordUserMatchResult(career, userHomeFixture.id, 3, 1, []);

  assert.ok((afterMatch.seasonTicketRevenueEurM || 0) > 0);
  assert.ok((afterMatch.seasonMerchRevenueEurM || 0) > 0);

  const reports = extractMatchFinanceReports(afterMatch);
  assert.equal(reports.length, 1);
  assert.equal(reports[0].isHome, true);
  assert.equal(reports[0].ticketPrices.regularEur, 28);
  assert.ok(reports[0].merchandiseRevenueEurM > 0);
  assert.ok(reports[0].regularSold + reports[0].vipSold + reports[0].vvipSold === reports[0].attendance);

  const overview = computeFinancialOverview(afterMatch.finances);
  assert.ok(overview.totalIncomeEurM > 0);
  assert.ok(overview.monthlySeries.length >= 1);
  assert.ok(overview.categories.some((c) => c.category === 'MERCHANDISE'));
});
