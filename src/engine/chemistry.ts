import { CareerState, FormationSlot, Player } from '../types/game';
import { getEffectiveOvrForSlot } from './formations';

export interface ChemistryFactor {
  key: string;
  label: string;
  score: number; // contribution delta or points
  maxScore: number;
  tone: 'positive' | 'neutral' | 'negative';
  detail: string;
}

export interface ChemistryConnection {
  playerId: string;
  playerName: string;
  role: string;
  nationality: string;
  strength: 'KUAT' | 'SEDANG' | 'ADAPTASI';
  score: number; // 0-100
  reasons: string[];
}

export interface PlayerChemistryBreakdown {
  totalPct: number; // 15 - 100
  tierLabel: 'Sinergi Penuh' | 'Kompak' | 'Sedang Adaptasi' | 'Perlu Penyesuaian';
  summary: string;
  isNewArrival: boolean;
  factors: ChemistryFactor[];
  connections: ChemistryConnection[];
}

const REGION_BY_COUNTRY: Record<string, string> = {
  // Eropa Barat & Selatan
  inggris: 'EUROPE_WEST',
  skotlandia: 'EUROPE_WEST',
  wales: 'EUROPE_WEST',
  irlandia: 'EUROPE_WEST',
  spanyol: 'IBERIA',
  portugal: 'IBERIA',
  brasil: 'LUSOPHONE_SA',
  argentina: 'SOUTH_AMERICA_ES',
  uruguay: 'SOUTH_AMERICA_ES',
  kolombia: 'SOUTH_AMERICA_ES',
  chili: 'SOUTH_AMERICA_ES',
  ekuador: 'SOUTH_AMERICA_ES',
  paraguay: 'SOUTH_AMERICA_ES',
  peru: 'SOUTH_AMERICA_ES',
  meksiko: 'LATAM_ES',
  prancis: 'FRANCOPHONE',
  belgia: 'BENELUX_FR',
  belanda: 'BENELUX',
  jerman: 'GERMANIC',
  austria: 'GERMANIC',
  swiss: 'GERMANIC',
  italia: 'ITALIA',
  polandia: 'EUROPE_EAST',
  kroasia: 'BALKAN',
  serbia: 'BALKAN',
  slovenia: 'BALKAN',
  montenegro: 'BALKAN',
  denmark: 'NORDIC',
  swedia: 'NORDIC',
  norwegia: 'NORDIC',
  // Asia
  indonesia: 'ASEAN',
  malaysia: 'ASEAN',
  thailand: 'ASEAN',
  vietnam: 'ASEAN',
  singapura: 'ASEAN',
  filipina: 'ASEAN',
  jepang: 'EAST_ASIA',
  'korea selatan': 'EAST_ASIA',
  'arab saudi': 'MENA',
  maroko: 'MENA',
  aljazair: 'MENA',
  mesir: 'MENA',
  qatar: 'MENA',
  palestina: 'MENA',
  iran: 'MENA',
  australia: 'OCEANIA_AFC',
  'amerika serikat': 'NORTH_AMERICA',
  kanada: 'NORTH_AMERICA',
  nigeria: 'AFRICA_WEST',
  senegal: 'AFRICA_WEST',
  kamerun: 'AFRICA_WEST',
  'pantai gading': 'AFRICA_WEST',
  ghana: 'AFRICA_WEST',
  gambia: 'AFRICA_WEST',
};

function getRegion(nationality: string): string | null {
  const key = (nationality || '').trim().toLowerCase();
  return REGION_BY_COUNTRY[key] || null;
}

/**
 * Evaluates pair chemistry (0-100) between two teammates.
 * Takes into account nationality/language, club appearances together, morale/motivation, and academy bond.
 */
