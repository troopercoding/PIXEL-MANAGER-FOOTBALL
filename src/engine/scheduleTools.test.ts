import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getOpponentRecentForm,
  getUnifiedClubFixtures,
  isCompetitionDrawRevealed,
  isUserInCompetition,
  reshuffleSchedules,
} from './scheduleTools';
import { createNewCareerState } from './calendarAndFixtures';

function makeSampleCareer() {
  return createNewCareerState(
    {
      name: 'Test Coach',
      nationality: 'Spanyol',
      age: 38,
      philosophy: 'Tiki-Taka',
      preferredFormation: '4-3-3',
      appearance: {
        skinTone: '#e2a67d',
        hairStyle: 'short',
        hairColor: '#111827',
        suitColor: '#0f172a',
        outfitStyle: 'suit',
        accessory: 'none',
        glasses: false,
        beard: false,
      },
      wins: 0,
      draws: 0,
      losses: 0,
      trophies: 0,
      reputation: 85,
    },
    'spain',
    0,
    'spain-d0-c0',
    'EUR'
  );
}

test('getUnifiedClubFixtures merges domestic league, cup, and continental fixtures for Real Madrid', () => {
  const career = makeSampleCareer();
  const realId = career.leagues.spain.divisions[0].clubs.find((c) => c.name === 'Real Madrid')!.id;
  career.userClubId = realId;
  const unified = getUnifiedClubFixtures(career);

  assert.ok(unified.length > 30);
  const sources = new Set(unified.map((f) => f.source));
  assert.ok(sources.has('DOMESTIC'));
  assert.ok(sources.has('CONTINENTAL'));
  const compKeys = new Set(unified.map((f) => f.competitionKey));
  assert.ok(compKeys.has('UCL'));
  assert.ok(compKeys.has('DOMESTIC_CUP'));
});

test('getOpponentRecentForm returns max 5 played matches sorted newest first', () => {
  const career = makeSampleCareer();
  const div = career.leagues.spain.divisions[0];
  const realId = div.clubs.find((c) => c.name === 'Real Madrid')!.id;
  let marked = 0;
  for (const fx of div.fixtures) {
    if (fx.homeClubId === realId || fx.awayClubId === realId) {
      fx.played = true;
      fx.homeGoals = 2;
      fx.awayGoals = 1;
      marked++;
      if (marked >= 6) break;
    }
  }
  const form = getOpponentRecentForm(career, 'Real Madrid', false);
  assert.equal(form.length, 5);
  assert.ok(form[0].dateISO >= form[4].dateISO);
});

test('reshuffleSchedules updates unplayed pairings while preserving played results', () => {
  const career = makeSampleCareer();
  const div = career.leagues.spain.divisions[0];
  div.fixtures[0].played = true;
  div.fixtures[0].homeGoals = 3;
  div.fixtures[0].awayGoals = 0;
  const playedId = div.fixtures[0].id;

  const beforeUCL = JSON.stringify(career.competitions.UCL.activePairs);
  const { career: next } = reshuffleSchedules(career, 'ALL', 123456);
  const afterUCL = JSON.stringify(next.competitions.UCL.activePairs);

  const preserved = next.leagues.spain.divisions[0].fixtures.find((f) => f.id === playedId);
  assert.equal(preserved?.played, true);
  assert.equal(preserved?.homeGoals, 3);
  assert.notEqual(beforeUCL, afterUCL);
});

