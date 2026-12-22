import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canCoachClubWithConfedLicense,
  continentToConfederation,
  getDerbyInfo,
} from '../data/coachingAndRivalries';
import { ManagerProfile, Player } from '../types/game';
import { createNewCareerState } from './calendarAndFixtures';
import { calculateOvrFromAttributes } from './playerProgression';
import {
  acceptOrFinalizeStaffNegotiation,
  adjustStaffWageCap,
  advanceStaffSystemsOnDate,
  fireStaffMember,
  getMaxSpecialistSlots,
  hydrateCareerState,
  processAge18DualNationalities,
  resolveUserDualNationality,
  sponsorStaffLicenseUpgrade,
  submitStaffNegotiation,
  updateLeagueRuleConfig,
} from './staffAndRules';

const MOCK_MANAGER: ManagerProfile = {
  name: 'Coach Pratama',
  nationality: 'Indonesia',
  age: 36,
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
  reputation: 74,
};

test('calculateOvrFromAttributes computes true 6-stat weighted OVR for Outfield and GK', () => {
  const basePlayer: Player = {
    id: 'ovr-fw',
    name: 'Penyerang Uji',
    pos: 'FW',
    role: 'ST',
    age: 23,
    birthDateISO: '2003-01-15',
    nationality: 'Indonesia',
    heightCm: 180,
    weightKg: 75,
    foot: 'Kanan',
    leftFoot: 3,
    rightFoot: 5,
    ovr: 70,
    potential: 86,
    marketValueEurM: 12,
    marketValueHistory: [],
    wageEurK: 30,
    contractUntil: 2029,
    fitness: 95,
    morale: 85,
    chemistry: 80,
    goals: 0,
    assists: 0,
    appearances: 0,
    minutesPlayed: 0,
    chancesCreated: 0,
    avgRating: 7.0,
    injuryMatchesLeft: 0,
    injuryHistory: [],
    attributes: {
      pac: 88,
      sho: 86,
      pas: 75,
      dri: 84,
      def: 40,
      phy: 76,
      attack: 86,
      dribbling: 84,
      speed: 88,
      gkReflex: 10,
      defending: 40,
      strength: 76,
      teamwork: 75,
    },
    clubId: 'c1',
  };
  const fwOvr = calculateOvrFromAttributes(basePlayer);
  // 86*0.32 + 88*0.24 + 84*0.24 + 75*0.10 + 76*0.08 + 40*0.02 = 83.18 -> 83
  assert.equal(fwOvr, 83);

  const gk: Player = {
    ...basePlayer,
    id: 'ovr-gk',
    pos: 'GK',
    role: 'GK',
    attributes: {
      pac: 55,
      sho: 42,
      pas: 72,
      dri: 50,
      def: 60,
      phy: 78,
      div: 86,
      han: 84,
      kic: 78,
      ref: 89,
      spd: 58,
      pos: 85,
      attack: 42,
      dribbling: 50,
      speed: 55,
      gkReflex: 89,
      defending: 60,
      strength: 78,
      teamwork: 72,
    },
  };
  const gkOvr = calculateOvrFromAttributes(gk);
  // 86*0.21 + 84*0.20 + 78*0.12 + 89*0.23 + 58*0.06 + 85*0.18 = 83.47 -> 83
  assert.equal(gkOvr, 83);
});

test('confederation mapping & license equivalency rules handle Europe, Asia, and Americas accurately', () => {
  assert.equal(continentToConfederation('EROPA', 'england'), 'UEFA');
  assert.equal(continentToConfederation('ASIA', 'indonesia'), 'AFC');
  assert.equal(continentToConfederation('AMERIKA', 'mls'), 'CONCACAF');
  assert.equal(continentToConfederation('AMERIKA', 'brazil'), 'CONMEBOL');

  const career = createNewCareerState(MOCK_MANAGER, 'spain', 0, 'real-madrid', 'EUR');
  const realMadrid = career.leagues.spain.divisions[0].clubs.find((c) => c.id === 'real-madrid')!;
  const mlsClub = career.leagues.mls.divisions[0].clubs[0];

  // AFC Pro accepted globally including Real Madrid
  const proCheck = canCoachClubWithConfedLicense('AFC', 'AFC Pro', 'PRO', realMadrid, 'UEFA');
  assert.equal(proCheck.allowed, true);

  // CONCACAF A Youth blocked from cross-region top-division clubs
  const youthCheck = canCoachClubWithConfedLicense('CONCACAF', 'CONCACAF A Youth', 'A', mlsClub, 'UEFA');
  assert.equal(youthCheck.allowed, false);

  // UEFA C blocked from Real Madrid
  const cCheck = canCoachClubWithConfedLicense('UEFA', 'UEFA C', 'C', realMadrid, 'UEFA');
  assert.equal(cCheck.allowed, false);
});