export function computePairChemistry(
  a: Player,
  b: Player
): { score: number; strength: 'KUAT' | 'SEDANG' | 'ADAPTASI'; reasons: string[] } {
  let score = 45;
  const reasons: string[] = [];

  const natA = (a.nationality || '').trim().toLowerCase();
  const natB = (b.nationality || '').trim().toLowerCase();
  if (natA && natB && natA === natB) {
    score += 26;
    reasons.push(`Senegara (${a.nationality})`);
  } else {
    const regA = getRegion(a.nationality);
    const regB = getRegion(b.nationality);
    if (regA && regB && regA === regB) {
      score += 12;
      reasons.push('Satu bahasa / kawasan');
    }
  }

  // Matches played together proxy (both players getting regular minutes)
  const sharedGames = Math.min(a.appearances || 0, b.appearances || 0);
  if (sharedGames >= 12) {
    score += 18;
    reasons.push('Sering main bersama');
  } else if (sharedGames >= 5) {
    score += 11;
    reasons.push('Mulai padu di lapangan');
  } else if (sharedGames >= 1) {
    score += 5;
    reasons.push('Baru bermain bersama');
  } else {
    score -= 4;
    reasons.push('Belum ada menit bareng');
  }

  // Shared morale / dressing-room motivation
  const avgMorale = ((a.morale ?? 75) + (b.morale ?? 75)) / 2;
  const avgTeamwork = ((a.attributes?.teamwork ?? 72) + (b.attributes?.teamwork ?? 72)) / 2;
  if (avgMorale >= 78 && avgTeamwork >= 76) {
    score += 10;
    reasons.push('Motivasi & teamwork kompak');
  } else if (avgMorale >= 68) {
    score += 4;
  } else {
    score -= 6;
  }

  // Academy graduates share strong club culture
  if (a.wasAcademyGrad && b.wasAcademyGrad) {
    score += 8;
    reasons.push('Sama-sama jebolan akademi');
  }

  const finalScore = Math.max(18, Math.min(100, Math.round(score)));
  const strength: 'KUAT' | 'SEDANG' | 'ADAPTASI' =
    finalScore >= 75 ? 'KUAT' : finalScore >= 54 ? 'SEDANG' : 'ADAPTASI';

  return { score: finalScore, strength, reasons };
}

/**
 * Computes a transparent, game-accurate Chemistry % and factor breakdown for a player
 * in the user's club (or any squad context).
 */
