import test from 'node:test';
import assert from 'node:assert/strict';
import { computePairChemistry, computePlayerChemistryBreakdown } from './chemistry';
import { Player } from '../types/game';

function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: overrides.id || 'p1',
    name: overrides.name || 'Test Player',
    pos: overrides.pos || 'MF',
    role: overrides.role || 'CM',
    age: overrides.age ?? 25,
    birthDateISO: '2001-01-01',
    nationality: overrides.nationality || 'Indonesia',
    heightCm: 178,
    weightKg: 72,
    foot: 'Kanan',
    leftFoot: 3,
    rightFoot: 5,
    ovr: overrides.ovr ?? 78,
    potential: 82,
    marketValueEurM: 5,
    marketValueHistory: [],
    wageEurK: 20,
    contractUntil: 2029,
    fitness: 90,
    morale: overrides.morale ?? 80,
    chemistry: overrides.chemistry ?? 75,
    goals: 2,
    assists: 3,
    appearances: overrides.appearances ?? 10,
    minutesPlayed: overrides.minutesPlayed ?? 850,
    chancesCreated: 12,
    avgRating: 7.2,
    injuryMatchesLeft: 0,
    injuryHistory: [],
    attributes: {
      pac: 76,
      sho: 72,
      pas: 80,
      dri: 78,
      def: 70,
      phy: 72,
      attack: 74,
      dribbling: 78,
      speed: 76,
      gkReflex: 30,
      defending: 70,
      strength: 72,
      teamwork: overrides.attributes?.teamwork ?? 80,
    },
    clubId: 'c1',
    ...overrides,
  };
}

test('computePairChemistry rewards same nationality and shared appearances', () => {
  const a = makePlayer({ id: 'a', nationality: 'Indonesia', appearances: 14, morale: 85 });
  const bSameNat = makePlayer({ id: 'b', nationality: 'Indonesia', appearances: 14, morale: 85 });
  const cDiffNatNew = makePlayer({ id: 'c', nationality: 'Norwegia', appearances: 0, morale: 65 });

  const strong = computePairChemistry(a, bSameNat);
  const weak = computePairChemistry(a, cDiffNatNew);

  assert.equal(strong.strength, 'KUAT');
  assert.ok(strong.score > weak.score + 30);
  assert.ok(strong.reasons.some((r) => r.includes('Senegara')));
});

test('computePlayerChemistryBreakdown penalizes wrong position and rewards natural role', () => {
  const striker = makePlayer({ id: 'st', pos: 'FW', role: 'ST', nationality: 'Spanyol', appearances: 12 });
  const mate = makePlayer({ id: 'm1', pos: 'MF', role: 'CM', nationality: 'Spanyol', appearances: 12 });

  const natural = computePlayerChemistryBreakdown(striker, [striker, mate], {
    slotRoleLabel: 'ST',
    tacticalFamiliarity: 85,
    starterIds: ['st', 'm1'],
  });
  const wrongPos = computePlayerChemistryBreakdown(striker, [striker, mate], {
    slotRoleLabel: 'CB',
    tacticalFamiliarity: 85,
    starterIds: ['st', 'm1'],
  });

  assert.ok(natural.totalPct > wrongPos.totalPct);
  assert.equal(natural.factors.length, 5);
  assert.equal(natural.connections.length, 1);
  assert.equal(natural.connections[0].playerName, 'Test Player');
});
