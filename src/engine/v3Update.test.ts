import assert from 'node:assert/strict';
import test from 'node:test';
import { ManagerProfile } from '../types/game';
import { resolvePlayerAppearance } from '../utils/playerAppearance';
import {
  deleteOfflineSaveSlot,
  listOfflineSaveSlots,
  loadCareerFromSlot,
  QUICK_CAREER_STORAGE_KEY,
  saveCareerToSlot,
} from '../utils/offlineSaves';
import {
  createNewCareerState,
  demotePlayerToAcademy,
  getClubAverageOvr,
} from './calendarAndFixtures';
import { getEffectiveOvrForSlot, getSlotsForFormation } from './formations';
import {
  getCornerKickSpot,
  getThrowInSpot,
  isInsidePenaltyBox,
  resolveFoulDecision,
} from './matchRules';

const TEST_MANAGER: ManagerProfile = {
  name: 'Coach Nusantara V3',
  nationality: 'Indonesia',
  age: 36,
  philosophy: 'Gegenpressing',
  preferredFormation: '4-3-3',
  appearance: {
    skinTone: '#d49464',
    hairStyle: 'short',
    hairColor: '#111827',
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

test('out-of-position formation placement lowers effective OVR and team average OVR', () => {
  const career = createNewCareerState(TEST_MANAGER, 'england', 0, 'arsenal', 'EUR');
  const squad = career.squads['arsenal'];
  const slots = getSlotsForFormation('4-3-3');
  const gk = squad.find((p) => p.pos === 'GK')!;
  const st = squad.find((p) => p.role === 'ST' || p.pos === 'FW')!;
  const cb = squad.find((p) => p.role === 'CB')!;

  const gkNatural = getEffectiveOvrForSlot(gk, 'GK');
  assert.equal(gkNatural.penalty, 0);
  assert.equal(gkNatural.effectiveOvr, gk.ovr);

  const gkAsStriker = getEffectiveOvrForSlot(gk, 'ST');
  assert.ok(gkAsStriker.penalty >= 30, `GK at ST penalty should be >=30, got ${gkAsStriker.penalty}`);
  assert.ok(gkAsStriker.effectiveOvr <= gk.ovr - 30);

  const cbAsStriker = getEffectiveOvrForSlot(cb, 'ST');
  assert.ok(cbAsStriker.penalty >= 15, `CB at ST penalty should be >=15, got ${cbAsStriker.penalty}`);

  const stAsGk = getEffectiveOvrForSlot(st, 'GK');
  assert.ok(stAsGk.penalty >= 30);

  // Scrambling GK & ST swaps lowers overall squad average OVR in formation
  const normalAvg = getClubAverageOvr(squad, career.starterIds, '4-3-3', slots);
  const scrambledStarters = [...career.starterIds];
  const gkIdx = scrambledStarters.findIndex((id) => id === gk.id);
  const fwIdx = scrambledStarters.length - 1;
  if (gkIdx !== -1 && gkIdx !== fwIdx) {
    [scrambledStarters[gkIdx], scrambledStarters[fwIdx]] = [
      scrambledStarters[fwIdx],
      scrambledStarters[gkIdx],
    ];
  } else {
    scrambledStarters[0] = st.id;
    scrambledStarters[10] = gk.id;
  }
  const scrambledAvg = getClubAverageOvr(squad, scrambledStarters, '4-3-3', slots);
  assert.ok(
    scrambledAvg < normalAvg,
    `Scrambled OVR (${scrambledAvg}) must be strictly lower than aligned OVR (${normalAvg})`
  );
});

test('demotePlayerToAcademy returns <21 non-loan senior players back to academy and blocks >=21', () => {
  const career = createNewCareerState(TEST_MANAGER, 'indonesia', 0, 'persib-bandung', 'IDR');
  const squad = career.squads['persib-bandung'];

  // Inject an age-19 senior player in starter XI to verify replacement + demotion
  const basePlayer = squad[5];
  const youngStar = {
    ...basePlayer,
    id: 'young-senior-19',
    name: 'Zaki Pratama Muda',
    age: 19,
    isLoan: false,
  };
  const olderPlayer = {
    ...squad[6],
    id: 'senior-24',
    name: 'Bima Senior 24',
    age: 24,
    isLoan: false,
  };

  const modifiedCareer = {
    ...career,
    squads: {
      ...career.squads,
      'persib-bandung': [...squad.slice(0, 5), youngStar, olderPlayer, ...squad.slice(7)],
    },
    starterIds: career.starterIds.map((id, i) => (i === 5 ? youngStar.id : id)),
  };

  const blocked = demotePlayerToAcademy(modifiedCareer, olderPlayer.id);
  assert.equal(blocked.ok, false, 'Players aged >= 21 must not be returned to academy');

  const demoted = demotePlayerToAcademy(modifiedCareer, youngStar.id);
  assert.equal(demoted.ok, true, 'Players aged < 21 should be demotable back to academy');
  assert.equal(
    demoted.career.squads['persib-bandung'].some((p) => p.id === youngStar.id),
    false
  );
  const backInAcad = (demoted.career.academyPlayers || []).find((p) => p.id === youngStar.id);
  assert.ok(backInAcad, 'Demoted player must appear in academyPlayers');
  assert.equal(backInAcad?.academyTier, 'U-21');
  assert.equal(
    demoted.career.starterIds.includes(youngStar.id),
    false,
    'Demoted player must be swapped out of active starterIds'
  );
  assert.equal(demoted.career.starterIds.length, 11);
});

test('global squads, free market, and youth academy have zero duplicate names and authentic lower-tier squads', () => {
  const career = createNewCareerState(TEST_MANAGER, 'indonesia', 0, 'persib-bandung', 'IDR');
  const seen = new Set<string>();
  const duplicates: string[] = [];

  for (const [cid, sq] of Object.entries(career.squads)) {
    for (const p of sq) {
      assert.ok(!/\b(?:II|III|IV)\b/.test(p.name), `Found Roman numeral clone suffix on ${p.name} in ${cid}`);
      const key = p.name.trim().toLowerCase();
      if (seen.has(key)) duplicates.push(`${cid}:${p.name}`);
      seen.add(key);
    }
  }
  for (const p of career.transferPool) {
    assert.ok(!/\b(?:II|III|IV)\b/.test(p.name), `Found clone suffix on ${p.name} in transferPool`);
    const key = p.name.trim().toLowerCase();
    if (seen.has(key)) duplicates.push(`pool:${p.name}`);
    seen.add(key);
  }
  for (const p of career.academyPlayers || []) {
    const key = p.name.trim().toLowerCase();
    if (seen.has(key)) duplicates.push(`academy:${p.name}`);
    seen.add(key);
  }

  assert.equal(duplicates.length, 0, `Duplicate names detected: ${duplicates.slice(0, 5).join(', ')}`);

  // Spot check seeded Liga 1 mid/lower clubs & Europe Div 2 authenticity
  const persebaya = career.squads['persebaya-surabaya'] || [];
  assert.ok(
    persebaya.some((p) => p.name === 'Bruno Moreira' || p.name === 'Ernando Ari'),
    'Persebaya Surabaya should carry authentic Liga 1 players'
  );
  const bournemouth = career.squads['bournemouth'] || [];
  assert.ok(
    bournemouth.some((p) => p.name === 'Evanilson' || p.name === 'Antoine Semenyo'),
    'AFC Bournemouth should carry authentic Premier League squad'
  );
});

test('real-world skin tones match heritage & player overrides accurately', () => {
  const sakas = resolvePlayerAppearance('Bukayo Saka', 'Inggris');
  const vini = resolvePlayerAppearance('Vinicius Junior', 'Brasil');
  const haaland = resolvePlayerAppearance('Erling Haaland', 'Norwegia');
  const kubo = resolvePlayerAppearance('Takefusa Kubo', 'Jepang');
  const rizky = resolvePlayerAppearance('Rizky Ridho', 'Indonesia');

  assert.notEqual(sakas.skin, haaland.skin);
  assert.notEqual(vini.skin, haaland.skin);
  assert.equal(haaland.hair, '#dfc370');
  assert.ok(rizky.skin.startsWith('#'));
  assert.ok(kubo.skin.startsWith('#'));
});

test('matchRules throw-ins stay strictly outside touchline, corners sit on corner arc, and penalties stay realistic', () => {
  const topThrow = getThrowInSpot(0.45, true);
  assert.ok(topThrow.ballY < 0 && topThrow.takerY < 0, 'Top throw-in must be strictly outside top sideline');

  const botThrow = getThrowInSpot(0.62, false);
  assert.ok(botThrow.ballY > 1 && botThrow.takerY > 1, 'Bottom throw-in must be strictly outside bottom sideline');

  const cornerHomeTop = getCornerKickSpot('home', true);
  assert.ok(cornerHomeTop.ballX >= 0.99 && cornerHomeTop.ballY <= 0.02);
  assert.equal(isInsidePenaltyBox(cornerHomeTop.ballX, cornerHomeTop.ballY, 'away'), false);

  const cornerAwayBot = getCornerKickSpot('away', false);
  assert.ok(cornerAwayBot.ballX <= 0.01 && cornerAwayBot.ballY >= 0.98);
  assert.equal(isInsidePenaltyBox(cornerAwayBot.ballX, cornerAwayBot.ballY, 'home'), false);

  // Calibrated box foul roll blocks penalty spam when 2+ penalties already awarded
  const capped = resolveFoulDecision({
    ballX: 0.91,
    ballY: 0.5,
    offenderName: 'Bek Lawan',
    victimName: 'Penyerang',
    defendingTeam: 'away',
    isHardFoul: true,
    penaltiesAwardedInMatch: 2,
    allowPenaltyRoll: true,
    rng: () => 0.001,
  });
  assert.equal(capped.isPenalty, false, 'Max penalty safeguard should shift 3rd foul outside box');
});

test('2-slot offline Save, Lanjutkan, and Hapus manage career snapshots independently', () => {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };

  const c1 = createNewCareerState(TEST_MANAGER, 'indonesia', 0, 'persib-bandung', 'IDR');
  const c2 = createNewCareerState(TEST_MANAGER, 'england', 0, 'arsenal', 'EUR');

  const env1 = saveCareerToSlot(c1, 0, mockStorage);
  assert.ok(env1);
  const env2 = saveCareerToSlot(c2, 1, mockStorage);
  assert.ok(env2);

  const slots = listOfflineSaveSlots(mockStorage);
  assert.equal(slots[0]?.meta.clubName, 'Persib Bandung');
  assert.equal(slots[1]?.meta.clubName, 'Arsenal');

  const loaded1 = loadCareerFromSlot(0, mockStorage);
  assert.equal(loaded1?.userClubId, 'persib-bandung');

  const loaded2 = loadCareerFromSlot(1, mockStorage);
  assert.equal(loaded2?.userClubId, 'arsenal');

  // Deleting slot 2 clears slot 2 and matching quick-resume cache while leaving slot 1 intact
  assert.equal(deleteOfflineSaveSlot(1, mockStorage), true);
  const afterDel = listOfflineSaveSlots(mockStorage);
  assert.equal(afterDel[0]?.meta.clubName, 'Persib Bandung');
  assert.equal(afterDel[1], null);
  assert.equal(mockStorage.getItem(QUICK_CAREER_STORAGE_KEY), null);
});