export function computePlayerChemistryBreakdown(
  player: Player,
  squad: Player[],
  options?: {
    slotRoleLabel?: string;
    tacticalFamiliarity?: number;
    starterIds?: string[];
  }
): PlayerChemistryBreakdown {
  const mates = squad.filter((m) => m.id !== player.id);
  const starterSet = new Set(options?.starterIds || []);
  const relevantMates =
    starterSet.has(player.id) && starterSet.size > 1
      ? mates.filter((m) => starterSet.has(m.id))
      : mates;
  const pool = relevantMates.length > 0 ? relevantMates : mates;

  // 1. Kesamaan Negara & Bahasa (max +22)
  const sameNatMates = pool.filter(
    (m) => (m.nationality || '').trim().toLowerCase() === (player.nationality || '').trim().toLowerCase()
  );
  const playerRegion = getRegion(player.nationality);
  const sameRegionMates = pool.filter((m) => {
    if ((m.nationality || '').trim().toLowerCase() === (player.nationality || '').trim().toLowerCase()) {
      return false;
    }
    const r = getRegion(m.nationality);
    return Boolean(playerRegion && r && playerRegion === r);
  });
  const natScore = Math.min(22, sameNatMates.length * 6 + sameRegionMates.length * 3);

  // 2. Kesesuaian Posisi (base 18, penalty if out of position)
  let posScore = 18;
  let posDetail = `Posisi alami (${player.role})`;
  if (options?.slotRoleLabel) {
    const evalSlot = getEffectiveOvrForSlot(player, options.slotRoleLabel);
    if (evalSlot.penalty === 0) {
      posScore = 20;
      posDetail = `Ideal di slot ${options.slotRoleLabel}`;
    } else if (evalSlot.penalty <= 5) {
      posScore = 13;
      posDetail = `Cukup cocok di ${options.slotRoleLabel} (-${evalSlot.penalty} OVR)`;
    } else if (evalSlot.penalty <= 11) {
      posScore = 7;
      posDetail = `Adaptasi di ${options.slotRoleLabel} (-${evalSlot.penalty} OVR)`;
    } else {
      posScore = 0;
      posDetail = `Di luar posisi (${player.role} → ${options.slotRoleLabel})`;
    }
  } else {
    posScore = 18;
  }

  // 3. Menit Bermain & Kebersamaan Skuad (0 - 22)
  const apps = player.appearances || 0;
  const mins = player.minutesPlayed || 0;
  const isNewArrival = Boolean(player.isLoan) || (apps <= 2 && (player.chemistry ?? 75) < 76);
  let tenureScore = 0;
  let tenureDetail = '';
  if (apps >= 15 || mins >= 1100) {
    tenureScore = 22;
    tenureDetail = `Andalan tim (${apps} laga / ${mins}')`;
  } else if (apps >= 8 || mins >= 500) {
    tenureScore = 16;
    tenureDetail = `Rutin bermain (${apps} laga / ${mins}')`;
  } else if (apps >= 3 || mins >= 150) {
    tenureScore = 11;
    tenureDetail = `Sedang membangun ritme (${apps} laga)`;
  } else if (player.wasAcademyGrad) {
    tenureScore = 14;
    tenureDetail = 'Lulusan akademi, paham budaya klub';
  } else {
    tenureScore = 6;
    tenureDetail = player.isLoan
      ? 'Pemain pinjaman baru, masih adaptasi'
      : 'Baru bergabung / minim menit bersama';
  }

  // 4. Keselarasan Taktik & Pelatih (0 - 18)
  const tacFam = Math.max(40, Math.min(100, options?.tacticalFamiliarity ?? 78));
  const tacScore = Math.round((tacFam / 100) * 18);

  // 5. Moral, Motivasi & Kekompakan (0 - 18)
  const morale = Math.max(0, Math.min(100, player.morale ?? 75));
  const teamwork = Math.max(0, Math.min(100, player.attributes?.teamwork ?? 72));
  const motivationScore = Math.round(((morale * 0.55 + teamwork * 0.45) / 100) * 18);

  // Blend with stored player.chemistry so training/matches progression stays reflected
  const rawFormula = natScore + posScore + tenureScore + tacScore + motivationScore;
  const storedBaseline = Math.max(30, Math.min(99, player.chemistry ?? 75));
  const totalPct = Math.max(15, Math.min(100, Math.round(rawFormula * 0.78 + storedBaseline * 0.22)));

  const tierLabel: PlayerChemistryBreakdown['tierLabel'] =
    totalPct >= 82
      ? 'Sinergi Penuh'
      : totalPct >= 66
      ? 'Kompak'
      : totalPct >= 48
      ? 'Sedang Adaptasi'
      : 'Perlu Penyesuaian';

  const summary =
    tierLabel === 'Sinergi Penuh'
      ? 'Sangat menyatu dengan rekan setim, negara/bahasa, dan instruksi pelatih.'
      : tierLabel === 'Kompak'
      ? 'Adaptasi baik dan memahami pola main rekan di sekitarnya.'
      : tierLabel === 'Sedang Adaptasi'
      ? 'Butuh lebih banyak menit bermain bersama atau rekan senegara agar makin kompak.'
      : 'Chemistry rendah — pertimbangkan posisi alami atau pasangan pemain senegara.';

  const factors: ChemistryFactor[] = [
    {
      key: 'nationality',
      label: 'Negara & Bahasa',
      score: natScore,
      maxScore: 22,
      tone: natScore >= 12 ? 'positive' : natScore > 0 ? 'neutral' : 'negative',
      detail:
        sameNatMates.length > 0
          ? `${sameNatMates.length} rekan senegara (${player.nationality})${
              sameRegionMates.length > 0 ? `, +${sameRegionMates.length} sekawasan` : ''
            }`
          : sameRegionMates.length > 0
          ? `${sameRegionMates.length} rekan satu bahasa/kawasan`
          : 'Belum ada rekan senegara di tim inti',
    },
    {
      key: 'position',
      label: 'Kesesuaian Posisi',
      score: posScore,
      maxScore: 20,
      tone: posScore >= 13 ? 'positive' : posScore >= 7 ? 'neutral' : 'negative',
      detail: posDetail,
    },
    {
      key: 'minutes',
      label: 'Jam Terbang Bersama',
      score: tenureScore,
      maxScore: 22,
      tone: tenureScore >= 14 ? 'positive' : tenureScore >= 10 ? 'neutral' : 'negative',
      detail: tenureDetail,
    },
    {
      key: 'tactics',
      label: 'Familiaritas Taktik',
      score: tacScore,
      maxScore: 18,
      tone: tacScore >= 13 ? 'positive' : tacScore >= 9 ? 'neutral' : 'negative',
      detail: `Pemahaman sistem pelatih ${tacFam}%`,
    },
    {
      key: 'motivation',
      label: 'Moral & Teamwork',
      score: motivationScore,
      maxScore: 18,
      tone: motivationScore >= 13 ? 'positive' : motivationScore >= 9 ? 'neutral' : 'negative',
      detail: `Moral ${morale}% | Teamwork ${teamwork}`,
    },
  ];

  // Top 5 connected teammates
  const connections: ChemistryConnection[] = pool
    .map((m) => {
      const pair = computePairChemistry(player, m);
      return {
        playerId: m.id,
        playerName: m.name,
        role: m.role,
        nationality: m.nationality,
        strength: pair.strength,
        score: pair.score,
        reasons: pair.reasons,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  return {
    totalPct,
    tierLabel,
    summary,
    isNewArrival,
    factors,
    connections,
  };
}

export function getTeamAverageChemistry(career: CareerState, squad: Player[], slots: FormationSlot[]): number {
  const starters = career.starterIds
    .map((id) => squad.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  if (starters.length === 0) return 0;
  const sum = starters.reduce((acc, p, idx) => {
    const breakdown = computePlayerChemistryBreakdown(p, squad, {
      slotRoleLabel: slots[idx]?.roleLabel,
      tacticalFamiliarity: career.tacticalInstructions?.familiarity ?? 78,
      starterIds: career.starterIds,
    });
    return acc + breakdown.totalPct;
  }, 0);
  return Math.round(sum / starters.length);
}
