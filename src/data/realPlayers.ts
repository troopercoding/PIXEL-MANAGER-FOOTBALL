import {
  CareerState,
  ClubProfile,
  FreeAgentReason,
  LeagueData,
  MarketValuePoint,
  Player,
  PlayerAttributes,
  PositionGroup,
} from '../types/game';
import { slugifyClubId } from './worldLeagues';
import { AMERICAS_ASIA_CLUB_SEEDS } from './clubSeeds/americasAsiaSeeds';
import { EUROPE_CLUB_SEEDS } from './clubSeeds/europeSeeds';
import { INDONESIA_CLUB_SEEDS } from './clubSeeds/indonesiaSeeds';
import type { RawPlayerSeed } from './clubSeeds/types';

export const FREE_AGENT_REASONS: Record<
  FreeAgentReason,
  { code: FreeAgentReason; label: string; badgeText: string; desc: string }
> = {
  CONTRACT_EXPIRED: {
    code: 'CONTRACT_EXPIRED',
    label: 'Kontrak Habis & Negosiasi Buntu',
    badgeText: 'Kontrak Habis',
    desc: 'Tidak mencapai kesepakatan perpanjangan hingga akhir masa kontrak.',
  },
  HIGH_DEMANDS: {
    code: 'HIGH_DEMANDS',
    label: 'Tuntutan Gaji / Sign-On Tinggi',
    badgeText: 'Gaji Tinggi',
    desc: 'Menolak tawaran lama karena meminta paket upah & bonus sign-on lebih besar.',
  },
  NEW_CHALLENGE: {
    code: 'NEW_CHALLENGE',
    label: 'Ingin Pindah / Cari Tantangan Baru',
    badgeText: 'Tantangan Baru',
    desc: 'Memilih berstatus bebas demi mencari proyek dan liga baru yang lebih menantang.',
  },
  RELEASED_TERMINATED: {
    code: 'RELEASED_TERMINATED',
    label: 'Pemutusan Kontrak / Dilepas Klub',
    badgeText: 'Dilepas Klub',
    desc: 'Kontrak diputus atau tidak diperpanjang oleh klub sebelumnya.',
  },
  AGE_TRANSITION: {
    code: 'AGE_TRANSITION',
    label: 'Faktor Usia & Transisi Karier',
    badgeText: 'Transisi Usia',
    desc: 'Pemain senior atau fase transisi yang mencari menit bermain sesuai kebutuhan.',
  },
  EX_ACADEMY_UNCONTRACTED: {
    code: 'EX_ACADEMY_UNCONTRACTED',
    label: 'Lulusan Akademi Tidak Dikontrak',
    badgeText: 'Eks Akademi 22+',
    desc: 'Mantan pemain akademi berusia 22+ yang tidak mendapat kontrak profesional di klub lamanya.',
  },
};

export type { RawPlayerSeed };

function buildAttributes(
  pos: PositionGroup,
  ovr: number,
  seed: number,
  leftFoot: number,
  rightFoot: number
): PlayerAttributes {
  const jitter = (offset: number) => ((seed + offset * 7) % 7) - 3;
  const clamp = (v: number, min = 40, max = 99) => Math.max(min, Math.min(max, Math.round(v)));
  const weakBonus = Math.min(leftFoot, rightFoot) >= 4 ? 2 : 0;

  if (pos === 'GK') {
    const pac = clamp(ovr - 28 + jitter(1));
    const sho = clamp(ovr - 35 + jitter(2));
    const pas = clamp(ovr - 8 + jitter(3));
    const dri = clamp(ovr - 24 + jitter(4));
    const def = clamp(ovr + 2 + jitter(5));
    const phy = clamp(ovr - 1 + jitter(6));
    const div = clamp(ovr + 2 + jitter(1));
    const han = clamp(ovr + jitter(2));
    const kic = clamp(ovr - 4 + jitter(3) + weakBonus);
    const ref = clamp(ovr + 3 + jitter(4));
    const spd = clamp(ovr - 24 + jitter(5));
    const gkPos = clamp(ovr + 1 + jitter(6));
    return {
      pac,
      sho,
      pas,
      dri,
      def,
      phy,
      div,
      han,
      kic,
      ref,
      spd,
      pos: gkPos,
      attack: clamp(sho + 2),
      dribbling: clamp(dri + 2),
      speed: pac,
      gkReflex: ref,
      defending: clamp(ovr - 18 + jitter(5)),
      strength: clamp(phy + 1),
      teamwork: clamp(ovr - 2 + jitter(4)),
    };
  }
  if (pos === 'DF') {
    const pac = clamp(ovr - 3 + jitter(1));
    const sho = clamp(ovr - 21 + jitter(2));
    const pas = clamp(ovr - 4 + jitter(3) + weakBonus);
    const dri = clamp(ovr - 7 + jitter(4));
    const def = clamp(ovr + 4 + jitter(5));
    const phy = clamp(ovr + 3 + jitter(6));
    return {
      pac,
      sho,
      pas,
      dri,
      def,
      phy,
      attack: clamp(sho + 5),
      dribbling: dri,
      speed: pac,
      gkReflex: 10,
      defending: def,
      strength: phy,
      teamwork: clamp(ovr + 2 + jitter(3)),
    };
  }
  if (pos === 'MF') {
    const pac = clamp(ovr - 2 + jitter(1));
    const sho = clamp(ovr - 4 + jitter(2) + weakBonus);
    const pas = clamp(ovr + 4 + jitter(3));
    const dri = clamp(ovr + 3 + jitter(4));
    const def = clamp(ovr - 8 + jitter(5));
    const phy = clamp(ovr - 4 + jitter(6));
    return {
      pac,
      sho,
      pas,
      dri,
      def,
      phy,
      attack: clamp(sho + 3),
      dribbling: dri,
      speed: pac,
      gkReflex: 10,
      defending: def,
      strength: phy,
      teamwork: clamp(ovr + 3 + jitter(2)),
    };
  }
  const pac = clamp(ovr + 4 + jitter(1));
  const sho = clamp(ovr + 3 + jitter(2) + weakBonus);
  const pas = clamp(ovr - 4 + jitter(3));
  const dri = clamp(ovr + 3 + jitter(4));
  const def = clamp(ovr - 32 + jitter(5));
  const phy = clamp(ovr - 6 + jitter(6));
  return {
    pac,
    sho,
    pas,
    dri,
    def,
    phy,
    attack: clamp(sho + 3),
    dribbling: dri,
    speed: pac,
    gkReflex: 10,
    defending: def,
    strength: phy,
    teamwork: clamp(ovr - 1 + jitter(1)),
  };
}

