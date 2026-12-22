import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MANAGER_RESIGNATION_REASONS,
  advanceCalendarDay,
  advanceToNextSeason,
  allocateClubBudget,
  applyDirectTransferToCareer,
  applyMatchToStandings,
  canCoachClubWithLicense,
  computeFfpStatus,
  createNewCareerState,
  dismissSponsorOffer,
  evaluateManagerSacking,
  executePendingManagerSwitch,
  generateDivisionFixtures,
  getActiveSponsorsList,
  getClubCashReserve,
  getNextTransferWindowInfo,
  getNextUserFixture,
  isTransferWindowOpen,
  isUserMatchDayReady,
  negotiateAndAcceptManagerJobOffer,
  processPendingTransfersOnDate,
  processTransferBidsAndContractsOnDate,
  promoteAcademyPlayer,
  promoteAgedOutAcademyPlayers,
  processFacilityConstructionsOnDate,
  recordUserMatchResult,
  renewPlayerContract,
  runGymTrainingSession,
  MIN_SKIP_AUTO_ROTATE_FITNESS,
  schedulePreWindowTransfer,
  selectAvailableLineupForMatch,
  signClubSponsor,
  simulateMatchOutcome,
  submitManagerResignation,
  submitUserTransferBid,
  terminateClubSponsor,
  updateNationalTeamPlayerNumber,
  upgradeClubFacility,
} from './calendarAndFixtures';
import { FREE_AGENT_REASONS } from '../data/realPlayers';
import { hydrateCareerState, sponsorStaffLicenseUpgrade } from './staffAndRules';
import { ManagerProfile } from '../types/game';

const MOCK_MANAGER: ManagerProfile = {
  name: 'Coach Rizky',
  nationality: 'Indonesia',
  age: 34,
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
    beard: true,
  },
  wins: 0,
  draws: 0,
  losses: 0,
  trophies: 0,
  reputation: 65,
};

test('double round-robin generates exact home and away pairs for every club', () => {
  const career = createNewCareerState(MOCK_MANAGER, 'spain', 0, 'real-madrid', 'EUR');
  const laLiga = career.leagues.spain.divisions[0];
  const fixtures = generateDivisionFixtures(laLiga.clubs, 'spain', 0, 2026);

  const n = laLiga.clubs.length;
  assert.equal(fixtures.length, n * (n - 1));

  const pairSet = new Set(fixtures.map((f) => `${f.homeClubId}->${f.awayClubId}`));
  assert.equal(pairSet.size, n * (n - 1));

  const homeCount = fixtures.filter((f) => f.homeClubId === 'real-madrid').length;
  const awayCount = fixtures.filter((f) => f.awayClubId === 'real-madrid').length;
  assert.equal(homeCount, n - 1);
  assert.equal(awayCount, n - 1);
});

test('standings update accurately after match results', () => {
  const career = createNewCareerState(MOCK_MANAGER, 'england', 0, 'arsenal', 'EUR');
  const div = career.leagues.england.divisions[0];
  const updated = applyMatchToStandings(div.standings, 'arsenal', 'chelsea', 3, 1);

  const arsenalRow = updated.find((r) => r.clubId === 'arsenal')!;
  const chelseaRow = updated.find((r) => r.clubId === 'chelsea')!;

  assert.equal(arsenalRow.pts, 3);
  assert.equal(arsenalRow.gf, 3);
  assert.equal(arsenalRow.ga, 1);
  assert.deepEqual(arsenalRow.form, ['W']);

  assert.equal(chelseaRow.pts, 0);
  assert.equal(chelseaRow.lost, 1);
  assert.deepEqual(chelseaRow.form, ['L']);
});