test('staff market deadlines, wage cap, cooldowns, firing severance, and facility slot limits work accurately', () => {
  assert.equal(getMaxSpecialistSlots(1), 2);
  assert.equal(getMaxSpecialistSlots(2), 3);
  assert.equal(getMaxSpecialistSlots(3), 5);
  assert.equal(getMaxSpecialistSlots(4), 6);
  assert.equal(getMaxSpecialistSlots(5), 8);

  let career = hydrateCareerState(
    createNewCareerState(MOCK_MANAGER, 'england', 0, 'arsenal', 'EUR')
  );
  // Raise wage cap cleanly so negotiation test can target a candidate without wage-cap block
  const capRes = adjustStaffWageCap(career, 260);
  career = capRes.career;

  const freeGymCoach = (career.staffMarket || []).find(
    (s) => !s.currentClubName && s.role === 'GYM'
  );
  assert.ok(freeGymCoach, 'Expected an available free-agent Gym coach in staffMarket');

  // 0. Single-role enforcement: hiring a duplicate FITNESS coach when Arsenal already has one is blocked
  const existingFitness = (career.coachingStaff || []).find((m) => m.role === 'FITNESS');
  if (existingFitness) {
    const dupCandidate = (career.staffMarket || []).find((s) => s.role === 'FITNESS');
    if (dupCandidate) {
      const dupRes = submitStaffNegotiation(career, dupCandidate.id, dupCandidate.weeklyWageEurK, 2);
      assert.equal(dupRes.ok, false);
      assert.match(dupRes.message, /sudah diisi/i);
    }
  }

  // 1. Submit proposal -> creates PENDING offer with exact 2-day expiry
  const subRes = submitStaffNegotiation(career, freeGymCoach.id, freeGymCoach.weeklyWageEurK, 3, {
    performanceTarget: 'Tingkatkan kebugaran fisik',
    targetDifficulty: 'SEDANG',
    freeFireIfTargetMissed: true,
    pitchScore: 10,
  });
  assert.equal(subRes.ok, true);
  const offer = subRes.career.staffNegotiations![0];
  assert.equal(offer.status, 'PENDING');
  const submittedMs = Date.parse(`${offer.submittedDateISO}T00:00:00Z`);
  const expiresMs = Date.parse(`${offer.expiresDateISO}T00:00:00Z`);
  assert.equal(Math.round((expiresMs - submittedMs) / 86400000), 2, 'Staff decision must take 2 days');

  // 2. Lowball offer rejection triggers 14-day cooldown
  const lowOffer = { ...offer, id: 'neg-low', offeredWeeklyWageEurK: 2 };
  const rejectedRes = acceptOrFinalizeStaffNegotiation(
    { ...subRes.career, staffNegotiations: [lowOffer] },
    'neg-low'
  );
  assert.equal(rejectedRes.ok, false);
  const marketTarget = rejectedRes.career.staffMarket!.find((s) => s.id === freeGymCoach.id)!;
  assert.ok(marketTarget.negotiationCooldownUntilISO, 'Rejection must assign 14-day cooldown');

  // 3. Auto-resolution after 2 days hires the coach and activates GYM bonus
  const autoResolved = advanceStaffSystemsOnDate({
    ...subRes.career,
    currentDateISO: offer.expiresDateISO,
  });
  assert.equal(autoResolved.staffNegotiations![0].status, 'ACCEPTED');
  assert.ok(autoResolved.coachingStaff!.some((m) => m.id === freeGymCoach.id));

  // 4. Fire with missed-target free-dismissal clause -> €0 penalty + recorded reason
  const fireFree = fireStaffMember(autoResolved, freeGymCoach.id, 'Target gym gagal', true);
  assert.equal(fireFree.ok, true);
  assert.equal(fireFree.severanceEurM, 0);
  assert.equal(fireFree.waivedByClause, true);
  assert.equal(fireFree.reason, 'Target gym gagal');
  assert.equal(
    fireFree.career.coachingStaff!.some((m) => m.id === freeGymCoach.id),
    false
  );

  // 5. Sponsor staff license upgrade + advance date completion (+3 ability)
  const upgradable = (fireFree.career.coachingStaff || []).find((m) => m.baseLicense !== 'PRO');
  if (upgradable) {
    const startAbility = upgradable.ability;
    const sponsRes = sponsorStaffLicenseUpgrade(fireFree.career, upgradable.id);
    assert.equal(sponsRes.ok, true);
    const updatedMember = sponsRes.career.coachingStaff!.find((m) => m.id === upgradable.id)!;
    assert.ok(updatedMember.licenseUpgradeFinishISO);
    const graduated = advanceStaffSystemsOnDate({
      ...sponsRes.career,
      currentDateISO: updatedMember.licenseUpgradeFinishISO!,
    });
    const postGrad = graduated.coachingStaff!.find((m) => m.id === upgradable.id)!;
    assert.equal(postGrad.ability, Math.min(99, startAbility + 3));
    assert.equal(postGrad.upgradingToLicense, undefined);
  }
});

