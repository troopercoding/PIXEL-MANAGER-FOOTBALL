import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildInitialNewspaperItems,
  computePositionalOvrMap,
  computeStoppageMinutes,
  createTransferSocialNews,
  evaluateAnnualAwards,
  pickBestLineupForFormation,
  runScheduledAwardCeremony,
} from './awardsAndNewspaper';
import { createNewCareerState } from './calendarAndFixtures';
import { ManagerProfile } from '../types/game';

const MOCK_MANAGER: ManagerProfile = {
  name: 'Coach Surya',
  nationality: 'Indonesia',
  age: 36,
  philosophy: 'Tiki-Taka',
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

test('computeStoppageMinutes scales with fouls, cards, goals, and subs per FIFA rules', () => {
  const calmHalf1 = computeStoppageMinutes(1, 3, 0, 0, 0);
  const intenseHalf1 = computeStoppageMinutes(1, 14, 3, 3, 2);
  assert.equal(calmHalf1, 1);
  assert.ok(intenseHalf1 > calmHalf1 && intenseHalf1 <= 5);

  const calmHalf2 = computeStoppageMinutes(2, 4, 0, 1, 1);
  const intenseHalf2 = computeStoppageMinutes(2, 18, 4, 4, 3);
  assert.ok(calmHalf2 >= 2);
  assert.ok(intenseHalf2 > calmHalf2 && intenseHalf2 <= 7);
});

test('pickBestLineupForFormation chooses 11 unique starters with GK in slot 0 and up to 7 bench players', () => {
  const career = createNewCareerState(MOCK_MANAGER, 'england', 0, 'liverpool', 'EUR');
  const squad = career.squads['liverpool'];
  const picked = pickBestLineupForFormation(squad, '4-2-3-1');

  assert.equal(picked.starterIds.length, 11);
  assert.equal(new Set(picked.starterIds).size, 11);
  assert.ok(picked.benchIds.length >= 6 && picked.benchIds.length <= 7);

  const gkPlayer = squad.find((p) => p.id === picked.starterIds[0]);
  assert.equal(gkPlayer?.pos, 'GK');
});

test('computePositionalOvrMap evaluates positional OVR accurately', () => {
  const career = createNewCareerState(MOCK_MANAGER, 'spain', 0, 'real-madrid', 'EUR');
  const forward = career.squads['real-madrid'].find((p) => p.pos === 'FW')!;
  const map = computePositionalOvrMap(forward);
  assert.equal(map.length, 12);
  const gkNode = map.find((n) => n.role === 'GK');
  assert.ok(gkNode && gkNode.y === 90, 'GK node must be present on positional OVR map');
  const stNode = map.find((n) => n.role === 'ST')!;
  const cbNode = map.find((n) => n.role === 'CB')!;
  assert.ok(stNode.ovr > cbNode.ovr, 'Forward OVR at ST must exceed OVR at CB');
});

test('evaluateAnnualAwards grants Ballon dOr / FIFA Best / Best XI and boosts Market Value & Commercial Value', () => {
  const career = createNewCareerState(MOCK_MANAGER, 'spain', 0, 'real-madrid', 'EUR');
  const topStar = [...career.squads['real-madrid']].sort((a, b) => b.ovr - a.ovr)[0];
  const initialMv = topStar.marketValueEurM;
  const initialComm = topStar.commercialValueEurM || 0;

  // Give star dominant stats so they win Ballon d'Or
  career.squads['real-madrid'] = career.squads['real-madrid'].map((p) =>
    p.id === topStar.id ? { ...p, goals: 42, assists: 16, avgRating: 8.6 } : p
  );

  const res = evaluateAnnualAwards(career);
  assert.equal(res.record.ballonDor.playerId, topStar.id);
  assert.equal(res.record.worldBestXI.length, 11);
  assert.equal(res.record.leagueBestXI.length, 11);

  const updatedStar = res.updatedSquads['real-madrid'].find((p) => p.id === topStar.id)!;
  assert.ok(updatedStar.marketValueEurM > initialMv, 'Award winner Market Value must increase');
  assert.ok(
    (updatedStar.commercialValueEurM || 0) > initialComm,
    'Award winner Commercial Value must increase'
  );
  assert.ok((updatedStar.awards || []).some((a) => a.title === "Ballon d'Or"));
  assert.ok((res.sponsorBonusesEurM['real-madrid'] || 0) > 0);
});

test('THE NEWSPAPER generates Rumor, Gosip, Podcast, Konflik, Ketertarikan and transfer social feeds', () => {
  const career = createNewCareerState(MOCK_MANAGER, 'italy', 0, 'ac-milan', 'EUR');
  const items = buildInitialNewspaperItems(
    MOCK_MANAGER.name,
    'AC Milan',
    'Serie A',
    '2026-08-15',
    'Rafael Leao',
    career.transferPool
  );
  const categories = new Set(items.map((i) => i.category));
  assert.ok(categories.has('RUMOR'));
  assert.ok(categories.has('GOSIP'));
  assert.ok(categories.has('PODCAST'));
  assert.ok(categories.has('KONFLIK'));
  assert.ok(categories.has('KETERTARIKAN'));

  const social = createTransferSocialNews(
    '2026-08-12',
    'Erling Haaland',
    'Manchester City',
    'AC Milan',
    115,
    false
  );
  assert.equal(social.category, 'TRANSFER');
  assert.ok(social.comments && social.comments.length >= 3);
});

test('runScheduledAwardCeremony uses calendar year (2026 on Oct 27) and populates voting counts & shares', () => {
  const career = createNewCareerState(MOCK_MANAGER, 'spain', 0, 'real-madrid', 'EUR');
  const oct27Career = { ...career, currentDateISO: '2026-10-27' };
  const res = runScheduledAwardCeremony(oct27Career, 'BALLON_DOR');
  const rec = res.updatedCareer.awardsHistory[0];

  assert.equal(rec.year, 2026, 'Oct 27 2026 Ballon dOr must be stamped 2026, not 2027');
  assert.ok((rec.ballonDor.voteCount || 0) > 0, 'Winner must have voteCount');
  assert.ok((rec.ballonDor.voteSharePct || 0) > 0, 'Winner must have voteSharePct');
  assert.ok(
    (rec.ballonDorTop3?.[0]?.voteCount || 0) >= (rec.ballonDorTop3?.[1]?.voteCount || 0),
    '#1 votes must be >= #2 votes'
  );
  assert.ok((rec.worldBestXI[0]?.voteCount || 0) > 0, 'Best XI entries must include voteCount');
  assert.ok(
    !res.breakingNews.title.includes('BREAKING NEWS!'),
    'Award news title should be concise without clickbait prefix'
  );
});