test('matchday lock waits until calendar reaches matchday, then simulates AI fixtures and advances date', () => {
  let career = createNewCareerState(MOCK_MANAGER, 'indonesia', 0, 'persib-bandung', 'IDR');
  assert.equal(career.currentDateISO, '2026-08-01');
  assert.equal(isUserMatchDayReady(career), false, 'Match 2.5D must stay locked on Aug 1');

  let matchFound = null;
  for (let i = 0; i < 25; i++) {
    const step = advanceCalendarDay(career);
    career = step.career;
    if (step.userMatchToday) {
      matchFound = step.userMatchToday;
      break;
    }
  }

  assert.ok(matchFound, 'Should reach first matchday within 25 calendar days from Aug 1');
  assert.equal(isUserMatchDayReady(career), true, 'Match 2.5D should unlock on matchday');
  const nextBefore = getNextUserFixture(career);
  assert.equal(nextBefore?.id, matchFound.id);

  const afterMatch = recordUserMatchResult(career, matchFound.id, 2, 0, [
    { minute: 22, type: 'GOAL', teamSide: 'home', playerName: 'Andrew Jung', detail: 'Gol!' },
  ]);

  assert.ok(afterMatch.currentDateISO > matchFound.dateISO, 'Date must advance after match');
  const nextAfter = getNextUserFixture(afterMatch);
  assert.notEqual(nextAfter?.id, matchFound.id, 'Next fixture should move to Round 2');

  const divStandings = afterMatch.leagues.indonesia.divisions[0].standings;
  const playedTotal = divStandings.reduce((sum, r) => sum + r.played, 0);
  assert.ok(playedTotal >= 2, 'Standings should reflect played fixtures across the division');
});

test('transfer window helpers, loan transfers, pre-window arrivals, contract renewals, and season rollover', () => {
  const career = createNewCareerState(MOCK_MANAGER, 'spain', 0, 'real-madrid', 'EUR');
  const closedInfo = getNextTransferWindowInfo('2026-10-15');
  assert.equal(closedInfo.isCurrentlyOpen, false);
  assert.equal(closedInfo.nextEffectiveDateISO, '2027-01-01');

  const otherSquadEntry = Object.entries(career.squads).find(([cid, sq]) => cid !== 'real-madrid' && sq.length > 0);
  const clubLoanTarget = otherSquadEntry![1][0];
  const freeAgentTarget = career.transferPool.find((p) => p.clubId === 'free-market') || career.transferPool[0];
  const initialCount = career.squads['real-madrid'].length;

  // Immediate loan during open August window for a club-owned player
  const withLoan = applyDirectTransferToCareer(career, clubLoanTarget, 4, 'LOAN', 95, 1);
  assert.equal(withLoan.squads['real-madrid'].length, initialCount + 1);
  const loanedPlayer = withLoan.squads['real-madrid'].find((p) => p.name === clubLoanTarget.name)!;
  assert.equal(loanedPlayer.isLoan, true);

  // Free agent signs permanently at Rp 0 even if fee param passed
  const withFreeAgent = applyDirectTransferToCareer(withLoan, freeAgentTarget, 0, 'PERMANENT', 80, 2);
  const signedFree = withFreeAgent.squads['real-madrid'].find((p) => p.name === freeAgentTarget.name)!;
  assert.equal(signedFree.isLoan, false);

  // Pre-window scheduled transfer arrives when date hits 2027-01-01
  const target2 = withLoan.transferPool[0];
  const scheduled = schedulePreWindowTransfer(withLoan, {
    id: 'pre-1',
    player: target2,
    type: 'PERMANENT',
    feeEurM: 12,
    agreedWageEurK: 100,
    contractYears: 4,
    effectiveDateISO: '2027-01-01',
    windowLabel: 'Bursa Musim Dingin (2027)',
    fromClubName: 'Pasar Transfer',
  });
  assert.equal(scheduled.pendingTransfers.length, 1);
  const beforeJan = processPendingTransfersOnDate({ ...scheduled, currentDateISO: '2026-12-20' });
  assert.equal(beforeJan.pendingTransfers.length, 1);

  const onJan1 = processPendingTransfersOnDate({ ...beforeJan, currentDateISO: '2027-01-01' });
  assert.equal(onJan1.pendingTransfers.length, 0);
  assert.ok(onJan1.squads['real-madrid'].some((p) => p.name === target2.name));

  // Contract renewal
  const star = onJan1.squads['real-madrid'][0];
  const renewed = renewPlayerContract(onJan1, star.id, star.wageEurK + 20, 3);
  const updatedStar = renewed.squads['real-madrid'].find((p) => p.id === star.id)!;
  assert.ok(updatedStar.contractUntil > star.contractUntil);

  // Next season rollover generates awardsHistory & resets fixtures
  const nextSeason = advanceToNextSeason(renewed);
  assert.equal(nextSeason.version, 4);
  assert.ok(nextSeason.tacticalInstructions.familiarity >= 55);
  assert.equal(nextSeason.awardsHistory.length, 1);
  assert.equal(nextSeason.seasonLabel, '2027/2028');
  assert.equal(nextSeason.currentDateISO, '2027-08-01');
  assert.equal(nextSeason.leagues.spain.divisions[0].standings[0].played, 0);
});