test('buildInitialCompetitions produces varied draws, disjoint UEFA clubs, pots, and H-15 drawDateISO', async () => {
  const { buildInitialCompetitions } = await import('../data/worldLeagues');
  const compsA = buildInitialCompetitions(2026, undefined, 10101);
  const compsB = buildInitialCompetitions(2026, undefined, 20202);

  assert.notEqual(
    JSON.stringify(compsA.UCL.activePairs),
    JSON.stringify(compsB.UCL.activePairs),
    'UCL matchups should vary across different seeds'
  );
  assert.notEqual(
    JSON.stringify(compsA.LIBERTADORES.table?.map((r) => `${r.groupName}:${r.teamName}`)),
    JSON.stringify(compsB.LIBERTADORES.table?.map((r) => `${r.groupName}:${r.teamName}`)),
    'Libertadores group draw should vary across different seeds'
  );
  assert.notEqual(
    JSON.stringify(compsA.WC.table?.map((r) => `${r.groupName}:${r.teamName}`)),
    JSON.stringify(compsB.WC.table?.map((r) => `${r.groupName}:${r.teamName}`)),
    'World Cup group draw should vary across different seeds'
  );

  // Strictly disjoint clubs across UCL, UEL, UECL
  const uclSet = new Set(compsA.UCL.table!.map((r) => r.teamName));
  const uelSet = new Set(compsA.UEL.table!.map((r) => r.teamName));
  const ueclSet = new Set(compsA.UECL.table!.map((r) => r.teamName));
  for (const name of uclSet) {
    assert.equal(uelSet.has(name), false, `${name} must not be in both UCL and UEL`);
    assert.equal(ueclSet.has(name), false, `${name} must not be in both UCL and UECL`);
  }
  for (const name of uelSet) {
    assert.equal(ueclSet.has(name), false, `${name} must not be in both UEL and UECL`);
  }

  // Every competition has pots and drawDateISO exactly 15 days before first scheduled date
  for (const [key, comp] of Object.entries(compsA)) {
    assert.ok(comp.pots && comp.pots.length >= 2, `${key} should have pots defined`);
    assert.ok(comp.drawDateISO && comp.scheduledDates?.[0], `${key} should have drawDateISO and scheduledDates[0]`);
    const drawMs = Date.parse(`${comp.drawDateISO}T00:00:00Z`);
    const kickMs = Date.parse(`${comp.scheduledDates![0]}T00:00:00Z`);
    const diffDays = Math.round((kickMs - drawMs) / 86_400_000);
    assert.equal(diffDays, 15, `${key} drawDateISO should be exactly 15 days before kick-off`);
  }
});

test('advanceCalendarDay triggers 15-day draw announcement, Oct 27 Ballon dOr, and Dec 15 FIFA Best', async () => {
  const { advanceCalendarDay } = await import('./calendarAndFixtures');
  const career = makeSampleCareer();
  career.careerStatus = 'UNEMPLOYED'; // allow synthetic date jumps without pending fixture lock
  const uclDraw = career.competitions.UCL.drawDateISO!;
  const dayBeforeDraw = new Date(Date.parse(`${uclDraw}T00:00:00Z`) - 86_400_000)
    .toISOString()
    .slice(0, 10);

  career.currentDateISO = dayBeforeDraw;
  const afterDraw = advanceCalendarDay(career).career;
  assert.ok(
    (afterDraw.announcedDraws || []).includes(`UCL-${career.competitions.UCL.cycleYear}`),
    'UCL draw should be announced exactly 15 days prior'
  );

  // Ballon d'Or Oct 27
  const bdCareer = { ...career, currentDateISO: '2026-10-26' };
  const afterBd = advanceCalendarDay(bdCareer).career;
  assert.ok(
    (afterBd.announcedAwards?.ballonDorYears || []).includes(2026),
    'Ballon dOr ceremony should trigger on Oct 27'
  );

  // FIFA Best + World Best XI Dec 15
  const fbCareer = { ...afterBd, currentDateISO: '2026-12-14' };
  const afterFb = advanceCalendarDay(fbCareer).career;
  assert.ok(
    (afterFb.announcedAwards?.fifaBestYears || []).includes(2026),
    'FIFA Best ceremony should trigger on Dec 15'
  );
  assert.ok(
    (afterFb.awardsHistory[0]?.worldBestXI?.length || 0) >= 11,
    'World Best XI should contain 11 players'
  );
});

test('H-15 secrecy masks external opponents before drawDateISO and reveals after', () => {
  const career = makeSampleCareer();
  const realId = career.leagues.spain.divisions[0].clubs.find((c) => c.name === 'Real Madrid')!.id;
  career.userClubId = realId;
  const uclDraw = career.competitions.UCL.drawDateISO!;
  const beforeDraw = new Date(Date.parse(`${uclDraw}T00:00:00Z`) - 2 * 86_400_000)
    .toISOString()
    .slice(0, 10);

  career.currentDateISO = beforeDraw;
  assert.equal(isCompetitionDrawRevealed(career, 'UCL', career.competitions.UCL), false);
  const masked = getUnifiedClubFixtures(career).filter((f) => f.competitionKey === 'UCL');
  assert.ok(masked.length > 0, 'Real Madrid should have scheduled UCL slots');
  assert.ok(
    masked.every((f) => f.opponentName === 'Belum Diundi' && f.drawPending === true),
    'All UCL opponents must be hidden as Belum Diundi before H-15 draw date'
  );

  career.currentDateISO = uclDraw;
  assert.equal(isCompetitionDrawRevealed(career, 'UCL', career.competitions.UCL), true);
  const revealed = getUnifiedClubFixtures(career).filter((f) => f.competitionKey === 'UCL');
  assert.ok(
    revealed.every((f) => f.opponentName !== 'Belum Diundi' && !f.drawPending),
    'UCL opponents should be revealed on/after H-15 draw date'
  );
});

