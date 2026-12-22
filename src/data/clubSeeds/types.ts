import type { PositionGroup } from '../../types/game';

export interface RawPlayerSeed {
  pos: PositionGroup;
  role: string;
  name: string;
  age: number;
  birthDateISO?: string;
  nationality: string;
  heightCm: number;
  weightKg: number;
  foot?: 'Kanan' | 'Kiri' | 'Keduanya';
  leftFoot?: number;
  rightFoot?: number;
  ovr: number;
  potential?: number;
  marketValueEurM: number;
}

/**
 * Compact deterministic factory for real-world club seeds.
 * Computes realistic height/weight/birthDate from position & age.
 */
export function s(
  pos: PositionGroup,
  role: string,
  name: string,
  age: number,
  nationality: string,
  ovr: number,
  marketValueEurM: number,
  foot: 'Kanan' | 'Kiri' | 'Keduanya' = 'Kanan',
  potential?: number
): RawPlayerSeed {
  const hash = Array.from(name).reduce((a, c, i) => (a * 31 + c.charCodeAt(0) + i) >>> 0, 11);
  const birthYear = 2026 - age;
  const month = String(1 + (hash % 12)).padStart(2, '0');
  const day = String(1 + (hash % 27)).padStart(2, '0');
  const heightCm =
    pos === 'GK'
      ? 184 + (hash % 12)
      : role === 'CB'
      ? 182 + (hash % 12)
      : 169 + (hash % 17);
  const weightKg = Math.round(heightCm - 107 + (hash % 7));
  return {
    pos,
    role,
    name,
    age,
    birthDateISO: `${birthYear}-${month}-${day}`,
    nationality,
    heightCm,
    weightKg,
    foot,
    ovr,
    potential: potential ?? (age <= 22 ? Math.min(91, ovr + 6) : undefined),
    marketValueEurM,
  };
}