test('hydrateCareerState upgrades legacy v4 saves and updateLeagueRuleConfig clamps per-league rules', () => {
  const fresh = createNewCareerState(MOCK_MANAGER, 'indonesia', 0, 'persib-bandung', 'IDR');
  const strippedLegacy = { ...fresh } as Record<string, unknown>;
  delete strippedLegacy.coachingStaff;
  delete strippedLegacy.staffMarket;
  delete strippedLegacy.clubPolicy;
  delete strippedLegacy.staffWageCapEurK;

  const hydrated = hydrateCareerState(strippedLegacy as unknown as typeof fresh);
  assert.ok(Array.isArray(hydrated.coachingStaff) && hydrated.coachingStaff.length >= 1);
  assert.ok(Array.isArray(hydrated.staffMarket) && hydrated.staffMarket.length >= 10);
  assert.ok(hydrated.leagues.indonesia.ruleConfig);
  assert.equal(hydrated.leagues.indonesia.ruleConfig?.confederation, 'AFC');

  const ruled = updateLeagueRuleConfig(hydrated, 'indonesia', {
    foreignPlayerLimit: 6,
    maxSubsPerMatch: 7,
    salaryCapMode: 'SCR_PCT',
    salaryCapValue: 75,
  });
  assert.equal(ruled.career.leagues.indonesia.ruleConfig?.foreignPlayerLimit, 6);
  assert.equal(ruled.career.leagues.indonesia.ruleConfig?.maxSubsPerMatch, 7);
});

test('age-18 dual nationality lock & derby rivalry lookup work properly', () => {
  const career = hydrateCareerState(
    createNewCareerState(MOCK_MANAGER, 'indonesia', 0, 'persib-bandung', 'IDR')
  );
  const youth = (career.academyPlayers || [])[0];
  assert.ok(youth, 'Should initialize youth academy players');

  // Force youth to age 18 with dual nationality -> queued in pendingDualNationalityIds
  const agedCareer = processAge18DualNationalities({
    ...career,
    academyPlayers: [
      {
        ...youth,
        age: 18,
        nationality: 'Indonesia',
        secondaryNationality: 'Belanda',
        nationalityLocked: false,
      },
      ...(career.academyPlayers || []).slice(1),
    ],
  });
  assert.ok((agedCareer.pendingDualNationalityIds || []).includes(youth.id));

  const locked = resolveUserDualNationality(agedCareer, youth.id, 'Indonesia');
  assert.equal((locked.pendingDualNationalityIds || []).includes(youth.id), false);
  const resolvedPlayer = locked.academyPlayers!.find((p) => p.id === youth.id)!;
  assert.equal(resolvedPlayer.nationality, 'Indonesia');
  assert.equal(resolvedPlayer.secondaryNationality, undefined);
  assert.equal(resolvedPlayer.nationalityLocked, true);

  // Derby check
  const elClasicoId = getDerbyInfo('Persib Bandung', 'Persija Jakarta');
  assert.equal(elClasicoId.isDerby, true);
  assert.equal(elClasicoId.rivalryName, 'El Clasico Indonesia');

  const nonDerby = getDerbyInfo('Real Madrid', 'Persib Bandung');
  assert.equal(nonDerby.isDerby, false);
});