test('isUserInCompetition filters draws by user club participation and continent', async () => {
  const { advanceCalendarDay } = await import('./calendarAndFixtures');
  const career = makeSampleCareer();
  const realId = career.leagues.spain.divisions[0].clubs.find((c) => c.name === 'Real Madrid')!.id;
  career.userClubId = realId;

  // European club participating in UCL should NOT trigger ACL/LIBERTADORES/CONCACAF
  assert.equal(isUserInCompetition(career, 'UCL', career.competitions.UCL), true);
  assert.equal(isUserInCompetition(career, 'ACL', career.competitions.ACL), false);
  assert.equal(isUserInCompetition(career, 'LIBERTADORES', career.competitions.LIBERTADORES), false);
  assert.equal(isUserInCompetition(career, 'CONCACAF', career.competitions.CONCACAF), false);

  // Advancing across ACL draw date for a Spanish club must NOT announce ACL draw
  const aclDraw = career.competitions.ACL.drawDateISO!;
  const dayBeforeAcl = new Date(Date.parse(`${aclDraw}T00:00:00Z`) - 86_400_000)
    .toISOString()
    .slice(0, 10);
  career.careerStatus = 'UNEMPLOYED';
  career.currentDateISO = dayBeforeAcl;
  const afterAclDate = advanceCalendarDay(career).career;
  assert.equal(
    (afterAclDate.announcedDraws || []).includes(`ACL-${career.competitions.ACL.cycleYear}`),
    false,
    'Spanish club must not receive ACL draw announcement'
  );
});

test('applyScheduledCeremoniesForDate and recordUserMatchResult never skip Ballon dOr or FIFA Best after matchday jump', async () => {
  const { recordUserMatchResult, applyScheduledCeremoniesForDate } = await import('./calendarAndFixtures');
  const career = makeSampleCareer();
  const div = career.leagues.spain.divisions[0];
  const targetFx = div.fixtures.find(
    (f) => f.homeClubId === career.userClubId || f.awayClubId === career.userClubId
  )!;
  targetFx.dateISO = '2026-10-26';
  career.currentDateISO = '2026-10-26';

  const afterMatch = recordUserMatchResult(career, targetFx.id, 2, 1, []);
  assert.equal(afterMatch.currentDateISO, '2026-10-27');
  assert.ok(
    (afterMatch.announcedAwards?.ballonDorYears || []).includes(2026),
    'Ballon dOr on Oct 27 must trigger immediately when Oct 26 match advances date to Oct 27'
  );

  // Also test Dec 15 FIFA Best catch-up via applyScheduledCeremoniesForDate
  const decCareer = { ...afterMatch, currentDateISO: '2026-12-15' };
  const afterDec = applyScheduledCeremoniesForDate(decCareer, '2026-12-15', '2026-12-14');
  assert.ok(
    (afterDec.announcedAwards?.fifaBestYears || []).includes(2026),
    'FIFA Best on Dec 15 must trigger when advancing from Dec 14'
  );

  // Also test missed-window catch-up for a user competition draw
  const uclDraw = afterDec.competitions.UCL.drawDateISO!;
  const afterDrawISO = new Date(Date.parse(`${uclDraw}T00:00:00Z`) + 86_400_000)
    .toISOString()
    .slice(0, 10);
  const beforeDrawISO = new Date(Date.parse(`${uclDraw}T00:00:00Z`) - 86_400_000)
    .toISOString()
    .slice(0, 10);
  const caughtDraw = applyScheduledCeremoniesForDate(
    { ...afterDec, announcedDraws: [] },
    afterDrawISO,
    beforeDrawISO
  );
  assert.ok(
    (caughtDraw.announcedDraws || []).includes(`UCL-${afterDec.competitions.UCL.cycleYear}`),
    'Draw missed by a multi-day step must still be triggered via catch-up window'
  );
});