test('all clubs across 13 world leagues have 18 valid players, distinct colors, and 1-5 foot ratings', () => {
  const career = createNewCareerState(MOCK_MANAGER, 'england', 0, 'manchester-city', 'EUR');
  const clubIds = Object.keys(career.squads);
  assert.ok(clubIds.length >= 300, `Expected 300+ clubs, got ${clubIds.length}`);

  for (const league of Object.values(career.leagues)) {
    for (const div of league.divisions) {
      for (const club of div.clubs) {
        assert.match(club.primaryColor, /^#[0-9a-fA-F]{6}$/);
        assert.match(club.secondaryColor, /^#[0-9a-fA-F]{6}$/);
        assert.ok(club.kitPattern, `Club ${club.id} should have kitPattern`);
      }
    }
  }

  for (const cid of clubIds) {
    const squad = career.squads[cid];
    assert.equal(squad.length, 18, `Club ${cid} should have 18 players`);
    for (const player of squad) {
      assert.ok(
        player.name && !player.name.includes('undefined'),
        `Invalid player name "${player.name}" in club ${cid}`
      );
      assert.ok(player.ovr >= 50 && player.ovr <= 99);
      assert.match(player.birthDateISO, /^\d{4}-\d{2}-\d{2}$/);
      assert.ok(player.leftFoot >= 1 && player.leftFoot <= 5);
      assert.ok(player.rightFoot >= 1 && player.rightFoot <= 5);
      const roleKeys = (player.preferredRoles || []).map((r) => r.role);
      assert.equal(
        new Set(roleKeys).size,
        roleKeys.length,
        `Duplicate preferredRoles found for ${player.name}: ${roleKeys.join(', ')}`
      );
    }
  }
});

test('academy promotion enforces minimum age 16 and merchandise facility upgrades properly', () => {
  const career = createNewCareerState(MOCK_MANAGER, 'spain', 0, 'real-madrid', 'EUR');
  const template = (career.academyPlayers || [])[0];
  assert.ok(template, 'New career should initialize youth academy prospects');
  const under16Id = 'acad-under-16';
  const age16Id = 'acad-age-16';
  const customCareer = {
    ...career,
    academyPlayers: [
      { ...template, id: under16Id, name: 'Prospek U14', age: 14 },
      { ...template, id: age16Id, name: 'Prospek U16', age: 16 },
    ],
  };

  const blocked = promoteAcademyPlayer(customCareer, under16Id);
  assert.equal(blocked.ok, false, 'Players under age 16 must not be promoted to senior squad');
  assert.equal(
    blocked.career.squads[customCareer.userClubId].length,
    customCareer.squads[customCareer.userClubId].length
  );

  const allowed = promoteAcademyPlayer(customCareer, age16Id);
  assert.equal(allowed.ok, true, 'Players aged 16+ should be eligible for promotion');
  assert.ok(
    allowed.career.squads[customCareer.userClubId].some((p) => p.name === 'Prospek U16'),
    'Promoted player should appear in senior squad'
  );

  const beforeClub = allowed.career.leagues.spain.divisions[0].clubs.find(
    (c) => c.id === allowed.career.userClubId
  )!;
  const startMerch = beforeClub.facilities.merchandiseLevel ?? 2;
  const upgraded = upgradeClubFacility(allowed.career, 'merchandise');
  assert.equal(upgraded.ok, true);
  assert.ok(upgraded.project, 'Upgrade must return a construction project');
  assert.equal(
    (upgraded.career.facilityConstructions || []).some((p) => p.kind === 'merchandise'),
    true,
    'Upgrade must stay in construction queue before endDateISO'
  );
  const midClub = upgraded.career.leagues.spain.divisions[0].clubs.find(
    (c) => c.id === upgraded.career.userClubId
  )!;
  assert.equal(midClub.facilities.merchandiseLevel ?? 2, startMerch, 'Level must not jump instantly');

  const doneCareer = processFacilityConstructionsOnDate({
    ...upgraded.career,
    currentDateISO: upgraded.project!.endDateISO,
  });
  assert.equal(
    (doneCareer.facilityConstructions || []).length,
    0,
    'Completed project should leave construction queue'
  );
  const afterClub = doneCareer.leagues.spain.divisions[0].clubs.find(
    (c) => c.id === doneCareer.userClubId
  )!;
  assert.equal(afterClub.facilities.merchandiseLevel, startMerch + 1);
});

test('outfield players enforce gkReflex === 10 and elite vs lower-tier club OVR gap is realistic', () => {
  const career = createNewCareerState(MOCK_MANAGER, 'england', 0, 'manchester-city', 'EUR');
  for (const sq of Object.values(career.squads)) {
    for (const p of sq) {
      if (p.pos !== 'GK') {
        assert.equal(p.attributes.gkReflex, 10, `Outfielder ${p.name} must have gkReflex === 10`);
      } else {
        assert.ok(p.attributes.gkReflex >= 45, `GK ${p.name} must have high gkReflex`);
      }
    }
  }
  for (const p of career.transferPool) {
    if (p.pos !== 'GK') {
      assert.equal(p.attributes.gkReflex, 10);
    }
  }

  const realMadrid = career.leagues.spain.divisions[0].clubs.find((c) => c.id === 'real-madrid')!;
  const persib = career.leagues.indonesia.divisions[0].clubs.find((c) => c.id === 'persib-bandung')!;
  assert.ok(
    realMadrid.baseOvr - persib.baseOvr >= 14,
    `Expected realistic gap between elite Euro club (${realMadrid.baseOvr}) and Liga 1 club (${persib.baseOvr})`
  );
});

test('managers freely select any club without licensing blocks, while coaching staff licensing and budget allocation work properly', () => {
  const career = hydrateCareerState(
    createNewCareerState(MOCK_MANAGER, 'indonesia', 0, 'persib-bandung', 'EUR')
  );
  const realMadrid = career.leagues.spain.divisions[0].clubs.find((c) => c.id === 'real-madrid')!;
  const tierCClub =
    Object.values(career.leagues)
      .flatMap((l) => l.divisions.flatMap((d) => d.clubs))
      .find((c) => c.baseOvr <= 69)!;

  assert.equal(canCoachClubWithLicense('C', realMadrid).allowed, true);
  assert.equal(canCoachClubWithLicense('C', tierCClub).allowed, true);

  const staffMember = (career.coachingStaff || []).find((m) => m.baseLicense !== 'PRO');
  let working = career;
  if (staffMember) {
    const sponsored = sponsorStaffLicenseUpgrade(working, staffMember.id);
    assert.equal(sponsored.ok, true);
    working = sponsored.career;
    const upgradedStaff = working.coachingStaff!.find((m) => m.id === staffMember.id)!;
    assert.ok(upgradedStaff.upgradingToLicense);
  }

  const clubBefore = working.leagues.indonesia.divisions[0].clubs.find(
    (c) => c.id === 'persib-bandung'
  )!;
  const cashBefore = getClubCashReserve(clubBefore);
  const transferBefore = clubBefore.transferBudgetEurM;

  const alloc = allocateClubBudget(working, 1.0);
  assert.equal(alloc.ok, true);
  const clubAfter = alloc.career.leagues.indonesia.divisions[0].clubs.find(
    (c) => c.id === 'persib-bandung'
  )!;
  assert.equal(getClubCashReserve(clubAfter), Math.round((cashBefore - 1.0) * 100) / 100);
  assert.equal(clubAfter.transferBudgetEurM, Math.round((transferBefore + 1.0) * 100) / 100);
});

test('multi-slot sponsors, national shirt number isolation, gym session, and UEFA FSR/PL SCR compute correctly', () => {
  let career = createNewCareerState(MOCK_MANAGER, 'england', 0, 'arsenal', 'EUR');
  assert.equal(getActiveSponsorsList(career).length, 0, 'All 3 sponsor slots must start empty so manager chooses manually');

  const s1 = signClubSponsor(career, 'sp-spotify-audio'); // UTAMA
  assert.equal(s1.ok, true);

  // Switching UTAMA while locked must fail
  const blocked = signClubSponsor(s1.career, 'sp-emirates-fly');
  assert.equal(blocked.ok, false, 'Should block switching active sponsor while contract is running');

  // Dismissing an unselected offer removes it cleanly
  const firstOfferId = (s1.career.availableSponsors || []).find((o) => o.id !== 'sp-spotify-audio')?.id;
  if (firstOfferId) {
    const dis = dismissSponsorOffer(s1.career, firstOfferId);
    assert.equal(dis.ok, true);
    assert.equal((dis.career.availableSponsors || []).some((o) => o.id === firstOfferId), false);
  }

  // Terminate UTAMA sponsor early and pay penalty
  const term = terminateClubSponsor(s1.career, 'UTAMA');
  assert.equal(term.ok, true);
  assert.ok((term.penaltyEurM || 0) > 0, 'Early termination must charge penalty');

  const reSigned = signClubSponsor(term.career, 'sp-spotify-audio'); // UTAMA
  assert.equal(reSigned.ok, true);
  const s2 = signClubSponsor(reSigned.career, 'sp-adidas-elite'); // PENDUKUNG
  assert.equal(s2.ok, true);
  const s3 = signClubSponsor(s2.career, 'sp-allianz-shield'); // TAMBAHAN
  assert.equal(s3.ok, true);
  career = s3.career;

  const activeList = getActiveSponsorsList(career);
  assert.equal(activeList.length, 3, 'Should support 3 concurrent sponsor slots');

  // National team number update isolates club shirtNumber
  const star = career.squads['arsenal'][1];
  const origClubNum = star.shirtNumber;
  const natRes = updateNationalTeamPlayerNumber(career, star.nationality, star.id, 77);
  assert.equal(natRes.ok, true);
  const updatedStar = natRes.career.squads['arsenal'].find((p) => p.id === star.id)!;
  assert.equal(updatedStar.nationalShirtNumber, 77);
  assert.equal(updatedStar.shirtNumber, origClubNum);

  // Gym training session
  const gymRes = runGymTrainingSession(natRes.career, 'FINISHING_TEMBAKAN');
  assert.equal(gymRes.ok, true);

  // Upgrade facility and verify FSR exemption & PL 85% SCR threshold
  const facRes = upgradeClubFacility(gymRes.career, 'merchandise');
  assert.equal(facRes.ok, true);
  const fsr = computeFfpStatus(facRes.career);
  assert.equal(fsr.ruleStandard, 'PL_SCR_2026');
  assert.equal(fsr.plScrLimitPct, 85);
  assert.equal(fsr.uefaScrLimitPct, 70);
  assert.ok((fsr.exemptedInfraYouthEurM || 0) >= 12);
});

test('strict transfer windows, 2-day transfer bid SLA, and free agent reasons work properly', () => {
  assert.equal(isTransferWindowOpen('2026-07-01').open, true);
  assert.equal(isTransferWindowOpen('2026-08-31').open, true);
  assert.equal(isTransferWindowOpen('2026-09-01').open, false);
  assert.equal(isTransferWindowOpen('2027-01-01').open, true);
  assert.equal(isTransferWindowOpen('2027-02-28').open, true);
  assert.equal(isTransferWindowOpen('2027-03-01').open, false);

  assert.equal(Object.keys(FREE_AGENT_REASONS).length, 6);

  const career = createNewCareerState(MOCK_MANAGER, 'spain', 0, 'real-madrid', 'EUR');
  const freeAgents = career.transferPool.filter((p) => p.clubId === 'free-market');
  assert.ok(freeAgents.length > 0, 'Transfer pool should include free agents');
  for (const fa of freeAgents) {
    assert.ok(fa.freeAgentReason && FREE_AGENT_REASONS[fa.freeAgentReason], `Free agent ${fa.name} must carry a valid freeAgentReason`);
  }

  const target = freeAgents[0];
  const initialSquadLen = career.squads['real-madrid'].length;
  const submitted = submitUserTransferBid(career, {
    player: target,
    type: 'PERMANENT',
    feeEurM: 0,
    agreedWageEurK: target.wageEurK,
    contractYears: 3,
  });
  assert.equal(submitted.ok, true);
  assert.equal(submitted.dueDateISO, '2026-08-03');
  assert.equal(submitted.career.pendingUserBids?.length, 1);

  // Day +1 (Aug 2): still pending
  const day1 = processTransferBidsAndContractsOnDate({
    ...submitted.career,
    currentDateISO: '2026-08-02',
  });
  assert.equal(day1.pendingUserBids?.[0].status, 'PENDING');
  assert.equal(day1.squads['real-madrid'].length, initialSquadLen);

  // Day +2 (Aug 3): finalized and added to user squad
  const day2 = processTransferBidsAndContractsOnDate({
    ...day1,
    currentDateISO: '2026-08-03',
  });
  assert.equal(day2.pendingUserBids?.[0].status, 'ACCEPTED');
  assert.ok(day2.squads['real-madrid'].some((p) => p.name === target.name));
});

test('academy Jan 1 intake generates unique names and age 22+ prospects auto-promote to senior squad', () => {
  const career = createNewCareerState(MOCK_MANAGER, 'england', 0, 'arsenal', 'EUR');
  const engDiv = career.leagues.england.divisions[0];
  const beforeDec31 = {
    ...career,
    currentDateISO: '2026-12-31',
    leagues: {
      ...career.leagues,
      england: {
        ...career.leagues.england,
        divisions: career.leagues.england.divisions.map((d, di) =>
          di === 0
            ? {
                ...d,
                fixtures: d.fixtures.map((f) =>
                  f.dateISO <= '2026-12-31' ? { ...f, played: true, homeGoals: 1, awayGoals: 1 } : f
                ),
              }
            : d
        ),
      },
    },
  };
  assert.ok(engDiv);
  const stepJan1 = advanceCalendarDay(beforeDec31);
  assert.equal(stepJan1.career.currentDateISO, '2027-01-01');
  const acadNames = (stepJan1.career.academyPlayers || []).map((p) => p.name.toLowerCase());
  assert.equal(new Set(acadNames).size, acadNames.length, 'Academy player names must remain unique');
  assert.ok(
    stepJan1.career.news.some((n) => n.id === 'acad-jan-2027-01-01'),
    'Jan 1 intake should post an academy intake news item'
  );

  // Aged 22+ auto-promotion
  const template = stepJan1.career.academyPlayers![0];
  const age22Player = { ...template, id: 'acad-age-22', name: 'Bintang Dua Dua', age: 22 };
  const agedCareer = {
    ...stepJan1.career,
    academyPlayers: [age22Player, ...stepJan1.career.academyPlayers!.slice(1)],
  };
  const promotedCareer = promoteAgedOutAcademyPlayers(agedCareer);
  assert.equal(
    promotedCareer.academyPlayers!.some((p) => p.id === 'acad-age-22'),
    false,
    'Age 22+ academy prospect should be removed from academy list'
  );
  const seniorGrad = promotedCareer.squads['arsenal'].find((p) => p.id === 'acad-age-22');
  assert.ok(seniorGrad, 'Age 22+ prospect must auto-promote to senior squad');
  assert.equal(seniorGrad?.wasAcademyGrad, true);
});

test('manager resignation (5 reasons, June 1 club switch) and sacking job offers work accurately', () => {
  assert.equal(MANAGER_RESIGNATION_REASONS.length, 5);

  const career = hydrateCareerState(
    createNewCareerState(MOCK_MANAGER, 'england', 0, 'arsenal', 'EUR')
  );
  const resignRes = submitManagerResignation(career, MANAGER_RESIGNATION_REASONS[0]);
  assert.equal(resignRes.ok, true);
  assert.equal(resignRes.career.careerStatus, 'RESIGNED_FINISH_SEASON');
  assert.ok((resignRes.career.managerJobOffers || []).length >= 3, 'Must offer at least 3 clubs');

  const offer = resignRes.career.managerJobOffers![0];
  const dealRes = negotiateAndAcceptManagerJobOffer(
    resignRes.career,
    offer.id,
    offer.weeklySalaryEurK
  );
  assert.equal(dealRes.ok, true);
  assert.equal(dealRes.career.pendingClubSwitch?.clubId, offer.clubId);
  assert.equal(dealRes.career.pendingClubSwitch?.effectiveDateISO, '2027-06-01');
  assert.equal(dealRes.career.userClubId, 'arsenal', 'Must stay with current club until June 1');

  const switched = executePendingManagerSwitch({
    ...dealRes.career,
    currentDateISO: '2027-06-01',
  });
  assert.equal(switched.userClubId, offer.clubId, 'Manager must officially move to new club on June 1');
  assert.equal(switched.careerStatus, 'ACTIVE');
  assert.equal(switched.pendingClubSwitch, undefined);

  // Sacking mid-season when confidence drops <= 28 after >= 8 matches
  const div = switched.leagues[switched.userLeagueKey].divisions[switched.userDivIndex];
  const sacked = evaluateManagerSacking({
    ...switched,
    boardConfidence: 20,
    leagues: {
      ...switched.leagues,
      [switched.userLeagueKey]: {
        ...switched.leagues[switched.userLeagueKey],
        divisions: switched.leagues[switched.userLeagueKey].divisions.map((d, di) =>
          di === switched.userDivIndex
            ? {
                ...d,
                standings: d.standings.map((r) =>
                  r.clubId === switched.userClubId ? { ...r, played: 10 } : r
                ),
              }
            : d
        ),
      },
    },
  });
  assert.equal(sacked.careerStatus, 'UNEMPLOYED');
  assert.ok((sacked.managerJobOffers || []).length >= 3, 'Sacked manager must receive >= 3 offers');
  assert.ok(div);
});

test('skip-mode Coach auto-rotation replaces injured, suspended, and low-fitness starters and respects competition scope', () => {
  const career = createNewCareerState(MOCK_MANAGER, 'england', 0, 'arsenal', 'EUR');
  const rawSquad = career.squads['arsenal'].map((p) => ({
    ...p,
    fitness: 95,
    injuryMatchesLeft: 0,
    suspendedMatchesLeft: 0,
    cupSuspendedMatchesLeft: 0,
  }));
  const starters = rawSquad.slice(0, 11);
  const bench = rawSquad.slice(11, 18);

  // All fit: lineup stays identical with zero rotations
  const cleanRes = selectAvailableLineupForMatch(
    rawSquad,
    starters.map((p) => p.id),
    bench.map((p) => p.id),
    false
  );
  assert.equal(cleanRes.rotatedOut.length, 0);
  assert.deepEqual(cleanRes.starterIds, starters.map((p) => p.id));

  // Mark starter 0 injured, starter 1 league-suspended, starter 2 low-fitness, starter 3 cup-suspended
  const mutatedSquad = rawSquad.map((p) => {
    if (p.id === starters[0].id) return { ...p, injuryMatchesLeft: 2 };
    if (p.id === starters[1].id) return { ...p, suspendedMatchesLeft: 1 };
    if (p.id === starters[2].id) return { ...p, fitness: MIN_SKIP_AUTO_ROTATE_FITNESS - 10 };
    if (p.id === starters[3].id) return { ...p, cupSuspendedMatchesLeft: 1 };
    return p;
  });

  // League match: replaces injured (0), league-suspended (1), low-fitness (2); keeps cup-suspended (3)
  const leagueRes = selectAvailableLineupForMatch(
    mutatedSquad,
    starters.map((p) => p.id),
    bench.map((p) => p.id),
    false
  );
  assert.equal(leagueRes.rotatedOut.length, 3);
  assert.equal(leagueRes.starterIds.length, 11);
  assert.equal(new Set(leagueRes.starterIds).size, 11);
  assert.equal(leagueRes.starterIds.includes(starters[0].id), false);
  assert.equal(leagueRes.starterIds.includes(starters[1].id), false);
  assert.equal(leagueRes.starterIds.includes(starters[2].id), false);
  assert.equal(leagueRes.starterIds.includes(starters[3].id), true);

  // Cup match: replaces injured (0), low-fitness (2), cup-suspended (3); keeps league-suspended (1)
  const cupRes = selectAvailableLineupForMatch(
    mutatedSquad,
    starters.map((p) => p.id),
    bench.map((p) => p.id),
    true
  );
  assert.equal(cupRes.rotatedOut.length, 3);
  assert.equal(cupRes.starterIds.includes(starters[1].id), true);
  assert.equal(cupRes.starterIds.includes(starters[3].id), false);

  // simulateMatchOutcome must never credit injured/suspended/low-fitness players as goalscorers
  const unavailableNames = new Set(
    mutatedSquad
      .filter((p) => p.id === starters[0].id || p.id === starters[1].id || p.id === starters[2].id)
      .map((p) => p.name)
  );
  const fixedRng = () => 0.05;
  const sim = simulateMatchOutcome(85, 75, mutatedSquad, rawSquad, fixedRng, false);
  for (const ev of sim.events) {
    if (ev.teamSide === 'home') {
      assert.equal(
        unavailableNames.has(ev.playerName),
        false,
        `Unavailable player ${ev.playerName} should not appear in match events`
      );
    }
  }
});