function buildBirthDateISO(age: number, hash: number): string {
  const birthYear = 2026 - age;
  const month = 1 + (hash % 12);
  const day = 1 + ((hash * 7) % 28);
  return `${birthYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function buildInitialMarketValueHistory(
  currentVal: number,
  age: number,
  ovr: number,
  hash: number
): MarketValuePoint[] {
  const roundVal = (v: number) =>
    v < 1 ? Math.max(0.1, Math.round(v * 20) / 20) : Math.max(0.2, Math.round(v * 10) / 10);

  const isRising = age <= 25;
  const isVeteran = age >= 32;
  const f0 = isRising ? 0.58 : isVeteran ? 1.48 : 0.82;
  const f1 = isRising ? 0.72 : isVeteran ? 1.28 : 0.9;
  const f2 = isRising ? 0.88 : isVeteran ? 1.12 : 0.96;
  const ovrJitter = (hash % 2 === 0 ? 1 : 0);

  return [
    { label: '2024/25', valueEurM: roundVal(currentVal * f0), ovr: Math.max(55, ovr - (isRising ? 3 : -ovrJitter)) },
    { label: '2025/26', valueEurM: roundVal(currentVal * f1), ovr: Math.max(55, ovr - (isRising ? 2 : 0)) },
    { label: 'Jun 26', valueEurM: roundVal(currentVal * f2), ovr: Math.max(55, ovr - (isRising ? 1 : 0)) },
    { label: 'Agu 26', valueEurM: roundVal(currentVal), ovr },
  ];
}

function resolveFootScores(seed: RawPlayerSeed, hash: number): {
  foot: 'Kanan' | 'Kiri' | 'Keduanya';
  leftFoot: number;
  rightFoot: number;
} {
  if (seed.leftFoot && seed.rightFoot) {
    const foot =
      Math.abs(seed.leftFoot - seed.rightFoot) <= 0
        ? 'Keduanya'
        : seed.leftFoot > seed.rightFoot
        ? 'Kiri'
        : 'Kanan';
    return { foot, leftFoot: seed.leftFoot, rightFoot: seed.rightFoot };
  }
  const foot = seed.foot ?? (hash % 4 === 0 ? 'Kiri' : 'Kanan');
  if (foot === 'Keduanya') {
    return { foot: 'Keduanya', leftFoot: 5, rightFoot: 5 };
  }
  if (foot === 'Kiri') {
    return { foot: 'Kiri', leftFoot: 5, rightFoot: 2 + (hash % 3) };
  }
  return { foot: 'Kanan', leftFoot: 2 + (hash % 3), rightFoot: 5 };
}

function buildPlayStylesAndRoles(
  pos: PositionGroup,
  role: string,
  ovr: number,
  hash: number
): {
  skillMoves: number;
  playStyles: string[];
  preferredRoles: { role: string; familiarity: string }[];
} {
  const skillMoves =
    pos === 'GK'
      ? 1
      : ovr >= 87
      ? 4 + (hash % 2)
      : ovr >= 80
      ? 3 + (hash % 2)
      : pos === 'FW' || pos === 'MF'
      ? 3
      : 2;

  const stylePool: Record<PositionGroup, string[]> = {
    GK: ['Reflek Kilat', 'Sapuan Jauh', 'Penyelamat Penalti', 'Distribusi Akurat', 'Komando Kotak'],
    DF: ['Tekel Bersih', 'Duel Udara', 'Intersep Cerdas', 'Blokir Rapat', 'Umpan Jauh'],
    MF: ['Umpan Terobosan', 'Tiki-Taka', 'Mesin Lini Tengah', 'Visi Tajam', 'Tembakan Jarak Jauh', 'Pressing Aktif'],
    FW: ['Finesse Shot', 'Penyelesaian Klinis', 'Kecepatan Kilat', 'Dribel Lincah', 'Power Header', 'Trivela'],
  };

  const pool = stylePool[pos];
  const count = ovr >= 85 ? 4 : ovr >= 78 ? 3 : 2;
  const playStyles: string[] = [];
  for (let i = 0; i < count; i++) {
    const item = pool[(hash + i * 3) % pool.length];
    if (!playStyles.includes(item)) playStyles.push(item);
  }

  const roleFocusMap: Record<string, string> = {
    GK: 'Sweeper Keeper +',
    CB: 'Ball-Playing Defender +',
    LB: 'Attacking Wingback +',
    RB: 'Inverted Fullback +',
    CDM: 'Deep-Lying Playmaker +',
    CM: 'Box-to-Box +',
    CAM: 'Shadow Striker +',
    LM: 'Inside Forward +',
    RM: 'Wide Playmaker +',
    LW: 'Inside Forward +',
    RW: 'Inverted Winger +',
    ST: 'Advanced Forward +',
  };

  const secondaryRole =
    pos === 'MF'
      ? role === 'CDM'
        ? { role: 'CM', familiarity: 'Box-to-Box' }
        : { role: role === 'CAM' ? 'CM' : 'CDM', familiarity: 'Holding +' }
      : pos === 'FW'
      ? { role: role === 'ST' ? 'LW' : 'ST', familiarity: 'False 9 +' }
      : pos === 'DF'
      ? { role: role === 'CB' ? 'CDM' : 'CB', familiarity: 'Stopper +' }
      : null;

  const preferredRoles = [
    { role, familiarity: roleFocusMap[role] || 'Starter Utama +' },
    ...(secondaryRole && secondaryRole.role !== role ? [secondaryRole] : []),
  ];

  return { skillMoves, playStyles, preferredRoles };
}

const REAL_SHIRT_NUMBERS: Record<string, [number, number]> = {
  'Thibaut Courtois': [1, 1],
  'Trent Alexander-Arnold': [12, 8],
  'Eder Militao': [3, 3],
  'Dean Huijsen': [24, 4],
  'Alvaro Carreras': [18, 3],
  'Federico Valverde': [8, 15],
  'Aurelien Tchouameni': [14, 8],
  'Jude Bellingham': [5, 10],
  'Rodrygo Goes': [11, 10],
  'Kylian Mbappe': [9, 10],
  'Vinicius Jr': [7, 7],
  'Andriy Lunin': [13, 23],
  'Eduardo Camavinga': [6, 6],
  'Arda Guler': [15, 8],
  Endrick: [16, 9],
  'Marc-Andre ter Stegen': [1, 1],
  'Jules Kounde': [23, 5],
  'Pau Cubarsi': [2, 5],
  'Ronald Araujo': [4, 4],
  'Alejandro Balde': [3, 3],
  'Pedri Gonzalez': [8, 20],
  'Dani Olmo': [20, 10],
  'Lamine Yamal': [19, 19],
  Raphinha: [11, 11],
  'Robert Lewandowski': [9, 9],
  'Gavi Paez': [6, 9],
  'Frenkie de Jong': [21, 21],
  'Erling Haaland': [9, 9],
  'Phil Foden': [47, 11],
  'Rodri Hernandez': [16, 16],
  'Bukayo Saka': [7, 7],
  'Martin Odegaard': [8, 10],
  'Declan Rice': [41, 4],
  'Mohamed Salah': [11, 10],
  'Virgil van Dijk': [4, 4],
  'Cole Palmer': [20, 20],
  'Bruno Fernandes': [8, 8],
  'Harry Kane': [9, 9],
  'Jamal Musiala': [42, 10],
  'Florian Wirtz': [10, 17],
  'Ousmane Dembele': [10, 11],
  'Lautaro Martinez': [10, 22],
  'Rafael Leao': [10, 17],
  'Cristiano Ronaldo': [7, 7],
  'Lionel Messi': [10, 10],
  'Luis Suarez': [9, 9],
  'Teja Paku Alam': [14, 1],
  'Sandy Walsh': [6, 6],
  'Thom Haye': [19, 19],
  'Marc Klok': [23, 23],
  'Beckham Putra': [7, 7],
  'Ragnar Oratmangoen': [11, 11],
  'Nadeo Argawinata': [1, 1],
  'Rizky Ridho': [5, 5],
  'Jordi Amat': [4, 4],
  'Pratama Arhan': [12, 12],
  'Witan Sulaeman': [8, 8],
  'Marselino Ferdinan': [7, 7],
  'Jay Idzes': [3, 3],
  'Kevin Diks': [2, 2],
  'Calvin Verdonk': [17, 17],
  'Mees Hilgers': [20, 20],
};

function defaultShirtBySlot(pos: PositionGroup, role: string, idx: number): number {
  if (pos === 'GK') return idx === 0 ? 1 : idx === 11 ? 13 : 23;
  const roleMap: Record<string, number[]> = {
    RB: [2, 12, 22],
    CB: [4, 5, 15, 24],
    LB: [3, 17, 27],
    CDM: [6, 16, 18],
    CM: [8, 14, 21, 25],
    CAM: [10, 20, 28],
    RW: [7, 19, 29],
    LW: [11, 26, 30],
    ST: [9, 19, 29],
  };
  const candidates = roleMap[role] || [14, 15, 16, 20, 21, 22];
  return candidates[idx % candidates.length];
}

function buildStrengthsAndWeaknesses(
  pos: PositionGroup,
  attrs: PlayerAttributes,
  age: number,
  leftFoot: number,
  rightFoot: number
): { strengths: string[]; weaknesses: string[] } {
  const strengths: string[] = [];
  const weaknesses: string[] = [];

  if (pos === 'GK') {
    if (attrs.gkReflex >= 80) strengths.push('Reflek Penyelamatan Cepat');
    if (attrs.pas >= 74) strengths.push('Distribusi Bola Akurat');
    if (attrs.strength >= 76) strengths.push('Komando Duel Udara Kotak');
    if (strengths.length === 0) strengths.push('Posisi Kiper Disiplin');
    if (attrs.speed < 58) weaknesses.push('Sweeping di Luar Kotak Lambat');
    if (attrs.pas < 70) weaknesses.push('Umpan Kaki Terbatas');
  } else {
    if (attrs.speed >= 82) strengths.push('Kecepatan Sprint Eksplosif');
    if (attrs.sho >= 80) strengths.push('Penyelesaian Akhir Klinis');
    if (attrs.pas >= 80) strengths.push('Visi & Umpan Terobosan Tajam');
    if (attrs.dribbling >= 82) strengths.push('Kontrol Bola & Dribel Ketat');
    if (attrs.defending >= 80) strengths.push('Intersep & Tekel Bersih');
    if (attrs.strength >= 80) strengths.push('Duel Fisik & Body Balance Kuat');
    if (Math.min(leftFoot, rightFoot) >= 4) strengths.push('Kemampuan Dua Kaki Seimbang');
    if (strengths.length < 2) {
      strengths.push(pos === 'DF' ? 'Konsistensi Lini Belakang' : 'Kerja Tim & Disiplin Taktik');
    }

    if (attrs.defending < 52 && pos !== 'FW') weaknesses.push('Kontribusi Bertahan Terbatas');
    if (attrs.speed < 69) weaknesses.push('Akselerasi Sprint Kalah Cepat');
    if (attrs.strength < 68) weaknesses.push('Rentan dalam Duel Fisik Ketat');
    if (attrs.sho < 64 && pos !== 'DF') weaknesses.push('Akurasi Tembakan Jarak Jauh Kurang');
    if (Math.min(leftFoot, rightFoot) <= 2) weaknesses.push('Kaki Lemah Kurang Efektif');
    if (age >= 33) weaknesses.push('Pemulihan Stamina Lebih Lambat');
  }

  if (weaknesses.length === 0) {
    weaknesses.push(age <= 20 ? 'Pengalaman Laga Besar Masih Berkembang' : 'Emosi Saat Laga Ketat');
  }

  return {
    strengths: strengths.slice(0, 3),
    weaknesses: weaknesses.slice(0, 2),
  };
}

function hydratePlayer(seed: RawPlayerSeed, clubId: string, idx: number): Player {
  const hash = Array.from(seed.name).reduce((acc, c) => acc + c.charCodeAt(0), 0) + idx;
  const pot =
    seed.potential ??
    Math.min(96, seed.age <= 22 ? seed.ovr + 6 : seed.age <= 25 ? seed.ovr + 3 : seed.ovr + 1);
  const wageEurK = Math.max(2, Math.round(seed.marketValueEurM * 2.1 + Math.max(0, seed.ovr - 60) * 1.4));
  const { foot, leftFoot, rightFoot } = resolveFootScores(seed, hash);
  const { skillMoves, playStyles, preferredRoles } = buildPlayStylesAndRoles(
    seed.pos,
    seed.role,
    seed.ovr,
    hash
  );
  const releaseClauseEurM =
    seed.marketValueEurM >= 15
      ? Math.round(seed.marketValueEurM * 1.85 * 10) / 10
      : Math.round(seed.marketValueEurM * 1.6 * 10) / 10;
  const commercialValueEurM = Math.max(
    0.2,
    Math.round(seed.marketValueEurM * (seed.ovr >= 86 ? 0.34 : 0.22) * 10) / 10
  );
  const attrs = buildAttributes(seed.pos, seed.ovr, hash, leftFoot, rightFoot);
  const { strengths, weaknesses } = buildStrengthsAndWeaknesses(
    seed.pos,
    attrs,
    seed.age,
    leftFoot,
    rightFoot
  );
  const realNum = REAL_SHIRT_NUMBERS[seed.name];
  const shirtNumber = realNum ? realNum[0] : defaultShirtBySlot(seed.pos, seed.role, idx);
  const nationalShirtNumber = realNum ? realNum[1] : ((shirtNumber + (hash % 7)) % 26) + 1;
  const clubTrophies =
    seed.ovr >= 84 && seed.age >= 24
      ? [
          {
            title: seed.ovr >= 88 ? 'Juara Liga Domestik' : 'Piala Domestik',
            season: `${2023 + (hash % 2)}/${2024 + (hash % 2)}`,
            clubName: clubId.replace(/-/g, ' ').replace(/\b\w/g, (m) => m.toUpperCase()),
          },
        ]
      : [];

  return {
    id: `${clubId}-${slugifyClubId(seed.name)}-${idx}`,
    name: seed.name,
    pos: seed.pos,
    role: seed.role,
    shirtNumber,
    nationalShirtNumber,
    age: seed.age,
    birthDateISO: seed.birthDateISO || buildBirthDateISO(seed.age, hash),
    nationality: seed.nationality,
    nationalityLocked: seed.age >= 18,
    heightCm: seed.heightCm,
    weightKg: seed.weightKg,
    foot,
    leftFoot,
    rightFoot,
    skillMoves,
    playStyles,
    strengths,
    weaknesses,
    preferredRoles,
    releaseClauseEurM,
    commercialValueEurM,
    awards: [],
    clubTrophies,
    ovr: seed.ovr,
    potential: pot,
    marketValueEurM: seed.marketValueEurM,
    marketValueHistory: buildInitialMarketValueHistory(seed.marketValueEurM, seed.age, seed.ovr, hash),
    wageEurK,
    contractUntil: 2027 + (hash % 4),
    fitness: 94 + (hash % 6),
    morale: 76 + (hash % 18),
    chemistry: 74 + (hash % 18),
    goals: 0,
    assists: 0,
    appearances: 0,
    minutesPlayed: 0,
    chancesCreated: 0,
    avgRating: 0,
    statsExtra: { cleanSheets: 0, saves: 0, tackles: 0, yellowCards: 0, redCards: 0 },
    injuryMatchesLeft: 0,
    injuryHistory: [],
    attributes: attrs,
    clubId,
  };
}

// Reference: https://www.transfermarkt.com/detailsuche/spielerdetail/suche/66502705 (2026/2027)
const REAL_CLUB_SEEDS: Record<string, RawPlayerSeed[]> = {
  'Real Madrid': [
    { pos: 'GK', role: 'GK', name: 'Thibaut Courtois', age: 34, birthDateISO: '1992-05-11', nationality: 'Belgia', heightCm: 200, weightKg: 96, foot: 'Kiri', ovr: 89, marketValueEurM: 25 },
    { pos: 'DF', role: 'RB', name: 'Trent Alexander-Arnold', age: 28, birthDateISO: '1998-10-07', nationality: 'Inggris', heightCm: 180, weightKg: 72, leftFoot: 3, rightFoot: 5, ovr: 87, marketValueEurM: 75 },
    { pos: 'DF', role: 'CB', name: 'Eder Militao', age: 28, birthDateISO: '1998-01-18', nationality: 'Brasil', heightCm: 186, weightKg: 78, ovr: 86, marketValueEurM: 55 },
    { pos: 'DF', role: 'CB', name: 'Dean Huijsen', age: 21, birthDateISO: '2005-04-14', nationality: 'Spanyol', heightCm: 197, weightKg: 87, foot: 'Keduanya', leftFoot: 5, rightFoot: 5, ovr: 84, potential: 91, marketValueEurM: 70 },
    { pos: 'DF', role: 'LB', name: 'Alvaro Carreras', age: 23, birthDateISO: '2003-03-23', nationality: 'Spanyol', heightCm: 186, weightKg: 78, foot: 'Kiri', leftFoot: 5, rightFoot: 3, ovr: 82, potential: 88, marketValueEurM: 50 },
    { pos: 'MF', role: 'CM', name: 'Federico Valverde', age: 28, birthDateISO: '1998-07-22', nationality: 'Uruguay', heightCm: 182, weightKg: 78, leftFoot: 4, rightFoot: 5, ovr: 89, marketValueEurM: 130 },
    { pos: 'MF', role: 'CDM', name: 'Aurelien Tchouameni', age: 26, birthDateISO: '2000-01-27', nationality: 'Prancis', heightCm: 187, weightKg: 81, ovr: 86, marketValueEurM: 95 },
    { pos: 'MF', role: 'CAM', name: 'Jude Bellingham', age: 23, birthDateISO: '2003-06-29', nationality: 'Inggris', heightCm: 186, weightKg: 75, leftFoot: 4, rightFoot: 5, ovr: 92, potential: 95, marketValueEurM: 200 },
    { pos: 'FW', role: 'RW', name: 'Rodrygo Goes', age: 25, birthDateISO: '2001-01-09', nationality: 'Brasil', heightCm: 174, weightKg: 64, ovr: 87, marketValueEurM: 100 },
    { pos: 'FW', role: 'ST', name: 'Kylian Mbappe', age: 27, birthDateISO: '1998-12-20', nationality: 'Prancis', heightCm: 178, weightKg: 75, leftFoot: 4, rightFoot: 5, ovr: 93, marketValueEurM: 200 },
    { pos: 'FW', role: 'LW', name: 'Vinicius Jr', age: 26, birthDateISO: '2000-07-12', nationality: 'Brasil', heightCm: 176, weightKg: 73, leftFoot: 4, rightFoot: 5, ovr: 92, marketValueEurM: 180 },
    { pos: 'GK', role: 'GK', name: 'Andriy Lunin', age: 27, birthDateISO: '1999-02-11', nationality: 'Ukraina', heightCm: 191, weightKg: 80, ovr: 82, marketValueEurM: 25 },
    { pos: 'DF', role: 'CB', name: 'Raul Asencio', age: 23, birthDateISO: '2003-02-13', nationality: 'Spanyol', heightCm: 184, weightKg: 78, ovr: 82, potential: 87, marketValueEurM: 40 },
    { pos: 'DF', role: 'CB', name: 'Antonio Rudiger', age: 33, birthDateISO: '1993-03-03', nationality: 'Jerman', heightCm: 190, weightKg: 85, ovr: 85, marketValueEurM: 20 },
    { pos: 'MF', role: 'CM', name: 'Eduardo Camavinga', age: 23, birthDateISO: '2002-11-10', nationality: 'Prancis', heightCm: 182, weightKg: 68, foot: 'Kiri', ovr: 85, potential: 90, marketValueEurM: 85 },
    { pos: 'MF', role: 'CAM', name: 'Arda Guler', age: 21, birthDateISO: '2005-02-25', nationality: 'Turki', heightCm: 175, weightKg: 69, foot: 'Kiri', leftFoot: 5, rightFoot: 3, ovr: 85, potential: 92, marketValueEurM: 120 },
    { pos: 'FW', role: 'RW', name: 'Yan Diomande', age: 20, birthDateISO: '2006-11-14', nationality: 'Prancis', heightCm: 180, weightKg: 73, ovr: 83, potential: 92, marketValueEurM: 120 },
    { pos: 'FW', role: 'ST', name: 'Endrick', age: 20, birthDateISO: '2006-07-21', nationality: 'Brasil', heightCm: 173, weightKg: 72, foot: 'Kiri', ovr: 81, potential: 91, marketValueEurM: 60 },
  ],
  'FC Barcelona': [
    { pos: 'GK', role: 'GK', name: 'Marc-Andre ter Stegen', age: 34, birthDateISO: '1992-04-30', nationality: 'Jerman', heightCm: 187, weightKg: 85, ovr: 87, marketValueEurM: 18 },
    { pos: 'DF', role: 'RB', name: 'Jules Kounde', age: 27, birthDateISO: '1998-11-12', nationality: 'Prancis', heightCm: 180, weightKg: 75, ovr: 86, marketValueEurM: 60 },
    { pos: 'DF', role: 'CB', name: 'Pau Cubarsi', age: 19, birthDateISO: '2007-01-22', nationality: 'Spanyol', heightCm: 184, weightKg: 75, ovr: 85, potential: 93, marketValueEurM: 100 },
    { pos: 'DF', role: 'CB', name: 'Ronald Araujo', age: 27, birthDateISO: '1999-03-07', nationality: 'Uruguay', heightCm: 188, weightKg: 79, ovr: 86, marketValueEurM: 60 },
    { pos: 'DF', role: 'LB', name: 'Alejandro Balde', age: 23, birthDateISO: '2003-10-18', nationality: 'Spanyol', heightCm: 175, weightKg: 69, foot: 'Kiri', ovr: 84, potential: 89, marketValueEurM: 60 },
    { pos: 'MF', role: 'CM', name: 'Pedri Gonzalez', age: 24, birthDateISO: '2002-11-25', nationality: 'Spanyol', heightCm: 174, weightKg: 60, leftFoot: 4, rightFoot: 5, ovr: 90, potential: 94, marketValueEurM: 150 },
    { pos: 'MF', role: 'CAM', name: 'Fermin Lopez', age: 23, birthDateISO: '2003-05-11', nationality: 'Spanyol', heightCm: 174, weightKg: 70, leftFoot: 4, rightFoot: 5, ovr: 85, potential: 91, marketValueEurM: 120 },
    { pos: 'MF', role: 'CAM', name: 'Dani Olmo', age: 28, birthDateISO: '1998-05-07', nationality: 'Spanyol', heightCm: 179, weightKg: 72, leftFoot: 4, rightFoot: 5, ovr: 86, marketValueEurM: 65 },
    { pos: 'FW', role: 'RW', name: 'Lamine Yamal', age: 19, birthDateISO: '2007-07-13', nationality: 'Spanyol', heightCm: 180, weightKg: 72, foot: 'Kiri', leftFoot: 5, rightFoot: 3, ovr: 91, potential: 97, marketValueEurM: 250 },
    { pos: 'FW', role: 'LW', name: 'Raphinha', age: 29, birthDateISO: '1996-12-14', nationality: 'Brasil', heightCm: 176, weightKg: 68, foot: 'Kiri', ovr: 88, marketValueEurM: 85 },
    { pos: 'FW', role: 'ST', name: 'Robert Lewandowski', age: 38, birthDateISO: '1988-08-21', nationality: 'Polandia', heightCm: 185, weightKg: 81, leftFoot: 4, rightFoot: 5, ovr: 85, marketValueEurM: 12 },
    { pos: 'GK', role: 'GK', name: 'Inaki Pena', age: 27, birthDateISO: '1999-03-02', nationality: 'Spanyol', heightCm: 184, weightKg: 78, ovr: 79, marketValueEurM: 12 },
    { pos: 'DF', role: 'CB', name: 'Eric Garcia', age: 25, birthDateISO: '2001-01-09', nationality: 'Spanyol', heightCm: 182, weightKg: 76, ovr: 80, marketValueEurM: 24 },
    { pos: 'MF', role: 'CDM', name: 'Marc Bernal', age: 19, birthDateISO: '2007-05-26', nationality: 'Spanyol', heightCm: 191, weightKg: 78, foot: 'Kiri', ovr: 80, potential: 90, marketValueEurM: 50 },
    { pos: 'MF', role: 'CDM', name: 'Marc Casado', age: 23, birthDateISO: '2003-09-14', nationality: 'Spanyol', heightCm: 172, weightKg: 66, ovr: 82, potential: 87, marketValueEurM: 40 },
    { pos: 'MF', role: 'CM', name: 'Gavi Paez', age: 22, birthDateISO: '2004-08-05', nationality: 'Spanyol', heightCm: 173, weightKg: 70, ovr: 85, potential: 91, marketValueEurM: 80 },
    { pos: 'MF', role: 'CM', name: 'Frenkie de Jong', age: 29, birthDateISO: '1997-05-12', nationality: 'Belanda', heightCm: 181, weightKg: 74, ovr: 86, marketValueEurM: 55 },
    { pos: 'FW', role: 'LW', name: 'Ferran Torres', age: 26, birthDateISO: '2000-02-29', nationality: 'Spanyol', heightCm: 184, weightKg: 77, ovr: 82, marketValueEurM: 35 },
  ],
  'Atletico Madrid': [
    { pos: 'GK', role: 'GK', name: 'Jan Oblak', age: 33, birthDateISO: '1993-01-07', nationality: 'Slovenia', heightCm: 188, weightKg: 87, ovr: 88, marketValueEurM: 25 },
    { pos: 'DF', role: 'RB', name: 'Marcos Llorente', age: 31, birthDateISO: '1995-01-30', nationality: 'Spanyol', heightCm: 184, weightKg: 74, ovr: 84, marketValueEurM: 28 },
    { pos: 'DF', role: 'CB', name: 'Cristian Romero', age: 28, birthDateISO: '1998-04-27', nationality: 'Argentina', heightCm: 185, weightKg: 79, ovr: 86, marketValueEurM: 60 },
    { pos: 'DF', role: 'CB', name: 'Robin Le Normand', age: 29, birthDateISO: '1996-11-11', nationality: 'Spanyol', heightCm: 187, weightKg: 80, ovr: 84, marketValueEurM: 40 },
    { pos: 'DF', role: 'LB', name: 'Alex Grimaldo', age: 31, birthDateISO: '1995-09-20', nationality: 'Spanyol', heightCm: 171, weightKg: 67, foot: 'Kiri', ovr: 85, marketValueEurM: 38 },
    { pos: 'MF', role: 'CDM', name: 'Morten Hjulmand', age: 27, birthDateISO: '1999-06-25', nationality: 'Denmark', heightCm: 185, weightKg: 78, ovr: 83, marketValueEurM: 45 },
    { pos: 'MF', role: 'CM', name: 'Pablo Barrios', age: 23, birthDateISO: '2003-06-15', nationality: 'Spanyol', heightCm: 181, weightKg: 73, ovr: 83, potential: 89, marketValueEurM: 55 },
    { pos: 'MF', role: 'CAM', name: 'Alejandro Baena', age: 25, birthDateISO: '2001-07-20', nationality: 'Spanyol', heightCm: 174, weightKg: 68, ovr: 84, potential: 88, marketValueEurM: 55 },
    { pos: 'FW', role: 'RW', name: 'Lee Kang-in', age: 25, birthDateISO: '2001-02-19', nationality: 'Korea Selatan', heightCm: 174, weightKg: 68, foot: 'Kiri', ovr: 82, potential: 86, marketValueEurM: 35 },
    { pos: 'FW', role: 'ST', name: 'Julian Alvarez', age: 26, birthDateISO: '2000-01-31', nationality: 'Argentina', heightCm: 170, weightKg: 71, leftFoot: 4, rightFoot: 5, ovr: 88, potential: 91, marketValueEurM: 110 },
    { pos: 'FW', role: 'LW', name: 'Ademola Lookman', age: 29, birthDateISO: '1997-10-20', nationality: 'Inggris', heightCm: 174, weightKg: 71, ovr: 84, marketValueEurM: 55 },
    { pos: 'GK', role: 'GK', name: 'Juan Musso', age: 32, birthDateISO: '1994-05-06', nationality: 'Argentina', heightCm: 191, weightKg: 93, ovr: 79, marketValueEurM: 8 },
    { pos: 'DF', role: 'CB', name: 'David Hancko', age: 28, birthDateISO: '1997-12-13', nationality: 'Slovenia', heightCm: 188, weightKg: 82, foot: 'Kiri', ovr: 82, marketValueEurM: 32 },
    { pos: 'DF', role: 'RB', name: 'Marc Pubill', age: 23, birthDateISO: '2003-06-20', nationality: 'Spanyol', heightCm: 190, weightKg: 80, ovr: 79, potential: 85, marketValueEurM: 20 },
    { pos: 'MF', role: 'CDM', name: 'Johnny Cardoso', age: 25, birthDateISO: '2001-09-20', nationality: 'Amerika Serikat', heightCm: 186, weightKg: 78, ovr: 81, marketValueEurM: 28 },
    { pos: 'MF', role: 'CM', name: 'Koke Resurreccion', age: 34, birthDateISO: '1992-01-08', nationality: 'Spanyol', heightCm: 176, weightKg: 74, ovr: 81, marketValueEurM: 10 },
    { pos: 'FW', role: 'ST', name: 'Alexander Sorloth', age: 30, birthDateISO: '1995-12-05', nationality: 'Norwegia', heightCm: 195, weightKg: 90, foot: 'Kiri', ovr: 83, marketValueEurM: 28 },
    { pos: 'FW', role: 'ST', name: 'Jonathan David', age: 26, birthDateISO: '2000-01-14', nationality: 'Kanada', heightCm: 178, weightKg: 76, foot: 'Keduanya', ovr: 83, marketValueEurM: 48 },
  ],
  'Athletic Bilbao': [
    { pos: 'GK', role: 'GK', name: 'Unai Simon', age: 29, birthDateISO: '1997-06-11', nationality: 'Spanyol', heightCm: 190, weightKg: 89, ovr: 85, marketValueEurM: 28 },
    { pos: 'DF', role: 'RB', name: 'Jesus Areso', age: 27, birthDateISO: '1999-07-02', nationality: 'Spanyol', heightCm: 183, weightKg: 76, ovr: 79, marketValueEurM: 14 },
    { pos: 'DF', role: 'CB', name: 'Daniel Vivian', age: 27, birthDateISO: '1999-07-05', nationality: 'Spanyol', heightCm: 184, weightKg: 80, ovr: 83, marketValueEurM: 40 },
    { pos: 'DF', role: 'CB', name: 'Aymeric Laporte', age: 32, birthDateISO: '1994-05-27', nationality: 'Spanyol', heightCm: 191, weightKg: 85, foot: 'Kiri', ovr: 83, marketValueEurM: 18 },
    { pos: 'DF', role: 'LB', name: 'Yuri Berchiche', age: 36, birthDateISO: '1990-02-10', nationality: 'Spanyol', heightCm: 181, weightKg: 78, foot: 'Kiri', ovr: 78, marketValueEurM: 3 },
    { pos: 'MF', role: 'CDM', name: 'Mikel Jauregizar', age: 22, birthDateISO: '2003-11-13', nationality: 'Spanyol', heightCm: 177, weightKg: 71, ovr: 80, potential: 86, marketValueEurM: 28 },
    { pos: 'MF', role: 'CM', name: 'Benat Prados', age: 25, birthDateISO: '2001-02-08', nationality: 'Spanyol', heightCm: 179, weightKg: 72, ovr: 79, marketValueEurM: 22 },
    { pos: 'MF', role: 'CAM', name: 'Oihan Sancet', age: 26, birthDateISO: '2000-04-25', nationality: 'Spanyol', heightCm: 188, weightKg: 78, ovr: 84, potential: 88, marketValueEurM: 55 },
    { pos: 'FW', role: 'RW', name: 'Inaki Williams', age: 32, birthDateISO: '1994-06-15', nationality: 'Ghana', heightCm: 186, weightKg: 78, ovr: 82, marketValueEurM: 22 },
    { pos: 'FW', role: 'LW', name: 'Nico Williams', age: 24, birthDateISO: '2002-07-12', nationality: 'Spanyol', heightCm: 181, weightKg: 67, foot: 'Keduanya', ovr: 86, potential: 90, marketValueEurM: 75 },
    { pos: 'FW', role: 'ST', name: 'Gorka Guruzeta', age: 30, birthDateISO: '1996-09-12', nationality: 'Spanyol', heightCm: 188, weightKg: 79, ovr: 80, marketValueEurM: 18 },
    { pos: 'GK', role: 'GK', name: 'Alex Padilla', age: 23, birthDateISO: '2003-09-01', nationality: 'Meksiko', heightCm: 190, weightKg: 82, ovr: 76, marketValueEurM: 6 },
    { pos: 'DF', role: 'CB', name: 'Aitor Paredes', age: 26, birthDateISO: '2000-04-29', nationality: 'Spanyol', heightCm: 186, weightKg: 78, ovr: 80, marketValueEurM: 24 },
    { pos: 'MF', role: 'CM', name: 'Inigo Ruiz de Galarreta', age: 33, birthDateISO: '1993-08-06', nationality: 'Spanyol', heightCm: 175, weightKg: 69, ovr: 79, marketValueEurM: 5 },
    { pos: 'FW', role: 'LW', name: 'Alex Berenguer', age: 31, birthDateISO: '1995-07-04', nationality: 'Spanyol', heightCm: 175, weightKg: 73, ovr: 79, marketValueEurM: 10 },
    { pos: 'FW', role: 'LW', name: 'Alvaro Djalo', age: 27, birthDateISO: '1999-08-16', nationality: 'Spanyol', heightCm: 175, weightKg: 70, ovr: 78, marketValueEurM: 14 },
  ],
  'Real Sociedad': [
    { pos: 'GK', role: 'GK', name: 'Alex Remiro', age: 31, birthDateISO: '1995-03-24', nationality: 'Spanyol', heightCm: 191, weightKg: 85, ovr: 83, marketValueEurM: 22 },
    { pos: 'DF', role: 'RB', name: 'Jon Aramburu', age: 24, birthDateISO: '2002-07-23', nationality: 'Venezuela', heightCm: 174, weightKg: 70, ovr: 79, marketValueEurM: 16 },
    { pos: 'DF', role: 'CB', name: 'Igor Zubeldia', age: 29, birthDateISO: '1997-03-30', nationality: 'Spanyol', heightCm: 185, weightKg: 79, ovr: 81, marketValueEurM: 22 },
    { pos: 'DF', role: 'CB', name: 'Jon Martin', age: 20, birthDateISO: '2006-04-23', nationality: 'Spanyol', heightCm: 187, weightKg: 78, ovr: 78, potential: 87, marketValueEurM: 18 },
    { pos: 'DF', role: 'LB', name: 'Aihen Munoz', age: 29, birthDateISO: '1997-08-16', nationality: 'Spanyol', heightCm: 175, weightKg: 70, foot: 'Kiri', ovr: 78, marketValueEurM: 10 },
    { pos: 'MF', role: 'CDM', name: 'Yangel Herrera', age: 28, birthDateISO: '1998-01-07', nationality: 'Venezuela', heightCm: 184, weightKg: 79, ovr: 81, marketValueEurM: 24 },
    { pos: 'MF', role: 'CM', name: 'Carlos Soler', age: 29, birthDateISO: '1997-01-02', nationality: 'Spanyol', heightCm: 180, weightKg: 76, ovr: 81, marketValueEurM: 20 },
    { pos: 'MF', role: 'CAM', name: 'Luka Sucic', age: 24, birthDateISO: '2002-09-08', nationality: 'Kroasia', heightCm: 185, weightKg: 73, foot: 'Kiri', ovr: 81, potential: 86, marketValueEurM: 26 },
    { pos: 'FW', role: 'RW', name: 'Takefusa Kubo', age: 25, birthDateISO: '2001-06-04', nationality: 'Jepang', heightCm: 173, weightKg: 67, foot: 'Kiri', ovr: 84, potential: 88, marketValueEurM: 48 },
    { pos: 'FW', role: 'ST', name: 'Mikel Oyarzabal', age: 29, birthDateISO: '1997-04-21', nationality: 'Spanyol', heightCm: 181, weightKg: 79, foot: 'Kiri', ovr: 83, marketValueEurM: 32 },
    { pos: 'FW', role: 'LW', name: 'Ander Barrenetxea', age: 24, birthDateISO: '2001-12-27', nationality: 'Spanyol', heightCm: 178, weightKg: 72, ovr: 80, marketValueEurM: 22 },
    { pos: 'GK', role: 'GK', name: 'Unai Marrero', age: 25, birthDateISO: '2001-10-09', nationality: 'Spanyol', heightCm: 189, weightKg: 81, ovr: 75, marketValueEurM: 4 },
    { pos: 'DF', role: 'CB', name: 'Jon Pacheco', age: 25, birthDateISO: '2001-01-08', nationality: 'Spanyol', heightCm: 184, weightKg: 75, foot: 'Kiri', ovr: 78, marketValueEurM: 12 },
    { pos: 'MF', role: 'CM', name: 'Benat Turrientes', age: 24, birthDateISO: '2002-01-31', nationality: 'Spanyol', heightCm: 179, weightKg: 71, ovr: 79, marketValueEurM: 18 },
    { pos: 'FW', role: 'ST', name: 'Orri Oskarsson', age: 22, birthDateISO: '2004-08-29', nationality: 'Norwegia', heightCm: 186, weightKg: 78, ovr: 78, potential: 85, marketValueEurM: 22 },
    { pos: 'FW', role: 'LW', name: 'Goncalo Guedes', age: 29, birthDateISO: '1996-11-29', nationality: 'Portugal', heightCm: 179, weightKg: 68, ovr: 79, marketValueEurM: 14 },
  ],
  'Manchester City': [
    { pos: 'GK', role: 'GK', name: 'Ederson Moraes', age: 33, birthDateISO: '1993-08-17', nationality: 'Brasil', heightCm: 188, weightKg: 86, foot: 'Kiri', ovr: 87, marketValueEurM: 30 },
    { pos: 'DF', role: 'CB', name: 'Ruben Dias', age: 29, birthDateISO: '1997-05-14', nationality: 'Portugal', heightCm: 187, weightKg: 82, ovr: 88, marketValueEurM: 75 },
    { pos: 'DF', role: 'LB', name: 'Josko Gvardiol', age: 24, birthDateISO: '2002-01-23', nationality: 'Kroasia', heightCm: 185, weightKg: 80, foot: 'Kiri', ovr: 86, potential: 90, marketValueEurM: 80 },
    { pos: 'DF', role: 'CB', name: 'Manuel Akanji', age: 31, birthDateISO: '1995-07-19', nationality: 'Swiss', heightCm: 188, weightKg: 91, ovr: 84, marketValueEurM: 35 },
    { pos: 'DF', role: 'RB', name: 'Rico Lewis', age: 22, birthDateISO: '2004-11-21', nationality: 'Inggris', heightCm: 169, weightKg: 68, ovr: 81, potential: 87, marketValueEurM: 45 },
    { pos: 'MF', role: 'CDM', name: 'Rodri Hernandez', age: 30, birthDateISO: '1996-06-22', nationality: 'Spanyol', heightCm: 191, weightKg: 82, ovr: 91, marketValueEurM: 120 },
    { pos: 'MF', role: 'CAM', name: 'Phil Foden', age: 26, birthDateISO: '2000-05-28', nationality: 'Inggris', heightCm: 171, weightKg: 69, foot: 'Kiri', ovr: 89, marketValueEurM: 140 },
    { pos: 'MF', role: 'CM', name: 'Bernardo Silva', age: 32, birthDateISO: '1994-08-10', nationality: 'Portugal', heightCm: 173, weightKg: 64, foot: 'Kiri', ovr: 87, marketValueEurM: 50 },
    { pos: 'FW', role: 'LW', name: 'Jeremy Doku', age: 24, birthDateISO: '2002-05-27', nationality: 'Belgia', heightCm: 173, weightKg: 70, ovr: 84, potential: 88, marketValueEurM: 65 },
    { pos: 'FW', role: 'RW', name: 'Oscar Bobb', age: 23, birthDateISO: '2003-07-12', nationality: 'Norwegia', heightCm: 175, weightKg: 68, foot: 'Kiri', ovr: 81, potential: 88, marketValueEurM: 35 },
    { pos: 'FW', role: 'ST', name: 'Erling Haaland', age: 26, birthDateISO: '2000-07-21', nationality: 'Norwegia', heightCm: 195, weightKg: 88, foot: 'Kiri', ovr: 92, marketValueEurM: 200 },
    { pos: 'GK', role: 'GK', name: 'Stefan Ortega', age: 34, birthDateISO: '1992-11-06', nationality: 'Jerman', heightCm: 185, weightKg: 88, ovr: 81, marketValueEurM: 8 },
    { pos: 'DF', role: 'CB', name: 'John Stones', age: 32, birthDateISO: '1994-05-28', nationality: 'Inggris', heightCm: 188, weightKg: 76, ovr: 84, marketValueEurM: 28 },
    { pos: 'DF', role: 'CB', name: 'Nathan Ake', age: 31, birthDateISO: '1995-02-18', nationality: 'Belanda', heightCm: 180, weightKg: 75, foot: 'Kiri', ovr: 83, marketValueEurM: 32 },
    { pos: 'MF', role: 'CM', name: 'Mateo Kovacic', age: 32, birthDateISO: '1994-05-06', nationality: 'Kroasia', heightCm: 177, weightKg: 78, ovr: 83, marketValueEurM: 25 },
    { pos: 'MF', role: 'CM', name: 'Matheus Nunes', age: 28, birthDateISO: '1998-08-27', nationality: 'Portugal', heightCm: 183, weightKg: 76, ovr: 81, marketValueEurM: 35 },
    { pos: 'FW', role: 'LW', name: 'Jack Grealish', age: 31, birthDateISO: '1995-09-10', nationality: 'Inggris', heightCm: 180, weightKg: 76, ovr: 82, marketValueEurM: 38 },
  ],
  Arsenal: [
    { pos: 'GK', role: 'GK', name: 'David Raya', age: 31, birthDateISO: '1995-09-15', nationality: 'Spanyol', heightCm: 183, weightKg: 80, ovr: 87, marketValueEurM: 42 },
    { pos: 'DF', role: 'CB', name: 'William Saliba', age: 25, birthDateISO: '2001-03-24', nationality: 'Prancis', heightCm: 192, weightKg: 85, ovr: 89, potential: 92, marketValueEurM: 95 },
    { pos: 'DF', role: 'CB', name: 'Gabriel Magalhaes', age: 28, birthDateISO: '1997-12-19', nationality: 'Brasil', heightCm: 190, weightKg: 87, foot: 'Kiri', ovr: 87, marketValueEurM: 75 },
    { pos: 'DF', role: 'RB', name: 'Ben White', age: 29, birthDateISO: '1997-10-08', nationality: 'Inggris', heightCm: 186, weightKg: 78, ovr: 84, marketValueEurM: 55 },
    { pos: 'DF', role: 'LB', name: 'Riccardo Calafiori', age: 24, birthDateISO: '2002-05-19', nationality: 'Italia', heightCm: 188, weightKg: 86, foot: 'Kiri', ovr: 84, potential: 88, marketValueEurM: 55 },
    { pos: 'MF', role: 'CDM', name: 'Martin Zubimendi', age: 27, birthDateISO: '1999-02-02', nationality: 'Spanyol', heightCm: 181, weightKg: 74, ovr: 86, marketValueEurM: 65 },
    { pos: 'MF', role: 'CM', name: 'Declan Rice', age: 27, birthDateISO: '1999-01-14', nationality: 'Inggris', heightCm: 188, weightKg: 80, ovr: 88, marketValueEurM: 120 },
    { pos: 'MF', role: 'CAM', name: 'Martin Odegaard', age: 27, birthDateISO: '1998-12-17', nationality: 'Norwegia', heightCm: 178, weightKg: 68, foot: 'Kiri', ovr: 89, marketValueEurM: 110 },
    { pos: 'FW', role: 'RW', name: 'Bukayo Saka', age: 25, birthDateISO: '2001-09-05', nationality: 'Inggris', heightCm: 178, weightKg: 72, foot: 'Kiri', ovr: 89, potential: 92, marketValueEurM: 150 },
    { pos: 'FW', role: 'LW', name: 'Gabriel Martinelli', age: 25, birthDateISO: '2001-06-18', nationality: 'Brasil', heightCm: 178, weightKg: 75, ovr: 84, marketValueEurM: 60 },
    { pos: 'FW', role: 'ST', name: 'Kai Havertz', age: 27, birthDateISO: '1999-06-11', nationality: 'Jerman', heightCm: 193, weightKg: 83, foot: 'Kiri', ovr: 84, marketValueEurM: 72 },
    { pos: 'GK', role: 'GK', name: 'Neto Murara', age: 37, birthDateISO: '1989-07-19', nationality: 'Brasil', heightCm: 190, weightKg: 84, ovr: 78, marketValueEurM: 3 },
    { pos: 'DF', role: 'RB', name: 'Jurrien Timber', age: 25, birthDateISO: '2001-06-17', nationality: 'Belanda', heightCm: 179, weightKg: 76, ovr: 84, marketValueEurM: 50 },
    { pos: 'DF', role: 'LB', name: 'Myles Lewis-Skelly', age: 20, birthDateISO: '2006-09-26', nationality: 'Inggris', heightCm: 178, weightKg: 72, foot: 'Kiri', ovr: 81, potential: 89, marketValueEurM: 45 },
    { pos: 'MF', role: 'CM', name: 'Mikel Merino', age: 30, birthDateISO: '1996-06-22', nationality: 'Spanyol', heightCm: 189, weightKg: 83, foot: 'Kiri', ovr: 83, marketValueEurM: 42 },
    { pos: 'FW', role: 'LW', name: 'Leandro Trossard', age: 31, birthDateISO: '1994-12-04', nationality: 'Belgia', heightCm: 172, weightKg: 61, ovr: 83, marketValueEurM: 30 },
    { pos: 'FW', role: 'ST', name: 'Gabriel Jesus', age: 29, birthDateISO: '1997-04-03', nationality: 'Brasil', heightCm: 175, weightKg: 73, ovr: 82, marketValueEurM: 42 },
  ],
  Liverpool: [
    { pos: 'GK', role: 'GK', name: 'Alisson Becker', age: 34, birthDateISO: '1992-10-02', nationality: 'Brasil', heightCm: 193, weightKg: 91, ovr: 89, marketValueEurM: 25 },
    { pos: 'DF', role: 'RB', name: 'Jeremie Frimpong', age: 26, birthDateISO: '2000-12-10', nationality: 'Belanda', heightCm: 171, weightKg: 64, ovr: 85, marketValueEurM: 55 },
    { pos: 'DF', role: 'CB', name: 'Virgil van Dijk', age: 35, birthDateISO: '1991-07-08', nationality: 'Belanda', heightCm: 195, weightKg: 92, ovr: 88, marketValueEurM: 24 },
    { pos: 'DF', role: 'CB', name: 'Ibrahima Konate', age: 27, birthDateISO: '1999-05-25', nationality: 'Prancis', heightCm: 194, weightKg: 95, ovr: 86, marketValueEurM: 60 },
    { pos: 'DF', role: 'LB', name: 'Milos Kerkez', age: 23, birthDateISO: '2003-11-07', nationality: 'Hungaria', heightCm: 180, weightKg: 72, foot: 'Kiri', ovr: 82, potential: 88, marketValueEurM: 45 },
    { pos: 'MF', role: 'CM', name: 'Alexis Mac Allister', age: 27, birthDateISO: '1998-12-24', nationality: 'Argentina', heightCm: 176, weightKg: 72, ovr: 87, marketValueEurM: 85 },
    { pos: 'MF', role: 'CDM', name: 'Ryan Gravenberch', age: 24, birthDateISO: '2002-05-16', nationality: 'Belanda', heightCm: 190, weightKg: 83, ovr: 86, potential: 90, marketValueEurM: 75 },
    { pos: 'MF', role: 'CAM', name: 'Dominik Szoboszlai', age: 26, birthDateISO: '2000-10-25', nationality: 'Hungaria', heightCm: 186, weightKg: 74, ovr: 85, marketValueEurM: 75 },
    { pos: 'FW', role: 'RW', name: 'Mohamed Salah', age: 34, birthDateISO: '1992-06-15', nationality: 'Mesir', heightCm: 175, weightKg: 71, foot: 'Kiri', ovr: 89, marketValueEurM: 45 },
    { pos: 'FW', role: 'LW', name: 'Luis Diaz', age: 29, birthDateISO: '1997-01-13', nationality: 'Kolombia', heightCm: 180, weightKg: 65, ovr: 86, marketValueEurM: 80 },
    { pos: 'FW', role: 'ST', name: 'Cody Gakpo', age: 27, birthDateISO: '1999-05-07', nationality: 'Belanda', heightCm: 193, weightKg: 76, ovr: 85, marketValueEurM: 68 },
    { pos: 'GK', role: 'GK', name: 'Giorgi Mamardashvili', age: 26, birthDateISO: '2000-09-29', nationality: 'Georgia', heightCm: 197, weightKg: 88, ovr: 85, marketValueEurM: 48 },
    { pos: 'DF', role: 'RB', name: 'Conor Bradley', age: 23, birthDateISO: '2003-07-09', nationality: 'Irlandia Utara', heightCm: 180, weightKg: 73, ovr: 81, potential: 86, marketValueEurM: 32 },
    { pos: 'MF', role: 'CM', name: 'Curtis Jones', age: 25, birthDateISO: '2001-01-30', nationality: 'Inggris', heightCm: 185, weightKg: 75, ovr: 82, marketValueEurM: 45 },
    { pos: 'MF', role: 'CAM', name: 'Harvey Elliott', age: 23, birthDateISO: '2003-04-04', nationality: 'Inggris', heightCm: 170, weightKg: 64, foot: 'Kiri', ovr: 81, potential: 86, marketValueEurM: 35 },
    { pos: 'FW', role: 'ST', name: 'Darwin Nunez', age: 27, birthDateISO: '1999-06-24', nationality: 'Uruguay', heightCm: 187, weightKg: 81, ovr: 83, marketValueEurM: 60 },
  ],
  Chelsea: [
    { pos: 'GK', role: 'GK', name: 'Emiliano Martinez', age: 34, birthDateISO: '1992-09-02', nationality: 'Argentina', heightCm: 195, weightKg: 88, ovr: 86, marketValueEurM: 22 },
    { pos: 'DF', role: 'RB', name: 'Reece James', age: 26, birthDateISO: '1999-12-08', nationality: 'Inggris', heightCm: 182, weightKg: 82, ovr: 84, marketValueEurM: 45 },
    { pos: 'DF', role: 'CB', name: 'Levi Colwill', age: 23, birthDateISO: '2003-02-26', nationality: 'Inggris', heightCm: 187, weightKg: 78, foot: 'Kiri', ovr: 83, potential: 89, marketValueEurM: 55 },
    { pos: 'DF', role: 'CB', name: 'Maxence Lacroix', age: 26, birthDateISO: '2000-04-06', nationality: 'Prancis', heightCm: 190, weightKg: 82, ovr: 82, marketValueEurM: 35 },
    { pos: 'DF', role: 'LB', name: 'Jorrel Hato', age: 20, birthDateISO: '2006-03-07', nationality: 'Belanda', heightCm: 182, weightKg: 73, foot: 'Kiri', ovr: 81, potential: 89, marketValueEurM: 45 },
    { pos: 'MF', role: 'CDM', name: 'Moises Caicedo', age: 25, birthDateISO: '2001-11-02', nationality: 'Ekuador', heightCm: 178, weightKg: 73, ovr: 86, potential: 90, marketValueEurM: 85 },
    { pos: 'MF', role: 'CM', name: 'Enzo Fernandez', age: 25, birthDateISO: '2001-01-17', nationality: 'Argentina', heightCm: 178, weightKg: 76, ovr: 85, potential: 89, marketValueEurM: 75 },
    { pos: 'MF', role: 'CAM', name: 'Cole Palmer', age: 24, birthDateISO: '2002-05-06', nationality: 'Inggris', heightCm: 185, weightKg: 74, foot: 'Kiri', ovr: 89, potential: 93, marketValueEurM: 135 },
    { pos: 'FW', role: 'RW', name: 'Estevao Willian', age: 19, birthDateISO: '2007-04-24', nationality: 'Brasil', heightCm: 176, weightKg: 66, foot: 'Kiri', ovr: 83, potential: 93, marketValueEurM: 75 },
    { pos: 'FW', role: 'ST', name: 'Joao Pedro', age: 25, birthDateISO: '2001-09-26', nationality: 'Brasil', heightCm: 188, weightKg: 78, ovr: 83, potential: 87, marketValueEurM: 55 },
    { pos: 'FW', role: 'LW', name: 'Pedro Neto', age: 26, birthDateISO: '2000-03-09', nationality: 'Portugal', heightCm: 173, weightKg: 68, foot: 'Kiri', ovr: 83, marketValueEurM: 55 },
    { pos: 'GK', role: 'GK', name: 'Mike Penders', age: 21, birthDateISO: '2005-07-31', nationality: 'Belgia', heightCm: 200, weightKg: 86, ovr: 77, potential: 85, marketValueEurM: 18 },
    { pos: 'DF', role: 'RB', name: 'Malo Gusto', age: 23, birthDateISO: '2003-05-19', nationality: 'Prancis', heightCm: 178, weightKg: 72, ovr: 82, potential: 87, marketValueEurM: 40 },
    { pos: 'MF', role: 'CAM', name: 'Morgan Rogers', age: 24, birthDateISO: '2002-07-26', nationality: 'Inggris', heightCm: 187, weightKg: 78, ovr: 82, potential: 87, marketValueEurM: 50 },
    { pos: 'FW', role: 'LW', name: 'Jamie Bynoe-Gittens', age: 22, birthDateISO: '2004-08-08', nationality: 'Inggris', heightCm: 175, weightKg: 68, ovr: 81, potential: 88, marketValueEurM: 50 },
    { pos: 'FW', role: 'ST', name: 'Emanuel Emegha', age: 23, birthDateISO: '2003-02-03', nationality: 'Belanda', heightCm: 195, weightKg: 82, ovr: 79, potential: 85, marketValueEurM: 30 },
  ],
  'Manchester United': [
    { pos: 'GK', role: 'GK', name: 'Senne Lammens', age: 24, birthDateISO: '2002-07-07', nationality: 'Belgia', heightCm: 193, weightKg: 85, ovr: 81, potential: 87, marketValueEurM: 28 },
    { pos: 'DF', role: 'RB', name: 'Diogo Dalot', age: 27, birthDateISO: '1999-03-18', nationality: 'Portugal', heightCm: 183, weightKg: 76, ovr: 82, marketValueEurM: 38 },
    { pos: 'DF', role: 'CB', name: 'Matthijs de Ligt', age: 27, birthDateISO: '1999-08-12', nationality: 'Belanda', heightCm: 189, weightKg: 89, ovr: 84, marketValueEurM: 45 },
    { pos: 'DF', role: 'CB', name: 'Leny Yoro', age: 21, birthDateISO: '2005-11-13', nationality: 'Prancis', heightCm: 190, weightKg: 78, ovr: 82, potential: 90, marketValueEurM: 60 },
    { pos: 'DF', role: 'LB', name: 'Patrick Dorgu', age: 22, birthDateISO: '2004-10-26', nationality: 'Denmark', heightCm: 187, weightKg: 76, foot: 'Kiri', ovr: 80, potential: 87, marketValueEurM: 35 },
    { pos: 'MF', role: 'CDM', name: 'Carlos Baleba', age: 22, birthDateISO: '2004-01-03', nationality: 'Prancis', heightCm: 178, weightKg: 73, foot: 'Kiri', ovr: 82, potential: 88, marketValueEurM: 50 },
    { pos: 'MF', role: 'CM', name: 'Manuel Ugarte', age: 25, birthDateISO: '2001-04-11', nationality: 'Uruguay', heightCm: 182, weightKg: 77, ovr: 82, marketValueEurM: 42 },
    { pos: 'MF', role: 'CAM', name: 'Bruno Fernandes', age: 32, birthDateISO: '1994-09-08', nationality: 'Portugal', heightCm: 179, weightKg: 69, ovr: 87, marketValueEurM: 50 },
    { pos: 'FW', role: 'RW', name: 'Bryan Mbeumo', age: 27, birthDateISO: '1999-08-07', nationality: 'Prancis', heightCm: 171, weightKg: 70, foot: 'Kiri', ovr: 84, marketValueEurM: 55 },
    { pos: 'FW', role: 'ST', name: 'Benjamin Sesko', age: 23, birthDateISO: '2003-05-31', nationality: 'Slovenia', heightCm: 195, weightKg: 86, ovr: 84, potential: 90, marketValueEurM: 75 },
    { pos: 'FW', role: 'LW', name: 'Matheus Cunha', age: 27, birthDateISO: '1999-05-27', nationality: 'Brasil', heightCm: 183, weightKg: 76, ovr: 84, marketValueEurM: 60 },
    { pos: 'DF', role: 'CB', name: 'Lisandro Martinez', age: 28, birthDateISO: '1998-01-18', nationality: 'Argentina', heightCm: 175, weightKg: 77, foot: 'Kiri', ovr: 83, marketValueEurM: 42 },
    { pos: 'DF', role: 'RB', name: 'Noussair Mazraoui', age: 29, birthDateISO: '1997-11-14', nationality: 'Maroko', heightCm: 183, weightKg: 73, ovr: 81, marketValueEurM: 28 },
    { pos: 'MF', role: 'CM', name: 'Youri Tielemans', age: 29, birthDateISO: '1997-05-07', nationality: 'Belgia', heightCm: 176, weightKg: 72, foot: 'Keduanya', ovr: 82, marketValueEurM: 32 },
    { pos: 'FW', role: 'RW', name: 'Amad Diallo', age: 24, birthDateISO: '2002-07-11', nationality: 'Prancis', heightCm: 173, weightKg: 66, foot: 'Kiri', ovr: 82, potential: 87, marketValueEurM: 45 },
    { pos: 'FW', role: 'ST', name: 'Joshua Zirkzee', age: 25, birthDateISO: '2001-05-22', nationality: 'Belanda', heightCm: 193, weightKg: 84, ovr: 80, marketValueEurM: 38 },
  ],
  'Tottenham Hotspur': [
    { pos: 'GK', role: 'GK', name: 'Antonin Kinsky', age: 23, birthDateISO: '2003-03-13', nationality: 'Ceko', heightCm: 190, weightKg: 82, ovr: 80, potential: 86, marketValueEurM: 24 },
    { pos: 'DF', role: 'RB', name: 'Pedro Porro', age: 27, birthDateISO: '1999-09-13', nationality: 'Spanyol', heightCm: 173, weightKg: 71, ovr: 83, marketValueEurM: 45 },
    { pos: 'DF', role: 'CB', name: 'Micky van de Ven', age: 25, birthDateISO: '2001-04-19', nationality: 'Belanda', heightCm: 193, weightKg: 81, foot: 'Kiri', ovr: 85, potential: 89, marketValueEurM: 60 },
    { pos: 'DF', role: 'CB', name: 'Jan Paul van Hecke', age: 26, birthDateISO: '2000-06-08', nationality: 'Belanda', heightCm: 189, weightKg: 80, ovr: 81, marketValueEurM: 32 },
    { pos: 'DF', role: 'LB', name: 'Destiny Udogie', age: 24, birthDateISO: '2002-11-28', nationality: 'Italia', heightCm: 188, weightKg: 80, foot: 'Kiri', ovr: 82, potential: 87, marketValueEurM: 45 },
    { pos: 'MF', role: 'CDM', name: 'Sandro Tonali', age: 26, birthDateISO: '2000-05-08', nationality: 'Italia', heightCm: 181, weightKg: 79, ovr: 85, marketValueEurM: 55 },
    { pos: 'MF', role: 'CM', name: 'Conor Gallagher', age: 26, birthDateISO: '2000-02-06', nationality: 'Inggris', heightCm: 182, weightKg: 74, ovr: 83, marketValueEurM: 45 },
    { pos: 'MF', role: 'CAM', name: 'Xavi Simons', age: 23, birthDateISO: '2003-04-21', nationality: 'Belanda', heightCm: 179, weightKg: 68, ovr: 85, potential: 91, marketValueEurM: 80 },
    { pos: 'FW', role: 'RW', name: 'Savinho', age: 22, birthDateISO: '2004-04-10', nationality: 'Brasil', heightCm: 176, weightKg: 71, foot: 'Kiri', ovr: 84, potential: 90, marketValueEurM: 60 },
    { pos: 'FW', role: 'ST', name: 'Omar Marmoush', age: 27, birthDateISO: '1999-02-07', nationality: 'Mesir', heightCm: 183, weightKg: 76, ovr: 85, marketValueEurM: 70 },
    { pos: 'FW', role: 'LW', name: 'Mohammed Kudus', age: 26, birthDateISO: '2000-08-02', nationality: 'Ghana', heightCm: 177, weightKg: 70, foot: 'Kiri', ovr: 83, marketValueEurM: 52 },
    { pos: 'DF', role: 'LB', name: 'Andrew Robertson', age: 32, birthDateISO: '1994-03-11', nationality: 'Skotlandia', heightCm: 178, weightKg: 64, foot: 'Kiri', ovr: 82, marketValueEurM: 20 },
    { pos: 'MF', role: 'CAM', name: 'James Maddison', age: 30, birthDateISO: '1996-11-23', nationality: 'Inggris', heightCm: 175, weightKg: 73, ovr: 83, marketValueEurM: 42 },
    { pos: 'MF', role: 'CM', name: 'Lucas Bergvall', age: 20, birthDateISO: '2006-02-02', nationality: 'Swedia', heightCm: 187, weightKg: 74, ovr: 80, potential: 88, marketValueEurM: 40 },
    { pos: 'FW', role: 'ST', name: 'Dominic Solanke', age: 29, birthDateISO: '1997-09-14', nationality: 'Inggris', heightCm: 187, weightKg: 80, ovr: 82, marketValueEurM: 42 },
    { pos: 'FW', role: 'RW', name: 'Dejan Kulusevski', age: 26, birthDateISO: '2000-04-25', nationality: 'Swedia', heightCm: 186, weightKg: 78, foot: 'Kiri', ovr: 83, marketValueEurM: 55 },
  ],
  'Bayern Munich': [
    { pos: 'GK', role: 'GK', name: 'Jonas Urbig', age: 23, birthDateISO: '2003-08-08', nationality: 'Jerman', heightCm: 189, weightKg: 82, ovr: 81, potential: 87, marketValueEurM: 25 },
    { pos: 'DF', role: 'RB', name: 'Joshua Kimmich', age: 31, birthDateISO: '1995-02-08', nationality: 'Jerman', heightCm: 177, weightKg: 75, ovr: 87, marketValueEurM: 45 },
    { pos: 'DF', role: 'CB', name: 'Dayot Upamecano', age: 27, birthDateISO: '1998-10-27', nationality: 'Prancis', heightCm: 186, weightKg: 90, ovr: 85, marketValueEurM: 55 },
    { pos: 'DF', role: 'CB', name: 'Kim Min-jae', age: 29, birthDateISO: '1996-11-15', nationality: 'Korea Selatan', heightCm: 190, weightKg: 81, ovr: 85, marketValueEurM: 45 },
    { pos: 'DF', role: 'LB', name: 'Alphonso Davies', age: 26, birthDateISO: '2000-11-02', nationality: 'Kanada', heightCm: 183, weightKg: 75, foot: 'Kiri', ovr: 85, marketValueEurM: 55 },
    { pos: 'MF', role: 'CDM', name: 'Aleksandar Pavlovic', age: 22, birthDateISO: '2004-05-03', nationality: 'Jerman', heightCm: 188, weightKg: 75, foot: 'Keduanya', ovr: 84, potential: 90, marketValueEurM: 60 },
    { pos: 'MF', role: 'CDM', name: 'Joao Palhinha', age: 31, birthDateISO: '1995-07-09', nationality: 'Portugal', heightCm: 190, weightKg: 85, ovr: 84, marketValueEurM: 36 },
    { pos: 'MF', role: 'CAM', name: 'Jamal Musiala', age: 23, birthDateISO: '2003-02-26', nationality: 'Jerman', heightCm: 184, weightKg: 72, leftFoot: 4, rightFoot: 5, ovr: 90, potential: 95, marketValueEurM: 150 },
    { pos: 'FW', role: 'RW', name: 'Michael Olise', age: 24, birthDateISO: '2001-12-12', nationality: 'Prancis', heightCm: 184, weightKg: 73, foot: 'Kiri', ovr: 87, potential: 91, marketValueEurM: 90 },
    { pos: 'FW', role: 'LW', name: 'Leroy Sane', age: 30, birthDateISO: '1996-01-11', nationality: 'Jerman', heightCm: 183, weightKg: 80, foot: 'Kiri', ovr: 84, marketValueEurM: 42 },
    { pos: 'FW', role: 'ST', name: 'Harry Kane', age: 33, birthDateISO: '1993-07-28', nationality: 'Inggris', heightCm: 188, weightKg: 86, leftFoot: 4, rightFoot: 5, ovr: 90, marketValueEurM: 85 },
    { pos: 'GK', role: 'GK', name: 'Manuel Neuer', age: 40, birthDateISO: '1986-03-27', nationality: 'Jerman', heightCm: 193, weightKg: 93, ovr: 82, marketValueEurM: 3 },
    { pos: 'DF', role: 'CB', name: 'Hiroki Ito', age: 27, birthDateISO: '1999-05-12', nationality: 'Jepang', heightCm: 188, weightKg: 84, foot: 'Kiri', ovr: 81, marketValueEurM: 28 },
    { pos: 'DF', role: 'RB', name: 'Josip Stanisic', age: 26, birthDateISO: '2000-04-02', nationality: 'Kroasia', heightCm: 187, weightKg: 77, ovr: 81, marketValueEurM: 28 },
    { pos: 'MF', role: 'CM', name: 'Konrad Laimer', age: 29, birthDateISO: '1997-05-27', nationality: 'Austria', heightCm: 180, weightKg: 72, ovr: 82, marketValueEurM: 28 },
    { pos: 'MF', role: 'CM', name: 'Leon Goretzka', age: 31, birthDateISO: '1995-02-06', nationality: 'Jerman', heightCm: 189, weightKg: 82, ovr: 82, marketValueEurM: 20 },
  ],
  'Bayer Leverkusen': [
    { pos: 'GK', role: 'GK', name: 'Mark Flekken', age: 33, birthDateISO: '1993-06-13', nationality: 'Belanda', heightCm: 195, weightKg: 85, ovr: 82, marketValueEurM: 12 },
    { pos: 'DF', role: 'RB', name: 'Guela Doue', age: 24, birthDateISO: '2002-10-17', nationality: 'Prancis', heightCm: 187, weightKg: 78, ovr: 80, potential: 85, marketValueEurM: 24 },
    { pos: 'DF', role: 'CB', name: 'Edmond Tapsoba', age: 27, birthDateISO: '1999-02-02', nationality: 'Ghana', heightCm: 194, weightKg: 85, ovr: 84, marketValueEurM: 45 },
    { pos: 'DF', role: 'CB', name: 'Jarell Quansah', age: 23, birthDateISO: '2003-01-29', nationality: 'Inggris', heightCm: 190, weightKg: 82, ovr: 81, potential: 87, marketValueEurM: 35 },
    { pos: 'DF', role: 'LB', name: 'Miguel Gutierrez', age: 25, birthDateISO: '2001-07-27', nationality: 'Spanyol', heightCm: 180, weightKg: 73, foot: 'Kiri', ovr: 82, potential: 86, marketValueEurM: 32 },
    { pos: 'MF', role: 'CDM', name: 'Aleix Garcia', age: 29, birthDateISO: '1997-06-28', nationality: 'Spanyol', heightCm: 173, weightKg: 68, ovr: 82, marketValueEurM: 24 },
    { pos: 'MF', role: 'CM', name: 'Equi Fernandez', age: 24, birthDateISO: '2002-07-25', nationality: 'Argentina', heightCm: 178, weightKg: 72, foot: 'Keduanya', ovr: 81, potential: 86, marketValueEurM: 28 },
    { pos: 'MF', role: 'CAM', name: 'Malik Tillman', age: 24, birthDateISO: '2002-05-28', nationality: 'Amerika Serikat', heightCm: 186, weightKg: 76, ovr: 82, potential: 86, marketValueEurM: 35 },
    { pos: 'FW', role: 'RW', name: 'Moussa Diaby', age: 27, birthDateISO: '1999-07-07', nationality: 'Prancis', heightCm: 170, weightKg: 68, foot: 'Kiri', ovr: 83, marketValueEurM: 45 },
    { pos: 'FW', role: 'ST', name: 'Patrik Schick', age: 30, birthDateISO: '1996-01-24', nationality: 'Ceko', heightCm: 191, weightKg: 83, foot: 'Kiri', ovr: 83, marketValueEurM: 28 },
    { pos: 'FW', role: 'LW', name: 'Martin Terrier', age: 29, birthDateISO: '1997-03-04', nationality: 'Prancis', heightCm: 184, weightKg: 73, ovr: 80, marketValueEurM: 18 },
    { pos: 'DF', role: 'CB', name: 'Facundo Medina', age: 27, birthDateISO: '1999-05-28', nationality: 'Argentina', heightCm: 184, weightKg: 76, foot: 'Kiri', ovr: 81, marketValueEurM: 25 },
    { pos: 'MF', role: 'CAM', name: 'Ibrahim Maza', age: 21, birthDateISO: '2005-11-24', nationality: 'Jerman', heightCm: 180, weightKg: 71, ovr: 79, potential: 87, marketValueEurM: 28 },
    { pos: 'MF', role: 'CDM', name: 'Robert Andrich', age: 32, birthDateISO: '1994-09-22', nationality: 'Jerman', heightCm: 187, weightKg: 83, ovr: 81, marketValueEurM: 14 },
    { pos: 'FW', role: 'ST', name: 'Victor Boniface', age: 25, birthDateISO: '2000-12-23', nationality: 'Ghana', heightCm: 190, weightKg: 85, ovr: 82, marketValueEurM: 40 },
  ],
  'Borussia Dortmund': [
    { pos: 'GK', role: 'GK', name: 'Gregor Kobel', age: 28, birthDateISO: '1997-12-06', nationality: 'Swiss', heightCm: 195, weightKg: 88, ovr: 87, marketValueEurM: 40 },
    { pos: 'DF', role: 'RB', name: 'Julian Ryerson', age: 29, birthDateISO: '1997-11-17', nationality: 'Norwegia', heightCm: 183, weightKg: 77, ovr: 81, marketValueEurM: 20 },
    { pos: 'DF', role: 'CB', name: 'Nico Schlotterbeck', age: 26, birthDateISO: '1999-12-01', nationality: 'Jerman', heightCm: 191, weightKg: 86, foot: 'Kiri', ovr: 86, marketValueEurM: 50 },
    { pos: 'DF', role: 'CB', name: 'Waldemar Anton', age: 30, birthDateISO: '1996-07-20', nationality: 'Jerman', heightCm: 189, weightKg: 85, ovr: 82, marketValueEurM: 22 },
    { pos: 'DF', role: 'LB', name: 'Daniel Svensson', age: 24, birthDateISO: '2002-02-12', nationality: 'Swedia', heightCm: 183, weightKg: 74, foot: 'Kiri', ovr: 80, potential: 85, marketValueEurM: 22 },
    { pos: 'MF', role: 'CDM', name: 'Felix Nmecha', age: 26, birthDateISO: '2000-10-10', nationality: 'Jerman', heightCm: 190, weightKg: 78, ovr: 82, marketValueEurM: 32 },
    { pos: 'MF', role: 'CM', name: 'Jobe Bellingham', age: 21, birthDateISO: '2005-09-23', nationality: 'Inggris', heightCm: 191, weightKg: 77, ovr: 80, potential: 88, marketValueEurM: 38 },
    { pos: 'MF', role: 'CAM', name: 'Ethan Nwaneri', age: 19, birthDateISO: '2007-03-21', nationality: 'Inggris', heightCm: 176, weightKg: 68, foot: 'Kiri', ovr: 81, potential: 91, marketValueEurM: 55 },
    { pos: 'FW', role: 'RW', name: 'Maximilian Beier', age: 24, birthDateISO: '2002-10-17', nationality: 'Jerman', heightCm: 185, weightKg: 74, ovr: 81, potential: 86, marketValueEurM: 35 },
    { pos: 'FW', role: 'ST', name: 'Serhou Guirassy', age: 30, birthDateISO: '1996-03-12', nationality: 'Prancis', heightCm: 187, weightKg: 82, ovr: 85, marketValueEurM: 40 },
    { pos: 'FW', role: 'LW', name: 'Carney Chukwuemeka', age: 23, birthDateISO: '2003-10-20', nationality: 'Inggris', heightCm: 187, weightKg: 78, ovr: 79, potential: 85, marketValueEurM: 22 },
    { pos: 'GK', role: 'GK', name: 'Alexander Meyer', age: 35, birthDateISO: '1991-04-13', nationality: 'Jerman', heightCm: 195, weightKg: 88, ovr: 76, marketValueEurM: 2 },
    { pos: 'DF', role: 'CB', name: 'Ramy Bensebaini', age: 31, birthDateISO: '1995-04-16', nationality: 'Prancis', heightCm: 187, weightKg: 82, foot: 'Kiri', ovr: 80, marketValueEurM: 12 },
    { pos: 'MF', role: 'CM', name: 'Marcel Sabitzer', age: 32, birthDateISO: '1994-03-17', nationality: 'Austria', heightCm: 178, weightKg: 76, ovr: 81, marketValueEurM: 15 },
    { pos: 'MF', role: 'CM', name: 'Joey Veerman', age: 27, birthDateISO: '1998-11-19', nationality: 'Belanda', heightCm: 185, weightKg: 76, ovr: 81, marketValueEurM: 28 },
    { pos: 'FW', role: 'ST', name: 'Fabio Silva', age: 24, birthDateISO: '2002-07-19', nationality: 'Portugal', heightCm: 185, weightKg: 76, ovr: 79, potential: 85, marketValueEurM: 24 },
  ],
  'Paris Saint-Germain': [
    { pos: 'GK', role: 'GK', name: 'Gianluigi Donnarumma', age: 27, birthDateISO: '1999-02-25', nationality: 'Italia', heightCm: 196, weightKg: 90, ovr: 89, marketValueEurM: 42 },
    { pos: 'DF', role: 'RB', name: 'Achraf Hakimi', age: 28, birthDateISO: '1998-11-04', nationality: 'Maroko', heightCm: 181, weightKg: 73, ovr: 88, marketValueEurM: 70 },
    { pos: 'DF', role: 'CB', name: 'Marquinhos', age: 32, birthDateISO: '1994-05-14', nationality: 'Brasil', heightCm: 183, weightKg: 75, ovr: 86, marketValueEurM: 42 },
    { pos: 'DF', role: 'CB', name: 'Willian Pacho', age: 25, birthDateISO: '2001-10-16', nationality: 'Ekuador', heightCm: 187, weightKg: 81, foot: 'Kiri', ovr: 85, marketValueEurM: 50 },
    { pos: 'DF', role: 'LB', name: 'Nuno Mendes', age: 24, birthDateISO: '2002-06-19', nationality: 'Portugal', heightCm: 180, weightKg: 70, foot: 'Kiri', ovr: 86, potential: 90, marketValueEurM: 65 },
    { pos: 'MF', role: 'CM', name: 'Vitinha', age: 26, birthDateISO: '2000-02-13', nationality: 'Portugal', heightCm: 172, weightKg: 64, ovr: 88, marketValueEurM: 75 },
    { pos: 'MF', role: 'CDM', name: 'Joao Neves', age: 22, birthDateISO: '2004-09-27', nationality: 'Portugal', heightCm: 174, weightKg: 66, ovr: 85, potential: 92, marketValueEurM: 80 },
    { pos: 'MF', role: 'CM', name: 'Warren Zaire-Emery', age: 20, birthDateISO: '2006-03-08', nationality: 'Prancis', heightCm: 178, weightKg: 68, ovr: 84, potential: 92, marketValueEurM: 70 },
    { pos: 'FW', role: 'RW', name: 'Ousmane Dembele', age: 29, birthDateISO: '1997-05-15', nationality: 'Prancis', heightCm: 178, weightKg: 67, foot: 'Keduanya', leftFoot: 5, rightFoot: 5, ovr: 88, marketValueEurM: 75 },
    { pos: 'FW', role: 'LW', name: 'Khvicha Kvaratskhelia', age: 25, birthDateISO: '2001-02-12', nationality: 'Georgia', heightCm: 183, weightKg: 70, leftFoot: 4, rightFoot: 5, ovr: 88, marketValueEurM: 90 },
    { pos: 'FW', role: 'ST', name: 'Bradley Barcola', age: 24, birthDateISO: '2002-09-02', nationality: 'Prancis', heightCm: 186, weightKg: 73, ovr: 85, potential: 89, marketValueEurM: 70 },
    { pos: 'GK', role: 'GK', name: 'Matvey Safonov', age: 27, birthDateISO: '1999-02-25', nationality: 'Rusia', heightCm: 192, weightKg: 85, ovr: 80, marketValueEurM: 22 },
    { pos: 'DF', role: 'CB', name: 'Lucas Beraldo', age: 22, birthDateISO: '2003-11-24', nationality: 'Brasil', heightCm: 182, weightKg: 78, foot: 'Kiri', ovr: 80, marketValueEurM: 30 },
    { pos: 'DF', role: 'LB', name: 'Lucas Hernandez', age: 30, birthDateISO: '1996-02-14', nationality: 'Prancis', heightCm: 184, weightKg: 79, foot: 'Kiri', ovr: 83, marketValueEurM: 32 },
    { pos: 'MF', role: 'CM', name: 'Fabian Ruiz', age: 30, birthDateISO: '1996-04-03', nationality: 'Spanyol', heightCm: 189, weightKg: 70, foot: 'Kiri', ovr: 84, marketValueEurM: 38 },
    { pos: 'FW', role: 'RW', name: 'Desire Doue', age: 21, birthDateISO: '2005-06-03', nationality: 'Prancis', heightCm: 181, weightKg: 74, ovr: 84, potential: 92, marketValueEurM: 80 },
  ],
  'Inter Milan': [
    { pos: 'GK', role: 'GK', name: 'Yann Sommer', age: 37, birthDateISO: '1988-12-17', nationality: 'Swiss', heightCm: 183, weightKg: 79, ovr: 84, marketValueEurM: 4 },
    { pos: 'DF', role: 'CB', name: 'Alessandro Bastoni', age: 27, birthDateISO: '1999-04-13', nationality: 'Italia', heightCm: 190, weightKg: 75, foot: 'Kiri', ovr: 88, marketValueEurM: 80 },
    { pos: 'DF', role: 'CB', name: 'Benjamin Pavard', age: 30, birthDateISO: '1996-03-28', nationality: 'Prancis', heightCm: 186, weightKg: 76, ovr: 84, marketValueEurM: 38 },
    { pos: 'DF', role: 'CB', name: 'Yann Bisseck', age: 25, birthDateISO: '2000-11-29', nationality: 'Jerman', heightCm: 196, weightKg: 87, ovr: 82, potential: 87, marketValueEurM: 38 },
    { pos: 'DF', role: 'LB', name: 'Federico Dimarco', age: 29, birthDateISO: '1997-11-10', nationality: 'Italia', heightCm: 175, weightKg: 75, foot: 'Kiri', ovr: 86, marketValueEurM: 60 },
    { pos: 'MF', role: 'CM', name: 'Nicolo Barella', age: 29, birthDateISO: '1997-02-07', nationality: 'Italia', heightCm: 175, weightKg: 68, ovr: 88, marketValueEurM: 80 },
    { pos: 'MF', role: 'CDM', name: 'Hakan Calhanoglu', age: 32, birthDateISO: '1994-02-08', nationality: 'Turki', heightCm: 178, weightKg: 76, ovr: 86, marketValueEurM: 38 },
    { pos: 'MF', role: 'CM', name: 'Davide Frattesi', age: 27, birthDateISO: '1999-09-22', nationality: 'Italia', heightCm: 178, weightKg: 72, ovr: 82, marketValueEurM: 35 },
    { pos: 'MF', role: 'RB', name: 'Denzel Dumfries', age: 30, birthDateISO: '1996-04-18', nationality: 'Belanda', heightCm: 188, weightKg: 80, ovr: 84, marketValueEurM: 30 },
    { pos: 'FW', role: 'ST', name: 'Lautaro Martinez', age: 29, birthDateISO: '1997-08-22', nationality: 'Argentina', heightCm: 174, weightKg: 72, ovr: 89, marketValueEurM: 100 },
    { pos: 'FW', role: 'ST', name: 'Marcus Thuram', age: 29, birthDateISO: '1997-08-06', nationality: 'Prancis', heightCm: 192, weightKg: 90, ovr: 86, marketValueEurM: 75 },
    { pos: 'GK', role: 'GK', name: 'Josep Martinez', age: 28, birthDateISO: '1998-05-27', nationality: 'Spanyol', heightCm: 191, weightKg: 83, ovr: 80, marketValueEurM: 15 },
    { pos: 'DF', role: 'LB', name: 'Carlos Augusto', age: 27, birthDateISO: '1999-01-07', nationality: 'Brasil', heightCm: 184, weightKg: 79, foot: 'Kiri', ovr: 81, marketValueEurM: 26 },
    { pos: 'MF', role: 'CM', name: 'Piotr Zielinski', age: 32, birthDateISO: '1994-05-20', nationality: 'Polandia', heightCm: 180, weightKg: 75, foot: 'Keduanya', ovr: 82, marketValueEurM: 16 },
    { pos: 'FW', role: 'ST', name: 'Sebastiano Esposito', age: 24, birthDateISO: '2002-07-02', nationality: 'Italia', heightCm: 186, weightKg: 79, ovr: 79, potential: 85, marketValueEurM: 18 },
  ],
  'AC Milan': [
    { pos: 'GK', role: 'GK', name: 'Mike Maignan', age: 31, birthDateISO: '1995-07-03', nationality: 'Prancis', heightCm: 191, weightKg: 89, ovr: 87, marketValueEurM: 35 },
    { pos: 'DF', role: 'CB', name: 'Fikayo Tomori', age: 28, birthDateISO: '1997-12-19', nationality: 'Inggris', heightCm: 185, weightKg: 79, ovr: 83, marketValueEurM: 32 },
    { pos: 'DF', role: 'CB', name: 'Strahinja Pavlovic', age: 25, birthDateISO: '2001-05-24', nationality: 'Serbia', heightCm: 194, weightKg: 86, foot: 'Kiri', ovr: 81, marketValueEurM: 28 },
    { pos: 'DF', role: 'CB', name: 'Mario Gila', age: 26, birthDateISO: '2000-08-29', nationality: 'Spanyol', heightCm: 185, weightKg: 78, ovr: 81, marketValueEurM: 28 },
    { pos: 'DF', role: 'LB', name: 'Pervis Estupinan', age: 28, birthDateISO: '1998-01-21', nationality: 'Ekuador', heightCm: 175, weightKg: 73, foot: 'Kiri', ovr: 81, marketValueEurM: 30 },
    { pos: 'MF', role: 'CM', name: 'Adrien Rabiot', age: 31, birthDateISO: '1995-04-03', nationality: 'Prancis', heightCm: 191, weightKg: 77, foot: 'Kiri', ovr: 83, marketValueEurM: 25 },
    { pos: 'MF', role: 'CDM', name: 'Ardon Jashari', age: 24, birthDateISO: '2002-07-30', nationality: 'Swiss', heightCm: 181, weightKg: 75, foot: 'Kiri', ovr: 81, potential: 86, marketValueEurM: 30 },
    { pos: 'MF', role: 'CM', name: 'Luka Modric', age: 41, birthDateISO: '1985-09-09', nationality: 'Kroasia', heightCm: 172, weightKg: 66, leftFoot: 4, rightFoot: 5, ovr: 81, marketValueEurM: 4 },
    { pos: 'FW', role: 'RW', name: 'Christian Pulisic', age: 28, birthDateISO: '1998-09-18', nationality: 'Amerika Serikat', heightCm: 177, weightKg: 73, ovr: 85, marketValueEurM: 55 },
    { pos: 'FW', role: 'ST', name: 'Goncalo Ramos', age: 25, birthDateISO: '2001-06-20', nationality: 'Portugal', heightCm: 185, weightKg: 79, ovr: 83, marketValueEurM: 48 },
    { pos: 'FW', role: 'LW', name: 'Rafael Leao', age: 27, birthDateISO: '1999-06-10', nationality: 'Portugal', heightCm: 188, weightKg: 81, ovr: 86, marketValueEurM: 75 },
    { pos: 'DF', role: 'CB', name: 'Matteo Gabbia', age: 27, birthDateISO: '1999-10-21', nationality: 'Italia', heightCm: 185, weightKg: 78, ovr: 80, marketValueEurM: 20 },
    { pos: 'MF', role: 'CM', name: 'Yunus Musah', age: 23, birthDateISO: '2002-11-29', nationality: 'Amerika Serikat', heightCm: 178, weightKg: 71, ovr: 79, marketValueEurM: 22 },
    { pos: 'MF', role: 'CM', name: 'Ruben Loftus-Cheek', age: 30, birthDateISO: '1996-01-23', nationality: 'Inggris', heightCm: 191, weightKg: 88, ovr: 80, marketValueEurM: 18 },
    { pos: 'FW', role: 'ST', name: 'Francesco Camarda', age: 18, birthDateISO: '2008-03-10', nationality: 'Italia', heightCm: 184, weightKg: 74, ovr: 76, potential: 90, marketValueEurM: 22 },
  ],
  Juventus: [
    { pos: 'GK', role: 'GK', name: 'Kamil Grabara', age: 27, birthDateISO: '1999-01-08', nationality: 'Polandia', heightCm: 195, weightKg: 84, ovr: 81, marketValueEurM: 20 },
    { pos: 'DF', role: 'RB', name: 'Pierre Kalulu', age: 26, birthDateISO: '2000-06-05', nationality: 'Prancis', heightCm: 182, weightKg: 76, ovr: 82, marketValueEurM: 32 },
    { pos: 'DF', role: 'CB', name: 'Federico Gatti', age: 28, birthDateISO: '1998-06-24', nationality: 'Italia', heightCm: 190, weightKg: 84, ovr: 81, marketValueEurM: 28 },
    { pos: 'DF', role: 'CB', name: 'Jhon Lucumi', age: 28, birthDateISO: '1998-06-26', nationality: 'Kolombia', heightCm: 187, weightKg: 82, foot: 'Kiri', ovr: 81, marketValueEurM: 24 },
    { pos: 'DF', role: 'LB', name: 'Andrea Cambiaso', age: 26, birthDateISO: '2000-02-20', nationality: 'Italia', heightCm: 182, weightKg: 73, foot: 'Keduanya', ovr: 83, marketValueEurM: 45 },
    { pos: 'MF', role: 'CDM', name: 'Manuel Locatelli', age: 28, birthDateISO: '1998-01-08', nationality: 'Italia', heightCm: 185, weightKg: 75, ovr: 83, marketValueEurM: 35 },
    { pos: 'MF', role: 'CM', name: 'Khephren Thuram', age: 25, birthDateISO: '2001-03-26', nationality: 'Prancis', heightCm: 192, weightKg: 80, ovr: 83, potential: 88, marketValueEurM: 45 },
    { pos: 'MF', role: 'CM', name: 'Weston McKennie', age: 28, birthDateISO: '1998-08-28', nationality: 'Amerika Serikat', heightCm: 185, weightKg: 84, ovr: 81, marketValueEurM: 28 },
    { pos: 'FW', role: 'RW', name: 'Francisco Conceicao', age: 23, birthDateISO: '2002-12-14', nationality: 'Portugal', heightCm: 170, weightKg: 65, foot: 'Kiri', ovr: 82, potential: 88, marketValueEurM: 42 },
    { pos: 'FW', role: 'ST', name: 'Randal Kolo Muani', age: 27, birthDateISO: '1998-12-05', nationality: 'Prancis', heightCm: 187, weightKg: 73, ovr: 83, marketValueEurM: 40 },
    { pos: 'FW', role: 'LW', name: 'Kenan Yildiz', age: 21, birthDateISO: '2005-05-04', nationality: 'Turki', heightCm: 187, weightKg: 77, foot: 'Keduanya', ovr: 84, potential: 92, marketValueEurM: 75 },
    { pos: 'GK', role: 'GK', name: 'Mattia Perin', age: 34, birthDateISO: '1992-11-10', nationality: 'Italia', heightCm: 188, weightKg: 77, ovr: 79, marketValueEurM: 4 },
    { pos: 'DF', role: 'CB', name: 'Lloyd Kelly', age: 28, birthDateISO: '1998-10-06', nationality: 'Inggris', heightCm: 190, weightKg: 78, foot: 'Kiri', ovr: 79, marketValueEurM: 18 },
    { pos: 'MF', role: 'CM', name: 'Douglas Luiz', age: 28, birthDateISO: '1998-05-09', nationality: 'Brasil', heightCm: 175, weightKg: 66, ovr: 81, marketValueEurM: 32 },
    { pos: 'FW', role: 'ST', name: 'Dusan Vlahovic', age: 26, birthDateISO: '2000-01-28', nationality: 'Serbia', heightCm: 190, weightKg: 88, foot: 'Kiri', ovr: 84, marketValueEurM: 50 },
    { pos: 'FW', role: 'ST', name: 'Nick Woltemade', age: 24, birthDateISO: '2002-02-14', nationality: 'Jerman', heightCm: 198, weightKg: 85, ovr: 80, potential: 85, marketValueEurM: 30 },
  ],
  Napoli: [
    { pos: 'GK', role: 'GK', name: 'Alex Meret', age: 29, birthDateISO: '1997-03-22', nationality: 'Italia', heightCm: 190, weightKg: 83, foot: 'Kiri', ovr: 82, marketValueEurM: 20 },
    { pos: 'DF', role: 'RB', name: 'Giovanni Di Lorenzo', age: 33, birthDateISO: '1993-08-04', nationality: 'Italia', heightCm: 183, weightKg: 83, ovr: 83, marketValueEurM: 14 },
    { pos: 'DF', role: 'CB', name: 'Alessandro Buongiorno', age: 27, birthDateISO: '1999-06-06', nationality: 'Italia', heightCm: 194, weightKg: 86, foot: 'Kiri', ovr: 85, marketValueEurM: 55 },
    { pos: 'DF', role: 'CB', name: 'Sam Beukema', age: 28, birthDateISO: '1998-11-17', nationality: 'Belanda', heightCm: 188, weightKg: 80, ovr: 81, marketValueEurM: 28 },
    { pos: 'DF', role: 'LB', name: 'Mathias Olivera', age: 29, birthDateISO: '1997-10-31', nationality: 'Uruguay', heightCm: 184, weightKg: 77, foot: 'Kiri', ovr: 81, marketValueEurM: 22 },
    { pos: 'MF', role: 'CDM', name: 'Stanislav Lobotka', age: 31, birthDateISO: '1994-11-25', nationality: 'Slovenia', heightCm: 170, weightKg: 68, ovr: 83, marketValueEurM: 25 },
    { pos: 'MF', role: 'CM', name: 'Scott McTominay', age: 29, birthDateISO: '1996-12-08', nationality: 'Skotlandia', heightCm: 193, weightKg: 88, ovr: 85, marketValueEurM: 50 },
    { pos: 'MF', role: 'CAM', name: 'Kevin De Bruyne', age: 35, birthDateISO: '1991-06-28', nationality: 'Belgia', heightCm: 181, weightKg: 70, leftFoot: 4, rightFoot: 5, ovr: 86, marketValueEurM: 18 },
    { pos: 'FW', role: 'RW', name: 'Matteo Politano', age: 33, birthDateISO: '1993-08-03', nationality: 'Italia', heightCm: 171, weightKg: 67, foot: 'Kiri', ovr: 81, marketValueEurM: 12 },
    { pos: 'FW', role: 'ST', name: 'Rasmus Hojlund', age: 23, birthDateISO: '2003-02-04', nationality: 'Denmark', heightCm: 191, weightKg: 85, foot: 'Kiri', ovr: 83, potential: 88, marketValueEurM: 52 },
    { pos: 'FW', role: 'LW', name: 'David Neres', age: 29, birthDateISO: '1997-03-03', nationality: 'Brasil', heightCm: 176, weightKg: 68, foot: 'Kiri', ovr: 82, marketValueEurM: 30 },
    { pos: 'GK', role: 'GK', name: 'Vanja Milinkovic-Savic', age: 29, birthDateISO: '1997-02-20', nationality: 'Serbia', heightCm: 202, weightKg: 92, ovr: 81, marketValueEurM: 16 },
    { pos: 'DF', role: 'CB', name: 'Amir Rrahmani', age: 32, birthDateISO: '1994-02-24', nationality: 'Albania', heightCm: 192, weightKg: 83, ovr: 81, marketValueEurM: 14 },
    { pos: 'MF', role: 'CM', name: 'Frank Anguissa', age: 30, birthDateISO: '1995-11-16', nationality: 'Prancis', heightCm: 184, weightKg: 78, ovr: 82, marketValueEurM: 28 },
    { pos: 'FW', role: 'LW', name: 'Noa Lang', age: 27, birthDateISO: '1999-06-17', nationality: 'Belanda', heightCm: 179, weightKg: 70, ovr: 80, marketValueEurM: 25 },
  ],
  'AS Roma': [
    { pos: 'GK', role: 'GK', name: 'Mile Svilar', age: 27, birthDateISO: '1999-08-27', nationality: 'Serbia', heightCm: 189, weightKg: 82, ovr: 84, marketValueEurM: 32 },
    { pos: 'DF', role: 'RB', name: 'Nahuel Molina', age: 28, birthDateISO: '1998-04-06', nationality: 'Argentina', heightCm: 175, weightKg: 70, ovr: 80, marketValueEurM: 22 },
    { pos: 'DF', role: 'CB', name: 'Gianluca Mancini', age: 30, birthDateISO: '1996-04-17', nationality: 'Italia', heightCm: 190, weightKg: 82, ovr: 82, marketValueEurM: 24 },
    { pos: 'DF', role: 'CB', name: 'Evan Ndicka', age: 27, birthDateISO: '1999-08-20', nationality: 'Prancis', heightCm: 192, weightKg: 82, foot: 'Kiri', ovr: 82, marketValueEurM: 30 },
    { pos: 'DF', role: 'LB', name: 'Devyne Rensch', age: 23, birthDateISO: '2003-01-18', nationality: 'Belanda', heightCm: 179, weightKg: 72, ovr: 79, marketValueEurM: 18 },
    { pos: 'MF', role: 'CDM', name: 'Manu Kone', age: 25, birthDateISO: '2001-05-17', nationality: 'Prancis', heightCm: 185, weightKg: 76, ovr: 83, potential: 87, marketValueEurM: 40 },
    { pos: 'MF', role: 'CM', name: 'Niccolo Pisilli', age: 22, birthDateISO: '2004-09-23', nationality: 'Italia', heightCm: 181, weightKg: 73, ovr: 79, potential: 87, marketValueEurM: 26 },
    { pos: 'MF', role: 'CAM', name: 'Lorenzo Pellegrini', age: 30, birthDateISO: '1996-06-19', nationality: 'Italia', heightCm: 186, weightKg: 77, ovr: 81, marketValueEurM: 20 },
    { pos: 'FW', role: 'RW', name: 'Matias Soule', age: 23, birthDateISO: '2003-04-15', nationality: 'Argentina', heightCm: 182, weightKg: 71, foot: 'Kiri', ovr: 81, potential: 87, marketValueEurM: 32 },
    { pos: 'FW', role: 'ST', name: 'Paulo Dybala', age: 32, birthDateISO: '1993-11-15', nationality: 'Argentina', heightCm: 177, weightKg: 75, foot: 'Kiri', ovr: 84, marketValueEurM: 15 },
    { pos: 'FW', role: 'LW', name: 'Donyell Malen', age: 27, birthDateISO: '1999-01-19', nationality: 'Belanda', heightCm: 178, weightKg: 74, ovr: 82, marketValueEurM: 32 },
    { pos: 'DF', role: 'CB', name: 'Leonardo Balerdi', age: 27, birthDateISO: '1999-01-26', nationality: 'Argentina', heightCm: 187, weightKg: 78, ovr: 81, marketValueEurM: 26 },
    { pos: 'MF', role: 'CDM', name: 'Bryan Cristante', age: 31, birthDateISO: '1995-03-03', nationality: 'Italia', heightCm: 186, weightKg: 80, ovr: 80, marketValueEurM: 14 },
    { pos: 'FW', role: 'ST', name: 'Santiago Castro', age: 22, birthDateISO: '2004-09-18', nationality: 'Argentina', heightCm: 179, weightKg: 74, ovr: 79, potential: 86, marketValueEurM: 28 },
  ],
  'Al-Hilal': [
    { pos: 'GK', role: 'GK', name: 'Yassine Bounou', age: 35, birthDateISO: '1991-04-05', nationality: 'Maroko', heightCm: 195, weightKg: 78, ovr: 84, marketValueEurM: 7 },
    { pos: 'DF', role: 'RB', name: 'Joao Cancelo', age: 32, birthDateISO: '1994-05-27', nationality: 'Portugal', heightCm: 182, weightKg: 74, ovr: 84, marketValueEurM: 16 },
    { pos: 'DF', role: 'CB', name: 'Kalidou Koulibaly', age: 35, birthDateISO: '1991-06-20', nationality: 'Senegal', heightCm: 186, weightKg: 89, ovr: 81, marketValueEurM: 6 },
    { pos: 'DF', role: 'CB', name: 'Hassan Tambakti', age: 27, birthDateISO: '1999-02-09', nationality: 'Arab Saudi', heightCm: 182, weightKg: 75, ovr: 76, marketValueEurM: 2.5 },
    { pos: 'DF', role: 'LB', name: 'Renan Lodi', age: 28, birthDateISO: '1998-04-08', nationality: 'Brasil', heightCm: 173, weightKg: 68, foot: 'Kiri', ovr: 79, marketValueEurM: 14 },
    { pos: 'MF', role: 'CDM', name: 'Ruben Neves', age: 29, birthDateISO: '1997-03-13', nationality: 'Portugal', heightCm: 180, weightKg: 80, ovr: 83, marketValueEurM: 28 },
    { pos: 'MF', role: 'CM', name: 'Sergej Milinkovic-Savic', age: 31, birthDateISO: '1995-02-27', nationality: 'Serbia', heightCm: 191, weightKg: 76, ovr: 84, marketValueEurM: 22 },
    { pos: 'MF', role: 'CAM', name: 'Malcom', age: 29, birthDateISO: '1997-02-26', nationality: 'Brasil', heightCm: 172, weightKg: 74, foot: 'Kiri', ovr: 82, marketValueEurM: 24 },
    { pos: 'FW', role: 'LW', name: 'Salem Al-Dawsari', age: 35, birthDateISO: '1991-08-19', nationality: 'Arab Saudi', heightCm: 171, weightKg: 72, ovr: 79, marketValueEurM: 2 },
    { pos: 'FW', role: 'RW', name: 'Kaio Cesar', age: 22, birthDateISO: '2004-02-15', nationality: 'Brasil', heightCm: 171, weightKg: 66, ovr: 78, potential: 84, marketValueEurM: 14 },
    { pos: 'FW', role: 'ST', name: 'Aleksandar Mitrovic', age: 32, birthDateISO: '1994-09-16', nationality: 'Serbia', heightCm: 189, weightKg: 90, ovr: 84, marketValueEurM: 22 },
    { pos: 'FW', role: 'ST', name: 'Marcos Leonardo', age: 23, birthDateISO: '2003-05-02', nationality: 'Brasil', heightCm: 175, weightKg: 70, ovr: 80, potential: 85, marketValueEurM: 24 },
    { pos: 'MF', role: 'CM', name: 'Mohamed Kanno', age: 32, birthDateISO: '1994-09-22', nationality: 'Arab Saudi', heightCm: 192, weightKg: 79, ovr: 76, marketValueEurM: 1.8 },
    { pos: 'GK', role: 'GK', name: 'Mohammed Al-Owais', age: 35, birthDateISO: '1991-10-10', nationality: 'Arab Saudi', heightCm: 187, weightKg: 78, ovr: 74, marketValueEurM: 0.7 },
  ],
  'Al-Nassr': [
    { pos: 'GK', role: 'GK', name: 'Bento Krepski', age: 27, birthDateISO: '1999-06-10', nationality: 'Brasil', heightCm: 190, weightKg: 82, ovr: 81, marketValueEurM: 15 },
    { pos: 'DF', role: 'RB', name: 'Sultan Al-Ghannam', age: 32, birthDateISO: '1994-05-06', nationality: 'Arab Saudi', heightCm: 173, weightKg: 69, ovr: 76, marketValueEurM: 2 },
    { pos: 'DF', role: 'CB', name: 'Mohamed Simakan', age: 26, birthDateISO: '2000-05-03', nationality: 'Prancis', heightCm: 187, weightKg: 82, ovr: 82, marketValueEurM: 30 },
    { pos: 'DF', role: 'CB', name: 'Inigo Martinez', age: 35, birthDateISO: '1991-05-17', nationality: 'Spanyol', heightCm: 182, weightKg: 76, foot: 'Kiri', ovr: 81, marketValueEurM: 5 },
    { pos: 'DF', role: 'LB', name: 'Nawaf Boushal', age: 27, birthDateISO: '1999-09-16', nationality: 'Arab Saudi', heightCm: 178, weightKg: 70, ovr: 74, marketValueEurM: 1.5 },
    { pos: 'MF', role: 'CDM', name: 'Samu Costa', age: 25, birthDateISO: '2000-11-27', nationality: 'Portugal', heightCm: 184, weightKg: 78, foot: 'Kiri', ovr: 79, marketValueEurM: 18 },
    { pos: 'MF', role: 'CM', name: 'Abdullah Al-Khaibari', age: 30, birthDateISO: '1996-08-16', nationality: 'Arab Saudi', heightCm: 175, weightKg: 70, ovr: 75, marketValueEurM: 1.5 },
    { pos: 'MF', role: 'CAM', name: 'Joao Felix', age: 26, birthDateISO: '1999-11-10', nationality: 'Portugal', heightCm: 181, weightKg: 70, ovr: 82, marketValueEurM: 30 },
    { pos: 'FW', role: 'RW', name: 'Kingsley Coman', age: 30, birthDateISO: '1996-06-13', nationality: 'Prancis', heightCm: 181, weightKg: 76, ovr: 83, marketValueEurM: 28 },
    { pos: 'FW', role: 'LW', name: 'Sadio Mane', age: 34, birthDateISO: '1992-04-10', nationality: 'Senegal', heightCm: 174, weightKg: 69, ovr: 82, marketValueEurM: 9 },
    { pos: 'FW', role: 'ST', name: 'Cristiano Ronaldo', age: 41, birthDateISO: '1985-02-05', nationality: 'Portugal', heightCm: 187, weightKg: 83, leftFoot: 4, rightFoot: 5, ovr: 85, marketValueEurM: 10 },
    { pos: 'FW', role: 'RW', name: 'Angelo Gabriel', age: 21, birthDateISO: '2004-12-21', nationality: 'Brasil', heightCm: 173, weightKg: 66, foot: 'Kiri', ovr: 77, potential: 85, marketValueEurM: 16 },
    { pos: 'DF', role: 'CB', name: 'Abdulelah Al-Amri', age: 29, birthDateISO: '1997-01-15', nationality: 'Arab Saudi', heightCm: 185, weightKg: 78, ovr: 74, marketValueEurM: 1.4 },
    { pos: 'GK', role: 'GK', name: 'Nawaf Al-Aqidi', age: 26, birthDateISO: '2000-05-10', nationality: 'Arab Saudi', heightCm: 186, weightKg: 77, ovr: 74, marketValueEurM: 1.2 },
  ],
  'Inter Miami': [
    { pos: 'GK', role: 'GK', name: 'Oscar Ustari', age: 40, birthDateISO: '1986-07-03', nationality: 'Argentina', heightCm: 183, weightKg: 82, ovr: 74, marketValueEurM: 0.4 },
    { pos: 'DF', role: 'RB', name: 'Marcelo Weigandt', age: 26, birthDateISO: '2000-01-11', nationality: 'Argentina', heightCm: 177, weightKg: 72, ovr: 74, marketValueEurM: 3.5 },
    { pos: 'DF', role: 'CB', name: 'Tomas Aviles', age: 22, birthDateISO: '2004-02-03', nationality: 'Argentina', heightCm: 186, weightKg: 78, ovr: 75, potential: 82, marketValueEurM: 6 },
    { pos: 'DF', role: 'CB', name: 'Maximiliano Falcon', age: 29, birthDateISO: '1997-05-01', nationality: 'Uruguay', heightCm: 179, weightKg: 77, ovr: 75, marketValueEurM: 3 },
    { pos: 'DF', role: 'LB', name: 'Jordi Alba', age: 37, birthDateISO: '1989-03-21', nationality: 'Spanyol', heightCm: 170, weightKg: 68, foot: 'Kiri', ovr: 79, marketValueEurM: 2 },
    { pos: 'MF', role: 'CDM', name: 'Sergio Busquets', age: 38, birthDateISO: '1988-07-16', nationality: 'Spanyol', heightCm: 189, weightKg: 76, ovr: 79, marketValueEurM: 1.8 },
    { pos: 'MF', role: 'CM', name: 'Federico Redondo', age: 23, birthDateISO: '2003-01-18', nationality: 'Argentina', heightCm: 188, weightKg: 76, ovr: 77, potential: 84, marketValueEurM: 9 },
    { pos: 'MF', role: 'CM', name: 'Telasco Segovia', age: 23, birthDateISO: '2003-04-02', nationality: 'Venezuela', heightCm: 176, weightKg: 71, ovr: 76, marketValueEurM: 4.5 },
    { pos: 'FW', role: 'RW', name: 'Lionel Messi', age: 39, birthDateISO: '1987-06-24', nationality: 'Argentina', heightCm: 170, weightKg: 72, foot: 'Kiri', leftFoot: 5, rightFoot: 4, ovr: 88, marketValueEurM: 16 },
    { pos: 'FW', role: 'LW', name: 'Tadeo Allende', age: 27, birthDateISO: '1999-02-20', nationality: 'Argentina', heightCm: 183, weightKg: 77, ovr: 75, marketValueEurM: 4.5 },
    { pos: 'FW', role: 'ST', name: 'Luis Suarez', age: 39, birthDateISO: '1987-01-24', nationality: 'Uruguay', heightCm: 182, weightKg: 83, ovr: 79, marketValueEurM: 2 },
    { pos: 'GK', role: 'GK', name: 'Drake Callender', age: 29, birthDateISO: '1997-10-07', nationality: 'Amerika Serikat', heightCm: 190, weightKg: 84, ovr: 74, marketValueEurM: 2 },
    { pos: 'DF', role: 'CB', name: 'Noah Allen', age: 22, birthDateISO: '2004-04-28', nationality: 'Yunani', heightCm: 176, weightKg: 70, foot: 'Kiri', ovr: 72, marketValueEurM: 2.2 },
    { pos: 'MF', role: 'CM', name: 'Benjamin Cremaschi', age: 21, birthDateISO: '2005-03-02', nationality: 'Amerika Serikat', heightCm: 180, weightKg: 72, ovr: 75, potential: 84, marketValueEurM: 6.5 },
  ],
  'Persib Bandung': [
    { pos: 'GK', role: 'GK', name: 'Teja Paku Alam', age: 32, birthDateISO: '1994-03-14', nationality: 'Indonesia', heightCm: 177, weightKg: 70, ovr: 71, marketValueEurM: 0.25 },
    { pos: 'DF', role: 'RB', name: 'Sandy Walsh', age: 31, birthDateISO: '1995-03-14', nationality: 'Indonesia', heightCm: 183, weightKg: 76, ovr: 75, marketValueEurM: 1.4 },
    { pos: 'DF', role: 'CB', name: 'Patricio Matricardi', age: 32, birthDateISO: '1994-01-07', nationality: 'Argentina', heightCm: 190, weightKg: 84, ovr: 73, marketValueEurM: 0.45 },
    { pos: 'DF', role: 'CB', name: 'Danijel Loncar', age: 29, birthDateISO: '1997-06-26', nationality: 'Kroasia', heightCm: 187, weightKg: 82, ovr: 73, marketValueEurM: 0.5 },
    { pos: 'DF', role: 'LB', name: 'Eliano Reijnders', age: 26, birthDateISO: '2000-10-23', nationality: 'Indonesia', heightCm: 174, weightKg: 68, foot: 'Keduanya', ovr: 73, marketValueEurM: 0.65 },
    { pos: 'MF', role: 'CDM', name: 'Thom Haye', age: 31, birthDateISO: '1995-02-09', nationality: 'Indonesia', heightCm: 187, weightKg: 77, ovr: 75, marketValueEurM: 1.3 },
    { pos: 'MF', role: 'CM', name: 'Marc Klok', age: 33, birthDateISO: '1993-04-20', nationality: 'Indonesia', heightCm: 177, weightKg: 74, ovr: 74, marketValueEurM: 0.45 },
    { pos: 'MF', role: 'CAM', name: 'Gakuto Notsuda', age: 32, birthDateISO: '1994-06-06', nationality: 'Jepang', heightCm: 177, weightKg: 70, foot: 'Kiri', ovr: 73, marketValueEurM: 0.55 },
    { pos: 'FW', role: 'RW', name: 'Beckham Putra', age: 25, birthDateISO: '2001-10-29', nationality: 'Indonesia', heightCm: 169, weightKg: 62, ovr: 73, potential: 80, marketValueEurM: 0.42 },
    { pos: 'FW', role: 'LW', name: 'Ragnar Oratmangoen', age: 28, birthDateISO: '1998-01-21', nationality: 'Indonesia', heightCm: 181, weightKg: 73, ovr: 74, marketValueEurM: 0.6 },
    { pos: 'FW', role: 'ST', name: 'Mariano Peralta', age: 28, birthDateISO: '1998-02-20', nationality: 'Argentina', heightCm: 182, weightKg: 78, ovr: 74, marketValueEurM: 0.55 },
    { pos: 'GK', role: 'GK', name: 'Fitrah Maulana', age: 20, birthDateISO: '2006-05-24', nationality: 'Indonesia', heightCm: 186, weightKg: 75, ovr: 67, potential: 77, marketValueEurM: 0.15 },
    { pos: 'DF', role: 'CB', name: 'Kakang Rudianto', age: 23, birthDateISO: '2003-02-02', nationality: 'Indonesia', heightCm: 185, weightKg: 75, ovr: 70, potential: 78, marketValueEurM: 0.28 },
    { pos: 'MF', role: 'CM', name: 'Adam Alis', age: 33, birthDateISO: '1993-12-19', nationality: 'Indonesia', heightCm: 174, weightKg: 69, ovr: 70, marketValueEurM: 0.25 },
    { pos: 'FW', role: 'ST', name: 'Balsa Sekulic', age: 28, birthDateISO: '1998-06-10', nationality: 'Serbia', heightCm: 192, weightKg: 84, ovr: 72, marketValueEurM: 0.35 },
  ],
  'Persija Jakarta': [
    { pos: 'GK', role: 'GK', name: 'Nadeo Argawinata', age: 29, birthDateISO: '1997-03-09', nationality: 'Indonesia', heightCm: 187, weightKg: 78, ovr: 72, marketValueEurM: 0.32 },
    { pos: 'DF', role: 'RB', name: 'Ilham Rio Fahmi', age: 25, birthDateISO: '2001-10-06', nationality: 'Indonesia', heightCm: 170, weightKg: 64, ovr: 71, marketValueEurM: 0.3 },
    { pos: 'DF', role: 'CB', name: 'Rizky Ridho', age: 25, birthDateISO: '2001-11-21', nationality: 'Indonesia', heightCm: 183, weightKg: 75, ovr: 76, potential: 83, marketValueEurM: 0.65 },
    { pos: 'DF', role: 'CB', name: 'Jordi Amat', age: 34, birthDateISO: '1992-03-21', nationality: 'Indonesia', heightCm: 185, weightKg: 78, ovr: 74, marketValueEurM: 0.6 },
    { pos: 'DF', role: 'LB', name: 'Pratama Arhan', age: 24, birthDateISO: '2001-12-21', nationality: 'Indonesia', heightCm: 172, weightKg: 64, foot: 'Kiri', ovr: 72, potential: 78, marketValueEurM: 0.35 },
    { pos: 'MF', role: 'CDM', name: 'Stjepan Loncar', age: 30, birthDateISO: '1996-11-10', nationality: 'Kroasia', heightCm: 187, weightKg: 80, foot: 'Kiri', ovr: 74, marketValueEurM: 0.55 },
    { pos: 'MF', role: 'CM', name: 'Hanif Sjahbandi', age: 29, birthDateISO: '1997-04-07', nationality: 'Indonesia', heightCm: 181, weightKg: 75, ovr: 70, marketValueEurM: 0.24 },
    { pos: 'MF', role: 'CAM', name: 'Rayhan Hannan', age: 22, birthDateISO: '2004-04-02', nationality: 'Indonesia', heightCm: 173, weightKg: 65, ovr: 71, potential: 79, marketValueEurM: 0.28 },
    { pos: 'FW', role: 'RW', name: 'Witan Sulaeman', age: 25, birthDateISO: '2001-10-08', nationality: 'Indonesia', heightCm: 170, weightKg: 64, foot: 'Kiri', ovr: 72, potential: 78, marketValueEurM: 0.35 },
    { pos: 'FW', role: 'LW', name: 'Shayne Pattynama', age: 28, birthDateISO: '1998-08-11', nationality: 'Indonesia', heightCm: 185, weightKg: 76, foot: 'Kiri', ovr: 72, marketValueEurM: 0.4 },
    { pos: 'FW', role: 'ST', name: 'Alexander Jeremejeff', age: 33, birthDateISO: '1993-10-12', nationality: 'Swedia', heightCm: 192, weightKg: 86, ovr: 74, marketValueEurM: 0.5 },
    { pos: 'GK', role: 'GK', name: 'Andritany Ardhiyasa', age: 35, birthDateISO: '1991-12-26', nationality: 'Indonesia', heightCm: 178, weightKg: 76, ovr: 69, marketValueEurM: 0.18 },
    { pos: 'DF', role: 'LB', name: 'Dony Tri Pamungkas', age: 21, birthDateISO: '2005-01-11', nationality: 'Indonesia', heightCm: 175, weightKg: 67, foot: 'Kiri', ovr: 70, potential: 80, marketValueEurM: 0.28 },
    { pos: 'FW', role: 'RW', name: 'Muhamad Zahaby Gholy', age: 18, birthDateISO: '2008-12-05', nationality: 'Indonesia', heightCm: 171, weightKg: 63, ovr: 67, potential: 81, marketValueEurM: 0.2 },
  ],
};

const ALL_REAL_CLUB_SEEDS: Record<string, RawPlayerSeed[]> = {
  ...REAL_CLUB_SEEDS,
  ...EUROPE_CLUB_SEEDS,
  ...AMERICAS_ASIA_CLUB_SEEDS,
  ...INDONESIA_CLUB_SEEDS,
};

/**
 * Clean, ordinary, culturally authentic name pools (24 first x 24 last = 576+ combinations per country)
 * with ZERO superstar/celebrity clone names.
 */
const FIRST_NAMES_BY_COUNTRY: Record<string, string[]> = {
  Inggris: ['Oliver', 'George', 'Arthur', 'Noah', 'Charlie', 'Alfie', 'Oscar', 'Leo', 'Henry', 'Archie', 'Thomas', 'Edward', 'James', 'William', 'Daniel', 'Samuel', 'Ben', 'Joshua', 'Jacob', 'Ethan', 'Lucas', 'Max', 'Owen', 'Nathan'],
  Spanyol: ['Alvaro', 'Carlos', 'Hugo', 'Pablo', 'Iker', 'Unai', 'Sergio', 'Mateo', 'Adrian', 'Lucas', 'Javier', 'Daniel', 'David', 'Miguel', 'Diego', 'Raul', 'Ivan', 'Mario', 'Ruben', 'Marcos', 'Jorge', 'Oscar', 'Gonzalo', 'Victor'],
  Jerman: ['Lukas', 'Jonas', 'Maximilian', 'Felix', 'Leon', 'Tim', 'Julian', 'Niklas', 'Tobias', 'Paul', 'Elias', 'Ben', 'Moritz', 'Philipp', 'Jan', 'Fabian', 'Sebastian', 'Jakob', 'Finn', 'Robin', 'Marvin', 'Patrick', 'Kevin', 'Dennis'],
  Italia: ['Marco', 'Lorenzo', 'Matteo', 'Federico', 'Andrea', 'Davide', 'Simone', 'Giacomo', 'Luca', 'Alessandro', 'Francesco', 'Riccardo', 'Tommaso', 'Edoardo', 'Stefano', 'Filippo', 'Michele', 'Nicola', 'Gabriele', 'Daniele', 'Alberto', 'Cristian', 'Claudio', 'Enrico'],
  Prancis: ['Theo', 'Hugo', 'Enzo', 'Clement', 'Baptiste', 'Maxime', 'Rayan', 'Julien', 'Romain', 'Nicolas', 'Thomas', 'Alexandre', 'Quentin', 'Mathieu', 'Guillaume', 'Bastien', 'Damien', 'Florian', 'Adrien', 'Benjamin', 'Pierre', 'Louis', 'Valentin', 'Sami'],
  Portugal: ['Joao', 'Diogo', 'Tiago', 'Rafael', 'Goncalo', 'Nuno', 'Pedro', 'Andre', 'Ruben', 'Miguel', 'Rodrigo', 'Duarte', 'Tomas', 'Henrique', 'Filipe', 'Vasco', 'Martim', 'Simao', 'Ricardo', 'Luis', 'Daniel', 'Hugo', 'Marco', 'Afonso'],
  Belanda: ['Daan', 'Sem', 'Bram', 'Tijn', 'Luuk', 'Jeroen', 'Niels', 'Sven', 'Thijs', 'Koen', 'Lars', 'Stijn', 'Jesse', 'Wouter', 'Milan', 'Ruben', 'Joost', 'Bas', 'Tim', 'Rick', 'Pim', 'Tom', 'Jasper', 'Martijn'],
  Brasil: ['Gabriel', 'Lucas', 'Matheus', 'Rafael', 'Pedro', 'Thiago', 'Bruno', 'Igor', 'Caio', 'Felipe', 'Gustavo', 'Eduardo', 'Henrique', 'Leonardo', 'Rodrigo', 'Marcelo', 'Danilo', 'Fernando', 'Guilherme', 'Murilo', 'Vinicio', 'Renato', 'Fabio', 'Andre'],
  Argentina: ['Julian', 'Mateo', 'Valentino', 'Nahuel', 'Facundo', 'Franco', 'Joaquin', 'Tomas', 'Santiago', 'Agustin', 'Ignacio', 'Lucas', 'Nicolas', 'Ezequiel', 'Gonzalo', 'Matias', 'Ramiro', 'Leandro', 'Martin', 'Federico', 'Juan', 'Pablo', 'Gaston', 'Rodrigo'],
  'Amerika Serikat': ['Tyler', 'Christian', 'Brandon', 'Caleb', 'Jordan', 'Ethan', 'Dylan', 'Owen', 'Austin', 'Connor', 'Grant', 'Evan', 'Nolan', 'Ryan', 'Logan', 'Trevor', 'Carter', 'Hunter', 'Blake', 'Chase', 'Miles', 'Gavin', 'Garrett', 'Tanner'],
  'Arab Saudi': ['Firas', 'Hassan', 'Saud', 'Abdulrahman', 'Nasser', 'Mohammed', 'Sultan', 'Khalid', 'Fahad', 'Tariq', 'Nawaf', 'Faisal', 'Omar', 'Abdullah', 'Yasser', 'Turki', 'Mansour', 'Rakan', 'Bader', 'Majed', 'Sami', 'Ziyad', 'Saad', 'Waleed'],
  Jepang: ['Takumi', 'Ritsu', 'Koji', 'Yuto', 'Hiroki', 'Daichi', 'Kento', 'Shota', 'Ren', 'Haruto', 'Sota', 'Kaito', 'Yuki', 'Ryota', 'Koki', 'Naoki', 'Taichi', 'Kazuki', 'Kenji', 'Keisuke', 'Tatsuya', 'Shun', 'Riku', 'Masato'],
  'Korea Selatan': ['Min-ho', 'Seung-woo', 'Ji-hoon', 'Hyun-woo', 'Dong-hyuk', 'Jae-hoon', 'Jun-ho', 'Sang-hoon', 'Tae-yang', 'Woo-jin', 'Young-min', 'Jin-hyuk', 'Kyung-min', 'Si-woo', 'Do-hyun', 'Hyeon-tae', 'Sung-min', 'Chang-hoon', 'Min-seok', 'Joon-hyung', 'Hae-sung', 'Yeong-jae', 'Seok-jin', 'Gi-tae'],
  Thailand: ['Sarach', 'Peeradon', 'Pansa', 'Ekanit', 'Worachit', 'Nitipong', 'Suphan', 'Tanaboon', 'Korrakot', 'Phitiwat', 'Nattapon', 'Channarong', 'Sasalak', 'Thitipan', 'Narubadin', 'Pathompol', 'Adisorn', 'Jakkaphan', 'Kittipong', 'Patiwat', 'Bordin', 'Teeraphol', 'Sivakorn', 'Chatchai'],
  Indonesia: ['Bagas', 'Rendi', 'Deni', 'Arif', 'Fajar', 'Dimas', 'Rafi', 'Bayu', 'Ilham', 'Eko', 'Teguh', 'Wahyu', 'Agung', 'Hendra', 'Rizki', 'Syaiful', 'Aditya', 'Galih', 'Yoga', 'Farhan', 'Naufal', 'Taufik', 'Cahyadi', 'Darmawan'],
  Maroko: ['Youssef', 'Bilal', 'Ilias', 'Hamza', 'Mehdi', 'Karim', 'Tariq', 'Amine', 'Nabil', 'Rachid', 'Samir', 'Soufiane', 'Walid', 'Zakaria', 'Anass', 'Ismail', 'Ayoub', 'Oussama', 'Reda', 'Yassine', 'Adil', 'Mounir', 'Marouane', 'Chadi'],
  Senegal: ['Pape', 'Ismaila', 'Iliman', 'Idrissa', 'Lamine', 'Habib', 'Cheikh', 'Moussa', 'Boulaye', 'Krepin', 'Mamadou', 'Ousmane', 'Ibrahima', 'Abdoulaye', 'Babacar', 'Modou', 'Saliou', 'Youssouf', 'Diao', 'Pathé', 'Aliou', 'Seydou', 'Malick', 'Fode'],
  Nigeria: ['Samuel', 'Ola', 'Frank', 'Taiwo', 'Kelechi', 'Chinedu', 'Emeka', 'Ibrahim', 'Tunde', 'Sadiq', 'Umar', 'Emmanuel', 'Kenneth', 'Moses', 'Chidi', 'Bamidele', 'Ayodeji', 'Femi', 'Akin', 'Obinna', 'Nnamdi', 'Seun', 'Kola', 'Rotimi'],
  Mesir: ['Omar', 'Mostafa', 'Tarek', 'Ahmed', 'Ramadan', 'Emam', 'Hamdy', 'Mahmoud', 'Karim', 'Yasser', 'Hossam', 'Sherif', 'Amr', 'Bassem', 'Marwan', 'Walid', 'khaled', 'Islam', 'Nasser', 'Ayman', 'Hazem', 'Gamal', 'Sayed', 'Hany'],
  Kolombia: ['Luis', 'Richard', 'Daniel', 'Jhon', 'Yaser', 'Rafael', 'Juan', 'Mateo', 'Andres', 'Camilo', 'Felipe', 'Sebastian', 'Carlos', 'Kevin', 'Brayan', 'Edwin', 'Oscar', 'Harold', 'Deiver', 'Duvan', 'Cristian', 'Jorge', 'Alvaro', 'Miguel'],
  Uruguay: ['Federico', 'Ronald', 'Manuel', 'Rodrigo', 'Maximiliano', 'Facundo', 'Nahitan', 'Santiago', 'Diego', 'Matias', 'Lucas', 'Agustin', 'Sebastian', 'Nicolas', 'Bruno', 'Gaston', 'Joaquin', 'Emiliano', 'Franco', 'Guillermo', 'Mauricio', 'Cesar', 'Ignacio', 'Fabricio'],
  Meksiko: ['Edson', 'Johan', 'Cesar', 'Luis', 'Orbelin', 'Alexis', 'Roberto', 'Diego', 'Jesus', 'Fernando', 'Carlos', 'Jorge', 'Erick', 'Uriel', 'israel', 'Alan', 'kevin', 'omar', 'hectore', 'Andres', 'Gerardo', 'Hector', 'Angel', 'Rafael'],
  Kroasia: ['Mateo', 'Lovro', 'Martin', 'Dominik', 'Mario', 'Ante', 'Petar', 'Ivan', 'Marko', 'Josip', 'Luka', 'Nikola', 'Dario', 'Borna', 'Kristijan', 'Filip', 'Marin', 'Bruno', 'Tomislav', 'Stjepan', 'Domagoj', 'Andrej', 'Kresimir', 'Zvonimir'],
  Australia: ['Craig', 'Riley', 'Aziz', 'Keanu', 'Jordan', 'Mitchell', 'Brandon', 'Connor', 'Callum', 'Lachlan', 'Dylan', 'Liam', 'Nathaniel', 'Cameron', 'Aiden', 'thomas', 'Ryan', 'Matthew', 'Jacob', 'Samuel', 'Dean', 'Luke', 'Trent', 'Joel'],
  Swedia: ['Dejan', 'Lucas', 'Anthony', 'Emil', 'Hugo', 'Yasin', 'Jesper', 'Erik', 'Filip', 'Johan', 'Oskar', 'Gustav', 'Robin', 'Henrik', 'Mattias', 'Sebastian', 'Anton', 'Simon', 'Tobias', 'Albin', 'Carl', 'Linus', 'Mikael', 'Jonas'],
  Denmark: ['Rasmus', 'Christian', 'Mikkel', 'Joachim', 'Kasper', 'Andreas', 'Jonas', 'Patrick', 'Victor', 'Mads', 'Mathias', 'Frederik', 'Nikolaj', 'Anders', 'Emil', 'Jacob', 'Simon', 'Thomas', 'Oliver', 'Tobias', 'Magnus', 'Alexander', 'Jeppe', 'Soren'],
  Swiss: ['Manuel', 'Yann', 'Breel', 'Ruben', 'Fabian', 'Denis', 'Ardon', 'Zeki', 'Silvan', 'Loris', 'Nico', 'Michel', 'Kevin', 'cedric', 'Remo', 'Luca', 'Matteo', 'Joel', 'Simon', 'Noah', 'Eray', 'Jan', 'Becir', 'Leonidas'],
  Malaysia: ['Arif', 'Faisal', 'Syihan', 'Safawi', 'Akhyar', 'Darren', 'Shahrul', 'Dominic', 'Daniel', 'Stuart', 'Brendan', 'Syafiq', 'Norshahrul', 'Haziq', 'Khuzaimi', 'Azam', 'Fazly', 'Adib', 'Zafuan', 'Haqimi', 'Izham', 'Afiq', 'Irfan', 'Harith'],
  Vietnam: ['Quang Hai', 'Hoang Duc', 'Tien Linh', 'Van Hau', 'Cong Phuong', 'Tuan Hai', 'Hung Dung', 'Ngoc Hai', 'Van Lam', 'Duy Manh', 'Van Thanh', 'Thanh Chung', 'Tuan Anh', 'Duc Chien', 'Minh Vuong', 'Hai Long', 'Van Toan', 'Viet Anh', 'Thanh Binh', 'Thai Son', 'Dinh Bac', 'Van Khang', 'Van Truong', 'Ngoc Tan'],
};

const LAST_NAMES_BY_COUNTRY: Record<string, string[]> = {
  Inggris: ['Smith', 'Taylor', 'Edwards', 'Bennett', 'Cooper', 'Ward', 'Brooks', 'Mitchell', 'Davies', 'Roberts', 'Turner', 'Clarke', 'Wright', 'Evans', 'Hughes', 'Harrison', 'Carter', 'Green', 'Baker', 'Foster', 'Pearson', 'Fletcher', 'Barton', 'Chapman'],
  Spanyol: ['Garcia', 'Lopez', 'Martinez', 'Sanchez', 'Torres', 'Ruiz', 'Navarro', 'Moreno', 'Alonso', 'Vargas', 'Fernandez', 'Diaz', 'Romero', 'Gomez', 'Jimenez', 'Munoz', 'Dominguez', 'Gil', 'Serrano', 'Molina', 'Blanco', 'Castro', 'Ortega', 'Ortiz'],
  Jerman: ['Muller', 'Weber', 'Becker', 'Hoffmann', 'Schulz', 'Richter', 'Bauer', 'Klein', 'Wolf', 'Neumann', 'Schmidt', 'Fischer', 'Wagner', 'Koch', 'Schafer', 'Hartmann', 'Lange', 'Krause', 'Lehmann', 'Kohler', 'Meyer', 'Zimmermann', 'Braun', 'Kruger'],
  Italia: ['Rossi', 'Russo', 'Esposito', 'Bianchi', 'Romano', 'Ricci', 'Conti', 'Moretti', 'Barbieri', 'Lombardi', 'Ferrari', 'Colombo', 'Marino', 'Greco', 'Bruno', 'Gallo', 'Costa', 'Giordano', 'Mancini', 'Rizzo', 'De Luca', 'Santoro', 'Marchetti', 'Bellini'],
  Prancis: ['Martin', 'Bernard', 'Dubois', 'Moreau', 'Laurent', 'Lefebvre', 'Roux', 'Fournier', 'Mercier', 'Dupont', 'Lambert', 'Bonnet', 'Francois', 'Girard', 'Andre', 'Lemaire', 'Chevalier', 'Garnier', 'Faure', 'Perrin', 'Clement', 'Morin', 'Blanc', 'Gauthier'],
  Portugal: ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Martins', 'Sousa', 'Carvalho', 'Teixeira', 'Rodrigues', 'Almeida', 'Ribeiro', 'Lopes', 'Gomes', 'Marques', 'Alves', 'Mendes', 'Barbosa', 'Pinto', 'Correia', 'Nunes', 'Cardoso', 'Vieira'],
  Belanda: ['De Vries', 'Bakker', 'Visser', 'Meijer', 'De Boer', 'Mulder', 'Bos', 'Kramer', 'Hendriks', 'Jansen', 'Van den Berg', 'Dekker', 'Brouwer', 'De Groot', 'Kok', 'Smit', 'Schouten', 'Van der Linden', 'Koster', 'Vermeer', 'Post', 'Willems', 'Kuiper', 'Veenstra'],
  Brasil: ['Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Almeida', 'Ferreira', 'Ribeiro', 'Cardoso', 'Rocha', 'Martins', 'Barbosa', 'Lima', 'Gomes', 'Carvalho', 'Mendes', 'Nunes', 'Araujo', 'Monteiro', 'Teixeira', 'Moreira', 'Campos', 'Vieira'],
  Argentina: ['Romero', 'Martinez', 'Gomez', 'Gonzalez', 'Rodriguez', 'Lopez', 'Diaz', 'Pereyra', 'Benitez', 'Sosa', 'Ruiz', 'Rojas', 'Acosta', 'Molina', 'Castro', 'Medina', 'Ortiz', 'Vera', 'Silva', 'Cabrera', 'Flores', 'Gimenez', 'Vega', 'Suarez'],
  'Amerika Serikat': ['Adams', 'Miller', 'Johnson', 'Clark', 'Robinson', 'Carter', 'Morris', 'Turner', 'Parker', 'Murphy', 'Walker', 'Scott', 'Stewart', 'Rogers', 'Reed', 'Bailey', 'Cooper', 'Howard', 'Ward', 'Brooks', 'Kelly', 'Price', 'Bennett', 'Wood'],
  'Arab Saudi': ['Al-Malki', 'Al-Qahtani', 'Al-Harbi', 'Al-Ghamdi', 'Al-Zahrani', 'Al-Otaibi', 'Al-Shamrani', 'Al-Shehri', 'Al-Subaie', 'Al-Dosari', 'Al-Anazi', 'Al-Mutairi', 'Al-Shammari', 'Al-Tamimi', 'Al-Mansour', 'Al-Rashid', 'Al-Sulaiman', 'Al-Johani', 'Al-Saleh', 'Al-Khalidi', 'Al-Juhani', 'Al-Amoudi', 'Al-Yami', 'Al-Qarni'],
  Jepang: ['Tanaka', 'Sato', 'Suzuki', 'Takahashi', 'Watanabe', 'Ito', 'Yamamoto', 'Nakamura', 'Kobayashi', 'Kato', 'Yoshida', 'Yamada', 'Sasaki', 'Yamaguchi', 'Matsumoto', 'Inoue', 'Kimura', 'Hayashi', 'Shimizu', 'Yamazaki', 'Ikeda', 'Hashimoto', 'Ishikawa', 'Ogawa'],
  'Korea Selatan': ['Kim', 'Lee', 'Park', 'Jeong', 'Cho', 'Bae', 'Kwon', 'Seol', 'Yoon', 'Jang', 'Lim', 'Han', 'Oh', 'Seo', 'Shin', 'Song', 'Ahn', 'Hwang', 'Kang', 'Ryu', 'Moon', 'Ko', 'Baek', 'Nam'],
  Thailand: ['Promsrikaew', 'Hemviboon', 'Kaman', 'Panya', 'Thongsong', 'Anan', 'Puangchan', 'Selanon', 'Notchaiya', 'Srisai', 'Kerdkaew', 'Chaidet', 'Prathum', 'Boonmee', 'Sukhum', 'Chantaburi', 'Kaewpanya', 'Srichan', 'Wongsawat', 'Phasuk', 'Sombut', 'Nontasila', 'Bureerat', 'Channgom'],
  Indonesia: ['Wijaya', 'Saputra', 'Ramadhan', 'Kurniawan', 'Hidayat', 'Santoso', 'Nugroho', 'Maulana', 'Setiawan', 'Pratama', 'Purnama', 'Firmansyah', 'Utama', 'Wibowo', 'Suryadi', 'Kusuma', 'Permana', 'Haryanto', 'Putra', 'Gunawan', 'Sulaiman', 'Hartono', 'Syahputra', 'Lesmana'],
  Maroko: ['Ziyech', 'Mazraoui', 'El Kaabi', 'Bounou', 'Tissoudali', 'Dari', 'Attiyat', 'Aboukhlal', 'Rahimi', 'Chibi', 'El Arabi', 'Fajr', 'Feddal', 'Saiss', 'Bennasser', 'Lazaar', 'Ennafati', 'Khadrouf', 'Boulahroud', 'Nouri', 'Haddad', 'Tannane', 'Zouhair', 'Benali'],
  Senegal: ['Ndiaye', 'Gueye', 'Mendy', 'Diallo', 'Camara', 'Cisse', 'Kouyate', 'Sabaly', 'Sane', 'Gomis', 'Diouf', 'Sarr', 'Ba', 'Diagne', 'Faye', 'Mbaye', 'Seck', 'Thiam', 'Toure', 'Sow', 'Niasse', 'Ballo', 'Fall', 'Bamba'],
  Nigeria: ['Ndidi', 'Chukwueze', 'Bassey', 'Aina', 'Awoniyi', 'Onyeka', 'Uzoho', 'Okonkwo', 'Ajayi', 'Troost', 'Simon', 'Musa', 'Balogun', 'Etebo', 'Aribo', 'Dennis', 'Moffi', 'Onuachu', 'Sanusi', 'Collins', 'Omeruo', 'Iheanacho', 'Kalu', 'Nwakali'],
  Mesir: ['Hamed', 'Sobhi', 'Fathi', 'El Shenawy', 'Abdelmonem', 'Ashour', 'Tawfik', 'Gabr', 'Hegazi', 'Fattouh', 'Mohsen', 'Koka', 'Soliman', 'Magdy', 'Warda', 'El Said', 'Gomaa', 'Hamdi', 'Mansour', 'Nabil', 'Shikabala', 'Ibrahim', 'Zaki', 'Refaat'],
  Kolombia: ['Cardona', 'Asprilla', 'Castano', 'Arias', 'Barrios', 'Quintero', 'Mojica', 'Uribe', 'Borja', 'Muriel', 'Zapata', 'Cuesta', 'Mina', 'Tesillo', 'Cantillo', 'Moreno', 'Palacios', 'Renteria', 'Medina', 'Fabra', 'Carrascal', 'Sinisterra', 'Bacca', 'Campuzano'],
  Uruguay: ['Olivera', 'De la Cruz', 'Pellistri', 'Caceres', 'Torreira', 'Vecino', 'Saracchi', 'Varela', 'Nandez', 'Lemos', 'Cabrera', 'Bueno', 'Mendez', 'Rodriguez', 'Pereiro', 'Ramirez', 'Rossi', 'Gomez', 'Alvarez', 'Gonzalez', 'Silva', 'Coates', 'Godin', 'Ramos'],
  Meksiko: ['Vasquez', 'Montes', 'Chavez', 'Pineda', 'Ochoa', 'Vega', 'Sanchez', 'Romo', 'Gallardo', 'Arteaga', 'Reyes', 'Moreno', 'Guardado', 'Herrera', 'Gutierrez', 'Lainez', 'Antuna', 'Martin', 'Rodriguez', 'Aguirre', 'Corona', 'Salcedo', 'Araujo', 'Pizarro'],
  Kroasia: ['Baturina', 'Brozovic', 'Sucic', 'Pasalic', 'Vlasic', 'Vida', 'Lovren', 'Badelj', 'Orsic', 'Rebic', 'Pjaca', 'Caleta', 'Pongracic', 'Erlic', 'Brekalo', 'Ivanusec', 'Vrsaljko', 'Jedvaj', 'Barisic', 'Mitrovic', 'Kalinic', 'Ivušić', 'Labrovic', 'Babic'],
  Australia: ['Goodwin', 'McGree', 'Behich', 'Baccus', 'Circati', 'Bos', 'Duke', 'Maclaren', 'Leckie', 'Mooy', 'Luongo', 'Boyle', 'Taggart', 'Degenek', 'Wright', 'Grant', 'Karacic', 'Strain', 'Metcalfe', 'O\'Neill', 'Rowles', 'Burgess', 'Tilio', 'Hrustic'],
  Swedia: ['Bergvall', 'Forsberg', 'Larsson', 'Ayari', 'Lindelof', 'Olsen', 'Augustinsson', 'Krafth', 'Svanberg', 'Cajuste', 'Claesson', 'Quaison', 'Ekdal', 'Helander', 'Jansson', 'Olsson', 'Rohden', 'Karlsson', 'Gudmundsson', 'Hien', 'Saletros', 'Nanasi', 'Eliasson', 'Holm'],
  Denmark: ['Norgaard', 'Schmeichel', 'Christensen', 'Wind', 'Dorgu', 'Wass', 'Delaney', 'Skov', 'Poulsen', 'Dolberg', 'Braithwaite', 'Stryger', 'Vestergaard', 'Kjaer', 'Nelsson', 'Kristiansen', 'Bah', 'Lindstrom', 'Billing', 'Jensen', 'Rasmussen', 'Bruun', 'Olsen', 'Kvistgaarden'],
  Swiss: ['Vargas', 'Schar', 'Zakaria', 'Jashari', 'Amdouni', 'Rodriguez', 'Elvedi', 'Freuler', 'Shaqiri', 'Widmer', 'Steffen', 'Sow', 'Okafor', 'Zuber', 'Fernandes', 'Seferovic', 'Gavranovic', 'Mbabu', 'Lotomba', 'Kobel', 'Mvogo', 'Omlin', 'Zesiger', 'Rieder'],
  Malaysia: ['Ong', 'Rasid', 'Lok', 'Zainon', 'Ghazali', 'Aziz', 'Saad', 'Azman', 'Kamarudin', 'Bakri', 'Radzak', 'Zainal', 'Mansor', 'Hashim', 'Ismail', 'Mahali', 'Sumareh', 'De Paula', 'Velazquez', 'Endrick', 'Wilkin', 'Lambert', 'Ting', 'Khuzaimi'],
  Vietnam: ['Nguyen', 'Pham', 'Tran', 'Hoang', 'Doan', 'Bui', 'Dang', 'Que', 'Phan', 'Vu', 'Le', 'Do', 'Ngo', 'Duong', 'Ho', 'Luong', 'Truong', 'Dinh', 'Vo', 'Huynh', 'Cao', 'Mai', 'Ly', 'Khuat'],
};

const REGIONAL_FOREIGN_NATIONALITIES: Record<string, string[]> = {
  Inggris: ['Inggris', 'Irlandia', 'Skotlandia', 'Prancis', 'Belanda', 'Portugal', 'Brasil', 'Nigeria'],
  Spanyol: ['Spanyol', 'Argentina', 'Portugal', 'Prancis', 'Maroko', 'Kolombia', 'Uruguay'],
  Jerman: ['Jerman', 'Austria', 'Swiss', 'Jepang', 'Denmark', 'Belanda', 'Kroasia'],
  Italia: ['Italia', 'Argentina', 'Brasil', 'Prancis', 'Kroasia', 'Senegal', 'Polandia'],
  Prancis: ['Prancis', 'Senegal', 'Maroko', 'Pantai Gading', 'Belgia', 'Brasil', 'Aljazair'],
  Portugal: ['Portugal', 'Brasil', 'Angola', 'Tanjung Verde', 'Spanyol', 'Uruguay'],
  Belanda: ['Belanda', 'Belgia', 'Denmark', 'Jerman', 'Indonesia', 'Swedia'],
  Brasil: ['Brasil', 'Argentina', 'Uruguay', 'Kolombia', 'Paraguay', 'Ekuador'],
  'Amerika Serikat': ['Amerika Serikat', 'Kanada', 'Meksiko', 'Kolombia', 'Argentina', 'Inggris'],
  'Arab Saudi': ['Arab Saudi', 'Brasil', 'Maroko', 'Mesir', 'Senegal', 'Nigeria', 'Portugal'],
  Jepang: ['Jepang', 'Brasil', 'Korea Selatan', 'Australia', 'Thailand'],
  Thailand: ['Thailand', 'Brasil', 'Jepang', 'Korea Selatan', 'Indonesia', 'Vietnam'],
  Indonesia: ['Indonesia', 'Brasil', 'Jepang', 'Portugal', 'Kroasia', 'Belanda', 'Argentina'],
};

function sanitizeFirstCapital(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const DIVERSE_ACADEMY_NATIONALITIES = Object.keys(FIRST_NAMES_BY_COUNTRY);

export function pickNameForNationality(nationality: string, seed: number): string {
  const firsts = FIRST_NAMES_BY_COUNTRY[nationality] || FIRST_NAMES_BY_COUNTRY.Indonesia;
  const lasts = LAST_NAMES_BY_COUNTRY[nationality] || LAST_NAMES_BY_COUNTRY.Indonesia;
  const fName = sanitizeFirstCapital(firsts[Math.abs(seed * 3 + 1) % firsts.length]);
  const lName = lasts[Math.abs(seed * 7 + 5) % lasts.length];
  return `${fName} ${lName}`;
}

export function collectUsedPlayerNames(
  career: Pick<CareerState, 'squads' | 'academyPlayers' | 'transferPool'>
): Set<string> {
  const used = new Set<string>();
  Object.values(career.squads || {}).forEach((sq) =>
    sq.forEach((p) => {
      if (p?.name) used.add(p.name.trim().toLowerCase());
    })
  );
  (career.academyPlayers || []).forEach((p) => {
    if (p?.name) used.add(p.name.trim().toLowerCase());
  });
  (career.transferPool || []).forEach((p) => {
    if (p?.name) used.add(p.name.trim().toLowerCase());
  });
  return used;
}

export function pickUniqueNameForNationality(
  nationality: string,
  seed: number,
  usedNames: Set<string>
): string {
  const firsts = FIRST_NAMES_BY_COUNTRY[nationality] || FIRST_NAMES_BY_COUNTRY.Indonesia;
  const lasts = LAST_NAMES_BY_COUNTRY[nationality] || LAST_NAMES_BY_COUNTRY.Indonesia;

  for (let attempt = 0; attempt < firsts.length * lasts.length; attempt++) {
    const fi = Math.abs(seed * 3 + 1 + attempt * 7) % firsts.length;
    const li = Math.abs(seed * 7 + 5 + Math.floor(attempt / firsts.length) * 5 + attempt * 3) % lasts.length;
    const candidate = `${sanitizeFirstCapital(firsts[fi])} ${lasts[li]}`;
    const key = candidate.trim().toLowerCase();
    if (!usedNames.has(key)) {
      usedNames.add(key);
      return candidate;
    }
  }

  // Combinatorial double-given or compound surname fallback (never numbered or 'Jr')
  for (let extra = 0; extra < 400; extra++) {
    const f1 = sanitizeFirstCapital(firsts[(Math.abs(seed) + extra * 3) % firsts.length]);
    const f2 = sanitizeFirstCapital(firsts[(Math.abs(seed * 2) + extra * 5 + 1) % firsts.length]);
    const l1 = lasts[(Math.abs(seed * 3) + extra * 7) % lasts.length];
    const candidate = f1 === f2 ? `${f1} ${l1} ${lasts[(extra + 2) % lasts.length]}` : `${f1} ${f2} ${l1}`;
    const key = candidate.trim().toLowerCase();
    if (!usedNames.has(key)) {
      usedNames.add(key);
      return candidate;
    }
  }

  const finalName = `${pickNameForNationality(nationality, seed + usedNames.size)} ${lasts[usedNames.size % lasts.length]}`;
  usedNames.add(finalName.trim().toLowerCase());
  return finalName;
}

const POSITION_TEMPLATE: { pos: PositionGroup; role: string }[] = [
  { pos: 'GK', role: 'GK' },
  { pos: 'DF', role: 'RB' },
  { pos: 'DF', role: 'CB' },
  { pos: 'DF', role: 'CB' },
  { pos: 'DF', role: 'LB' },
  { pos: 'MF', role: 'CDM' },
  { pos: 'MF', role: 'CM' },
  { pos: 'MF', role: 'CAM' },
  { pos: 'FW', role: 'RW' },
  { pos: 'FW', role: 'ST' },
  { pos: 'FW', role: 'LW' },
  { pos: 'GK', role: 'GK' },
  { pos: 'DF', role: 'CB' },
  { pos: 'DF', role: 'LB' },
  { pos: 'MF', role: 'CM' },
  { pos: 'MF', role: 'CAM' },
  { pos: 'FW', role: 'ST' },
  { pos: 'FW', role: 'LW' },
];

export function generateSquadForClub(
  club: ClubProfile,
  countryName: string,
  globalUsedNames: Set<string> = new Set<string>()
): Player[] {
  const clubSeed = Array.from(club.name).reduce(
    (a, c, ci) => (a * 31 + c.charCodeAt(0) + ci * 13) >>> 0,
    7
  );
  const regionalPool = REGIONAL_FOREIGN_NATIONALITIES[countryName] || [countryName];

  const pickPlayerNationality = (idx: number, isReserve: boolean): string => {
    // Seed realistic regional foreign minority on non-seeded / reserve players (~22% Div1, ~15% lower)
    const foreignChanceMod = club.divIndex === 0 ? 4 : club.divIndex === 1 ? 6 : 8;
    const isForeignSlot = ((clubSeed + idx * 5 + (isReserve ? 2 : 0)) % foreignChanceMod) === 1;
    if (isForeignSlot && regionalPool.length > 1) {
      const fIdx = 1 + ((clubSeed + idx * 3) % (regionalPool.length - 1));
      return regionalPool[fIdx] || countryName;
    }
    return countryName;
  };

  const generateSlotPlayer = (
    slot: { pos: PositionGroup; role: string },
    idx: number,
    isReserve = false
  ): Player => {
    const nat = pickPlayerNationality(idx, isReserve);
    const uniqueName = pickUniqueNameForNationality(
      nat,
      clubSeed + idx * 17 + (isReserve ? 97 : 13),
      globalUsedNames
    );
    const isStarter = !isReserve && idx < 11;
    const ovrOffset = isReserve ? -5 - (idx % 3) : isStarter ? (idx % 4) - 1 : -3 - (idx % 3);
    const ovr = Math.max(50, Math.min(92, club.baseOvr + ovrOffset));
    const age = isReserve ? 18 + (idx % 3) : 19 + ((clubSeed + idx * 7) % 16);
    const valBase =
      ovr >= 84
        ? 35 + (ovr - 84) * 14
        : ovr >= 78
        ? 10 + (ovr - 78) * 3.8
        : ovr >= 72
        ? 2.2 + (ovr - 72) * 1.1
        : 0.15 + Math.max(0, ovr - 54) * 0.12;
    const marketValueEurM = Math.round(valBase * 100) / 100;

    return hydratePlayer(
      {
        pos: slot.pos,
        role: slot.role,
        name: uniqueName,
        age,
        nationality: nat,
        heightCm: slot.pos === 'GK' ? 186 + (idx % 9) : 170 + ((clubSeed + idx * 3) % 21),
        weightKg: 64 + ((clubSeed + idx * 4) % 22),
        ovr,
        potential: isReserve ? Math.min(90, club.baseOvr + 3) : undefined,
        marketValueEurM,
      },
      club.id,
      idx
    );
  };

  const ensureUniqueNumbers = (players: Player[]): Player[] => {
    const used = new Set<number>();
    return players.map((pl) => {
      let num = pl.shirtNumber || 10;
      if (used.has(num) || num < 1 || num > 99) {
        for (let candidate = pl.pos === 'GK' ? 1 : 2; candidate <= 99; candidate++) {
          if (!used.has(candidate)) {
            num = candidate;
            break;
          }
        }
      }
      used.add(num);
      return { ...pl, shirtNumber: num };
    });
  };

  const realSeeds = ALL_REAL_CLUB_SEEDS[club.name];
  if (realSeeds) {
    const hydrated: Player[] = [];
    realSeeds.forEach((seed, i) => {
      const key = seed.name.trim().toLowerCase();
      if (globalUsedNames.has(key)) return;
      globalUsedNames.add(key);
      hydrated.push(hydratePlayer(seed, club.id, i));
    });
    while (hydrated.length < 18) {
      const idx = hydrated.length;
      const slot = POSITION_TEMPLATE[idx] || { pos: 'MF', role: 'CM' };
      const candidate = generateSlotPlayer(slot, idx, true);
      hydrated.push(candidate);
    }
    return ensureUniqueNumbers(hydrated);
  }

  return ensureUniqueNumbers(
    POSITION_TEMPLATE.map((slot, idx) => generateSlotPlayer(slot, idx, false))
  );
}

export function buildAllSquads(
  leagues: Record<string, LeagueData>,
  globalUsedNames: Set<string> = new Set<string>()
): Record<string, Player[]> {
  const squads: Record<string, Player[]> = {};

  // Pass 1: Hydrate seeded real clubs FIRST so real stars keep their true clubs
  for (const league of Object.values(leagues)) {
    for (const div of league.divisions) {
      for (const club of div.clubs) {
        if (!ALL_REAL_CLUB_SEEDS[club.name]) continue;
        const sq = generateSquadForClub(club, league.country, globalUsedNames);
        squads[club.id] = sq;
        const top11 = [...sq].sort((a, b) => b.ovr - a.ovr).slice(0, 11);
        if (top11.length > 0) {
          club.baseOvr = Math.max(
            51,
            Math.min(92, Math.round(top11.reduce((s, p) => s + p.ovr, 0) / top11.length))
          );
        }
      }
    }
  }

  // Pass 2: Generate remaining clubs using globalUsedNames so ZERO duplicate names exist globally
  for (const league of Object.values(leagues)) {
    for (const div of league.divisions) {
      for (const club of div.clubs) {
        if (squads[club.id]) continue;
        const sq = generateSquadForClub(club, league.country, globalUsedNames);
        squads[club.id] = sq;
        const top11 = [...sq].sort((a, b) => b.ovr - a.ovr).slice(0, 11);
        if (top11.length > 0) {
          club.baseOvr = Math.max(
            51,
            Math.min(92, Math.round(top11.reduce((s, p) => s + p.ovr, 0) / top11.length))
          );
        }
      }
    }
  }

  return squads;
}

export function buildTransferMarketPool(existingNames?: Set<string>): Player[] {
  const seededClubNames = new Set<string>(existingNames ? Array.from(existingNames) : []);
  if (seededClubNames.size === 0) {
    Object.values(ALL_REAL_CLUB_SEEDS).forEach((arr) =>
      arr.forEach((pl) => seededClubNames.add(pl.name.trim().toLowerCase()))
    );
  }

  const stars: RawPlayerSeed[] = [
    { pos: 'MF', role: 'CAM', name: 'Florian Wirtz', age: 23, birthDateISO: '2003-05-03', nationality: 'Jerman', heightCm: 177, weightKg: 71, leftFoot: 4, rightFoot: 5, ovr: 89, potential: 94, marketValueEurM: 140 },
    { pos: 'FW', role: 'ST', name: 'Alexander Isak', age: 27, birthDateISO: '1999-09-21', nationality: 'Swedia', heightCm: 192, weightKg: 77, leftFoot: 4, rightFoot: 5, ovr: 88, potential: 90, marketValueEurM: 110 },
    { pos: 'FW', role: 'ST', name: 'Viktor Gyokeres', age: 28, birthDateISO: '1998-06-04', nationality: 'Swedia', heightCm: 187, weightKg: 86, ovr: 87, potential: 88, marketValueEurM: 85 },
    { pos: 'FW', role: 'ST', name: 'Victor Osimhen', age: 27, birthDateISO: '1998-12-29', nationality: 'Nigeria', heightCm: 186, weightKg: 78, ovr: 87, potential: 89, marketValueEurM: 80 },
    { pos: 'MF', role: 'CM', name: 'Bruno Guimaraes', age: 29, birthDateISO: '1997-11-16', nationality: 'Brasil', heightCm: 182, weightKg: 74, ovr: 86, marketValueEurM: 75 },
    { pos: 'DF', role: 'CB', name: 'Marc Guehi', age: 26, birthDateISO: '2000-07-13', nationality: 'Inggris', heightCm: 182, weightKg: 78, ovr: 83, potential: 86, marketValueEurM: 50 },
    { pos: 'FW', role: 'RW', name: 'Karim Adeyemi', age: 24, birthDateISO: '2002-01-18', nationality: 'Jerman', heightCm: 180, weightKg: 73, foot: 'Kiri', ovr: 81, potential: 86, marketValueEurM: 45 },
    { pos: 'MF', role: 'CAM', name: 'Franco Mastantuono', age: 19, birthDateISO: '2007-08-14', nationality: 'Argentina', heightCm: 177, weightKg: 71, foot: 'Kiri', ovr: 79, potential: 91, marketValueEurM: 45 },
    { pos: 'MF', role: 'CAM', name: 'Marselino Ferdinan', age: 22, birthDateISO: '2004-09-09', nationality: 'Indonesia', heightCm: 176, weightKg: 68, leftFoot: 4, rightFoot: 5, ovr: 74, potential: 83, marketValueEurM: 1.2 },
    { pos: 'DF', role: 'RB', name: 'Kevin Diks', age: 30, birthDateISO: '1996-10-06', nationality: 'Indonesia', heightCm: 186, weightKg: 79, ovr: 77, potential: 78, marketValueEurM: 4.5 },
    { pos: 'DF', role: 'LB', name: 'Calvin Verdonk', age: 29, birthDateISO: '1997-04-26', nationality: 'Indonesia', heightCm: 174, weightKg: 68, foot: 'Kiri', ovr: 76, potential: 77, marketValueEurM: 3.2 },
    { pos: 'FW', role: 'ST', name: 'Ole Romeny', age: 26, birthDateISO: '2000-06-20', nationality: 'Indonesia', heightCm: 185, weightKg: 78, ovr: 75, potential: 79, marketValueEurM: 2.5 },
    { pos: 'FW', role: 'LW', name: 'Kaoru Mitoma', age: 29, birthDateISO: '1997-05-20', nationality: 'Jepang', heightCm: 178, weightKg: 73, ovr: 82, potential: 83, marketValueEurM: 40 },
    { pos: 'MF', role: 'CDM', name: 'Sofyan Amrabat', age: 30, birthDateISO: '1996-08-21', nationality: 'Maroko', heightCm: 185, weightKg: 82, ovr: 80, marketValueEurM: 18 },
    { pos: 'DF', role: 'CB', name: 'Nayef Aguerd', age: 30, birthDateISO: '1996-03-30', nationality: 'Maroko', heightCm: 190, weightKg: 78, foot: 'Kiri', ovr: 80, marketValueEurM: 25 },
    { pos: 'FW', role: 'ST', name: 'Youssef En-Nesyri', age: 29, birthDateISO: '1997-06-01', nationality: 'Maroko', heightCm: 189, weightKg: 73, foot: 'Kiri', ovr: 81, marketValueEurM: 22 },
    { pos: 'MF', role: 'CM', name: 'Azzedine Ounahi', age: 26, birthDateISO: '2000-04-19', nationality: 'Maroko', heightCm: 182, weightKg: 67, ovr: 78, marketValueEurM: 14 },
    { pos: 'MF', role: 'CM', name: 'Pape Matar Sarr', age: 24, birthDateISO: '2002-09-14', nationality: 'Senegal', heightCm: 185, weightKg: 70, ovr: 80, potential: 86, marketValueEurM: 35 },
    { pos: 'FW', role: 'ST', name: 'Nicolas Jackson', age: 25, birthDateISO: '2001-06-20', nationality: 'Senegal', heightCm: 187, weightKg: 78, ovr: 82, potential: 86, marketValueEurM: 50 },
    { pos: 'FW', role: 'ST', name: 'Victor Boniface', age: 25, birthDateISO: '2000-12-23', nationality: 'Nigeria', heightCm: 190, weightKg: 85, ovr: 82, potential: 86, marketValueEurM: 42 },
    { pos: 'FW', role: 'RW', name: 'Trezeguet', age: 32, birthDateISO: '1994-10-01', nationality: 'Mesir', heightCm: 179, weightKg: 77, ovr: 77, marketValueEurM: 6 },
    { pos: 'MF', role: 'CDM', name: 'Mohamed Elneny', age: 34, birthDateISO: '1992-07-11', nationality: 'Mesir', heightCm: 179, weightKg: 72, ovr: 75, marketValueEurM: 3 },
    { pos: 'MF', role: 'CAM', name: 'James Rodriguez', age: 35, birthDateISO: '1991-07-12', nationality: 'Kolombia', heightCm: 180, weightKg: 75, foot: 'Kiri', ovr: 79, marketValueEurM: 5 },
    { pos: 'DF', role: 'CB', name: 'Davinson Sanchez', age: 30, birthDateISO: '1996-06-12', nationality: 'Kolombia', heightCm: 187, weightKg: 81, ovr: 80, marketValueEurM: 19 },
    { pos: 'DF', role: 'CB', name: 'Jose Maria Gimenez', age: 31, birthDateISO: '1995-01-20', nationality: 'Uruguay', heightCm: 185, weightKg: 80, ovr: 83, marketValueEurM: 24 },
    { pos: 'MF', role: 'CM', name: 'Rodrigo Bentancur', age: 29, birthDateISO: '1997-06-25', nationality: 'Uruguay', heightCm: 187, weightKg: 77, ovr: 82, marketValueEurM: 32 },
    { pos: 'MF', role: 'CDM', name: 'Edson Alvarez', age: 29, birthDateISO: '1997-10-24', nationality: 'Meksiko', heightCm: 187, weightKg: 79, ovr: 80, marketValueEurM: 30 },
    { pos: 'FW', role: 'ST', name: 'Santiago Gimenez', age: 25, birthDateISO: '2001-04-18', nationality: 'Meksiko', heightCm: 182, weightKg: 78, foot: 'Kiri', ovr: 81, potential: 85, marketValueEurM: 38 },
    { pos: 'FW', role: 'ST', name: 'Raul Jimenez', age: 35, birthDateISO: '1991-05-05', nationality: 'Meksiko', heightCm: 190, weightKg: 81, ovr: 78, marketValueEurM: 5 },
    { pos: 'DF', role: 'RB', name: 'Josip Juranovic', age: 31, birthDateISO: '1995-08-16', nationality: 'Kroasia', heightCm: 173, weightKg: 68, ovr: 77, marketValueEurM: 7 },
    { pos: 'GK', role: 'GK', name: 'Dominik Livakovic', age: 31, birthDateISO: '1995-01-09', nationality: 'Kroasia', heightCm: 188, weightKg: 79, ovr: 81, marketValueEurM: 12 },
    { pos: 'MF', role: 'CDM', name: 'Granit Xhaka', age: 34, birthDateISO: '1992-09-27', nationality: 'Swiss', heightCm: 186, weightKg: 82, foot: 'Kiri', ovr: 84, marketValueEurM: 15 },
    { pos: 'DF', role: 'CB', name: 'Joachim Andersen', age: 30, birthDateISO: '1996-05-31', nationality: 'Denmark', heightCm: 192, weightKg: 90, ovr: 80, marketValueEurM: 25 },
    { pos: 'DF', role: 'CB', name: 'Kevin Danso', age: 28, birthDateISO: '1998-09-19', nationality: 'Austria', heightCm: 190, weightKg: 89, ovr: 81, marketValueEurM: 26 },
    { pos: 'MF', role: 'CAM', name: 'Christoph Baumgartner', age: 27, birthDateISO: '1999-08-01', nationality: 'Austria', heightCm: 180, weightKg: 75, ovr: 80, marketValueEurM: 20 },
    { pos: 'FW', role: 'LW', name: 'Son Heung-min', age: 34, birthDateISO: '1992-07-08', nationality: 'Korea Selatan', heightCm: 183, weightKg: 78, leftFoot: 5, rightFoot: 5, ovr: 86, marketValueEurM: 32 },
    { pos: 'MF', role: 'CAM', name: 'Lee Kang-in', age: 25, birthDateISO: '2001-02-19', nationality: 'Korea Selatan', heightCm: 174, weightKg: 66, foot: 'Kiri', ovr: 81, potential: 85, marketValueEurM: 30 },
    { pos: 'FW', role: 'LW', name: 'Hwang Hee-chan', age: 30, birthDateISO: '1996-01-26', nationality: 'Korea Selatan', heightCm: 177, weightKg: 77, ovr: 78, marketValueEurM: 16 },
    { pos: 'FW', role: 'ST', name: 'Mehdi Taremi', age: 34, birthDateISO: '1992-07-18', nationality: 'Iran', heightCm: 185, weightKg: 82, ovr: 79, marketValueEurM: 6 },
    { pos: 'FW', role: 'ST', name: 'Sardar Azmoun', age: 31, birthDateISO: '1995-01-01', nationality: 'Iran', heightCm: 186, weightKg: 80, ovr: 78, marketValueEurM: 7 },
    { pos: 'DF', role: 'CB', name: 'Harry Souttar', age: 28, birthDateISO: '1998-10-22', nationality: 'Australia', heightCm: 198, weightKg: 93, ovr: 75, marketValueEurM: 5 },
    { pos: 'MF', role: 'CM', name: 'Andre-Frank Zambo Anguissa', age: 31, birthDateISO: '1995-11-16', nationality: 'Kamerun', heightCm: 184, weightKg: 78, ovr: 82, marketValueEurM: 28 },
    { pos: 'FW', role: 'RW', name: 'Bryan Mbeumo', age: 27, birthDateISO: '1999-08-07', nationality: 'Kamerun', heightCm: 171, weightKg: 71, foot: 'Kiri', ovr: 83, potential: 85, marketValueEurM: 50 },
    { pos: 'FW', role: 'RW', name: 'Simon Adingra', age: 24, birthDateISO: '2002-01-01', nationality: 'Pantai Gading', heightCm: 175, weightKg: 68, ovr: 79, potential: 84, marketValueEurM: 26 },
    { pos: 'DF', role: 'LB', name: 'Andrew Robertson', age: 32, birthDateISO: '1994-03-11', nationality: 'Skotlandia', heightCm: 178, weightKg: 64, foot: 'Kiri', ovr: 83, marketValueEurM: 20 },
    { pos: 'MF', role: 'CM', name: 'Scott McTominay', age: 30, birthDateISO: '1996-12-08', nationality: 'Skotlandia', heightCm: 193, weightKg: 88, ovr: 83, marketValueEurM: 42 },
    { pos: 'MF', role: 'CDM', name: 'Moises Caicedo', age: 25, birthDateISO: '2001-11-02', nationality: 'Ekuador', heightCm: 178, weightKg: 73, ovr: 86, potential: 89, marketValueEurM: 80 },
    { pos: 'DF', role: 'CB', name: 'Piero Hincapie', age: 24, birthDateISO: '2002-01-09', nationality: 'Ekuador', heightCm: 184, weightKg: 77, foot: 'Kiri', ovr: 83, potential: 87, marketValueEurM: 50 },
    { pos: 'MF', role: 'CAM', name: 'Julio Enciso', age: 22, birthDateISO: '2004-01-23', nationality: 'Paraguay', heightCm: 173, weightKg: 65, ovr: 77, potential: 84, marketValueEurM: 20 },
    { pos: 'MF', role: 'RW', name: 'Miguel Almiron', age: 32, birthDateISO: '1994-02-10', nationality: 'Paraguay', heightCm: 174, weightKg: 70, foot: 'Kiri', ovr: 77, marketValueEurM: 12 },
    { pos: 'DF', role: 'CB', name: 'Paulo Diaz', age: 32, birthDateISO: '1994-08-25', nationality: 'Chili', heightCm: 180, weightKg: 77, ovr: 77, marketValueEurM: 6 },
    { pos: 'DF', role: 'CB', name: 'Alexander Callens', age: 34, birthDateISO: '1992-05-04', nationality: 'Peru', heightCm: 186, weightKg: 82, foot: 'Kiri', ovr: 74, marketValueEurM: 2 },
    { pos: 'MF', role: 'CAM', name: 'Mohammed Kudus', age: 26, birthDateISO: '2000-08-02', nationality: 'Ghana', heightCm: 177, weightKg: 70, foot: 'Kiri', ovr: 83, potential: 86, marketValueEurM: 50 },
    { pos: 'DF', role: 'LB', name: 'Alphonso Davies', age: 26, birthDateISO: '2000-11-02', nationality: 'Kanada', heightCm: 185, weightKg: 77, foot: 'Kiri', ovr: 85, potential: 88, marketValueEurM: 55 },
    { pos: 'FW', role: 'ST', name: 'Jonathan David', age: 26, birthDateISO: '2000-01-14', nationality: 'Kanada', heightCm: 180, weightKg: 77, ovr: 83, potential: 86, marketValueEurM: 48 },
    { pos: 'FW', role: 'ST', name: 'Dusan Vlahovic', age: 26, birthDateISO: '2000-01-28', nationality: 'Serbia', heightCm: 190, weightKg: 87, foot: 'Kiri', ovr: 83, potential: 86, marketValueEurM: 50 },
    { pos: 'FW', role: 'ST', name: 'Robert Lewandowski', age: 38, birthDateISO: '1988-08-21', nationality: 'Polandia', heightCm: 185, weightKg: 81, ovr: 85, marketValueEurM: 12 },
    { pos: 'MF', role: 'CM', name: 'Piotr Zielinski', age: 32, birthDateISO: '1994-05-20', nationality: 'Polandia', heightCm: 180, weightKg: 75, ovr: 81, marketValueEurM: 18 },
    { pos: 'DF', role: 'CB', name: 'Abdukodir Khusanov', age: 22, birthDateISO: '2004-02-29', nationality: 'Uzbekistan', heightCm: 186, weightKg: 84, ovr: 79, potential: 86, marketValueEurM: 32 },
    { pos: 'FW', role: 'ST', name: 'Chris Wood', age: 35, birthDateISO: '1991-12-07', nationality: 'Selandia Baru', heightCm: 191, weightKg: 92, ovr: 79, marketValueEurM: 10 },
    { pos: 'MF', role: 'CM', name: 'Evan Dimas', age: 31, birthDateISO: '1995-03-13', nationality: 'Indonesia', heightCm: 169, weightKg: 64, ovr: 68, potential: 70, marketValueEurM: 0.25 },
    { pos: 'FW', role: 'LW', name: 'Gustavo Henrique', age: 22, birthDateISO: '2004-06-05', nationality: 'Brasil', heightCm: 175, weightKg: 69, foot: 'Kiri', ovr: 72, potential: 81, marketValueEurM: 2.1 },
  ];

  const filteredStars = stars.filter((st) => {
    const key = st.name.trim().toLowerCase();
    if (seededClubNames.has(key)) return false;
    seededClubNames.add(key);
    return true;
  });

  const reasonCycle: FreeAgentReason[] = [
    'CONTRACT_EXPIRED',
    'HIGH_DEMANDS',
    'NEW_CHALLENGE',
    'RELEASED_TERMINATED',
    'AGE_TRANSITION',
    'EX_ACADEMY_UNCONTRACTED',
  ];

  return filteredStars.map((s, idx) => {
    const base = hydratePlayer(s, 'free-market', 100 + idx);
    let reason: FreeAgentReason = reasonCycle[idx % reasonCycle.length];
    if (s.age <= 22 && (idx >= filteredStars.length - 3 || s.ovr <= 74)) {
      reason = 'EX_ACADEMY_UNCONTRACTED';
    } else if (s.age >= 33) {
      reason = 'AGE_TRANSITION';
    } else if (s.ovr >= 85 && idx % 2 === 1) {
      reason = 'HIGH_DEMANDS';
    }
    return {
      ...base,
      freeAgentReason: reason,
      freeAgentReasonLabel: FREE_AGENT_REASONS[reason].label,
    };
  });
}
