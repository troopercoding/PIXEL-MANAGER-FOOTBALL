import {
  buildAllSquads,
  buildTransferMarketPool,
  collectUsedPlayerNames,
  DIVERSE_ACADEMY_NATIONALITIES,
  FREE_AGENT_REASONS,
  pickNameForNationality,
  pickUniqueNameForNationality,
} from '../data/realPlayers';
import {
  buildInitialCompetitions,
  buildInitialLeaguesMap,
  INITIAL_FIFA_RANKINGS,
} from '../data/worldLeagues';
import {
  CONFEDERATION_LICENSES,
  continentToConfederation,
  getDefaultRuleConfigForLeague,
  getDerbyInfo,
} from '../data/coachingAndRivalries';
import {
  ActiveSponsor,
  BoardTarget,
  CareerState,
  ClubProfile,
  CoachingLicenseTier,
  CompetitionBracket,
  CompetitionKey,
  CompetitionPlayerStatEntry,
  CompetitionRoundMatch,
  CompetitionTableRow,
  CurrencyCode,
  FacilityConstructionProject,
  FacilityKind,
  FfpStatus,
  FormationId,
  FormationSlot,
  GymProgramKey,
  GymSessionSummary,
  LeagueDivisionData,
  ManagerJobOffer,
  ManagerProfile,
  MatchBroadcastStats,
  MatchEvent,
  MatchFixture,
  MatchRevenueReport,
  NewsItem,
  OutgoingTransferBid,
  PendingTransfer,
  PendingUserTransferBid,
  Player,
  SponsorOffer,
  SponsorSlot,
  StandingRow,
  TeamDuties,
  TicketPriceConfig,
  TransferClauses,
} from '../types/game';
import {
  getClubTicketPrices,
  projectMatchAttendanceAndRevenue,
} from './stadiumEconomics';
import {
  buildInitialNewspaperItems,
  createDerbyMatchNewspaperItem,
  createTransferMediaHypeNews,
  createTransferSocialNews,
  evaluateAnnualAwards,
  generatePeriodicNewspaperItem,
  getAwardEventForDate,
  pickBestLineupForFormation,
  runScheduledAwardCeremony,
} from './awardsAndNewspaper';
import {
  appendMarketValueSnapshot,
  applyDailyExpForPlayer,
  applyPlayerExpDelta,
  computeRationalMarketValue,
  EXP_CONSTANTS,
  isBiMonthlyMarketUpdateDate,
} from './expAndMarket';
import { getEffectiveOvrForSlot, getSlotsForFormation } from './formations';
import {
  applyFifaMatchRankingUpdate,
  applyLiveMatchDevelopment,
  applySquadSeasonProgression,
  computeMarketValueFromOvr,
  computeUefaLeaguePhaseBonus,
  GYM_PROGRAMS,
  runGymTrainingForSquad,
} from './playerProgression';
import {
  advanceStaffSystemsOnDate,
  buildInitialClubStaffAndMarket,
  computeStaffTrainingBonuses,
  getStaffSalarySummary,
  processAge18DualNationalities,
  resolveUserClubContext,
} from './staffAndRules';
import { isUserInCompetition } from './scheduleTools';

export function addDaysISO(dateISO: string, days: number): string {
  const safeDays = Number.isFinite(days) ? Math.round(days) : 0;
  const parts = typeof dateISO === 'string' ? dateISO.slice(0, 10).split('-').map(Number) : [];
  const [y, m, d] = parts;
  if (parts.length !== 3 || !Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    return '2026-08-01';
  }
  const dt = new Date(Date.UTC(y, m - 1, d + safeDays));
  if (Number.isNaN(dt.getTime())) {
    return '2026-08-01';
  }
  return dt.toISOString().slice(0, 10);
}

export function isTransferWindowOpen(dateISO: string): { open: boolean; label: string } {
  const mmdd = dateISO.slice(5);
  if (mmdd >= '07-01' && mmdd <= '08-31') {
    return { open: true, label: 'Bursa Transfer Musim Panas (1 Jul – 31 Agu)' };
  }
  if (mmdd >= '01-01' && mmdd <= '02-28') {
    return { open: true, label: 'Bursa Transfer Musim Dingin (1 Jan – 28 Feb)' };
  }
  return { open: false, label: 'Bursa Transfer Tutup' };
}

export function getNextTransferWindowInfo(dateISO: string): {
  isCurrentlyOpen: boolean;
  currentWindowLabel: string;
  nextEffectiveDateISO: string;
  nextWindowLabel: string;
} {
  const year = Number(dateISO.slice(0, 4));
  const mmdd = dateISO.slice(5);
  const status = isTransferWindowOpen(dateISO);

  if (mmdd >= '09-01' && mmdd <= '12-31') {
    return {
      isCurrentlyOpen: false,
      currentWindowLabel: status.label,
      nextEffectiveDateISO: `${year + 1}-01-01`,
      nextWindowLabel: `Bursa Musim Dingin (${year + 1})`,
    };
  }
  if (mmdd >= '02-29' && mmdd <= '06-30') {
    return {
      isCurrentlyOpen: false,
      currentWindowLabel: status.label,
      nextEffectiveDateISO: `${year}-07-01`,
      nextWindowLabel: `Bursa Musim Panas (${year})`,
    };
  }
  if (mmdd >= '01-01' && mmdd <= '02-28') {
    return {
      isCurrentlyOpen: true,
      currentWindowLabel: status.label,
      nextEffectiveDateISO: dateISO,
      nextWindowLabel: `Bursa Musim Dingin (${year})`,
    };
  }
  return {
    isCurrentlyOpen: true,
    currentWindowLabel: status.label,
    nextEffectiveDateISO: dateISO,
    nextWindowLabel: `Bursa Musim Panas (${year})`,
  };
}

export interface CoachingLicenseInfo {
  tier: CoachingLicenseTier;
  label: string;
  shortLabel: string;
  maxClubOvr: number;
  upgradeCostEurM: number;
  nextTier: CoachingLicenseTier | null;
  repBonus: number;
  summary: string;
}

export const COACHING_LICENSES: Record<CoachingLicenseTier, CoachingLicenseInfo> = {
  C: {
    tier: 'C',
    label: 'Lisensi C Nasional',
    shortLabel: 'Lisensi C',
    maxClubOvr: 69,
    upgradeCostEurM: 0.45,
    nextTier: 'B',
    repBonus: 4,
    summary: 'Cocok merintis karier dari divisi bawah atau klub berkembang (Maks OVR 69).',
  },
  B: {
    tier: 'B',
    label: 'Lisensi B Kontinental',
    shortLabel: 'Lisensi B',
    maxClubOvr: 76,
    upgradeCostEurM: 1.4,
    nextTier: 'A',
    repBonus: 6,
    summary: 'Membuka kontrak klub papan tengah Asia, Amerika & Divisi 2 Eropa (Maks OVR 76).',
  },
  A: {
    tier: 'A',
    label: 'Lisensi A Kontinental',
    shortLabel: 'Lisensi A',
    maxClubOvr: 83,
    upgradeCostEurM: 3.5,
    nextTier: 'PRO',
    repBonus: 8,
    summary: 'Layak memimpin klub kuat Divisi 1 & peserta kompetisi kontinental (Maks OVR 83).',
  },
  PRO: {
    tier: 'PRO',
    label: 'Lisensi UEFA / FIFA Pro',
    shortLabel: 'UEFA/FIFA Pro',
    maxClubOvr: 99,
    upgradeCostEurM: 0,
    nextTier: null,
    repBonus: 10,
    summary: 'Lisensi elite tertinggi dunia: bebas melatih klub raksasa mana pun.',
  },
};

export function getManagerLicenseTier(manager?: Partial<ManagerProfile>): CoachingLicenseTier {
  return manager?.coachingLicense || 'PRO';
}

export function canCoachClubWithLicense(
  _tier: CoachingLicenseTier,
  _club: Pick<ClubProfile, 'baseOvr' | 'name'>
): { allowed: boolean; maxClubOvr: number; requiredTier: CoachingLicenseTier; reason: string } {
  return {
    allowed: true,
    maxClubOvr: 99,
    requiredTier: 'C',
    reason: 'Bebas memilih klub mana saja (tanpa batasan lisensi manager).',
  };
}

export function getClubCashReserve(club: ClubProfile): number {
  return typeof club.cashReserveEurM === 'number'
    ? club.cashReserveEurM
    : Math.max(1.0, Math.round(club.transferBudgetEurM * 1.45 * 10) / 10);
}

export const SPONSOR_CATALOG: SponsorOffer[] = [
  // === SLOT: SPONSOR UTAMA (8 diverse brands) ===
  {
    id: 'sp-garuda-air',
    name: 'Garuda Nusantara Airways',
    sector: 'Maskapai',
    tier: 'REGIONAL',
    sponsorSlot: 'UTAMA',
    contributionType: 'CASH',
    entityScope: 'KLUB',
    perkDescription: 'Logo dada jersey & papan skor stadion.',
    annualPaymentEurM: 2.4,
    targetDescription: 'Finish Paruh Atas',
    targetType: 'LEAGUE_TOP_HALF',
    targetBonusEurM: 1.0,
    minReputation: 38,
    durationSeasons: 2,
  },
  {
    id: 'sp-nusapay-fintech',
    name: 'NusaPay Digital',
    sector: 'Fintech & Pembayaran',
    tier: 'REGIONAL',
    sponsorSlot: 'UTAMA',
    contributionType: 'CASH',
    entityScope: 'KLUB',
    perkDescription: 'Kemitraan dompet digital tiket & jersey.',
    annualPaymentEurM: 2.9,
    targetDescription: 'Cetak 40 Gol Liga',
    targetType: 'GOALS_45',
    targetBonusEurM: 1.2,
    minReputation: 38,
    durationSeasons: 1,
  },
  {
    id: 'sp-mandiri-bank',
    name: 'Bank Global Asia',
    sector: 'Perbankan',
    tier: 'NASIONAL',
    sponsorSlot: 'UTAMA',
    contributionType: 'CASH',
    entityScope: 'KLUB',
    perkDescription: 'Logo utama jersey & dukungan modal klub.',
    annualPaymentEurM: 5.8,
    targetDescription: 'Finish 4 Besar Liga',
    targetType: 'LEAGUE_TOP_4',
    targetBonusEurM: 2.6,
    minReputation: 56,
    durationSeasons: 2,
  },
  {
    id: 'sp-tokoku-market',
    name: 'TokoKita E-Commerce',
    sector: 'E-Commerce',
    tier: 'NASIONAL',
    sponsorSlot: 'UTAMA',
    contributionType: 'CASH',
    entityScope: 'KLUB',
    perkDescription: 'Penjualan jersey resmi di aplikasi.',
    annualPaymentEurM: 6.4,
    targetDescription: 'Finish Paruh Atas',
    targetType: 'LEAGUE_TOP_HALF',
    targetBonusEurM: 2.1,
    minReputation: 54,
    durationSeasons: 2,
  },
  {
    id: 'sp-voltmotors-ev',
    name: 'VoltDrive Motors EV',
    sector: 'Otomotif Listrik',
    tier: 'GLOBAL',
    sponsorSlot: 'UTAMA',
    contributionType: 'CASH',
    entityScope: 'KLUB',
    perkDescription: 'Sponsor utama jersey & bus listrik tim.',
    annualPaymentEurM: 19.5,
    targetDescription: 'Finish 4 Besar Liga',
    targetType: 'LEAGUE_TOP_4',
    targetBonusEurM: 6.5,
    minReputation: 70,
    durationSeasons: 2,
  },
  {
    id: 'sp-spotify-audio',
    name: 'Spotify Sound Streaming',
    sector: 'Streaming & Musik',
    tier: 'GLOBAL',
    sponsorSlot: 'UTAMA',
    contributionType: 'CASH',
    entityScope: 'KLUB',
    perkDescription: 'Title jersey global & aktivasi fans.',
    annualPaymentEurM: 24.0,
    targetDescription: 'Cetak 40 Gol Liga',
    targetType: 'GOALS_45',
    targetBonusEurM: 8.0,
    minReputation: 74,
    durationSeasons: 3,
  },
  {
    id: 'sp-nexus-gaming',
    name: 'Nexus Esports Arena',
    sector: 'Gaming & Hiburan',
    tier: 'ELITE',
    sponsorSlot: 'UTAMA',
    contributionType: 'CASH',
    entityScope: 'KLUB',
    perkDescription: 'Kolaborasi game & hak nama jersey.',
    annualPaymentEurM: 36.0,
    targetDescription: 'Finish 4 Besar Liga',
    targetType: 'LEAGUE_TOP_4',
    targetBonusEurM: 12.0,
    minReputation: 78,
    durationSeasons: 2,
  },
  {
    id: 'sp-emirates-fly',
    name: 'Emirates Fly Better',
    sector: 'Maskapai Global',
    tier: 'ELITE',
    sponsorSlot: 'UTAMA',
    contributionType: 'CASH',
    entityScope: 'KLUB',
    perkDescription: 'Sponsor utama & turnamen pramusim.',
    annualPaymentEurM: 48.0,
    targetDescription: 'Juara Liga Domestik',
    targetType: 'LEAGUE_CHAMPION',
    targetBonusEurM: 18.0,
    minReputation: 83,
    durationSeasons: 3,
  },

  // === SLOT: SPONSOR PENDUKUNG (8 diverse brands) ===
  {
    id: 'sp-mills-apparel',
    name: 'Mills Nusantara',
    sector: 'Apparel Olahraga',
    tier: 'REGIONAL',
    sponsorSlot: 'PENDUKUNG',
    contributionType: 'PRODUCT',
    entityScope: 'KLUB',
    perkDescription: 'Suplai jersey & sepatu (+3 kebugaran).',
    annualPaymentEurM: 1.4,
    targetDescription: 'Finish Paruh Atas',
    targetType: 'LEAGUE_TOP_HALF',
    targetBonusEurM: 0.7,
    minReputation: 36,
    durationSeasons: 2,
  },
  {
    id: 'sp-kicks-lab',
    name: 'StrikerKicks Boots',
    sector: 'Sepatu Bola',
    tier: 'REGIONAL',
    sponsorSlot: 'PENDUKUNG',
    contributionType: 'PRODUCT',
    entityScope: 'ATLET',
    perkDescription: 'Perlengkapan sepatu custom skuad.',
    annualPaymentEurM: 1.9,
    targetDescription: 'Cetak 40 Gol Liga',
    targetType: 'GOALS_45',
    targetBonusEurM: 0.8,
    minReputation: 38,
    durationSeasons: 1,
  },
  {
    id: 'sp-ortuseight-kit',
    name: 'ProTrack Technical',
    sector: 'Apparel & Kit',
    tier: 'NASIONAL',
    sponsorSlot: 'PENDUKUNG',
    contributionType: 'PRODUCT',
    entityScope: 'ATLET',
    perkDescription: 'Kit tanding & latihan custom atlet.',
    annualPaymentEurM: 3.4,
    targetDescription: 'Cetak 40 Gol Liga',
    targetType: 'GOALS_45',
    targetBonusEurM: 1.5,
    minReputation: 52,
    durationSeasons: 2,
  },
  {
    id: 'sp-pulse-wear',
    name: 'PulseFit Wearables',
    sector: 'Teknologi Olahraga',
    tier: 'NASIONAL',
    sponsorSlot: 'PENDUKUNG',
    contributionType: 'PRODUCT',
    entityScope: 'ATLET',
    perkDescription: 'Sensor kebugaran & jersey lengan.',
    annualPaymentEurM: 4.2,
    targetDescription: 'Finish Paruh Atas',
    targetType: 'LEAGUE_TOP_HALF',
    targetBonusEurM: 1.6,
    minReputation: 54,
    durationSeasons: 2,
  },
  {
    id: 'sp-puma-tech',
    name: 'Veloce Sport Tech',
    sector: 'Apparel Global',
    tier: 'GLOBAL',
    sponsorSlot: 'PENDUKUNG',
    contributionType: 'PRODUCT',
    entityScope: 'KLUB',
    perkDescription: 'Kit penuh & royalti merchandise.',
    annualPaymentEurM: 11.5,
    targetDescription: 'Finish 4 Besar Liga',
    targetType: 'LEAGUE_TOP_4',
    targetBonusEurM: 4.0,
    minReputation: 68,
    durationSeasons: 3,
  },
  {
    id: 'sp-retro-crest',
    name: 'Heritage Kit Co.',
    sector: 'Fashion & Retro',
    tier: 'GLOBAL',
    sponsorSlot: 'PENDUKUNG',
    contributionType: 'PRODUCT',
    entityScope: 'KLUB',
    perkDescription: 'Edisi jersey klasik & bonus ritel.',
    annualPaymentEurM: 13.0,
    targetDescription: 'Finish Paruh Atas',
    targetType: 'LEAGUE_TOP_HALF',
    targetBonusEurM: 4.2,
    minReputation: 69,
    durationSeasons: 2,
  },
  {
    id: 'sp-apex-compress',
    name: 'Apex Compression Gear',
    sector: 'Perlengkapan Medis',
    tier: 'ELITE',
    sponsorSlot: 'PENDUKUNG',
    contributionType: 'PRODUCT',
    entityScope: 'ATLET',
    perkDescription: 'Seragam pemulihan otot premium.',
    annualPaymentEurM: 17.5,
    targetDescription: 'Finish 4 Besar Liga',
    targetType: 'LEAGUE_TOP_4',
    targetBonusEurM: 5.5,
    minReputation: 76,
    durationSeasons: 2,
  },
  {
    id: 'sp-adidas-elite',
    name: 'Three Stripes Elite',
    sector: 'Apparel Dunia',
    tier: 'ELITE',
    sponsorSlot: 'PENDUKUNG',
    contributionType: 'PRODUCT',
    entityScope: 'KLUB',
    perkDescription: 'Desain eksklusif & distribusi global.',
    annualPaymentEurM: 22.0,
    targetDescription: 'Juara Liga Domestik',
    targetType: 'LEAGUE_CHAMPION',
    targetBonusEurM: 7.5,
    minReputation: 81,
    durationSeasons: 3,
  },

  // === SLOT: SPONSOR TAMBAHAN (8 diverse brands) ===
  {
    id: 'sp-telkomsel-5g',
    name: 'Nusantara Telekom 5G',
    sector: 'Telekomunikasi',
    tier: 'REGIONAL',
    sponsorSlot: 'TAMBAHAN',
    contributionType: 'SERVICE',
    entityScope: 'KOMPETISI',
    perkDescription: 'Jaringan LED lapangan & analitik laga.',
    annualPaymentEurM: 1.8,
    targetDescription: 'Finish Paruh Atas',
    targetType: 'LEAGUE_TOP_HALF',
    targetBonusEurM: 0.9,
    minReputation: 38,
    durationSeasons: 2,
  },
  {
    id: 'sp-kopi-juara',
    name: 'Kopi Juara Roastery',
    sector: 'Minuman & Gaya Hidup',
    tier: 'REGIONAL',
    sponsorSlot: 'TAMBAHAN',
    contributionType: 'CASH',
    entityScope: 'KLUB',
    perkDescription: 'Kedai resmi tribun & aktivasi fans.',
    annualPaymentEurM: 1.6,
    targetDescription: 'Cetak 40 Gol Liga',
    targetType: 'GOALS_45',
    targetBonusEurM: 0.6,
    minReputation: 36,
    durationSeasons: 1,
  },
  {
    id: 'sp-aqua-vita',
    name: 'HydroSport Recovery',
    sector: 'Nutrisi & Isotonik',
    tier: 'NASIONAL',
    sponsorSlot: 'TAMBAHAN',
    contributionType: 'PRODUCT',
    entityScope: 'ATLET',
    perkDescription: 'Suplai minuman isotonik & suplemen.',
    annualPaymentEurM: 3.1,
    targetDescription: 'Cetak 40 Gol Liga',
    targetType: 'GOALS_45',
    targetBonusEurM: 1.4,
    minReputation: 50,
    durationSeasons: 2,
  },
  {
    id: 'sp-sungrid-energy',
    name: 'SunGrid Energi Hijau',
    sector: 'Energi Terbarukan',
    tier: 'NASIONAL',
    sponsorSlot: 'TAMBAHAN',
    contributionType: 'SERVICE',
    entityScope: 'KLUB',
    perkDescription: 'Panel surya stadion & hemat listrik.',
    annualPaymentEurM: 3.8,
    targetDescription: 'Finish Paruh Atas',
    targetType: 'LEAGUE_TOP_HALF',
    targetBonusEurM: 1.5,
    minReputation: 53,
    durationSeasons: 3,
  },
  {
    id: 'sp-cloudnova-ai',
    name: 'CloudNova Analytics',
    sector: 'Cloud & Data',
    tier: 'GLOBAL',
    sponsorSlot: 'TAMBAHAN',
    contributionType: 'SERVICE',
    entityScope: 'KLUB',
    perkDescription: 'Server data scouting & statistik.',
    annualPaymentEurM: 10.2,
    targetDescription: 'Finish 4 Besar Liga',
    targetType: 'LEAGUE_TOP_4',
    targetBonusEurM: 3.6,
    minReputation: 67,
    durationSeasons: 2,
  },
  {
    id: 'sp-allianz-shield',
    name: 'Allianz Stadium Shield',
    sector: 'Asuransi',
    tier: 'GLOBAL',
    sponsorSlot: 'TAMBAHAN',
    contributionType: 'CASH',
    entityScope: 'KLUB',
    perkDescription: 'Hak nama tribun & asuransi cedera.',
    annualPaymentEurM: 12.8,
    targetDescription: 'Finish 4 Besar Liga',
    targetType: 'LEAGUE_TOP_4',
    targetBonusEurM: 4.8,
    minReputation: 71,
    durationSeasons: 3,
  },
  {
    id: 'sp-aurora-hotels',
    name: 'Aurora Grand Resorts',
    sector: 'Pariwisata & Hotel',
    tier: 'ELITE',
    sponsorSlot: 'TAMBAHAN',
    contributionType: 'SERVICE',
    entityScope: 'KLUB',
    perkDescription: 'Akomodasi tim & kamp pramusim.',
    annualPaymentEurM: 15.8,
    targetDescription: 'Finish 4 Besar Liga',
    targetType: 'LEAGUE_TOP_4',
    targetBonusEurM: 5.2,
    minReputation: 75,
    durationSeasons: 2,
  },
  {
    id: 'sp-qatar-airways',
    name: 'Qatar Charter Logistics',
    sector: 'Charter & Logistik',
    tier: 'ELITE',
    sponsorSlot: 'TAMBAHAN',
    contributionType: 'SERVICE',
    entityScope: 'KOMPETISI',
    perkDescription: 'Charter pesawat laga tandang.',
    annualPaymentEurM: 19.5,
    targetDescription: 'Juara Liga Domestik',
    targetType: 'LEAGUE_CHAMPION',
    targetBonusEurM: 6.5,
    minReputation: 79,
    durationSeasons: 3,
  },
];

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

export function generateSeasonalSponsorOffers(
  club: ClubProfile,
  seasonStartYear: number,
  excludeIds: Set<string> = new Set()
): SponsorOffer[] {
  const slots: SponsorSlot[] = ['UTAMA', 'PENDUKUNG', 'TAMBAHAN'];
  const seasonLabel = `${seasonStartYear}/${seasonStartYear + 1}`;
  const offers: SponsorOffer[] = [];
  const clubSeedBase = club.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  slots.forEach((slot, slotIdx) => {
    const slotPool = SPONSOR_CATALOG.filter(
      (s) => (s.sponsorSlot || 'UTAMA') === slot && !excludeIds.has(s.id)
    );
    const eligible = slotPool.filter((s) => club.reputation >= s.minReputation - 8);
    const source = eligible.length >= 3 ? eligible : slotPool.slice(0, 4);

    const shuffled = [...source].sort((a, b) => {
      const ra = seededUnit(clubSeedBase + seasonStartYear * 17 + slotIdx * 31 + a.name.length * 7 + a.minReputation);
      const rb = seededUnit(clubSeedBase + seasonStartYear * 17 + slotIdx * 31 + b.name.length * 7 + b.minReputation);
      return ra - rb;
    });

    shuffled.slice(0, 4).forEach((base, idx) => {
      const rVal = seededUnit(clubSeedBase + seasonStartYear * 23 + slotIdx * 11 + idx * 53);
      let dealTag: SponsorOffer['dealTag'] = 'STANDAR';
      let payMult = 0.94 + rVal * 0.16;
      let bonusMult = 1.0;
      let durationSeasons = base.durationSeasons;
      let missTargetPenaltyEurM: number | undefined;

      if (idx === 0) {
        dealTag = 'MENGGIURKAN';
        payMult = 1.2 + rVal * 0.2;
        bonusMult = 1.25;
        durationSeasons = Math.max(1, Math.min(3, base.durationSeasons));
      } else if (idx === 2) {
        dealTag = 'BERISIKO';
        const harshClause = rVal > 0.45;
        if (harshClause) {
          payMult = 1.08 + rVal * 0.12;
          bonusMult = 0.8;
          missTargetPenaltyEurM = Math.max(0.3, Math.round(base.annualPaymentEurM * 0.22 * 100) / 100);
        } else {
          payMult = 0.74 + rVal * 0.12;
          bonusMult = 0.75;
        }
        durationSeasons = Math.max(1, Math.min(2, base.durationSeasons));
      } else {
        durationSeasons = 1 + Math.floor(rVal * 3);
      }

      offers.push({
        ...base,
        id: `${base.id}-${seasonStartYear}`,
        annualPaymentEurM: Math.max(0.5, Math.round(base.annualPaymentEurM * payMult * 100) / 100),
        targetBonusEurM: Math.max(0.2, Math.round(base.targetBonusEurM * bonusMult * 100) / 100),
        durationSeasons,
        dealTag,
        missTargetPenaltyEurM,
        offerSeason: seasonLabel,
      });
    });
  });

  return offers;
}

export function getEligibleSponsorsForClub(
  club: ClubProfile,
  seasonStartYear = 2026
): SponsorOffer[] {
  return generateSeasonalSponsorOffers(club, seasonStartYear);
}

export function getActiveSponsorsList(career: CareerState): ActiveSponsor[] {
  if (career.activeSponsors && career.activeSponsors.length > 0) {
    return career.activeSponsors;
  }
  if (career.activeSponsor) {
    return [career.activeSponsor];
  }
  return [];
}

export interface SponsorContractMeta {
  startYear: number;
  endYear: number;
  durationSeasons: number;
  remainingSeasons: number;
  endSeasonLabel: string;
  isExpired: boolean;
  penaltyEurM: number;
}

export function getSponsorContractMeta(
  active: ActiveSponsor,
  currentSeasonStartYear: number
): SponsorContractMeta {
  const durationSeasons = Math.max(1, active.offer.durationSeasons || 1);
  let startYear = active.startYear;
  if (!startYear) {
    const match = /^(\d{4})/.exec(active.signedSeason || '');
    startYear = match ? Number(match[1]) : currentSeasonStartYear;
  }
  const endYear = active.endYear ?? startYear + durationSeasons;
  const remainingSeasons = Math.max(0, endYear - currentSeasonStartYear);
  const isExpired = currentSeasonStartYear >= endYear;
  const endSeasonLabel = `${endYear - 1}/${endYear}`;
  const penaltyEurM =
    remainingSeasons > 0
      ? Math.max(
          0.25,
          Math.round(active.offer.annualPaymentEurM * remainingSeasons * 0.4 * 100) / 100
        )
      : 0;
  return {
    startYear,
    endYear,
    durationSeasons,
    remainingSeasons,
    endSeasonLabel,
    isExpired,
    penaltyEurM,
  };
}

function getReservedCompetitionDates(seasonStartYear: number): Set<string> {
  const comps = buildInitialCompetitions(seasonStartYear);
  const reserved = new Set<string>();
  Object.values(comps).forEach((c) => {
    (c.scheduledDates || []).forEach((d) => reserved.add(d));
  });
  return reserved;
}

/**
 * Generates a balanced double round-robin schedule using the circle method,
 * automatically shifting domestic league dates away from Continental & World Cup match windows.
 */
export function generateDivisionFixtures(
  clubs: ClubProfile[],
  leagueKey: string,
  divIndex: number,
  seasonStartYear = 2026,
  divName?: string
): MatchFixture[] {
  const list = [...clubs];
  const isOdd = list.length % 2 === 1;
  if (isOdd) {
    list.push({
      id: '__BYE__',
      name: 'BYE',
      leagueKey,
      divIndex,
      primaryColor: '#000',
      secondaryColor: '#000',
      baseOvr: 0,
      transferBudgetEurM: 0,
      wageBudgetEurK: 0,
      reputation: 0,
      facilities: {
        stadiumName: '',
        stadiumCapacity: 0,
        stadiumLevel: 1,
        trainingLevel: 1,
        youthLevel: 1,
      },
    });
  }

  const n = list.length;
  if (n < 2) return [];
  const totalHalfRounds = n - 1;
  const matchesPerRound = n / 2;
  const firstHalf: { round: number; home: ClubProfile; away: ClubProfile }[] = [];

  const rotating = list.slice(1);
  const fixed = list[0];

  for (let r = 0; r < totalHalfRounds; r++) {
    const roundClubs = [fixed, ...rotating];
    for (let m = 0; m < matchesPerRound; m++) {
      const t1 = roundClubs[m];
      const t2 = roundClubs[n - 1 - m];
      if (t1.id === '__BYE__' || t2.id === '__BYE__') continue;
      const flip = (r + m) % 2 === 1;
      firstHalf.push({
        round: r + 1,
        home: flip ? t2 : t1,
        away: flip ? t1 : t2,
      });
    }
    const last = rotating.pop();
    if (last) rotating.unshift(last);
  }

  const secondHalf = firstHalf.map((m) => ({
    round: m.round + totalHalfRounds,
    home: m.away,
    away: m.home,
  }));

  const allMatches = [...firstHalf, ...secondHalf];
  const totalRounds = totalHalfRounds * 2;
  const reservedDates = getReservedCompetitionDates(seasonStartYear);

  const startDate = `${seasonStartYear}-08-15`;
  const seasonSpanDays = 276;
  const stepDays = totalRounds > 1 ? seasonSpanDays / (totalRounds - 1) : 7;
  const resolvedDivName = divName || `Liga ${leagueKey.toUpperCase()} Div ${divIndex + 1}`;

  return allMatches.map((m, idx) => {
    let dayOffset = Math.round((m.round - 1) * stepDays) + (idx % 3 === 0 ? 1 : 0);
    let dateISO = addDaysISO(startDate, dayOffset);
    // Avoid collisions with Continental Cups & World Cup windows
    let guard = 0;
    while (reservedDates.has(dateISO) && guard < 5) {
      dayOffset += 2;
      dateISO = addDaysISO(startDate, dayOffset);
      guard++;
    }
    const derby = getDerbyInfo(m.home.name, m.away.name);
    return {
      id: `${leagueKey}-d${divIndex}-r${m.round}-${m.home.id}-vs-${m.away.id}-s${seasonStartYear}`,
      leagueKey,
      divIndex,
      round: m.round,
      dateISO,
      competitionKey: 'LEAGUE',
      competitionName: resolvedDivName,
      homeClubId: m.home.id,
      homeClubName: m.home.name,
      awayClubId: m.away.id,
      awayClubName: m.away.name,
      played: false,
      ...(derby.isDerby ? { isDerby: true, rivalryName: derby.rivalryName } : {}),
    };
  });
}

const DOMESTIC_CUP_NAMES: Record<string, string> = {
  england: 'Piala FA / Liga Inggris',
  spain: 'Copa del Rey',
  italy: 'Coppa Italia',
  germany: 'DFB-Pokal',
  france: 'Coupe de France',
  portugal: 'Taca de Portugal',
  netherlands: 'KNVB Beker',
  brazil: 'Copa do Brasil',
  usa: 'US Open Cup',
  saudi: 'Kings Cup Saudi',
  japan: 'Emperor Cup',
  thailand: 'Thai FA Cup',
  indonesia: 'Piala Indonesia',
};

export function generateDomesticCupFixturesForDiv(
  clubs: ClubProfile[],
  leagueKey: string,
  divIndex: number,
  existingFixtures: MatchFixture[],
  seasonStartYear = 2026
): MatchFixture[] {
  if (clubs.length < 4) return [];
  const existingDates = new Set(existingFixtures.map((f) => f.dateISO));
  const reservedDates = getReservedCompetitionDates(seasonStartYear);
  const cupName = DOMESTIC_CUP_NAMES[leagueKey] || `Piala Liga ${leagueKey.toUpperCase()}`;
  const candidateDates = [
    `${seasonStartYear}-09-23`,
    `${seasonStartYear}-10-28`,
    `${seasonStartYear + 1}-01-14`,
    `${seasonStartYear + 1}-02-25`,
  ];

  const cupFixtures: MatchFixture[] = [];
  candidateDates.forEach((rawDate, roundIdx) => {
    let dateISO = rawDate;
    let guard = 0;
    while ((existingDates.has(dateISO) || reservedDates.has(dateISO)) && guard < 6) {
      dateISO = addDaysISO(dateISO, 1);
      guard++;
    }
    existingDates.add(dateISO);

    const shifted = [...clubs];
    const offset = (roundIdx * 3 + 1) % shifted.length;
    const rotated = [...shifted.slice(offset), ...shifted.slice(0, offset)];
    for (let i = 0; i + 1 < rotated.length; i += 2) {
      const home = roundIdx % 2 === 0 ? rotated[i] : rotated[i + 1];
      const away = roundIdx % 2 === 0 ? rotated[i + 1] : rotated[i];
      const derby = getDerbyInfo(home.name, away.name);
      cupFixtures.push({
        id: `cup-${leagueKey}-d${divIndex}-r${roundIdx + 1}-${home.id}-vs-${away.id}-s${seasonStartYear}`,
        leagueKey,
        divIndex,
        round: roundIdx + 1,
        dateISO,
        competitionKey: 'DOMESTIC_CUP',
        competitionName: cupName,
        homeClubId: home.id,
        homeClubName: home.name,
        awayClubId: away.id,
        awayClubName: away.name,
        played: false,
        ...(derby.isDerby ? { isDerby: true, rivalryName: derby.rivalryName } : {}),
      });
    }
  });
  return cupFixtures;
}

export function sortStandings(rows: StandingRow[]): StandingRow[] {
  return [...rows].sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.clubName.localeCompare(b.clubName);
  });
}

export function applyMatchToStandings(
  standings: StandingRow[],
  homeClubId: string,
  awayClubId: string,
  homeGoals: number,
  awayGoals: number
): StandingRow[] {
  const updated = standings.map((row) => {
    if (row.clubId === homeClubId) {
      const res: 'W' | 'D' | 'L' =
        homeGoals > awayGoals ? 'W' : homeGoals === awayGoals ? 'D' : 'L';
      return {
        ...row,
        played: row.played + 1,
        won: row.won + (res === 'W' ? 1 : 0),
        drawn: row.drawn + (res === 'D' ? 1 : 0),
        lost: row.lost + (res === 'L' ? 1 : 0),
        gf: row.gf + homeGoals,
        ga: row.ga + awayGoals,
        pts: row.pts + (res === 'W' ? 3 : res === 'D' ? 1 : 0),
        form: [...row.form.slice(-4), res],
      };
    }
    if (row.clubId === awayClubId) {
      const res: 'W' | 'D' | 'L' =
        awayGoals > homeGoals ? 'W' : awayGoals === homeGoals ? 'D' : 'L';
      return {
        ...row,
        played: row.played + 1,
        won: row.won + (res === 'W' ? 1 : 0),
        drawn: row.drawn + (res === 'D' ? 1 : 0),
        lost: row.lost + (res === 'L' ? 1 : 0),
        gf: row.gf + awayGoals,
        ga: row.ga + homeGoals,
        pts: row.pts + (res === 'W' ? 3 : res === 'D' ? 1 : 0),
        form: [...row.form.slice(-4), res],
      };
    }
    return row;
  });

  return sortStandings(updated);
}

export function getClubAverageOvr(
  squad: Player[],
  starterIds?: string[],
  formation?: FormationId,
  customSlots?: FormationSlot[]
): number {
  if (!squad || squad.length === 0) return 70;
  const starters =
    starterIds && starterIds.length > 0
      ? starterIds
          .map((id) => squad.find((p) => p.id === id))
          .filter((p): p is Player => Boolean(p))
      : squad.slice(0, 11);
  const pool = starters.length > 0 ? starters : squad;
  if (!formation) {
    return Math.round(pool.reduce((sum, p) => sum + p.ovr, 0) / pool.length);
  }
  const slots = getSlotsForFormation(formation, customSlots);
  const total = pool.reduce((sum, p, idx) => {
    const slotRole = slots[idx]?.roleLabel;
    if (!slotRole) return sum + p.ovr;
    return sum + getEffectiveOvrForSlot(p, slotRole).effectiveOvr;
  }, 0);
  return Math.round(total / pool.length);
}

export const MIN_SKIP_AUTO_ROTATE_FITNESS = 62;

export function getPlayerUnavailabilityReason(
  player: Player,
  isCup: boolean
): 'cedera' | 'skorsing' | 'stamina rendah' | null {
  if ((player.injuryMatchesLeft || 0) > 0) return 'cedera';
  const suspended = isCup
    ? (player.cupSuspendedMatchesLeft || 0) > 0
    : (player.suspendedMatchesLeft || 0) > 0;
  if (suspended) return 'skorsing';
  if (player.fitness < MIN_SKIP_AUTO_ROTATE_FITNESS) return 'stamina rendah';
  return null;
}

export function isPlayerUnavailableForFixture(player: Player, isCup: boolean): boolean {
  return getPlayerUnavailabilityReason(player, isCup) !== null;
}

export interface AutoRotationChange {
  outId: string;
  outName: string;
  inId: string;
  inName: string;
  reason: 'cedera' | 'skorsing' | 'stamina rendah';
}

export function selectAvailableLineupForMatch(
  squad: Player[],
  starterIds: string[] | undefined,
  benchIds: string[] | undefined,
  isCup: boolean
): {
  starterIds: string[];
  benchIds: string[];
  squadAvailable: Player[];
  rotatedOut: AutoRotationChange[];
} {
  const byId = new Map(squad.map((p) => [p.id, p]));
  const eligible = squad.filter((p) => !isPlayerUnavailableForFixture(p, isCup));
  const nonBannedUninjured = squad.filter(
    (p) =>
      (p.injuryMatchesLeft || 0) <= 0 &&
      (isCup ? (p.cupSuspendedMatchesLeft || 0) <= 0 : (p.suspendedMatchesLeft || 0) <= 0)
  );
  // Prefer fully eligible players; if squad is severely depleted, allow tired players before injured/suspended
  const squadAvailable =
    eligible.length >= 11
      ? eligible
      : nonBannedUninjured.length >= 11
      ? nonBannedUninjured
      : nonBannedUninjured.length > 0
      ? nonBannedUninjured
      : squad;

  const baseStarters =
    starterIds && starterIds.length > 0
      ? starterIds.map((id) => byId.get(id)).filter((p): p is Player => Boolean(p))
      : [...squad].sort((a, b) => b.ovr - a.ovr).slice(0, 11);

  // Deduplicate starters while keeping order
  const uniqueStarters: Player[] = [];
  const usedIds = new Set<string>();
  for (const p of baseStarters) {
    if (!usedIds.has(p.id)) {
      usedIds.add(p.id);
      uniqueStarters.push(p);
    }
  }

  const rotatedOut: AutoRotationChange[] = [];
  const nextStarters = [...uniqueStarters];
  const benchOrder = new Map((benchIds || []).map((id, i) => [id, i]));

  const scoreReplacement = (candidate: Player, targetPos: Player['pos']) => {
    const posBonus = candidate.pos === targetPos ? 40 : targetPos === 'GK' ? -80 : 0;
    const isBenchBonus = benchOrder.has(candidate.id) ? 6 : 0;
    const fitnessBonus = candidate.fitness * 0.25;
    return candidate.ovr + posBonus + isBenchBonus + fitnessBonus;
  };

  for (let idx = 0; idx < nextStarters.length; idx++) {
    const current = nextStarters[idx];
    const reason = getPlayerUnavailabilityReason(current, isCup);
    if (!reason) continue;

    // Pick best fit replacement not already in starting XI
    let candidates = squad.filter(
      (p) => !usedIds.has(p.id) && !isPlayerUnavailableForFixture(p, isCup)
    );
    if (candidates.length === 0) {
      // Fallback: pick healthiest non-injured, non-suspended player
      candidates = squad.filter(
        (p) =>
          !usedIds.has(p.id) &&
          (p.injuryMatchesLeft || 0) <= 0 &&
          (isCup ? (p.cupSuspendedMatchesLeft || 0) <= 0 : (p.suspendedMatchesLeft || 0) <= 0)
      );
    }
    if (candidates.length === 0) continue;

    candidates.sort((a, b) => scoreReplacement(b, current.pos) - scoreReplacement(a, current.pos));
    const replacement = candidates[0];
    usedIds.delete(current.id);
    usedIds.add(replacement.id);
    nextStarters[idx] = replacement;
    rotatedOut.push({
      outId: current.id,
      outName: current.name,
      inId: replacement.id,
      inName: replacement.name,
      reason,
    });
  }

  // Ensure starting XI reaches 11 if possible
  while (nextStarters.length < Math.min(11, squad.length)) {
    const fillCandidates = squad
      .filter((p) => !usedIds.has(p.id))
      .sort((a, b) => {
        const aOk = isPlayerUnavailableForFixture(a, isCup) ? 0 : 1;
        const bOk = isPlayerUnavailableForFixture(b, isCup) ? 0 : 1;
        if (aOk !== bOk) return bOk - aOk;
        return b.ovr + b.fitness * 0.2 - (a.ovr + a.fitness * 0.2);
      });
    if (fillCandidates.length === 0) break;
    const pick = fillCandidates[0];
    usedIds.add(pick.id);
    nextStarters.push(pick);
  }

  const nextStarterIds = nextStarters.map((p) => p.id);
  const starterSet = new Set(nextStarterIds);
  const reserves = squad
    .filter((p) => !starterSet.has(p.id))
    .sort((a, b) => {
      const aInj = (a.injuryMatchesLeft || 0) > 0 ? 1 : 0;
      const bInj = (b.injuryMatchesLeft || 0) > 0 ? 1 : 0;
      if (aInj !== bInj) return aInj - bInj;
      const aSusp = (isCup ? a.cupSuspendedMatchesLeft || 0 : a.suspendedMatchesLeft || 0) > 0 ? 1 : 0;
      const bSusp = (isCup ? b.cupSuspendedMatchesLeft || 0 : b.suspendedMatchesLeft || 0) > 0 ? 1 : 0;
      if (aSusp !== bSusp) return aSusp - bSusp;
      const aBench = benchOrder.has(a.id) ? 0 : 1;
      const bBench = benchOrder.has(b.id) ? 0 : 1;
      if (aBench !== bBench) return aBench - bBench;
      return b.fitness * 0.2 + b.ovr - (a.fitness * 0.2 + a.ovr);
    });
  const nextBenchIds = reserves.slice(0, 7).map((p) => p.id);

  return {
    starterIds: nextStarterIds,
    benchIds: nextBenchIds,
    squadAvailable,
    rotatedOut,
  };
}

export function simulateMatchOutcome(
  homeOvr: number,
  awayOvr: number,
  homeSquad: Player[],
  awaySquad: Player[],
  rng: () => number = Math.random,
  isCup = false
): { homeGoals: number; awayGoals: number; events: MatchEvent[] } {
  const homeAdvantage = 2.2;
  const diff = homeOvr + homeAdvantage - awayOvr;
  const homeLambda = Math.max(0.45, Math.min(3.4, 1.35 + diff * 0.06));
  const awayLambda = Math.max(0.38, Math.min(3.1, 1.22 - diff * 0.05));

  const sampleGoals = (lambda: number) => {
    let g = 0;
    for (let i = 0; i < 6; i++) {
      if (rng() < lambda / 6) g++;
    }
    return g;
  };

  const homeGoals = sampleGoals(homeLambda);
  const awayGoals = sampleGoals(awayLambda);
  const events: MatchEvent[] = [];

  const homePool = selectAvailableLineupForMatch(homeSquad, undefined, undefined, isCup).squadAvailable;
  const awayPool = selectAvailableLineupForMatch(awaySquad, undefined, undefined, isCup).squadAvailable;

  const pickScorerAndAssist = (squad: Player[]) => {
    const attackers = squad.filter((p) => p.pos === 'FW' || p.pos === 'MF');
    const pool = attackers.length > 0 ? attackers : squad;
    if (pool.length === 0) return { scorer: 'Pemain', assister: undefined };
    const scorer = pool[Math.floor(rng() * Math.min(7, pool.length))];
    const assistPool = pool.filter((p) => p.name !== scorer.name);
    const assister =
      assistPool.length > 0 && rng() < 0.72
        ? assistPool[Math.floor(rng() * assistPool.length)].name
        : undefined;
    return { scorer: scorer.name, assister };
  };

  for (let i = 0; i < homeGoals; i++) {
    const { scorer, assister } = pickScorerAndAssist(homePool);
    events.push({
      minute: 4 + Math.floor(rng() * 85),
      type: 'GOAL',
      teamSide: 'home',
      playerName: scorer,
      assistPlayerName: assister,
      detail: assister ? `Gol ${scorer} (Assist ${assister})` : `Gol ${scorer}!`,
    });
  }
  for (let i = 0; i < awayGoals; i++) {
    const { scorer, assister } = pickScorerAndAssist(awayPool);
    events.push({
      minute: 4 + Math.floor(rng() * 85),
      type: 'GOAL',
      teamSide: 'away',
      playerName: scorer,
      assistPlayerName: assister,
      detail: assister ? `Gol ${scorer} (Assist ${assister})` : `Gol ${scorer}!`,
    });
  }

  // Realistic yellow/red cards & rare minor injuries so skipped matches mirror live matches
  const emitDiscipline = (squad: Player[], side: 'home' | 'away') => {
    const outfield = squad.filter((p) => p.pos !== 'GK');
    const pool = outfield.length > 0 ? outfield : squad;
    if (pool.length === 0) return;
    const yellowCount = rng() < 0.25 ? 0 : rng() < 0.62 ? 1 : rng() < 0.88 ? 2 : 3;
    const picked = new Set<string>();
    for (let i = 0; i < yellowCount; i++) {
      const p = pool[Math.floor(rng() * Math.min(11, pool.length))];
      const min = 12 + Math.floor(rng() * 76);
      if (picked.has(p.name)) {
        // Rare second yellow -> red
        if (rng() < 0.35) {
          events.push({
            minute: min,
            type: 'RED',
            teamSide: side,
            playerName: p.name,
            detail: `Kartu merah (2 kuning) untuk ${p.name}`,
          });
        }
        continue;
      }
      picked.add(p.name);
      events.push({
        minute: min,
        type: 'YELLOW',
        teamSide: side,
        playerName: p.name,
        detail: `Kartu kuning untuk ${p.name}`,
      });
    }
    if (rng() < 0.04) {
      const p = pool[Math.floor(rng() * Math.min(11, pool.length))];
      events.push({
        minute: 18 + Math.floor(rng() * 68),
        type: 'RED',
        teamSide: side,
        playerName: p.name,
        detail: `Kartu merah langsung untuk ${p.name}`,
      });
    }
    if (rng() < 0.075) {
      const p = pool[Math.floor(rng() * Math.min(11, pool.length))];
      events.push({
        minute: 14 + Math.floor(rng() * 70),
        type: 'INJURY',
        teamSide: side,
        playerName: p.name,
        detail: `Cedera ringan dialami ${p.name}`,
      });
    }
  };
  emitDiscipline(homePool, 'home');
  emitDiscipline(awayPool, 'away');

  events.sort((a, b) => a.minute - b.minute);
  return { homeGoals, awayGoals, events };
}

/**
 * Checks whether official matches in the user's division have started this season.
 * Jersey numbers are editable ONLY before the official competition kicks off.
 */
export function hasOfficialCompetitionStarted(career: CareerState): boolean {
  const div = career.leagues[career.userLeagueKey]?.divisions[career.userDivIndex];
  if (!div) return false;
  return div.fixtures.some((f) => f.played);
}

export function updatePlayerShirtNumber(
  career: CareerState,
  playerId: string,
  newNumber: number,
  scope: 'CLUB' | 'NATIONAL'
): { career: CareerState; ok: boolean; message: string } {
  if (!Number.isFinite(newNumber)) {
    return { career, ok: false, message: 'Nomor punggung harus berupa angka 1–99.' };
  }
  const cleanNum = Math.max(1, Math.min(99, Math.round(newNumber)));
  if (scope === 'CLUB' && hasOfficialCompetitionStarted(career)) {
    return {
      career,
      ok: false,
      message: 'Nomor punggung klub dikunci setelah kompetisi resmi dimulai hingga musim baru.',
    };
  }

  const squad = career.squads[career.userClubId] || [];
  const target = squad.find((p) => p.id === playerId);
  if (!target) return { career, ok: false, message: 'Pemain tidak ditemukan.' };

  if (scope === 'NATIONAL') {
    const nextSquad = squad.map((p) =>
      p.id === playerId ? { ...p, nationalShirtNumber: cleanNum } : p
    );
    return {
      career: {
        ...career,
        squads: { ...career.squads, [career.userClubId]: nextSquad },
      },
      ok: true,
      message: `Nomor timnas ${target.name} diubah ke #${cleanNum}.`,
    };
  }

  const oldNum = target.shirtNumber || 99;
  const holder = squad.find((p) => p.id !== playerId && p.shirtNumber === cleanNum);
  const nextSquad = squad.map((p) => {
    if (p.id === playerId) return { ...p, shirtNumber: cleanNum };
    if (holder && p.id === holder.id) return { ...p, shirtNumber: oldNum };
    return p;
  });

  return {
    career: {
      ...career,
      squads: { ...career.squads, [career.userClubId]: nextSquad },
    },
    ok: true,
    message: holder
      ? `Nomor #${cleanNum} diberikan ke ${target.name} (bertukar dengan ${holder.name} #${oldNum}).`
      : `Nomor #${cleanNum} diberikan ke ${target.name}.`,
  };
}

export function generateAcademyPlayersForClub(
  club: ClubProfile,
  countryName: string,
  seasonStartYear: number,
  count = 8,
  usedNames?: Set<string>,
  batchTag = 'aug'
): Player[] {
  const tiers: ('U-14' | 'U-16' | 'U-18' | 'U-21')[] = ['U-14', 'U-16', 'U-18', 'U-21'];
  const ageByTier: Record<'U-14' | 'U-16' | 'U-18' | 'U-21', number> = {
    'U-14': 14,
    'U-16': 16,
    'U-18': 18,
    'U-21': 20,
  };
  const slots: { pos: 'GK' | 'DF' | 'MF' | 'FW'; role: string }[] = [
    { pos: 'GK', role: 'GK' },
    { pos: 'DF', role: 'CB' },
    { pos: 'DF', role: 'LB' },
    { pos: 'MF', role: 'CM' },
    { pos: 'MF', role: 'CAM' },
    { pos: 'FW', role: 'RW' },
    { pos: 'FW', role: 'ST' },
    { pos: 'MF', role: 'CDM' },
  ];
  const youthLv = club.facilities.youthLevel || 2;
  const tagOffset = batchTag === 'jan' ? 47 : 0;
  const seed = Array.from(club.id).reduce((a, c) => a + c.charCodeAt(0), 17) + seasonStartYear + tagOffset;
  const heritageOptions = DIVERSE_ACADEMY_NATIONALITIES.filter((n) => n !== countryName);
  const namePoolGuard = usedNames || new Set<string>();

  return Array.from({ length: count }, (_, idx) => {
    const tier = tiers[(idx + (batchTag === 'jan' ? 1 : 0)) % tiers.length];
    const age = ageByTier[tier];
    const slot = slots[(idx + (batchTag === 'jan' ? 2 : 0)) % slots.length];

    // Diversity: ~45% prospects bring heritage or international nationality, and <18 can hold Dual Nationality
    const isForeignOrHeritage = (seed + idx * 5) % 8 >= 4;
    const altNationality = heritageOptions[(seed + idx * 11) % heritageOptions.length] || 'Belanda';
    const primaryNationality =
      isForeignOrHeritage && idx % 2 === 1 ? altNationality : countryName;
    const secondaryNationality =
      age < 18 && isForeignOrHeritage
        ? primaryNationality === countryName
          ? altNationality
          : countryName
        : undefined;

    const prospectName = namePoolGuard
      ? pickUniqueNameForNationality(primaryNationality, seed + idx * 13 + tagOffset, namePoolGuard)
      : pickNameForNationality(primaryNationality, seed + idx * 13 + tagOffset);

    // Realistic youth OVR curve: U-14 (39-47), U-16 (46-54), U-18 (52-60), U-21 (58-65)
    const wonderkidHash = (seed * 13 + idx * 29 + seasonStartYear) % 100;
    const isWonderkid = wonderkidHash < 8;
    const ageCeilingOvr =
      age <= 14 ? 42 : age === 15 ? 46 : age === 16 ? 50 : age === 18 ? 56 : 62;
    const clubBias = Math.round((club.baseOvr - 75) * 0.25);
    const ovr = Math.max(
      38,
      Math.min(72, ageCeilingOvr + clubBias + youthLv + (isWonderkid ? 7 : (idx % 4) - 1))
    );
    const basePot = isWonderkid
      ? Math.min(94, Math.max(86, club.baseOvr + 6))
      : Math.min(84, Math.max(62, club.baseOvr - 8 + youthLv * 2 + (idx % 6)));
    const mv = Math.max(0.05, Math.round(Math.max(1, ovr - 40) * 0.045 * 100) / 100);
    const isGk = slot.pos === 'GK';

    return {
      id: `acad-${club.id}-${seasonStartYear}-${batchTag}-${idx}`,
      name: prospectName,
      pos: slot.pos,
      role: slot.role,
      shirtNumber: 40 + idx,
      nationalShirtNumber: 20 + (idx % 6),
      age,
      birthDateISO: `${seasonStartYear - age}-0${(idx % 9) + 1}-1${idx % 9}`,
      nationality: primaryNationality,
      secondaryNationality,
      nationalityLocked: age >= 18 || !secondaryNationality,
      heightCm: 164 + (age - 14) * 2 + (idx % 7),
      weightKg: 52 + (age - 14) * 2 + (idx % 6),
      foot: idx % 4 === 0 ? 'Kiri' : 'Kanan',
      leftFoot: idx % 4 === 0 ? 5 : 3,
      rightFoot: idx % 4 === 0 ? 3 : 5,
      skillMoves: isGk ? 1 : isWonderkid ? 4 : 3,
      playStyles: isWonderkid
        ? ['Bakat Langka', 'Visi Elit', slot.pos === 'FW' ? 'Penyelesai Tajam' : 'Kontrol Halus']
        : ['Prospek Akademi', slot.pos === 'FW' ? 'Lari Cepat' : 'Visi Muda'],
      strengths: isWonderkid
        ? ['Bakat Alami Istimewa', 'Kematangan Bermain Melampaui Usia']
        : ['Semangat Juang Tinggi', 'Potensi Berkembang Bertahap'],
      weaknesses: ['Pengalaman Fisik Senior', 'Konsistensi Laga Penuh'],
      ovr,
      potential: Math.max(ovr + 8, basePot),
      marketValueEurM: mv,
      marketValueHistory: [{ label: `Agu ${String(seasonStartYear).slice(-2)}`, valueEurM: mv, ovr }],
      wageEurK: 1,
      contractUntil: seasonStartYear + 4,
      fitness: 97,
      morale: 86,
      chemistry: 82,
      goals: 0,
      assists: 0,
      appearances: 0,
      minutesPlayed: 0,
      chancesCreated: 0,
      avgRating: 0,
      statsExtra: { cleanSheets: 0, saves: 0, tackles: 0, yellowCards: 0, redCards: 0 },
      injuryMatchesLeft: 0,
      injuryHistory: [],
      attributes: isGk
        ? {
            pac: Math.max(35, ovr - 18),
            sho: Math.max(32, ovr - 22),
            pas: Math.min(78, ovr - 2),
            dri: Math.max(36, ovr - 15),
            def: Math.min(82, ovr + 1),
            phy: Math.max(40, ovr - 3),
            div: Math.min(85, ovr + 2),
            han: Math.min(84, ovr + 1),
            kic: Math.min(80, ovr - 2),
            ref: Math.min(86, ovr + 4),
            spd: Math.max(35, ovr - 16),
            pos: Math.min(84, ovr + 1),
            attack: Math.max(32, ovr - 20),
            dribbling: Math.max(36, ovr - 15),
            speed: Math.max(35, ovr - 18),
            gkReflex: Math.min(86, ovr + 4),
            defending: Math.max(38, ovr - 12),
            strength: Math.max(40, ovr - 3),
            teamwork: Math.min(80, ovr),
          }
        : {
            pac: Math.min(84, ovr + 5),
            sho: Math.min(80, ovr + (slot.pos === 'FW' ? 4 : -4)),
            pas: Math.min(82, ovr + 2),
            dri: Math.min(83, ovr + 4),
            def: Math.min(78, ovr + (slot.pos === 'DF' ? 5 : -10)),
            phy: Math.max(38, ovr - 5),
            attack: Math.min(80, ovr + (slot.pos === 'FW' ? 4 : -3)),
            dribbling: Math.min(83, ovr + 4),
            speed: Math.min(84, ovr + 5),
            gkReflex: 10,
            defending: slot.pos === 'DF' ? ovr + 4 : ovr - 10,
            strength: Math.max(38, ovr - 5),
            teamwork: Math.min(82, ovr + 3),
          },
      clubId: club.id,
      isAcademy: true,
      academyTier: tier,
      wonderkid: isWonderkid,
    };
  });
}

export function promoteAcademyPlayer(
  career: CareerState,
  academyPlayerId: string
): { career: CareerState; ok: boolean; message: string } {
  const academy = career.academyPlayers || [];
  const prospect = academy.find((p) => p.id === academyPlayerId);
  if (!prospect) return { career, ok: false, message: 'Pemain akademi tidak ditemukan.' };
  if (prospect.age < 16) {
    return {
      career,
      ok: false,
      message: `${prospect.name} masih berusia ${prospect.age} tahun. Minimal usia 16 tahun untuk promosi ke tim utama!`,
    };
  }

  const squad = career.squads[career.userClubId] || [];
  const usedNums = new Set(squad.map((p) => p.shirtNumber || 0));
  let assignedNum = 30;
  for (let n = 22; n <= 99; n++) {
    if (!usedNums.has(n)) {
      assignedNum = n;
      break;
    }
  }

  const promoted: Player = {
    ...prospect,
    isAcademy: false,
    wasAcademyGrad: true,
    academyTier: undefined,
    shirtNumber: assignedNum,
    wageEurK: Math.max(3, Math.round(prospect.ovr * 0.25)),
    morale: 92,
  };

  const nextSquad = [...squad, promoted];
  const nextBench =
    career.benchIds.length < 7 ? [...career.benchIds, promoted.id] : career.benchIds;
  const nextAcademy = academy.filter((p) => p.id !== academyPlayerId);

  return {
    career: {
      ...career,
      squads: { ...career.squads, [career.userClubId]: nextSquad },
      academyPlayers: nextAcademy,
      benchIds: nextBench,
      news: [
        {
          id: `acad-promo-${promoted.id}-${Date.now()}`,
          dateISO: career.currentDateISO,
          category: 'KLUB',
          sourceLabel: 'The Newspaper | Akademi Klub',
          playerTag: promoted.name,
          title: `Promosi Akademi: ${promoted.name} (${prospect.academyTier}) Naik ke Tim Utama!`,
          body: `Produk binaan akademi ${promoted.name} resmi didaftarkan dengan nomor punggung #${assignedNum}.`,
        },
        ...career.news.slice(0, 29),
      ],
    },
    ok: true,
    message: `${promoted.name} dipromosikan ke skuad utama (#${assignedNum})!`,
  };
}

export function demotePlayerToAcademy(
  career: CareerState,
  playerId: string
): { career: CareerState; ok: boolean; message: string } {
  const squad = career.squads[career.userClubId] || [];
  const target = squad.find((p) => p.id === playerId);
  if (!target) {
    return { career, ok: false, message: 'Pemain tidak ditemukan di skuad utama.' };
  }
  if (target.isLoan) {
    return {
      career,
      ok: false,
      message: `${target.name} berstatus pinjaman dan tidak bisa dipindahkan ke akademi klub.`,
    };
  }
  if (target.age >= 21) {
    return {
      career,
      ok: false,
      message: `${target.name} berusia ${target.age} tahun. Hanya pemain di bawah 21 tahun yang dapat dikembalikan ke akademi.`,
    };
  }
  if (squad.length <= 14) {
    return {
      career,
      ok: false,
      message: `Skuad utama menyisakan ${squad.length} pemain. Minimal 14 pemain harus dipertahankan di tim senior.`,
    };
  }

  const tier: 'U-14' | 'U-16' | 'U-18' | 'U-21' =
    target.age <= 14
      ? 'U-14'
      : target.age <= 16
      ? 'U-16'
      : target.age <= 18
      ? 'U-18'
      : 'U-21';

  const nextSquad = squad.filter((p) => p.id !== playerId);
  const academy = career.academyPlayers || [];
  const usedAcademyNames = new Set(
    academy.filter((ap) => ap.id !== target.id).map((ap) => ap.name.toLowerCase())
  );
  if (usedAcademyNames.has(target.name.toLowerCase())) {
    return {
      career,
      ok: false,
      message: `Nama ${target.name} sudah terdaftar di daftar akademi.`,
    };
  }

  const demoted: Player = {
    ...target,
    isAcademy: true,
    academyTier: tier,
    wageEurK: 1,
    morale: Math.max(75, Math.min(100, target.morale)),
  };

  let nextStarters = [...career.starterIds];
  let nextBench = career.benchIds.filter((id) => id !== playerId);
  const starterSlotIdx = nextStarters.indexOf(playerId);
  if (starterSlotIdx !== -1) {
    const slots = getSlotsForFormation(career.formation, career.customFormationSlots);
    const slotRole = slots[starterSlotIdx]?.roleLabel || (starterSlotIdx === 0 ? 'GK' : 'CM');
    const availablePool = nextSquad.filter((p) => !nextStarters.includes(p.id));
    const replacement = [...availablePool].sort(
      (a, b) =>
        getEffectiveOvrForSlot(b, slotRole).effectiveOvr -
        getEffectiveOvrForSlot(a, slotRole).effectiveOvr
    )[0];
    if (replacement) {
      nextStarters[starterSlotIdx] = replacement.id;
      nextBench = nextBench.filter((id) => id !== replacement.id);
    } else {
      nextStarters = nextStarters.filter((id) => id !== playerId);
    }
  }

  if (nextBench.length < 7) {
    const extraRes = nextSquad
      .filter((p) => !nextStarters.includes(p.id) && !nextBench.includes(p.id))
      .sort((a, b) => b.ovr - a.ovr);
    for (const r of extraRes) {
      if (nextBench.length >= 7) break;
      nextBench.push(r.id);
    }
  }

  const fallbackDutyId = nextStarters[0] || nextSquad[0]?.id || career.duties.captainId;
  const nextDuties = {
    captainId: career.duties.captainId === playerId ? fallbackDutyId : career.duties.captainId,
    penaltyId: career.duties.penaltyId === playerId ? fallbackDutyId : career.duties.penaltyId,
    freeKickId: career.duties.freeKickId === playerId ? fallbackDutyId : career.duties.freeKickId,
    cornerId: career.duties.cornerId === playerId ? fallbackDutyId : career.duties.cornerId,
  };

  return {
    career: {
      ...career,
      squads: { ...career.squads, [career.userClubId]: nextSquad },
      academyPlayers: [demoted, ...academy.filter((ap) => ap.id !== playerId)],
      starterIds: nextStarters,
      benchIds: nextBench,
      duties: nextDuties,
      news: [
        {
          id: `acad-demote-${demoted.id}-${Date.now()}`,
          dateISO: career.currentDateISO,
          category: 'KLUB',
          sourceLabel: 'The Newspaper | Akademi Klub',
          playerTag: demoted.name,
          title: `Pembinaan Muda: ${demoted.name} (${demoted.age} thn) Kembali ke Akademi ${tier}`,
          body: `Manajemen menurunkan sementara ${demoted.name} ke kelompok umur ${tier} untuk menambah jam terbang pembinaan muda.`,
        },
        ...career.news.slice(0, 29),
      ],
    },
    ok: true,
    message: `${demoted.name} (${demoted.age} thn) dikembalikan ke akademi kategori ${tier}.`,
  };
}

export function computeFfpStatus(career: CareerState): FfpStatus {
  const div = career.leagues[career.userLeagueKey]?.divisions[career.userDivIndex];
  const club = div?.clubs.find((c) => c.id === career.userClubId);
  const squad = career.squads[career.userClubId] || [];

  const annualPlayerWagesEurM = (squad.reduce((s, p) => s + p.wageEurK, 0) * 52) / 1000;
  const annualStaffWagesEurM = ((career.staffWeeklyWageEurK || 25) * 52) / 1000;
  const transferSpendEurM = (career.transferHistory || [])
    .filter((t) => t.direction === 'IN')
    .reduce((s, t) => s + t.feeEurM, 0);
  const transferSalesEurM = (career.transferHistory || [])
    .filter((t) => t.direction === 'OUT')
    .reduce((s, t) => s + t.feeEurM, 0);

  // Squad Cost excludes youth academy & stadium/training infrastructure spending per UEFA FSR
  const f = club?.facilities;
  const exemptedInfraYouthEurM =
    Math.round(
      (((f?.stadiumLevel || 2) * 1.4 +
        (f?.trainingLevel || 2) * 0.9 +
        (f?.youthLevel || 2) * 1.1 +
        (f?.gymLevel ?? 2) * 0.65 +
        (f?.physioLevel ?? 2) * 0.6 +
        (f?.merchandiseLevel ?? 2) * 0.5) *
        100)
    ) / 100;

  const amortizationEurM = transferSpendEurM * 0.25;
  const activeSponsors = getActiveSponsorsList(career);
  const hasServiceSaver = activeSponsors.some((s) => s.offer.contributionType === 'SERVICE');
  const serviceCostRelief = hasServiceSaver ? 0.94 : 1;

  const squadCostEurM =
    Math.round(((annualPlayerWagesEurM + annualStaffWagesEurM) * serviceCostRelief + amortizationEurM) * 100) /
    100;

  const leagueCoeff = career.leagues[career.userLeagueKey]?.broadcastCoeff || 1.2;
  const sponsorRevenueTotal = activeSponsors.reduce(
    (s, sp) => s + (sp.offer.annualPaymentEurM || 0),
    0
  );
  const baseOperatingRev = Math.max(
    6,
    (club?.baseOvr || 72) * 0.48 * leagueCoeff +
      sponsorRevenueTotal +
      (career.seasonTicketRevenueEurM || 0) +
      (career.seasonMerchRevenueEurM || 0) +
      (career.seasonBroadcastRevenueEurM || 0) +
      (career.seasonCompPrizeEurM || 0)
  );
  const netSalesBoost = Math.max(0, transferSalesEurM - transferSpendEurM * 0.2);
  const totalRevenueEurM = Math.round((baseOperatingRev + netSalesBoost) * 100) / 100;
  const squadCostRatioPct = Math.round((squadCostEurM / Math.max(1, totalRevenueEurM)) * 100);

  const isPremierLeague = career.userLeagueKey === 'england' && career.userDivIndex === 0;
  const uefaScrLimitPct = 70;
  const plScrLimitPct = 85;
  const activeLimitPct = isPremierLeague ? plScrLimitPct : uefaScrLimitPct;
  const ruleStandard = isPremierLeague ? 'PL_SCR_2026' : 'UEFA_FSR';

  const cashReserve = club ? getClubCashReserve(club) : 5;
  const totalLiquidity = cashReserve + (club?.transferBudgetEurM || 0);
  const quarterlyObligation = (annualPlayerWagesEurM + annualStaffWagesEurM) * 0.15;
  const solvencyOk = totalLiquidity + totalRevenueEurM * 0.15 >= quarterlyObligation;

  const seasonNetOperating =
    Math.round((totalRevenueEurM - squadCostEurM - (transferSpendEurM - transferSalesEurM) * 0.35) * 100) /
    100;
  const threeYearBalanceEurM =
    Math.round(((career.cumulative3YBalanceEurM || 0) + seasonNetOperating) * 100) / 100;
  const stabilityLimitEurM = -60;
  const stabilityBreached = threeYearBalanceEurM < stabilityLimitEurM;

  let status: FfpStatus['status'] = 'AMAN';
  let fineEurM = 0;
  let notes = isPremierLeague
    ? `Patuh SCR Premier League 2026/27 (Rasio ${squadCostRatioPct}% ≤ batas 85%; batas UEFA jika ke Eropa 70%). Infrastruktur & akademi (€${exemptedInfraYouthEurM}M) dikecualikan.`
    : `Patuh UEFA Financial Sustainability (Solvency aman, Stabilitas 3 tahun €${threeYearBalanceEurM}M, SCR ${squadCostRatioPct}% ≤ 70%).`;

  if (squadCostRatioPct > activeLimitPct + 10 || stabilityBreached || !solvencyOk) {
    status = 'PELANGGARAN';
    fineEurM =
      Math.round(
        Math.max(0.8, (squadCostEurM - totalRevenueEurM * (activeLimitPct / 100)) * 0.35) * 100
      ) / 100;
    notes = stabilityBreached
      ? `Pelanggaran Stabilitas 3 Tahun! Defisit kumulatif €${threeYearBalanceEurM}M melewati batas -€60M. Sanksi denda €${fineEurM}M.`
      : !solvencyOk
      ? `Peringatan Solvency: Kas likuid tidak mencukupi kewajiban gaji jangka pendek. Potensi penahanan hadiah €${fineEurM}M.`
      : `Pelanggaran SCR (${ruleStandard === 'PL_SCR_2026' ? 'Premier League 85%' : 'UEFA FSR 70%'}): Rasio skuad ${squadCostRatioPct}% terancam denda €${fineEurM}M.`;
  } else if (squadCostRatioPct > activeLimitPct || (isPremierLeague && squadCostRatioPct > 70)) {
    status = 'WASPADA';
    fineEurM =
      squadCostRatioPct > activeLimitPct
        ? Math.round((squadCostEurM - totalRevenueEurM * (activeLimitPct / 100)) * 0.15 * 100) / 100
        : 0;
    notes = isPremierLeague && squadCostRatioPct <= 85
      ? `Rasio ${squadCostRatioPct}% aman untuk Premier League (≤85%), namun melebihi batas 70% jika lolos kompetisi UEFA.`
      : `Waspada SCR: Rasio biaya skuad ${squadCostRatioPct}% melewati ambang ${activeLimitPct}%. Tambah sponsor atau lepas beban gaji.`;
  }

  return {
    squadCostRatioPct,
    squadCostEurM,
    totalRevenueEurM,
    netTransferSpendEurM: Math.round((transferSpendEurM - transferSalesEurM) * 100) / 100,
    status,
    fineEurM,
    notes,
    ruleStandard,
    scrLimitPct: activeLimitPct,
    uefaScrLimitPct,
    plScrLimitPct,
    solvencyOk,
    threeYearBalanceEurM,
    stabilityLimitEurM,
    exemptedInfraYouthEurM,
  };
}

export function allocateClubBudget(
  career: CareerState,
  moveToTransferEurM: number
): { career: CareerState; ok: boolean; message: string } {
  const { club } = resolveUserClubContext(career);
  if (!club) return { career, ok: false, message: 'Klub tidak ditemukan.' };
  if (!Number.isFinite(moveToTransferEurM)) {
    return { career, ok: false, message: 'Masukkan nominal alokasi yang valid.' };
  }

  const currentCash = getClubCashReserve(club);
  const delta = Math.round(moveToTransferEurM * 100) / 100;
  if (Math.abs(delta) < 0.05) {
    return { career, ok: false, message: 'Masukkan nominal alokasi yang valid.' };
  }
  if (delta > 0 && currentCash < delta) {
    return { career, ok: false, message: `Kas klub tersisa €${currentCash.toFixed(1)}M tidak mencukupi.` };
  }
  if (delta < 0 && club.transferBudgetEurM < Math.abs(delta)) {
    return {
      career,
      ok: false,
      message: `Anggaran transfer tersisa €${club.transferBudgetEurM.toFixed(1)}M tidak mencukupi.`,
    };
  }

  const nextCash = Math.max(0, Math.round((currentCash - delta) * 100) / 100);
  const nextTransfer = Math.max(0, Math.round((club.transferBudgetEurM + delta) * 100) / 100);

  const nextLeagues = {
    ...career.leagues,
    [career.userLeagueKey]: {
      ...career.leagues[career.userLeagueKey],
      divisions: career.leagues[career.userLeagueKey].divisions.map((d, idx) =>
        idx === career.userDivIndex
          ? {
              ...d,
              clubs: d.clubs.map((c) =>
                c.id === club.id
                  ? { ...c, cashReserveEurM: nextCash, transferBudgetEurM: nextTransfer }
                  : c
              ),
            }
          : d
      ),
    },
  };

  const nextCareer: CareerState = {
    ...career,
    leagues: nextLeagues,
    news: [
      {
        id: `alloc-${Date.now()}`,
        dateISO: career.currentDateISO,
        category: 'KEUANGAN',
        sourceLabel: 'The Newspaper | Dewan Direksi',
        clubTag: club.name,
        title:
          delta > 0
            ? `Realokasi Anggaran: +€${delta.toFixed(1)}M ke Dana Transfer`
            : `Realokasi Kas Klub: +€${Math.abs(delta).toFixed(1)}M ke Kas Operasional`,
        body: `Manajemen ${club.name} menata ulang anggaran (Kas Klub €${nextCash.toFixed(1)}M | Budget Transfer €${nextTransfer.toFixed(1)}M).`,
      },
      ...career.news.slice(0, 29),
    ],
  };
  nextCareer.ffpStatus = computeFfpStatus(nextCareer);
  return {
    career: nextCareer,
    ok: true,
    message:
      delta > 0
        ? `€${delta.toFixed(1)}M dipindahkan dari Kas Klub ke Anggaran Transfer.`
        : `€${Math.abs(delta).toFixed(1)}M dikembalikan dari Anggaran Transfer ke Kas Klub.`,
  };
}

export function upgradeManagerCoachingLicense(career: CareerState): {
  career: CareerState;
  ok: boolean;
  message: string;
} {
  const currentTier = getManagerLicenseTier(career.manager);
  const info = COACHING_LICENSES[currentTier];
  if (!info.nextTier) {
    return {
      career,
      ok: false,
      message: 'Anda sudah memiliki lisensi tertinggi (UEFA / FIFA Pro).',
    };
  }
  const { club } = resolveUserClubContext(career);
  if (!club) {
    return { career, ok: false, message: 'Data klub tidak ditemukan.' };
  }
  const currentCash = getClubCashReserve(club);
  const fee = info.upgradeCostEurM;

  if (currentCash + club.transferBudgetEurM < fee) {
    return {
      career,
      ok: false,
      message: `Total dana klub belum cukup untuk biaya kursus ${COACHING_LICENSES[info.nextTier].shortLabel} (butuh €${fee}M).`,
    };
  }

  const cashDeduction = Math.min(currentCash, fee);
  const transferDeduction = Math.round((fee - cashDeduction) * 100) / 100;
  const nextCash = Math.round((currentCash - cashDeduction) * 100) / 100;
  const nextTransfer = Math.max(0, Math.round((club.transferBudgetEurM - transferDeduction) * 100) / 100);
  const nextTier = info.nextTier;
  const nextInfo = COACHING_LICENSES[nextTier];

  const nextCareer: CareerState = {
    ...career,
    manager: {
      ...career.manager,
      coachingLicense: nextTier,
      reputation: Math.min(99, career.manager.reputation + info.repBonus),
    },
    leagues: {
      ...career.leagues,
      [career.userLeagueKey]: {
        ...career.leagues[career.userLeagueKey],
        divisions: career.leagues[career.userLeagueKey].divisions.map((d, idx) =>
          idx === career.userDivIndex
            ? {
                ...d,
                clubs: d.clubs.map((c) =>
                  c.id === club.id
                    ? { ...c, cashReserveEurM: nextCash, transferBudgetEurM: nextTransfer }
                    : c
                ),
              }
            : d
        ),
      },
    },
    finances: [
      {
        id: `lic-${nextTier}-${Date.now()}`,
        dateISO: career.currentDateISO,
        label: `Pelatihan Kepelatihan: ${nextInfo.label}`,
        amountEurM: -fee,
        category: 'STAF',
      },
      ...career.finances.slice(0, 239),
    ],
    news: [
      {
        id: `news-lic-${nextTier}-${Date.now()}`,
        dateISO: career.currentDateISO,
        category: 'KLUB',
        sourceLabel: 'The Newspaper | Lisensi Pelatih',
        clubTag: club.name,
        title: `Coach ${career.manager.name} Lulus ${nextInfo.label}!`,
        body: `Reputasi pelatih naik (+${info.repBonus}). Kini layak melatih klub dengan OVR hingga ${nextInfo.maxClubOvr}.`,
      },
      ...career.news.slice(0, 29),
    ],
  };

  nextCareer.ffpStatus = computeFfpStatus(nextCareer);
  return {
    career: nextCareer,
    ok: true,
    message: `Selamat! Anda resmi memperoleh ${nextInfo.label} (Maks OVR Klub: ${nextInfo.maxClubOvr}).`,
  };
}

export function runGymTrainingSession(
  career: CareerState,
  program: GymProgramKey
): { career: CareerState; ok: boolean; message: string; summary?: GymSessionSummary } {
  if (career.lastGymSessionDateISO) {
    const prev = new Date(career.lastGymSessionDateISO).getTime();
    const curr = new Date(career.currentDateISO).getTime();
    const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
    if (diffDays < 5) {
      return {
        career,
        ok: false,
        message: `Skuad butuh pemulihan otot antar sesi gym (${Math.max(1, 5 - diffDays)} hari lagi).`,
      };
    }
  }

  const { club } = resolveUserClubContext(career);
  if (!club) {
    return { career, ok: false, message: 'Data klub tidak ditemukan.' };
  }
  const squad = career.squads[club.id] || [];
  const gymLv = club.facilities.gymLevel ?? 2;
  const trainingLv = club.facilities.trainingLevel ?? 2;

  const { squad: nextSquad, improvedPlayers, ovrBoostCount, sessionSummary } = runGymTrainingForSquad(
    squad,
    program,
    gymLv,
    trainingLv,
    club.reputation
  );

  const nextAvgOvr = getClubAverageOvr(
    nextSquad,
    career.starterIds,
    career.formation,
    career.customFormationSlots
  );
  const programLabel = GYM_PROGRAMS.find((g) => g.key === program)?.label || program;

  const nextCareer: CareerState = {
    ...career,
    lastGymSessionDateISO: career.currentDateISO,
    lastGymProgram: program,
    squads: { ...career.squads, [club.id]: nextSquad },
    leagues: {
      ...career.leagues,
      [career.userLeagueKey]: {
        ...career.leagues[career.userLeagueKey],
        divisions: career.leagues[career.userLeagueKey].divisions.map((d, idx) =>
          idx === career.userDivIndex
            ? {
                ...d,
                clubs: d.clubs.map((c) => (c.id === club.id ? { ...c, baseOvr: nextAvgOvr } : c)),
              }
            : d
        ),
      },
    },
    news: [
      {
        id: `gym-${career.currentDateISO}-${Date.now()}`,
        dateISO: career.currentDateISO,
        category: 'KLUB',
        sourceLabel: 'The Newspaper | Pusat Latihan Gym',
        clubTag: club.name,
        title: `Sesi ${programLabel}: ${ovrBoostCount > 0 ? `${ovrBoostCount} Pemain Naik OVR!` : 'Fisik & Teknik Meningkat'}`,
        body: `Latihan di Gym (Lv ${gymLv}) selesai (+${sessionSummary.baseExpPerPlayer.toFixed(2)} EXP / pemain). ${improvedPlayers.slice(0, 4).join(', ')}${improvedPlayers.length > 4 ? ` & ${improvedPlayers.length - 4} lainnya` : ''} mencatat progres positif.`,
      },
      ...career.news.slice(0, 29),
    ],
  };

  return {
    career: nextCareer,
    ok: true,
    message:
      ovrBoostCount > 0
        ? `Sesi ${programLabel} sukses! ${ovrBoostCount} pemain naik OVR (+${sessionSummary.baseExpPerPlayer.toFixed(2)} EXP).`
        : `Sesi ${programLabel} selesai! +${sessionSummary.baseExpPerPlayer.toFixed(2)} EXP per pemain.`,
    summary: sessionSummary,
  };
}

export function updateNationalTeamPlayerNumber(
  career: CareerState,
  nationality: string,
  playerId: string,
  newNumber: number
): { career: CareerState; ok: boolean; message: string } {
  if (!Number.isFinite(newNumber)) {
    return { career, ok: false, message: 'Nomor timnas harus berupa angka 1–99.' };
  }
  const cleanNum = Math.max(1, Math.min(99, Math.round(newNumber)));
  let targetPlayerName = 'Pemain';
  let swappedWithName: string | null = null;
  let oldNumOfTarget = 20;

  // Locate target across all club squads & transferPool to obtain previous number
  for (const sq of Object.values(career.squads)) {
    const found = sq.find((p) => p.id === playerId);
    if (found) {
      targetPlayerName = found.name;
      oldNumOfTarget = found.nationalShirtNumber || 20;
      break;
    }
  }
  const poolFound = career.transferPool.find((p) => p.id === playerId);
  if (poolFound) {
    targetPlayerName = poolFound.name;
    oldNumOfTarget = poolFound.nationalShirtNumber || 20;
  }

  // Find if any player of the same nationality already holds cleanNum
  for (const sq of Object.values(career.squads)) {
    const holder = sq.find(
      (p) => p.id !== playerId && p.nationality === nationality && p.nationalShirtNumber === cleanNum
    );
    if (holder) {
      swappedWithName = holder.name;
      break;
    }
  }
  if (!swappedWithName) {
    const poolHolder = career.transferPool.find(
      (p) => p.id !== playerId && p.nationality === nationality && p.nationalShirtNumber === cleanNum
    );
    if (poolHolder) swappedWithName = poolHolder.name;
  }

  const updateList = (list: Player[]) =>
    list.map((p) => {
      if (p.id === playerId) return { ...p, nationalShirtNumber: cleanNum };
      if (
        swappedWithName &&
        p.nationality === nationality &&
        p.nationalShirtNumber === cleanNum &&
        p.id !== playerId
      ) {
        return { ...p, nationalShirtNumber: oldNumOfTarget };
      }
      return p;
    });

  const nextSquads: Record<string, Player[]> = {};
  for (const [cid, sq] of Object.entries(career.squads)) {
    nextSquads[cid] = updateList(sq);
  }

  return {
    career: {
      ...career,
      squads: nextSquads,
      transferPool: updateList(career.transferPool),
    },
    ok: true,
    message: swappedWithName
      ? `Nomor timnas ${nationality} #${cleanNum} diberikan ke ${targetPlayerName} (bertukar dengan ${swappedWithName}).`
      : `Nomor timnas ${nationality} #${cleanNum} resmi ditetapkan oleh Coach Timnas untuk ${targetPlayerName}.`,
  };
}

export function signClubSponsor(
  career: CareerState,
  offerId: string
): { career: CareerState; ok: boolean; message: string } {
  const offer =
    (career.availableSponsors || []).find((s) => s.id === offerId) ||
    SPONSOR_CATALOG.find((s) => s.id === offerId);
  if (!offer) return { career, ok: false, message: 'Sponsor tidak ditemukan.' };
  const { club } = resolveUserClubContext(career);
  if (!club) return { career, ok: false, message: 'Klub tidak ditemukan.' };
  if (club.reputation + 6 < offer.minReputation) {
    return {
      career,
      ok: false,
      message: `Reputasi klub (${club.reputation}) belum cukup untuk ${offer.name} (min ${offer.minReputation - 6}).`,
    };
  }

  const slot: SponsorSlot = offer.sponsorSlot || 'UTAMA';
  const currentList = getActiveSponsorsList(career);
  const existingForSlot = currentList.find((s) => (s.offer.sponsorSlot || 'UTAMA') === slot);
  if (existingForSlot) {
    const meta = getSponsorContractMeta(existingForSlot, career.seasonStartYear);
    if (!meta.isExpired) {
      return {
        career,
        ok: false,
        message: `Slot ${slot} masih terikat dengan ${existingForSlot.offer.name} hingga akhir musim ${meta.endSeasonLabel}. Putus kontrak terlebih dahulu jika ingin berganti sponsor.`,
      };
    }
  }

  const trancheFactor =
    offer.contributionType === 'PRODUCT' ? 0.35 : offer.contributionType === 'SERVICE' ? 0.4 : 0.5;
  const signingTranche = Math.round(offer.annualPaymentEurM * trancheFactor * 100) / 100;
  const toCash = Math.round(signingTranche * 0.65 * 100) / 100;
  const toTransfer = Math.round((signingTranche - toCash) * 100) / 100;

  const updatedClub: ClubProfile = {
    ...club,
    cashReserveEurM: Math.round((getClubCashReserve(club) + toCash) * 100) / 100,
    transferBudgetEurM: Math.round((club.transferBudgetEurM + toTransfer) * 100) / 100,
  };

  const durationSeasons = Math.max(1, offer.durationSeasons || 1);
  const newEntry: ActiveSponsor = {
    offer,
    signedSeason: career.seasonLabel,
    targetPaid: false,
    startYear: career.seasonStartYear,
    endYear: career.seasonStartYear + durationSeasons,
    signedDateISO: career.currentDateISO,
  };
  const existingList = currentList.filter(
    (s) => (s.offer.sponsorSlot || 'UTAMA') !== slot
  );
  const nextSponsorsList = [...existingList, newEntry];
  const mainSponsor =
    nextSponsorsList.find((s) => (s.offer.sponsorSlot || 'UTAMA') === 'UTAMA') ||
    null;

  // Product contribution gives an immediate fitness/morale gear boost
  const nextSquads =
    offer.contributionType === 'PRODUCT'
      ? {
          ...career.squads,
          [club.id]: (career.squads[club.id] || []).map((p) => ({
            ...p,
            fitness: Math.min(100, p.fitness + 3),
            morale: Math.min(100, p.morale + 2),
          })),
        }
      : career.squads;

  const slotLabel =
    slot === 'UTAMA' ? 'Sponsor Utama' : slot === 'PENDUKUNG' ? 'Sponsor Pendukung' : 'Sponsor Tambahan';

  const nextCareer: CareerState = {
    ...career,
    squads: nextSquads,
    activeSponsor: mainSponsor,
    activeSponsors: nextSponsorsList,
    leagues: {
      ...career.leagues,
      [career.userLeagueKey]: {
        ...career.leagues[career.userLeagueKey],
        divisions: career.leagues[career.userLeagueKey].divisions.map((d, idx) =>
          idx === career.userDivIndex
            ? { ...d, clubs: d.clubs.map((c) => (c.id === updatedClub.id ? updatedClub : c)) }
            : d
        ),
      },
    },
    finances: [
      {
        id: `sp-sign-${offer.id}-${Date.now()}`,
        dateISO: career.currentDateISO,
        label: `Kontrak ${slotLabel}: ${offer.name} (${offer.contributionType || 'CASH'})`,
        amountEurM: signingTranche,
        category: 'SPONSOR',
      },
      ...career.finances.slice(0, 239),
    ],
    news: [
      {
        id: `np-sp-${offer.id}-${Date.now()}`,
        dateISO: career.currentDateISO,
        category: 'KEUANGAN',
        sourceLabel: 'The Newspaper | Bisnis Klub',
        clubTag: club.name,
        title: `Kesepakatan ${slotLabel}: ${club.name} Gandeng ${offer.name}!`,
        body: `${offer.assetCategory || slotLabel} | Kontribusi ${offer.contributionType === 'PRODUCT' ? 'Produk Perlengkapan' : offer.contributionType === 'SERVICE' ? 'Layanan Operasional' : 'Dana Tunai'} senilai €${offer.annualPaymentEurM}M/musim. ${offer.perkDescription || ''}`,
      },
      ...career.news.slice(0, 29),
    ],
  };

  nextCareer.ffpStatus = computeFfpStatus(nextCareer);
  return {
    career: nextCareer,
    ok: true,
    message: `${slotLabel} ${offer.name} (${durationSeasons} musim) resmi dikontrak! (+€${signingTranche}M masuk anggaran).`,
  };
}

export function terminateClubSponsor(
  career: CareerState,
  slot: SponsorSlot
): { career: CareerState; ok: boolean; message: string; penaltyEurM?: number } {
  const { club } = resolveUserClubContext(career);
  if (!club) return { career, ok: false, message: 'Klub tidak ditemukan.' };

  const currentList = getActiveSponsorsList(career);
  const target = currentList.find((s) => (s.offer.sponsorSlot || 'UTAMA') === slot);
  if (!target) {
    return { career, ok: false, message: 'Tidak ada sponsor aktif pada slot ini.' };
  }

  const meta = getSponsorContractMeta(target, career.seasonStartYear);
  const penaltyEurM = meta.penaltyEurM;
  const cash = getClubCashReserve(club);
  const totalLiquid = Math.round((cash + club.transferBudgetEurM) * 100) / 100;

  if (totalLiquid < penaltyEurM) {
    return {
      career,
      ok: false,
      message: `Dana klub tidak cukup untuk denda pemutusan kontrak (€${penaltyEurM.toFixed(2)}M).`,
      penaltyEurM,
    };
  }

  const cashUsed = Math.min(cash, penaltyEurM);
  const transferUsed = Math.round((penaltyEurM - cashUsed) * 100) / 100;

  const updatedClub: ClubProfile = {
    ...club,
    cashReserveEurM: Math.round((cash - cashUsed) * 100) / 100,
    transferBudgetEurM: Math.round((club.transferBudgetEurM - transferUsed) * 100) / 100,
  };

  const nextSponsorsList = currentList.filter((s) => (s.offer.sponsorSlot || 'UTAMA') !== slot);
  const nextMainSponsor =
    nextSponsorsList.find((s) => (s.offer.sponsorSlot || 'UTAMA') === 'UTAMA') || null;

  const nextCareer: CareerState = {
    ...career,
    activeSponsor: nextMainSponsor,
    activeSponsors: nextSponsorsList,
    boardConfidence: Math.max(10, career.boardConfidence - 2),
    leagues: {
      ...career.leagues,
      [career.userLeagueKey]: {
        ...career.leagues[career.userLeagueKey],
        divisions: career.leagues[career.userLeagueKey].divisions.map((d, idx) =>
          idx === career.userDivIndex
            ? { ...d, clubs: d.clubs.map((c) => (c.id === updatedClub.id ? updatedClub : c)) }
            : d
        ),
      },
    },
    finances: [
      ...(penaltyEurM > 0
        ? [
            {
              id: `sp-term-${target.offer.id}-${Date.now()}`,
              dateISO: career.currentDateISO,
              label: `Denda Putus Kontrak Sponsor: ${target.offer.name} (sisa ${meta.remainingSeasons} musim)`,
              amountEurM: -penaltyEurM,
              category: 'DENDA' as const,
            },
          ]
        : []),
      ...career.finances.slice(0, 239),
    ],
    news: [
      {
        id: `np-sp-term-${target.offer.id}-${Date.now()}`,
        dateISO: career.currentDateISO,
        category: 'KLUB',
        sourceLabel: 'The Newspaper | Bisnis Klub',
        clubTag: club.name,
        title: `Kerja Sama ${target.offer.name} Dihentikan`,
        body:
          penaltyEurM > 0
            ? `Klub memutus kontrak ${target.offer.name} lebih awal dan membayar denda €${penaltyEurM.toFixed(2)}M. Slot kini kembali terbuka.`
            : `Kontrak ${target.offer.name} berakhir dan slot kini kembali terbuka.`,
      },
      ...career.news.slice(0, 29),
    ],
  };

  nextCareer.ffpStatus = computeFfpStatus(nextCareer);
  return {
    career: nextCareer,
    ok: true,
    penaltyEurM,
    message:
      penaltyEurM > 0
        ? `Kontrak ${target.offer.name} dihentikan. Denda -€${penaltyEurM.toFixed(2)}M dibayarkan.`
        : `Kontrak ${target.offer.name} berakhir. Slot sponsor kini kosong.`,
  };
}

export function dismissSponsorOffer(
  career: CareerState,
  offerId: string
): { career: CareerState; ok: boolean; message: string } {
  const current = career.availableSponsors || [];
  const target = current.find((s) => s.id === offerId);
  if (!target) {
    return { career, ok: false, message: 'Tawaran tidak ditemukan.' };
  }
  const activeIds = new Set(getActiveSponsorsList(career).map((s) => s.offer.id));
  if (activeIds.has(offerId)) {
    return { career, ok: false, message: 'Sponsor aktif tidak dapat dihapus dari daftar.' };
  }
  return {
    career: {
      ...career,
      availableSponsors: current.filter((s) => s.id !== offerId),
    },
    ok: true,
    message: `Tawaran ${target.name} dihapus.`,
  };
}

export const FACILITY_LABEL_MAP: Record<FacilityKind, string> = {
  stadium: 'Stadion & Tribun',
  training: 'Pusat Latihan',
  youth: 'Akademi Muda',
  gym: 'Gym & Kebugaran',
  physio: 'Medis & Fisioterapi',
  pitch: 'Rumput & Drainase',
  merchandise: 'Toko Merchandise',
};

export function getFacilityUpgradeDays(kind: FacilityKind, currentLevel: number): number {
  const baseDays: Record<FacilityKind, number> = {
    stadium: 18,
    training: 12,
    youth: 11,
    merchandise: 9,
    gym: 8,
    physio: 8,
    pitch: 7,
  };
  return Math.max(7, Math.round(baseDays[kind] * Math.max(1, currentLevel)));
}

export function getFacilityConstructionProgress(
  project: FacilityConstructionProject,
  currentDateISO: string
): { elapsedDays: number; remainingDays: number; pct: number } {
  const startMs = Date.parse(`${project.startDateISO}T00:00:00Z`);
  const endMs = Date.parse(`${project.endDateISO}T00:00:00Z`);
  const nowMs = Date.parse(`${currentDateISO}T00:00:00Z`);
  const totalDays = Math.max(
    1,
    project.totalDays || Math.round((endMs - startMs) / 86_400_000) || 1
  );
  const elapsedDays = Math.max(0, Math.min(totalDays, Math.round((nowMs - startMs) / 86_400_000)));
  const remainingDays = Math.max(0, Math.round((endMs - nowMs) / 86_400_000));
  const pct = Math.max(0, Math.min(100, Math.round((elapsedDays / totalDays) * 100)));
  return { elapsedDays, remainingDays, pct };
}

export function upgradeClubFacility(
  career: CareerState,
  kind: FacilityKind
): { career: CareerState; ok: boolean; message: string; project?: FacilityConstructionProject } {
  const { club } = resolveUserClubContext(career);
  if (!club) return { career, ok: false, message: 'Klub tidak ditemukan.' };
  const f = club.facilities;
  const lvMap: Record<FacilityKind, number> = {
    stadium: f.stadiumLevel,
    training: f.trainingLevel,
    youth: f.youthLevel,
    gym: f.gymLevel ?? 2,
    physio: f.physioLevel ?? 2,
    pitch: f.pitchLevel ?? 2,
    merchandise: f.merchandiseLevel ?? 2,
  };
  const costUnit: Record<FacilityKind, number> = {
    stadium: 12,
    training: 8,
    youth: 7,
    gym: 5,
    physio: 5,
    pitch: 4,
    merchandise: 6,
  };
  const currentLv = lvMap[kind];
  if (currentLv >= 5) {
    return { career, ok: false, message: 'Fasilitas ini sudah mencapai Level Maksimal (5/5).' };
  }
  const activeProjects = career.facilityConstructions || [];
  if (activeProjects.some((p) => p.kind === kind)) {
    return {
      career,
      ok: false,
      message: `${FACILITY_LABEL_MAP[kind]} sedang dalam tahap pembangunan.`,
    };
  }
  const cost = currentLv * costUnit[kind];
  const currentCash = getClubCashReserve(club);
  if (currentCash + club.transferBudgetEurM < cost) {
    return {
      career,
      ok: false,
      message: `Dana kas & transfer klub belum cukup (butuh €${cost}M).`,
    };
  }

  const fromCash = Math.min(currentCash, cost);
  const fromTransfer = Math.round((cost - fromCash) * 100) / 100;
  const totalDays = getFacilityUpgradeDays(kind, currentLv);
  const endDateISO = addDaysISO(career.currentDateISO, totalDays);
  const project: FacilityConstructionProject = {
    kind,
    targetLevel: Math.min(5, currentLv + 1),
    startDateISO: career.currentDateISO,
    endDateISO,
    totalDays,
    costEurM: cost,
  };

  const updatedClub: ClubProfile = {
    ...club,
    cashReserveEurM: Math.max(0, Math.round((currentCash - fromCash) * 100) / 100),
    transferBudgetEurM: Math.max(0, Math.round((club.transferBudgetEurM - fromTransfer) * 100) / 100),
  };

  const startNews: NewsItem = {
    id: `news-build-start-${kind}-${Date.now()}`,
    dateISO: career.currentDateISO,
    category: 'KLUB',
    sourceLabel: 'Internal Klub',
    clubTag: club.name,
    involvesUserClub: true,
    title: `Pembangunan ${FACILITY_LABEL_MAP[kind]} Lv ${project.targetLevel} Dimulai`,
    body: `${club.name} memulai renovasi ${FACILITY_LABEL_MAP[kind]} menuju Level ${project.targetLevel}. Estimasi pengerjaan selama ${totalDays} hari kalender (target selesai ${endDateISO}).`,
  };

  const nextCareer: CareerState = {
    ...career,
    facilityConstructions: [...activeProjects, project],
    leagues: {
      ...career.leagues,
      [career.userLeagueKey]: {
        ...career.leagues[career.userLeagueKey],
        divisions: career.leagues[career.userLeagueKey].divisions.map((d, i) =>
          i === career.userDivIndex
            ? { ...d, clubs: d.clubs.map((c) => (c.id === updatedClub.id ? updatedClub : c)) }
            : d
        ),
      },
    },
    finances: [
      {
        id: `fac-${kind}-${Date.now()}`,
        dateISO: career.currentDateISO,
        label: `Proyek ${FACILITY_LABEL_MAP[kind]} (Lv ${project.targetLevel} | ${totalDays} hr)`,
        amountEurM: -cost,
        category: 'FASILITAS',
      },
      ...career.finances.slice(0, 239),
    ],
    news: [startNews, ...(career.news || []).slice(0, 79)],
  };

  nextCareer.ffpStatus = computeFfpStatus(nextCareer);
  return {
    career: nextCareer,
    ok: true,
    project,
    message: `Pembangunan ${FACILITY_LABEL_MAP[kind]} Lv ${project.targetLevel} dimulai (${totalDays} hari).`,
  };
}

export function processFacilityConstructionsOnDate(career: CareerState): CareerState {
  const queue = career.facilityConstructions || [];
  if (queue.length === 0) return career;
  const completed = queue.filter((p) => career.currentDateISO >= p.endDateISO);
  if (completed.length === 0) return career;

  const { club } = resolveUserClubContext(career);
  if (!club) return career;

  let nextFacilities = { ...club.facilities };
  const completionNews: NewsItem[] = [];

  for (const proj of completed) {
    if (proj.kind === 'stadium') {
      const gained = proj.targetLevel > nextFacilities.stadiumLevel ? 6500 : 0;
      nextFacilities = {
        ...nextFacilities,
        stadiumLevel: Math.min(5, Math.max(nextFacilities.stadiumLevel, proj.targetLevel)),
        stadiumCapacity: nextFacilities.stadiumCapacity + gained,
      };
    } else if (proj.kind === 'training') {
      nextFacilities = {
        ...nextFacilities,
        trainingLevel: Math.min(5, Math.max(nextFacilities.trainingLevel, proj.targetLevel)),
      };
    } else if (proj.kind === 'youth') {
      nextFacilities = {
        ...nextFacilities,
        youthLevel: Math.min(5, Math.max(nextFacilities.youthLevel, proj.targetLevel)),
      };
    } else if (proj.kind === 'gym') {
      nextFacilities = {
        ...nextFacilities,
        gymLevel: Math.min(5, Math.max(nextFacilities.gymLevel ?? 2, proj.targetLevel)),
      };
    } else if (proj.kind === 'physio') {
      nextFacilities = {
        ...nextFacilities,
        physioLevel: Math.min(5, Math.max(nextFacilities.physioLevel ?? 2, proj.targetLevel)),
      };
    } else if (proj.kind === 'pitch') {
      nextFacilities = {
        ...nextFacilities,
        pitchLevel: Math.min(5, Math.max(nextFacilities.pitchLevel ?? 2, proj.targetLevel)),
      };
    } else if (proj.kind === 'merchandise') {
      nextFacilities = {
        ...nextFacilities,
        merchandiseLevel: Math.min(5, Math.max(nextFacilities.merchandiseLevel ?? 2, proj.targetLevel)),
      };
    }

    completionNews.push({
      id: `news-build-done-${proj.kind}-${career.currentDateISO}-${proj.targetLevel}`,
      dateISO: career.currentDateISO,
      category: 'KLUB',
      sourceLabel: 'Peresmian Klub',
      clubTag: club.name,
      involvesUserClub: true,
      title: `Peresmian! ${FACILITY_LABEL_MAP[proj.kind]} Resmi Level ${proj.targetLevel}`,
      body:
        proj.kind === 'stadium'
          ? `Renovasi ${nextFacilities.stadiumName} rampung! Kapasitas stadion kini menjadi ${nextFacilities.stadiumCapacity.toLocaleString('id-ID')} kursi.`
          : `Pembangunan ${FACILITY_LABEL_MAP[proj.kind]} Level ${proj.targetLevel} telah selesai dan siap digunakan skuad ${club.name}.`,
    });
  }

  const remaining = queue.filter((p) => career.currentDateISO < p.endDateISO);
  const updatedClub: ClubProfile = { ...club, facilities: nextFacilities };

  return {
    ...career,
    facilityConstructions: remaining,
    leagues: {
      ...career.leagues,
      [career.userLeagueKey]: {
        ...career.leagues[career.userLeagueKey],
        divisions: career.leagues[career.userLeagueKey].divisions.map((d, i) =>
          i === career.userDivIndex
            ? { ...d, clubs: d.clubs.map((c) => (c.id === updatedClub.id ? updatedClub : c)) }
            : d
        ),
      },
    },
    news: [...completionNews, ...(career.news || []).slice(0, 79)],
  };
}

export function updateClubTicketPrices(
  career: CareerState,
  prices: TicketPriceConfig
): { career: CareerState; ok: boolean; message: string } {
  const league = career.leagues[career.userLeagueKey];
  const div = league?.divisions[career.userDivIndex];
  const club = div?.clubs.find((c) => c.id === career.userClubId);
  if (!league || !div || !club) {
    return { career, ok: false, message: 'Data klub tidak ditemukan.' };
  }

  const safeReg = Number.isFinite(prices.regularEur) ? prices.regularEur : 25;
  const safeVip = Number.isFinite(prices.vipEur) ? prices.vipEur : 70;
  const safeVvip = Number.isFinite(prices.vvipEur) ? prices.vvipEur : 140;
  const regularEur = Math.max(2, Math.min(400, Math.round(safeReg)));
  const vipEur = Math.max(regularEur + 2, Math.min(1200, Math.round(safeVip)));
  const vvipEur = Math.max(vipEur + 5, Math.min(3000, Math.round(safeVvip)));
  const normalized: TicketPriceConfig = { regularEur, vipEur, vvipEur };

  const updatedLeagues = {
    ...career.leagues,
    [career.userLeagueKey]: {
      ...league,
      divisions: league.divisions.map((d, idx) =>
        idx === career.userDivIndex
          ? {
              ...d,
              clubs: d.clubs.map((c) =>
                c.id === club.id
                  ? {
                      ...c,
                      facilities: {
                        ...c.facilities,
                        ticketPrices: normalized,
                      },
                    }
                  : c
              ),
            }
          : d
      ),
    },
  };

  return {
    career: {
      ...career,
      leagues: updatedLeagues,
    },
    ok: true,
    message: `Harga tiket stadion diperbarui (Reguler €${regularEur} | VIP €${vipEur} | VVIP €${vvipEur}).`,
  };
}

export function generateBoardTargets(club: ClubProfile, div: LeagueDivisionData): BoardTarget[] {
  const totalTeams = div.clubs.length;
  const sortedByOvr = [...div.clubs].sort((a, b) => b.baseOvr - a.baseOvr);
  const expectedPos = sortedByOvr.findIndex((c) => c.id === club.id) + 1;

  let leagueTargetPos = Math.max(1, Math.min(totalTeams - 2, expectedPos + 1));
  let leagueTitle = `Finish di Peringkat ${leagueTargetPos} Besar`;
  if (club.divIndex === 0 && expectedPos <= 2) {
    leagueTargetPos = 2;
    leagueTitle = 'Bersaing Merebut Gelar Juara / Top 2';
  } else if (club.divIndex > 0 && expectedPos <= 3) {
    leagueTargetPos = 2;
    leagueTitle = 'Raih Tiket Promosi (Top 2)';
  } else if (expectedPos >= totalTeams - 2) {
    leagueTargetPos = Math.max(4, totalTeams - 3);
    leagueTitle = `Bertahan di Divisi (Min. Peringkat ${leagueTargetPos})`;
  }

  const targetCash = Math.round(club.transferBudgetEurM * 0.65 * 10) / 10;
  const targetOvr = Math.min(94, club.baseOvr + 1);

  return [
    {
      id: 'target-league-pos',
      title: leagueTitle,
      description: `Mengakhiri musim di posisi ${leagueTargetPos} atau lebih baik di ${div.name}.`,
      category: 'LIGA',
      targetValue: leagueTargetPos,
      currentValue: expectedPos,
      unit: 'Pos',
      status: 'ON_TRACK',
    },
    {
      id: 'target-finance',
      title: 'Stabilitas Kas Klub',
      description: 'Pertahankan saldo transfer agar tidak defisit di akhir musim.',
      category: 'KEUANGAN',
      targetValue: targetCash,
      currentValue: club.transferBudgetEurM,
      unit: '€M',
      status: 'TERCAPAI',
    },
    {
      id: 'target-squad-ovr',
      title: `Tingkatkan Kekuatan Tim (OVR ${targetOvr})`,
      description: 'Latih pemain atau datangkan rekrutan berkualitas untuk meningkatkan OVR inti.',
      category: 'SKUAD',
      targetValue: targetOvr,
      currentValue: club.baseOvr,
      unit: 'OVR',
      status: club.baseOvr >= targetOvr ? 'TERCAPAI' : 'ON_TRACK',
    },
  ];
}

export function evaluateBoardTargets(career: CareerState): {
  targets: BoardTarget[];
  confidence: number;
} {
  const { div, club, squad } = resolveUserClubContext(career);
  if (!div || !club) {
    return { targets: career.boardTargets, confidence: career.boardConfidence };
  }
  const currentPos =
    div.standings.findIndex((r) => r.clubId === club.id) + 1 || 1;
  const currentOvr = getClubAverageOvr(
    squad,
    career.starterIds,
    career.formation,
    career.customFormationSlots
  );

  let confidence = 68;
  const updatedTargets: BoardTarget[] = career.boardTargets.map((t) => {
    if (t.id === 'target-league-pos') {
      const ok = currentPos <= t.targetValue;
      const close = currentPos <= t.targetValue + 2;
      if (ok) confidence += 10;
      else if (!close) confidence -= 12;
      return {
        ...t,
        currentValue: currentPos,
        status: ok ? 'TERCAPAI' : close ? 'ON_TRACK' : 'WASPADA',
      };
    }
    if (t.id === 'target-finance') {
      const ok = club.transferBudgetEurM >= t.targetValue;
      if (ok) confidence += 6;
      else confidence -= 10;
      return {
        ...t,
        currentValue: Math.round(club.transferBudgetEurM * 10) / 10,
        status: ok ? 'TERCAPAI' : club.transferBudgetEurM > 0 ? 'ON_TRACK' : 'WASPADA',
      };
    }
    const ok = currentOvr >= t.targetValue;
    if (ok) confidence += 6;
    return {
      ...t,
      currentValue: currentOvr,
      status: ok ? 'TERCAPAI' : 'ON_TRACK',
    };
  });

  return {
    targets: updatedTargets,
    confidence: Math.max(15, Math.min(99, confidence)),
  };
}

export function deriveInitialDuties(squad: Player[], starterIds: string[]): TeamDuties {
  const starters = starterIds
    .map((id) => squad.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  const pool = starters.length > 0 ? starters : squad;
  const captain =
    [...pool].sort((a, b) => b.age * 0.4 + b.ovr - (a.age * 0.4 + a.ovr))[0]?.id ||
    pool[0]?.id ||
    '';
  const attackers = pool.filter((p) => p.pos === 'FW' || p.pos === 'MF');
  const bestAttack = [...(attackers.length ? attackers : pool)].sort(
    (a, b) => b.attributes.attack + b.ovr - (a.attributes.attack + a.ovr)
  );
  const bestPass = [...(attackers.length ? attackers : pool)].sort(
    (a, b) => b.attributes.pas + b.ovr - (a.attributes.pas + a.ovr)
  );

  return {
    captainId: captain,
    penaltyId: bestAttack[0]?.id || captain,
    freeKickId: bestPass[0]?.id || captain,
    cornerId: bestPass[1]?.id || bestPass[0]?.id || captain,
  };
}

export function createNewCareerState(
  manager: ManagerProfile,
  leagueKey: string,
  divIndex: number,
  clubId: string,
  currency: CurrencyCode
): CareerState {
  const leagues = buildInitialLeaguesMap();
  for (const lKey of Object.keys(leagues)) {
    leagues[lKey].ruleConfig = getDefaultRuleConfigForLeague(lKey, leagues[lKey].continent);
    leagues[lKey].divisions.forEach((div, dIdx) => {
      const leagueFixtures = generateDivisionFixtures(div.clubs, lKey, dIdx, 2026, div.name);
      const cupFixtures =
        dIdx === 0
          ? generateDomesticCupFixturesForDiv(div.clubs, lKey, dIdx, leagueFixtures, 2026)
          : [];
      div.fixtures = [...leagueFixtures, ...cupFixtures].sort((a, b) =>
        a.dateISO.localeCompare(b.dateISO)
      );
    });
  }

  const defaultConfed = continentToConfederation(leagues[leagueKey].continent);
  const resolvedConfed = manager.confederation || defaultConfed;
  const resolvedBaseLic = manager.coachingLicense || 'C';
  const confedList = CONFEDERATION_LICENSES[resolvedConfed] || CONFEDERATION_LICENSES.UEFA;
  const resolvedSubTier =
    manager.licenseSubTier ||
    confedList.find((x) => x.baseTier === resolvedBaseLic)?.subTier ||
    confedList[0].subTier;
  const normalizedManager: ManagerProfile = {
    ...manager,
    confederation: resolvedConfed,
    licenseSubTier: resolvedSubTier,
  };

  const globalUsedNames = new Set<string>();
  const squads = buildAllSquads(leagues, globalUsedNames);
  const transferPool = buildTransferMarketPool(globalUsedNames);
  const userDiv = leagues[leagueKey].divisions[divIndex];
  const userClub = userDiv.clubs.find((c) => c.id === clubId) || userDiv.clubs[0];
  const userSquad = squads[userClub.id] || [];
  const formationSlots = getSlotsForFormation(manager.preferredFormation);
  const { starterIds, benchIds } = pickBestLineupForFormation(
    userSquad,
    manager.preferredFormation,
    formationSlots
  );
  const boardTargets = generateBoardTargets(userClub, userDiv);
  const duties = deriveInitialDuties(userSquad, starterIds);
  const initialUsedNames = collectUsedPlayerNames({
    squads,
    academyPlayers: [],
    transferPool,
  });
  globalUsedNames.forEach((n) => initialUsedNames.add(n));
  const academyPlayers = generateAcademyPlayersForClub(
    userClub,
    leagues[leagueKey].country,
    2026,
    8,
    initialUsedNames,
    'aug'
  );
  const eligibleSponsors = getEligibleSponsorsForClub(userClub, 2026);

  const firstMatch = userDiv.fixtures.find(
    (f) => f.homeClubId === userClub.id || f.awayClubId === userClub.id
  );
  const starPlayer = [...userSquad].sort((a, b) => b.ovr - a.ovr)[0];

  const defaultInstructions =
    manager.philosophy === 'Tiki-Taka'
      ? {
          inPossession: 'Umpan Pendek & Sabar' as const,
          inTransition: 'Counter-Press Cepat' as const,
          outOfPossession: 'Garis Pertahanan Tinggi' as const,
          familiarity: 78,
        }
      : manager.philosophy === 'Serangan Balik'
      ? {
          inPossession: 'Tempo Tinggi Langsung' as const,
          inTransition: 'Serangan Balik Kilat' as const,
          outOfPossession: 'Blok Rendah Disiplin' as const,
          familiarity: 76,
        }
      : {
          inPossession: 'Lebarkan Serangan' as const,
          inTransition: 'Counter-Press Cepat' as const,
          outOfPossession: 'Blok Menengah Seimbang' as const,
          familiarity: 77,
        };

  const staffWeeklyWageEurK = Math.max(12, Math.round(userClub.baseOvr * 0.45));

  const state: CareerState = {
    version: 4,
    seasonLabel: '2026/2027',
    seasonStartYear: 2026,
    currentDateISO: '2026-08-01',
    currency,
    manager: normalizedManager,
    userClubId: userClub.id,
    userLeagueKey: leagueKey,
    userDivIndex: divIndex,
    formation: manager.preferredFormation,
    customFormationSlots: formationSlots,
    duties,
    mentality: 'Seimbang',
    passingStyle: 'Campuran',
    tacticalInstructions: defaultInstructions,
    trainingFocus: 'Seimbang',
    starterIds,
    benchIds,
    pendingTransfers: [],
    transferHistory: [],
    boardConfidence: 74,
    boardTargets,
    leagues,
    squads,
    academyPlayers,
    transferPool,
    fifaRankings: INITIAL_FIFA_RANKINGS.map((c) => ({ ...c })),
    competitions: buildInitialCompetitions(2026),
    awardsHistory: [],
    finances: [
      {
        id: 'init-sponsor',
        dateISO: '2026-08-01',
        label: 'Dana Awal Klub',
        amountEurM: userClub.transferBudgetEurM,
        category: 'SPONSOR',
      },
    ],
    activeSponsor: null,
    activeSponsors: [],
    availableSponsors: eligibleSponsors,
    staffWeeklyWageEurK,
    directCoachingMode: true,
    clubPolicy: 'BALANCED',
    staffNegotiations: [],
    pendingDualNationalityIds: [],
    seasonRedCardFinesEurM: 0,
    seasonMisconductFinesEurM: 0,
    seasonTicketRevenueEurM: 0,
    seasonMerchRevenueEurM: 0,
    seasonBroadcastRevenueEurM: 0,
    seasonCompPrizeEurM: 0,
    matchFinanceReports: [],
    retiredHistory: [],
    mediaHypeMap: {},
    outgoingBids: {},
    pendingUserBids: [],
    careerStatus: 'ACTIVE',
    managerJobOffers: [],
    sackedHistory: [],
    news: buildInitialNewspaperItems(
      normalizedManager.name,
      userClub.name,
      userDiv.name,
      firstMatch ? firstMatch.dateISO : '2026-08-15',
      starPlayer?.name || 'Kapten Tim',
      transferPool
    ),
    activeMatchId: null,
  };

  const builtStaff = buildInitialClubStaffAndMarket(state);
  state.coachingStaff = builtStaff.coachingStaff;
  state.staffMarket = builtStaff.staffMarket;
  state.staffWageCapEurK = builtStaff.staffWageCapEurK;
  state.aiClubCoaches = builtStaff.aiClubCoaches;
  state.staffWeeklyWageEurK = getStaffSalarySummary(state).totalWeeklyEurK;

  state.ffpStatus = computeFfpStatus(state);
  return state;
}

function buildMatchStatsInput(
  events: MatchEvent[],
  side: 'home' | 'away',
  wonMatch: boolean,
  drewMatch: boolean,
  concededGoals: number,
  starterIds?: string[]
) {
  const goalsByName: Record<string, number> = {};
  const assistsByName: Record<string, number> = {};
  const chancesByName: Record<string, number> = {};
  const savesByName: Record<string, number> = {};
  const yellowByName: Record<string, number> = {};
  const redByName: Record<string, number> = {};

  events
    .filter((e) => e.teamSide === side)
    .forEach((e) => {
      if (e.type === 'GOAL') {
        goalsByName[e.playerName] = (goalsByName[e.playerName] || 0) + 1;
        chancesByName[e.playerName] = (chancesByName[e.playerName] || 0) + 1;
        if (e.assistPlayerName) {
          assistsByName[e.assistPlayerName] = (assistsByName[e.assistPlayerName] || 0) + 1;
          chancesByName[e.assistPlayerName] = (chancesByName[e.assistPlayerName] || 0) + 1;
        }
      } else if (e.type === 'SAVE') {
        savesByName[e.playerName] = (savesByName[e.playerName] || 0) + 1;
      } else if (e.type === 'YELLOW') {
        yellowByName[e.playerName] = (yellowByName[e.playerName] || 0) + 1;
      } else if (e.type === 'RED') {
        redByName[e.playerName] = (redByName[e.playerName] || 0) + 1;
      }
    });

  return {
    starterIds,
    goalsByName,
    assistsByName,
    chancesByName,
    savesByName,
    yellowByName,
    redByName,
    concededGoals,
    wonMatch,
    drewMatch,
  };
}

export function applyDirectTransferToCareer(
  career: CareerState,
  player: Player,
  feeEurM: number,
  transferType: 'PERMANENT' | 'LOAN',
  agreedWageEurK: number,
  contractYears: number,
  clauses?: TransferClauses
): CareerState {
  const { club } = resolveUserClubContext(career);
  if (!club) return career;
  const isFreeAgentTransfer = player.clubId === 'free-market';
  const safeFee = Number.isFinite(feeEurM) ? feeEurM : 0;
  const safeWage = Number.isFinite(agreedWageEurK) ? Math.max(1, Math.round(agreedWageEurK)) : player.wageEurK;
  const safeYears = Number.isFinite(contractYears) ? Math.max(1, Math.min(6, Math.round(contractYears))) : 3;
  const actualTransferType: 'PERMANENT' | 'LOAN' = isFreeAgentTransfer ? 'PERMANENT' : transferType;
  const actualFeeEurM = isFreeAgentTransfer ? 0 : Math.max(0, safeFee);
  if (!isFreeAgentTransfer && club.transferBudgetEurM < actualFeeEurM) return career;

  const currentYear = Number(career.currentDateISO.slice(0, 4));
  const currentSquad = career.squads[club.id] || [];
  const usedNums = new Set(currentSquad.map((p) => p.shirtNumber || 0));
  let assignedNum = player.shirtNumber || 19;
  if (usedNums.has(assignedNum)) {
    for (let n = 2; n <= 99; n++) {
      if (!usedNums.has(n)) {
        assignedNum = n;
        break;
      }
    }
  }

  const adjustedMarketValueEurM = isFreeAgentTransfer
    ? computeMarketValueFromOvr(player.ovr, player.age, player.potential, 0, 0, club.reputation)
    : player.marketValueEurM;
  const mvPointLabel = `${career.currentDateISO.slice(5, 7)}/${career.seasonStartYear.toString().slice(-2)}`;
  const nextMarketHistory = isFreeAgentTransfer
    ? [
        ...(player.marketValueHistory || []).slice(-11),
        { label: mvPointLabel, valueEurM: adjustedMarketValueEurM, ovr: player.ovr },
      ]
    : player.marketValueHistory;

  const newPlayer: Player = {
    ...player,
    id: `${club.id}-${actualTransferType.toLowerCase()}-${player.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
    clubId: club.id,
    shirtNumber: assignedNum,
    wageEurK: safeWage,
    marketValueEurM: adjustedMarketValueEurM,
    marketValueHistory: nextMarketHistory,
    contractUntil: actualTransferType === 'LOAN' ? currentYear + 1 : currentYear + safeYears,
    releaseClauseEurM: clauses?.releaseClauseEurM ?? player.releaseClauseEurM,
    isLoan: actualTransferType === 'LOAN',
    loanEndDateISO: actualTransferType === 'LOAN' ? `${career.seasonStartYear + 1}-06-30` : undefined,
    freeAgentReason: undefined,
    freeAgentReasonLabel: undefined,
    appearances: 0,
    minutesPlayed: 0,
    goals: 0,
    assists: 0,
    chancesCreated: 0,
  };

  const nextSquad = [...currentSquad, newPlayer];
  const nextTransferPool = career.transferPool.filter((p) => p.id !== player.id);

  const nextSquads: Record<string, Player[]> = { ...career.squads, [club.id]: nextSquad };
  if (player.clubId !== 'free-market' && nextSquads[player.clubId]) {
    nextSquads[player.clubId] = nextSquads[player.clubId].filter((p) => p.id !== player.id);
  }

  const updatedClub = {
    ...club,
    transferBudgetEurM: Math.max(0, Math.round((club.transferBudgetEurM - actualFeeEurM) * 100) / 100),
  };

  const sourceClubName = isFreeAgentTransfer
    ? 'Free Agent'
    : Object.values(career.leagues)
        .flatMap((l) => l.divisions.flatMap((d) => d.clubs))
        .find((c) => c.id === player.clubId)?.name || 'Pasar Transfer';

  const nextCareer: CareerState = {
    ...career,
    squads: nextSquads,
    transferPool: nextTransferPool,
    benchIds:
      career.benchIds.length < 7 ? [...career.benchIds, newPlayer.id] : career.benchIds,
    transferHistory: [
      {
        id: `th-in-${newPlayer.id}`,
        dateISO: career.currentDateISO,
        direction: 'IN',
        playerName: newPlayer.name,
        counterpartyClub: sourceClubName,
        feeEurM: actualFeeEurM,
        isLoan: actualTransferType === 'LOAN',
        reason: isFreeAgentTransfer ? 'Free Agent (Transfer Bebas Rp 0)' : undefined,
      },
      ...(career.transferHistory || []).slice(0, 59),
    ],
    leagues: {
      ...career.leagues,
      [career.userLeagueKey]: {
        ...career.leagues[career.userLeagueKey],
        divisions: career.leagues[career.userLeagueKey].divisions.map((d, i) =>
          i === career.userDivIndex
            ? {
                ...d,
                clubs: d.clubs.map((c) => (c.id === updatedClub.id ? updatedClub : c)),
              }
            : d
        ),
      },
    },
    finances: [
      {
        id: `tx-${newPlayer.id}`,
        dateISO: career.currentDateISO,
        label: isFreeAgentTransfer
          ? `Rekrutmen Bebas Transfer (Rp 0): ${newPlayer.name}`
          : actualTransferType === 'LOAN'
          ? `Peminjaman Masuk: ${newPlayer.name}`
          : `Transfer Masuk: ${newPlayer.name}`,
        amountEurM: actualFeeEurM === 0 ? 0 : -actualFeeEurM,
        category: 'TRANSFER',
      },
      ...career.finances.slice(0, 239),
    ],
    news: [
      createTransferSocialNews(
        career.currentDateISO,
        newPlayer.name,
        sourceClubName,
        club.name,
        actualFeeEurM,
        actualTransferType === 'LOAN'
      ),
      ...career.news.slice(0, 29),
    ],
  };

  const evalRes = evaluateBoardTargets(nextCareer);
  nextCareer.boardTargets = evalRes.targets;
  nextCareer.boardConfidence = evalRes.confidence;
  nextCareer.ffpStatus = computeFfpStatus(nextCareer);
  return nextCareer;
}

export function schedulePreWindowTransfer(
  career: CareerState,
  pending: PendingTransfer
): CareerState {
  const { club } = resolveUserClubContext(career);
  if (!club) return career;
  const isFreeAgent = pending.player.clubId === 'free-market';
  const normalizedFee = isFreeAgent ? 0 : Math.max(0, Number.isFinite(pending.feeEurM) ? pending.feeEurM : 0);
  const deposit = isFreeAgent ? 0 : Math.min(club.transferBudgetEurM, normalizedFee);

  const updatedClub = {
    ...club,
    transferBudgetEurM: Math.max(0, Math.round((club.transferBudgetEurM - deposit) * 100) / 100),
  };

  const nextTransferPool = career.transferPool.filter((p) => p.id !== pending.player.id);

  return {
    ...career,
    transferPool: nextTransferPool,
    pendingTransfers: [
      ...career.pendingTransfers,
      {
        ...pending,
        type: isFreeAgent ? 'PERMANENT' : pending.type,
        feeEurM: isFreeAgent ? 0 : Math.max(0, Math.round((normalizedFee - deposit) * 100) / 100),
      },
    ],
    leagues: {
      ...career.leagues,
      [career.userLeagueKey]: {
        ...career.leagues[career.userLeagueKey],
        divisions: career.leagues[career.userLeagueKey].divisions.map((d, i) =>
          i === career.userDivIndex
            ? {
                ...d,
                clubs: d.clubs.map((c) => (c.id === updatedClub.id ? updatedClub : c)),
              }
            : d
        ),
      },
    },
    finances:
      deposit > 0
        ? [
            {
              id: `pretx-${pending.id}`,
              dateISO: career.currentDateISO,
              label: `Kesepakatan Awal (${pending.type === 'LOAN' ? 'Pinjam' : 'Transfer'}): ${pending.player.name}`,
              amountEurM: -deposit,
              category: 'TRANSFER',
            },
            ...career.finances.slice(0, 239),
          ]
        : career.finances,
    news: [
      {
        id: `news-pre-${pending.id}`,
        dateISO: career.currentDateISO,
        title: `Kesepakatan Tercapai: ${pending.player.name} ke ${club.name}`,
        body: `Negosiasi sukses! ${pending.player.name} akan resmi bergabung ke skuad pada ${pending.effectiveDateISO} (${pending.windowLabel}).`,
        category: 'TRANSFER',
      },
      ...career.news.slice(0, 29),
    ],
  };
}

export function processPendingTransfersOnDate(career: CareerState): CareerState {
  if (!career.pendingTransfers || career.pendingTransfers.length === 0) return career;

  const due = career.pendingTransfers.filter((t) => t.effectiveDateISO <= career.currentDateISO);
  if (due.length === 0) return career;

  let working = {
    ...career,
    pendingTransfers: career.pendingTransfers.filter(
      (t) => t.effectiveDateISO > career.currentDateISO
    ),
  };

  for (const item of due) {
    working = applyDirectTransferToCareer(
      working,
      item.player,
      item.feeEurM,
      item.type,
      item.agreedWageEurK,
      item.contractYears,
      item.clauses
    );
  }
  return working;
}

export function renewPlayerContract(
  career: CareerState,
  playerId: string,
  newWageEurK: number,
  extraYears: number
): CareerState {
  const squad = career.squads[career.userClubId] || [];
  const target = squad.find((p) => p.id === playerId);
  if (!target) return career;

  const rawYear = Number(career.currentDateISO.slice(0, 4));
  const currentYear = Number.isFinite(rawYear) && rawYear >= 2000 ? rawYear : 2026;
  const safeWage = Number.isFinite(newWageEurK) ? Math.max(2, Math.round(newWageEurK)) : target.wageEurK;
  const safeYears = Number.isFinite(extraYears) ? Math.max(1, Math.min(6, Math.round(extraYears))) : 2;
  const nextBaseYear = Math.max(currentYear, target.contractUntil || currentYear);
  const nextUntil = nextBaseYear + safeYears;

  const updatedSquad = squad.map((p) =>
    p.id === playerId
      ? {
          ...p,
          wageEurK: safeWage,
          contractUntil: nextUntil,
          morale: Math.min(100, p.morale + 8),
          chemistry: Math.min(99, (p.chemistry ?? 75) + 3),
        }
      : p
  );

  const nextCareer: CareerState = {
    ...career,
    squads: {
      ...career.squads,
      [career.userClubId]: updatedSquad,
    },
    news: [
      {
        id: `contract-${playerId}-${Date.now()}`,
        dateISO: career.currentDateISO,
        title: `Perpanjangan Kontrak: ${target.name}`,
        body: `${target.name} menandatangani kontrak baru hingga ${nextUntil}.`,
        category: 'KLUB',
      },
      ...career.news.slice(0, 29),
    ],
  };
  nextCareer.ffpStatus = computeFfpStatus(nextCareer);
  return nextCareer;
}

export const MANAGER_SELL_REASONS: string[] = [
  'Performa di lapangan belum sesuai ekspektasi tim.',
  'Klub perlu menyeimbangkan anggaran & kepatuhan Financial Fair Play.',
  'Gaya main tidak cocok dengan skema taktik terbaru saya.',
  'Memberi ruang menit bermain bagi talenta akademi muda.',
  'Pemain menginginkan tantangan baru dan jam terbang lebih tinggi.',
];

export function generateInterestedBidsForPlayer(
  career: CareerState,
  playerId: string,
  action: 'SELL' | 'LOAN',
  managerReason: string
): {
  bids: OutgoingTransferBid[];
  playerStatement: string;
  careerWithMedia: CareerState;
} {
  const { club: userClub, squad } = resolveUserClubContext(career);
  const player = squad.find((p) => p.id === playerId);

  if (!player || !userClub) {
    return { bids: [], playerStatement: '', careerWithMedia: career };
  }

  // Player statement reacting to manager reason
  const playerStatement =
    managerReason.includes('Financial Fair Play')
      ? `"Saya memahami situasi finansial ${userClub.name}. Jika kepindahan saya membantu klub, saya siap mendengarkan tawaran terbaik."`
      : managerReason.includes('taktik')
      ? `"Saya profesional dan menghormati pilihan taktik Coach ${career.manager.name}. Saya ingin bermain di klub yang cocok dengan gaya saya."`
      : managerReason.includes('akademi')
      ? `"Wajar jika klub memberi panggung pemain muda. Saya siap membuka lembaran baru bersama klub peminat."`
      : managerReason.includes('Performa')
      ? `"Kritik dari manager jadi motivasi saya. Kalau memang waktunya berpisah, saya ingin negosiasi berjalan adil."`
      : `"Terima kasih atas kesempatan di ${userClub.name}. Saya siap mencari tantangan baru dengan menit bermain reguler."`;

  // Pick 3 realistic clubs from world leagues
  const allClubs = Object.values(career.leagues)
    .flatMap((l) => l.divisions.flatMap((d) => d.clubs))
    .filter((c) => c.id !== userClub.id && Math.abs(c.baseOvr - player.ovr) <= 14);
  const seed = Array.from(player.name).reduce((s, c) => s + c.charCodeAt(0), 0);
  const pickedClubs: ClubProfile[] = [];
  for (let i = 0; i < 3 && allClubs.length > 0; i++) {
    const c = allClubs[(seed + i * 17) % allClubs.length];
    if (!pickedClubs.some((x) => x.id === c.id)) pickedClubs.push(c);
  }

  const baseFee = player.marketValueEurM;
  const bids: OutgoingTransferBid[] = pickedClubs.map((buyer, idx) => {
    const mult = action === 'LOAN' ? 0.14 + idx * 0.04 : 0.92 + idx * 0.12;
    return {
      id: `bid-${player.id}-${buyer.id}-${Date.now()}-${idx}`,
      clubName: buyer.name,
      feeEurM: Math.max(0.2, Math.round(baseFee * mult * 10) / 10),
      isLoan: action === 'LOAN',
      expiresDateISO: addDaysISO(career.currentDateISO, 2),
      status: 'PENDING',
      managerStatement: managerReason,
      playerStatement,
    };
  });

  const hype = createTransferMediaHypeNews(career.currentDateISO, player, userClub.name, 'DIJUAL');
  const nextMediaMap = {
    ...(career.mediaHypeMap || {}),
    [player.id]: { multiplier: hype.priceMultiplier, headline: hype.newsItem.title },
  };

  return {
    bids,
    playerStatement,
    careerWithMedia: {
      ...career,
      mediaHypeMap: nextMediaMap,
      outgoingBids: { ...(career.outgoingBids || {}), [player.id]: bids },
      news: [hype.newsItem, ...career.news.slice(0, 29)],
    },
  };
}

export function completeOutgoingTransfer(
  career: CareerState,
  playerId: string,
  buyerClubName: string,
  feeEurM: number,
  isLoan: boolean,
  managerReason: string
): { career: CareerState; ok: boolean; message: string } {
  const { club, squad: currentSquad } = resolveUserClubContext(career);
  if (!club) return { career, ok: false, message: 'Klub tidak ditemukan.' };
  const targetPlayer = currentSquad.find((p) => p.id === playerId);
  if (!targetPlayer || currentSquad.length <= 14) {
    return {
      career,
      ok: false,
      message: 'Minimal harus tersisa 14 pemain di tim utama sebelum melepas pemain.',
    };
  }

  const remaining = currentSquad.filter((p) => p.id !== playerId);
  const nextStarters = career.starterIds.filter((id) => id !== playerId);
  const nextBench = career.benchIds.filter((id) => id !== playerId);
  for (const p of remaining) {
    if (nextStarters.length < 11 && !nextStarters.includes(p.id)) nextStarters.push(p.id);
    else if (nextBench.length < 7 && !nextStarters.includes(p.id) && !nextBench.includes(p.id))
      nextBench.push(p.id);
  }

  const updatedClub = {
    ...club,
    transferBudgetEurM: Math.round((club.transferBudgetEurM + feeEurM) * 100) / 100,
  };

  const nextCareer: CareerState = {
    ...career,
    starterIds: nextStarters,
    benchIds: nextBench,
    squads: { ...career.squads, [club.id]: remaining },
    transferHistory: [
      {
        id: `th-out-${playerId}-${Date.now()}`,
        dateISO: career.currentDateISO,
        direction: 'OUT',
        playerName: targetPlayer.name,
        counterpartyClub: buyerClubName,
        feeEurM,
        isLoan,
        reason: managerReason,
      },
      ...(career.transferHistory || []).slice(0, 29),
    ],
    transferPool: [{ ...targetPlayer, clubId: 'free-market' }, ...career.transferPool],
    leagues: {
      ...career.leagues,
      [career.userLeagueKey]: {
        ...career.leagues[career.userLeagueKey],
        divisions: career.leagues[career.userLeagueKey].divisions.map((d, i) =>
          i === career.userDivIndex
            ? { ...d, clubs: d.clubs.map((c) => (c.id === updatedClub.id ? updatedClub : c)) }
            : d
        ),
      },
    },
    finances: [
      {
        id: `sell-${playerId}-${Date.now()}`,
        dateISO: career.currentDateISO,
        label: isLoan
          ? `Biaya Peminjaman Keluar: ${targetPlayer.name} → ${buyerClubName}`
          : `Penjualan Pemain: ${targetPlayer.name} → ${buyerClubName}`,
        amountEurM: feeEurM,
        category: 'TRANSFER',
      },
      ...career.finances.slice(0, 239),
    ],
    news: [
      {
        id: `np-out-${playerId}-${Date.now()}`,
        dateISO: career.currentDateISO,
        category: 'TRANSFER',
        sourceLabel: 'The Newspaper | Resmi',
        clubTag: buyerClubName,
        playerTag: targetPlayer.name,
        title: `Resmi: ${targetPlayer.name} Hijrah ke ${buyerClubName} (€${feeEurM.toFixed(1)}M)`,
        body: `Setelah kesepakatan di meja negosiasi (${isLoan ? 'Pinjaman' : 'Permanen'}), ${targetPlayer.name} meninggalkan ${club.name}. Alasan manager: "${managerReason}"`,
      },
      ...career.news.slice(0, 29),
    ],
  };

  nextCareer.ffpStatus = computeFfpStatus(nextCareer);
  return {
    career: nextCareer,
    ok: true,
    message: `${targetPlayer.name} resmi dilepas ke ${buyerClubName} (+€${feeEurM.toFixed(1)}M).`,
  };
}

export function dismissPlayerFromClub(
  career: CareerState,
  playerId: string,
  managerReason: string
): { career: CareerState; ok: boolean; message: string } {
  const { club, squad: currentSquad } = resolveUserClubContext(career);
  if (!club) return { career, ok: false, message: 'Klub tidak ditemukan.' };
  const targetPlayer = currentSquad.find((p) => p.id === playerId);
  if (!targetPlayer || currentSquad.length <= 14) {
    return {
      career,
      ok: false,
      message: 'Minimal harus tersisa 14 pemain di tim utama.',
    };
  }

  const severanceEurM = Math.max(0.1, Math.round(((targetPlayer.wageEurK * 14) / 1000) * 100) / 100);
  const remaining = currentSquad.filter((p) => p.id !== playerId);
  const nextStarters = career.starterIds.filter((id) => id !== playerId);
  const nextBench = career.benchIds.filter((id) => id !== playerId);
  for (const p of remaining) {
    if (nextStarters.length < 11 && !nextStarters.includes(p.id)) nextStarters.push(p.id);
    else if (nextBench.length < 7 && !nextStarters.includes(p.id) && !nextBench.includes(p.id))
      nextBench.push(p.id);
  }

  const updatedClub = {
    ...club,
    transferBudgetEurM: Math.max(0, Math.round((club.transferBudgetEurM - severanceEurM) * 100) / 100),
  };

  const freeReason = targetPlayer.wasAcademyGrad ? 'EX_ACADEMY_UNCONTRACTED' : 'RELEASED_TERMINATED';

  const nextCareer: CareerState = {
    ...career,
    starterIds: nextStarters,
    benchIds: nextBench,
    squads: { ...career.squads, [club.id]: remaining },
    transferPool: [
      {
        ...targetPlayer,
        clubId: 'free-market',
        freeAgentReason: freeReason,
        freeAgentReasonLabel: FREE_AGENT_REASONS[freeReason].label,
      },
      ...career.transferPool,
    ],
    leagues: {
      ...career.leagues,
      [career.userLeagueKey]: {
        ...career.leagues[career.userLeagueKey],
        divisions: career.leagues[career.userLeagueKey].divisions.map((d, i) =>
          i === career.userDivIndex
            ? { ...d, clubs: d.clubs.map((c) => (c.id === updatedClub.id ? updatedClub : c)) }
            : d
        ),
      },
    },
    finances: [
      {
        id: `pecat-${playerId}-${Date.now()}`,
        dateISO: career.currentDateISO,
        label: `Pesangon Putus Kontrak: ${targetPlayer.name}`,
        amountEurM: -severanceEurM,
        category: 'GAJI',
      },
      ...career.finances.slice(0, 239),
    ],
    news: [
      {
        id: `np-pecat-${playerId}-${Date.now()}`,
        dateISO: career.currentDateISO,
        category: 'KONFLIK',
        sourceLabel: 'The Newspaper | Ruang Ganti',
        clubTag: club.name,
        playerTag: targetPlayer.name,
        title: `Kontrak Diputus! ${club.name} Resmi Lepas ${targetPlayer.name}`,
        body: `Manajemen dan ${targetPlayer.name} sepakat mengakhiri kerja sama dengan kompensasi €${severanceEurM}M. Alasan: "${managerReason}"`,
      },
      ...career.news.slice(0, 29),
    ],
  };

  nextCareer.ffpStatus = computeFfpStatus(nextCareer);
  return {
    career: nextCareer,
    ok: true,
    message: `Kontrak ${targetPlayer.name} diputus (kompensasi €${severanceEurM}M).`,
  };
}

export function cancelTransferOffer(
  career: CareerState,
  player: Player
): CareerState {
  const { club } = resolveUserClubContext(career);
  if (!club) return career;
  const hype = createTransferMediaHypeNews(career.currentDateISO, player, club.name, 'BATAL');
  return {
    ...career,
    mediaHypeMap: {
      ...(career.mediaHypeMap || {}),
      [player.id]: { multiplier: hype.priceMultiplier, headline: hype.newsItem.title },
    },
    news: [hype.newsItem, ...career.news.slice(0, 29)],
  };
}

/**
 * Checks if any user squad veteran / injury-plagued player wants to announce retirement.
 */
export function checkRetirementTrigger(career: CareerState): CareerState {
  const squad = career.squads[career.userClubId] || [];
  const alreadyPending = squad.some((p) => p.retirementProposal?.status === 'PENDING');
  if (alreadyPending) return career;

  const candidate = squad.find((p) => {
    if (p.retirementProposal) return false;
    const manyInjuries = (p.injuryHistory?.length || 0) >= 3;
    const stagnant = p.age >= 32 && p.appearances >= 6 && p.ovr < p.potential - 4 && p.morale < 62;
    return p.age >= 36 || (p.age >= 31 && (manyInjuries || stagnant));
  });
  if (!candidate) return career;

  const isEarly = candidate.age < 35;
  const reason = isEarly
    ? (candidate.injuryHistory?.length || 0) >= 3
      ? 'Cedera berulang membuat kondisi fisik saya sulit bersaing di level tertinggi.'
      : 'Perkembangan karier terasa stagnan dan saya mempertimbangkan pensiun dini.'
    : `Di usia ${candidate.age} tahun, saya merasa saatnya menggantung sepatu di akhir musim dengan terhormat.`;

  const updatedSquad = squad.map((p) =>
    p.id === candidate.id
      ? {
          ...p,
          retirementProposal: {
            reason,
            kind: isEarly ? ('EARLY' as const) : ('END_OF_SEASON' as const),
            triggerDateISO: career.currentDateISO,
            status: 'PENDING' as const,
          },
        }
      : p
  );

  return {
    ...career,
    squads: { ...career.squads, [career.userClubId]: updatedSquad },
  };
}

export function respondToRetirement(
  career: CareerState,
  playerId: string,
  decision: 'ACCEPT' | 'CONSIDER' | 'PERSUADE' | 'REJECT'
): { career: CareerState; message: string } {
  const squad = career.squads[career.userClubId] || [];
  const player = squad.find((p) => p.id === playerId);
  if (!player || !player.retirementProposal) {
    return { career, message: 'Tidak ada pengajuan pensiun aktif.' };
  }

  let nextStatus: 'ACCEPTED' | 'CONSIDERING' | 'PERSUADED' | 'REJECTED' = 'ACCEPTED';
  let moraleDelta = 0;
  let message = '';

  if (decision === 'ACCEPT') {
    nextStatus = 'ACCEPTED';
    moraleDelta = 6;
    message = `Anda menyetujui keputusan pensiun ${player.name}. Klub menyiapkan laga perpisahan terhormat.`;
  } else if (decision === 'CONSIDER') {
    nextStatus = 'CONSIDERING';
    message = `Anda meminta waktu mempertimbangkan pengajuan ${player.name} sambil memantau skuad & akademi.`;
  } else if (decision === 'PERSUADE') {
    const persuaded = player.age < 38 || player.morale >= 65;
    nextStatus = persuaded ? 'PERSUADED' : 'ACCEPTED';
    moraleDelta = persuaded ? 8 : 0;
    message = persuaded
      ? `Bujukan berhasil! ${player.name} tersentuh dan bersedia bertahan minimal 1 musim lagi.`
      : `${player.name} menghargai bujukan Anda, namun tetap memilih pensiun.`;
  } else {
    nextStatus = 'REJECTED';
    moraleDelta = -6;
    message = `Anda menolak pensiun dini ${player.name} dan memintanya menghormati sisa kontrak.`;
  }

  const nextSquad = squad.map((p) =>
    p.id === playerId
      ? {
          ...p,
          morale: Math.max(30, Math.min(100, p.morale + moraleDelta)),
          retirementProposal: { ...p.retirementProposal!, status: nextStatus },
        }
      : p
  );

  return {
    career: {
      ...career,
      squads: { ...career.squads, [career.userClubId]: nextSquad },
      news: [
        {
          id: `np-ret-${player.id}-${Date.now()}`,
          dateISO: career.currentDateISO,
          category: 'PENSIUN',
          sourceLabel: 'The Newspaper | Ruang Ganti',
          playerTag: player.name,
          title: `Kabar Pensiun: ${player.name} — ${nextStatus === 'PERSUADED' ? 'Sepakat Bertahan!' : nextStatus === 'ACCEPTED' ? 'Siap Gantung Sepatu' : 'Masih Dibahas'}`,
          body: message,
        },
        ...career.news.slice(0, 29),
      ],
    },
    message,
  };
}

/**
 * Simulates all unplayed AI fixtures across all 13 leagues on or before targetDateISO.
 */
export function simulateAllPendingAiMatchesUpTo(
  career: CareerState,
  targetDateISO: string,
  excludeFixtureId?: string
): CareerState {
  const nextLeagues = { ...career.leagues };
  const nextSquads = { ...career.squads };

  for (const lKey of Object.keys(nextLeagues)) {
    const league = nextLeagues[lKey];
    let leagueChanged = false;
    const nextDivisions = league.divisions.map((div) => {
      let standings = div.standings;
      let divChanged = false;

      const fixtures = div.fixtures.map((fx) => {
        if (fx.played || fx.dateISO > targetDateISO || fx.id === excludeFixtureId) {
          return fx;
        }
        const involvesUser =
          fx.homeClubId === career.userClubId || fx.awayClubId === career.userClubId;
        if (involvesUser) return fx;

        divChanged = true;
        leagueChanged = true;
        const homeClub = div.clubs.find((c) => c.id === fx.homeClubId);
        const awayClub = div.clubs.find((c) => c.id === fx.awayClubId);
        const homeSquad = nextSquads[fx.homeClubId] || [];
        const awaySquad = nextSquads[fx.awayClubId] || [];
        const homeOvr = getClubAverageOvr(homeSquad);
        const awayOvr = getClubAverageOvr(awaySquad);
        const { homeGoals, awayGoals, events } = simulateMatchOutcome(
          homeOvr,
          awayOvr,
          homeSquad,
          awaySquad
        );

        if (fx.competitionKey !== 'DOMESTIC_CUP') {
          standings = applyMatchToStandings(
            standings,
            fx.homeClubId,
            fx.awayClubId,
            homeGoals,
            awayGoals
          );
        }

        const compScope: 'LEAGUE' | 'CUP' =
          fx.competitionKey === 'DOMESTIC_CUP' ? 'CUP' : 'LEAGUE';
        nextSquads[fx.homeClubId] = applyLiveMatchDevelopment(
          homeSquad,
          {
            ...buildMatchStatsInput(
              events,
              'home',
              homeGoals > awayGoals,
              homeGoals === awayGoals,
              awayGoals
            ),
            competitionScope: compScope,
          },
          'Seimbang',
          homeClub?.reputation || 75,
          fx.dateISO
        );
        nextSquads[fx.awayClubId] = applyLiveMatchDevelopment(
          awaySquad,
          {
            ...buildMatchStatsInput(
              events,
              'away',
              awayGoals > homeGoals,
              homeGoals === awayGoals,
              homeGoals
            ),
            competitionScope: compScope,
          },
          'Seimbang',
          awayClub?.reputation || 75,
          fx.dateISO
        );

        return {
          ...fx,
          played: true,
          homeGoals,
          awayGoals,
          events,
        };
      });

      return divChanged ? { ...div, fixtures, standings } : div;
    });

    if (leagueChanged) {
      nextLeagues[lKey] = { ...league, divisions: nextDivisions };
    }
  }

  return {
    ...career,
    leagues: nextLeagues,
    squads: nextSquads,
  };
}

export function getNextUserFixture(career: CareerState): MatchFixture | null {
  const div = career.leagues[career.userLeagueKey].divisions[career.userDivIndex];
  const upcoming = div.fixtures
    .filter(
      (f) =>
        !f.played &&
        (f.homeClubId === career.userClubId || f.awayClubId === career.userClubId)
    )
    .sort((a, b) => a.dateISO.localeCompare(b.dateISO));
  return upcoming[0] || null;
}

export function isUserMatchDayReady(career: CareerState): boolean {
  if (career.careerStatus === 'UNEMPLOYED') return false;
  const next = getNextUserFixture(career);
  return Boolean(next && next.dateISO <= career.currentDateISO);
}

export function promoteAgedOutAcademyPlayers(career: CareerState): CareerState {
  const academy = career.academyPlayers || [];
  const agedOut = academy.filter((ap) => ap.age >= 22);
  if (agedOut.length === 0) return career;

  const remainingAcademy = academy.filter((ap) => ap.age < 22);
  const currentYear = Number(career.currentDateISO.slice(0, 4));
  const squad = [...(career.squads[career.userClubId] || [])];
  const usedNums = new Set(squad.map((p) => p.shirtNumber || 0));
  let nextBench = [...career.benchIds];
  const addedNews: NewsItem[] = [];

  for (const ap of agedOut) {
    let assignedNum = ap.shirtNumber || 30;
    if (usedNums.has(assignedNum) || assignedNum < 1 || assignedNum > 99) {
      for (let n = 22; n <= 99; n++) {
        if (!usedNums.has(n)) {
          assignedNum = n;
          break;
        }
      }
      if (usedNums.has(assignedNum)) {
        for (let n = 1; n <= 21; n++) {
          if (!usedNums.has(n)) {
            assignedNum = n;
            break;
          }
        }
      }
    }
    usedNums.add(assignedNum);

    const promoted: Player = {
      ...ap,
      isAcademy: false,
      wasAcademyGrad: true,
      academyTier: undefined,
      shirtNumber: assignedNum,
      wageEurK: Math.max(4, Math.round(ap.ovr * 0.28)),
      contractUntil: Math.max(ap.contractUntil, currentYear + 2),
      morale: Math.min(100, Math.max(85, ap.morale)),
    };
    squad.push(promoted);
    if (nextBench.length < 7 && !nextBench.includes(promoted.id)) {
      nextBench.push(promoted.id);
    }
    addedNews.push({
      id: `acad-auto22-${promoted.id}-${career.currentDateISO}`,
      dateISO: career.currentDateISO,
      category: 'KLUB',
      sourceLabel: 'The Newspaper | Akademi Klub',
      playerTag: promoted.name,
      title: `Promosi Otomatis Usia 22 Tahun: ${promoted.name} Masuk Tim Utama!`,
      body: `Karena telah memasuki usia ${ap.age} tahun, lulusan akademi ${promoted.name} otomatis terdaftar di Tim Utama (#${assignedNum}) untuk diputuskan dimainkan, dijual, atau dilepas manager.`,
    });
  }

  return {
    ...career,
    academyPlayers: remainingAcademy,
    squads: { ...career.squads, [career.userClubId]: squad },
    benchIds: nextBench,
    news: [...addedNews, ...career.news].slice(0, 30),
  };
}

export function submitUserTransferBid(
  career: CareerState,
  params: {
    player: Player;
    type: 'PERMANENT' | 'LOAN';
    feeEurM: number;
    agreedWageEurK: number;
    contractYears: number;
    clauses?: TransferClauses;
  }
): { career: CareerState; ok: boolean; message: string; dueDateISO: string } {
  const { player, type, feeEurM, agreedWageEurK, contractYears, clauses } = params;
  const isFreeAgent = player.clubId === 'free-market';
  const safeFee = Number.isFinite(feeEurM) ? feeEurM : 0;
  const actualFeeEurM = isFreeAgent ? 0 : Math.max(0, safeFee);
  const actualType = isFreeAgent ? 'PERMANENT' : type;
  const win = getNextTransferWindowInfo(career.currentDateISO);
  const dueDateISO = addDaysISO(career.currentDateISO, 2);

  const { club } = resolveUserClubContext(career);
  if (!club) {
    return { career, ok: false, message: 'Klub tidak ditemukan.', dueDateISO };
  }
  if (!isFreeAgent && club.transferBudgetEurM < actualFeeEurM) {
    return {
      career,
      ok: false,
      message: `Anggaran transfer (€${club.transferBudgetEurM.toFixed(1)}M) belum cukup untuk tawaran €${actualFeeEurM.toFixed(1)}M.`,
      dueDateISO,
    };
  }

  const fromClubName = isFreeAgent
    ? 'Free Agent'
    : Object.values(career.leagues)
        .flatMap((l) => l.divisions.flatMap((d) => d.clubs))
        .find((c) => c.id === player.clubId)?.name || 'Klub Eksternal';

  const existingPending = (career.pendingUserBids || []).filter(
    (b) => !(b.playerId === player.id && b.status === 'PENDING')
  );

  const bid: PendingUserTransferBid = {
    id: `ubid-${player.id}-${Date.now()}`,
    playerId: player.id,
    playerName: player.name,
    fromClubName,
    type: actualType,
    feeEurM: actualFeeEurM,
    agreedWageEurK,
    contractYears,
    joinImmediately: win.isCurrentlyOpen,
    effectiveDateISO: win.isCurrentlyOpen ? career.currentDateISO : win.nextEffectiveDateISO,
    windowLabel: win.isCurrentlyOpen ? win.currentWindowLabel : win.nextWindowLabel,
    submittedDateISO: career.currentDateISO,
    decisionDueDateISO: dueDateISO,
    status: 'PENDING',
    clauses,
    playerSnapshot: player,
  };

  return {
    career: {
      ...career,
      pendingUserBids: [bid, ...existingPending].slice(0, 20),
      news: [
        {
          id: `np-bid-sub-${bid.id}`,
          dateISO: career.currentDateISO,
          category: 'TRANSFER',
          sourceLabel: 'The Newspaper | Bursa',
          playerTag: player.name,
          title: `Tawaran Resmi Diajukan: ${player.name} (Batas 2 Hari)`,
          body: `${club.name} mengajukan penawaran resmi kepada ${fromClubName} untuk ${player.name}. Keputusan final akan keluar paling lambat ${dueDateISO}.`,
        },
        ...career.news.slice(0, 29),
      ],
    },
    ok: true,
    message: `Tawaran resmi untuk ${player.name} diajukan (proses keputusan maks 2 hari hingga ${dueDateISO}).`,
    dueDateISO,
  };
}

export function processTransferBidsAndContractsOnDate(career: CareerState): CareerState {
  let working = { ...career };
  const dateISO = working.currentDateISO;
  const mmdd = dateISO.slice(5);
  const currentYear = Number(dateISO.slice(0, 4));
  const dayNum = Number(dateISO.slice(-2));

  // 1. Resolve incoming user transfer bids (2-calendar-day SLA)
  const bids = working.pendingUserBids || [];
  if (bids.length > 0) {
    const winNow = isTransferWindowOpen(dateISO);
    const updatedBids: PendingUserTransferBid[] = [];
    for (const bid of bids) {
      if (bid.status !== 'PENDING' || dateISO < bid.decisionDueDateISO) {
        updatedBids.push(bid);
        continue;
      }

      const { club: userClub } = resolveUserClubContext(working);
      if (!userClub) {
        updatedBids.push(bid);
        continue;
      }
      const livePoolPlayer = working.transferPool.find((p) => p.id === bid.playerId);
      const liveClubPlayer =
        bid.playerSnapshot.clubId !== 'free-market'
          ? (working.squads[bid.playerSnapshot.clubId] || []).find((p) => p.id === bid.playerId)
          : undefined;
      const resolvedPlayer = livePoolPlayer || liveClubPlayer || bid.playerSnapshot;
      const alreadyInSquad = (working.squads[working.userClubId] || []).some(
        (p) => p.name === resolvedPlayer.name
      );

      if (alreadyInSquad) {
        updatedBids.push({
          ...bid,
          status: 'REJECTED',
          rejectionReason: 'Pemain sudah terdaftar di skuad Anda.',
        });
        continue;
      }

      if (bid.joinImmediately && !winNow.open) {
        updatedBids.push({
          ...bid,
          status: 'EXPIRED',
          rejectionReason: 'Bursa transfer telah ditutup sebelum tenggat 2 hari selesai.',
        });
        working.news = [
          {
            id: `np-bid-exp-${bid.id}`,
            dateISO,
            category: 'TRANSFER',
            sourceLabel: 'The Newspaper | Bursa',
            playerTag: bid.playerName,
            title: `Tawaran Hangus: ${bid.playerName}`,
            body: `Kesepakatan dengan ${bid.fromClubName} kedaluwarsa karena jendela transfer resmi ditutup.`,
          },
          ...working.news.slice(0, 29),
        ];
        continue;
      }

      if (userClub.transferBudgetEurM < bid.feeEurM) {
        updatedBids.push({
          ...bid,
          status: 'REJECTED',
          rejectionReason: 'Anggaran transfer tidak mencukupi saat tenggat keputusan 2 hari.',
        });
        working.news = [
          {
            id: `np-bid-rej-${bid.id}`,
            dateISO,
            category: 'TRANSFER',
            sourceLabel: 'The Newspaper | Bursa',
            playerTag: bid.playerName,
            title: `Tawaran Batal: ${bid.playerName}`,
            body: `Transfer gagal difinalisasi karena anggaran transfer klub (€${userClub.transferBudgetEurM.toFixed(1)}M) tidak mencukupi.`,
          },
          ...working.news.slice(0, 29),
        ];
        continue;
      }

      updatedBids.push({ ...bid, status: 'ACCEPTED' });
      if (winNow.open) {
        working = applyDirectTransferToCareer(
          working,
          resolvedPlayer,
          bid.feeEurM,
          bid.type,
          bid.agreedWageEurK,
          bid.contractYears,
          bid.clauses
        );
      } else {
        const nextWin = getNextTransferWindowInfo(dateISO);
        working = schedulePreWindowTransfer(working, {
          id: `pre-${bid.id}`,
          player: resolvedPlayer,
          type: bid.type,
          feeEurM: bid.feeEurM,
          agreedWageEurK: bid.agreedWageEurK,
          contractYears: bid.contractYears,
          effectiveDateISO: nextWin.nextEffectiveDateISO,
          windowLabel: nextWin.nextWindowLabel,
          fromClubName: bid.fromClubName,
          clauses: bid.clauses,
          submittedDateISO: bid.submittedDateISO,
          decisionDueDateISO: bid.decisionDueDateISO,
        });
      }
    }
    working.pendingUserBids = updatedBids.slice(0, 20);
  }

  // 2. Expire outgoing bids past 2-calendar-day deadline
  if (working.outgoingBids) {
    const nextOutgoing: Record<string, OutgoingTransferBid[]> = {};
    let expiredCount = 0;
    for (const [pid, list] of Object.entries(working.outgoingBids)) {
      nextOutgoing[pid] = list.map((b) => {
        if ((b.status ?? 'PENDING') === 'PENDING' && dateISO > b.expiresDateISO) {
          expiredCount++;
          return { ...b, status: 'EXPIRED' as const };
        }
        return b;
      });
    }
    working.outgoingBids = nextOutgoing;
    if (expiredCount > 0) {
      working.news = [
        {
          id: `np-out-exp-${dateISO}`,
          dateISO,
          category: 'TRANSFER',
          sourceLabel: 'The Newspaper | Bursa',
          title: `${expiredCount} Penawaran Masuk Kedaluwarsa (Tenggat 2 Hari)`,
          body: `Klub peminat menarik proposal transfer keluar setelah melewati batas waktu respons 2 hari kalender.`,
        },
        ...working.news.slice(0, 29),
      ];
    }
  }

  // 3. Cancel unfulfilled stale non-Bosman transfers when window closes (03-01 / 09-01)
  if (mmdd === '03-01' || mmdd === '09-01') {
    const stale = (working.pendingTransfers || []).filter(
      (t) => !t.isBosman && t.effectiveDateISO < dateISO
    );
    if (stale.length > 0) {
      working.pendingTransfers = working.pendingTransfers.filter(
        (t) => t.isBosman || t.effectiveDateISO >= dateISO
      );
      working.news = [
        {
          id: `np-win-stale-${dateISO}`,
          dateISO,
          category: 'TRANSFER',
          sourceLabel: 'The Newspaper | Bursa',
          title: `Jendela Ditutup: ${stale.length} Transfer Tertunda Dibatalkan`,
          body: `Kesepakatan yang belum rampung sebelum penutupan bursa otomatis dibatalkan.`,
        },
        ...working.news.slice(0, 29),
      ];
    }
  }

  // 4. Contract 1-year warning, 6-month Bosman AI pre-contract, & July 1 departure
  const userSq = [...(working.squads[working.userClubId] || [])];
  const nextSquads = { ...working.squads };
  let squadChanged = false;
  const departingIds = new Set<string>();
  const addedTransferPool: Player[] = [];
  const nextHistory = [...(working.transferHistory || [])];
  const contractNews: NewsItem[] = [];

  const allAiClubs = Object.entries(working.leagues).flatMap(([lKey, l]) =>
    l.divisions.flatMap((d) =>
      d.clubs
        .filter((c) => c.id !== working.userClubId)
        .map((c) => ({ club: c, leagueKey: lKey }))
    )
  );

  const updatedUserSquad: Player[] = [];
  for (let idx = 0; idx < userSq.length; idx++) {
    let p = userSq[idx];
    if (p.isAcademy) {
      updatedUserSquad.push(p);
      continue;
    }

    // 1-year remaining contract warning
    if (!p.isLoan && p.contractUntil - currentYear <= 1 && !p.contractWarningSent) {
      p = { ...p, contractWarningSent: true };
      squadChanged = true;
      contractNews.push({
        id: `np-cwarn-${p.id}-${dateISO}`,
        dateISO,
        category: 'KLUB',
        sourceLabel: 'The Newspaper | Kontrak',
        playerTag: p.name,
        title: `Peringatan Kontrak ≤ 1 Tahun: ${p.name}`,
        body: `Kontrak ${p.name} tersisa hingga ${p.contractUntil}. Segera perpanjang kontrak agar tidak direbut klub lain secara Bosman!`,
      });
    }

    // <= 6 months left (Jan 1 - Jun 30 of expiry year): AI Bosman pre-contract risk
    if (
      mmdd >= '01-01' &&
      mmdd < '07-01' &&
      !p.isLoan &&
      p.contractUntil <= currentYear &&
      !p.bosmanPreContract &&
      (dayNum + idx) % 13 === 4 &&
      allAiClubs.length > 0
    ) {
      const seed = Array.from(p.name).reduce((s, ch) => s + ch.charCodeAt(0), 0);
      const matchClubs = allAiClubs.filter((entry) => Math.abs(entry.club.baseOvr - p.ovr) <= 10);
      const pool = matchClubs.length > 0 ? matchClubs : allAiClubs;
      const target = pool[(seed + dayNum) % pool.length];
      if (target) {
        const joinDateISO = `${currentYear}-07-01`;
        p = {
          ...p,
          bosmanPreContract: {
            clubId: target.club.id,
            clubName: target.club.name,
            leagueKey: target.leagueKey,
            joinDateISO,
            signedDateISO: dateISO,
          },
        };
        squadChanged = true;
        contractNews.push({
          id: `np-bosman-sign-${p.id}-${dateISO}`,
          dateISO,
          category: 'TRANSFER',
          sourceLabel: 'The Newspaper | Bosman',
          playerTag: p.name,
          clubTag: target.club.name,
          title: `Pra-Kontrak Bosman: ${p.name} Sepakat ke ${target.club.name}`,
          body: `Kontrak ${p.name} tinggal < 6 bulan. Ia meneken pra-kontrak Bosman dan akan bergabung gratis ke ${target.club.name} pada 1 Juli ${currentYear}.`,
        });
      }
    }

    // July 1 Bosman departure or Free Agent expiration
    if (mmdd >= '07-01' && p.bosmanPreContract && p.bosmanPreContract.joinDateISO <= dateISO) {
      const dest = p.bosmanPreContract;
      departingIds.add(p.id);
      squadChanged = true;
      const destSq = nextSquads[dest.clubId] || [];
      if (destSq.length < 28) {
        nextSquads[dest.clubId] = [
          ...destSq,
          {
            ...p,
            clubId: dest.clubId,
            contractUntil: currentYear + 3,
            bosmanPreContract: undefined,
            contractWarningSent: false,
            morale: 88,
          },
        ];
      }
      nextHistory.unshift({
        id: `th-bosman-${p.id}-${dateISO}`,
        dateISO,
        direction: 'OUT',
        playerName: p.name,
        counterpartyClub: dest.clubName,
        feeEurM: 0,
        reason: 'Bosman Gratis (1 Juli)',
      });
      contractNews.push({
        id: `np-bosman-go-${p.id}-${dateISO}`,
        dateISO,
        category: 'TRANSFER',
        sourceLabel: 'The Newspaper | Resmi 1 Juli',
        playerTag: p.name,
        clubTag: dest.clubName,
        title: `Resmi 1 Juli: ${p.name} Pindah Gratis ke ${dest.clubName}`,
        body: `Masa bakti ${p.name} berakhir dan ia resmi memperkuat klub barunya ${dest.clubName} lewat skema Bosman.`,
      });
      continue;
    }

    if (
      mmdd >= '07-01' &&
      !p.isLoan &&
      !p.bosmanPreContract &&
      p.contractUntil <= currentYear &&
      updatedUserSquad.length + (userSq.length - idx - 1) >= 15
    ) {
      departingIds.add(p.id);
      squadChanged = true;
      addedTransferPool.push({
        ...p,
        clubId: 'free-market',
        freeAgentReason: 'CONTRACT_EXPIRED',
        freeAgentReasonLabel: FREE_AGENT_REASONS.CONTRACT_EXPIRED.label,
      });
      nextHistory.unshift({
        id: `th-exp-${p.id}-${dateISO}`,
        dateISO,
        direction: 'OUT',
        playerName: p.name,
        counterpartyClub: 'Free Agent',
        feeEurM: 0,
        reason: 'Kontrak Berakhir (1 Juli)',
      });
      contractNews.push({
        id: `np-cexp-${p.id}-${dateISO}`,
        dateISO,
        category: 'TRANSFER',
        sourceLabel: 'The Newspaper | Kontrak Habis',
        playerTag: p.name,
        title: `Kontrak Berakhir: ${p.name} Resmi Berstatus Free Agent`,
        body: `Tidak mencapai kesepakatan perpanjangan hingga 1 Juli, ${p.name} resmi dilepas sebagai pemain bebas transfer.`,
      });
      continue;
    }

    updatedUserSquad.push(p);
  }

  if (squadChanged) {
    nextSquads[working.userClubId] = updatedUserSquad;
    let nextStarters = working.starterIds.filter((id) => !departingIds.has(id));
    let nextBench = working.benchIds.filter((id) => !departingIds.has(id));
    for (const p of updatedUserSquad) {
      if (nextStarters.length < 11 && !nextStarters.includes(p.id)) nextStarters.push(p.id);
      else if (nextBench.length < 7 && !nextStarters.includes(p.id) && !nextBench.includes(p.id)) {
        nextBench.push(p.id);
      }
    }
    working.squads = nextSquads;
    working.starterIds = nextStarters;
    working.benchIds = nextBench;
    if (addedTransferPool.length > 0) {
      working.transferPool = [...addedTransferPool, ...working.transferPool];
    }
    working.transferHistory = nextHistory.slice(0, 30);
  }

  if (contractNews.length > 0) {
    working.news = [...contractNews, ...working.news].slice(0, 30);
  }

  return working;
}

export const MANAGER_RESIGNATION_REASONS: string[] = [
  'Mencari tantangan baru di liga dan klub yang berbeda.',
  'Perbedaan visi jangka panjang dengan jajaran direksi klub.',
  'Merasa siklus kepelatihan sudah selesai dan butuh penyegaran tim.',
  'Tekanan jadwal padat serta ekspektasi publik menuntut istirahat atau pindah proyek.',
  'Ingin mempersiapkan proyek klub baru secara penuh mulai 1 Juni.',
];

export function generateManagerJobOffers(
  career: CareerState,
  excludeClubId?: string
): ManagerJobOffer[] {
  const candidates: {
    club: ClubProfile;
    leagueKey: string;
    leagueName: string;
    divIndex: number;
    divName: string;
  }[] = [];

  for (const [lKey, league] of Object.entries(career.leagues)) {
    league.divisions.forEach((div, dIdx) => {
      div.clubs.forEach((c) => {
        if (c.id !== excludeClubId) {
          candidates.push({
            club: c,
            leagueKey: lKey,
            leagueName: league.name,
            divIndex: dIdx,
            divName: div.name,
          });
        }
      });
    });
  }

  if (candidates.length === 0) return [];
  const rep = career.manager.reputation || 70;
  const sorted = [...candidates].sort((a, b) => {
    const diffA = Math.abs(a.club.baseOvr - rep);
    const diffB = Math.abs(b.club.baseOvr - rep);
    return diffA - diffB;
  });

  const picked: typeof candidates = [];
  const step = Math.max(1, Math.floor(sorted.length / 6));
  for (let i = 0; i < sorted.length && picked.length < 4; i += step) {
    const entry = sorted[i];
    if (!picked.some((p) => p.club.id === entry.club.id)) {
      picked.push(entry);
    }
  }
  for (const entry of sorted) {
    if (picked.length >= 3) break;
    if (!picked.some((p) => p.club.id === entry.club.id)) {
      picked.push(entry);
    }
  }

  return picked.map((item, idx) => {
    const baseSalary = Math.max(12, Math.round((item.club.baseOvr * 0.65) + idx * 4));
    const targetDesc =
      item.club.divIndex > 0
        ? 'Finish Papan Atas / Promosi Divisi'
        : item.club.baseOvr >= 80
        ? 'Juara / Lolos Kompetisi Kontinental'
        : 'Finish Paruh Atas Klasemen';
    return {
      id: `mjob-${item.club.id}-${Date.now()}-${idx}`,
      clubId: item.club.id,
      clubName: item.club.name,
      leagueKey: item.leagueKey,
      leagueName: item.leagueName,
      divIndex: item.divIndex,
      divName: item.divName,
      clubOvr: item.club.baseOvr,
      reputation: item.club.reputation,
      transferBudgetEurM: item.club.transferBudgetEurM,
      weeklySalaryEurK: baseSalary,
      minTargetDesc: targetDesc,
      createdDateISO: career.currentDateISO,
      status: 'OFFERED',
    };
  });
}

export function applyManagerClubSwitch(
  career: CareerState,
  target: {
    clubId: string;
    clubName: string;
    leagueKey: string;
    divIndex: number;
    weeklySalaryEurK: number;
    reason: string;
  }
): CareerState {
  const league = career.leagues[target.leagueKey];
  const div = league?.divisions[target.divIndex];
  const club = div?.clubs.find((c) => c.id === target.clubId);
  if (!league || !div || !club) return career;

  const newSquad = career.squads[club.id] || [];
  const { starterIds, benchIds } = pickBestLineupForFormation(
    newSquad,
    career.formation,
    career.customFormationSlots
  );
  const duties = deriveInitialDuties(newSquad, starterIds);
  const usedNames = collectUsedPlayerNames(career);
  const academyPlayers = generateAcademyPlayersForClub(
    club,
    league.country,
    career.seasonStartYear,
    8,
    usedNames,
    'aug'
  );
  const eligibleSponsors = getEligibleSponsorsForClub(club, career.seasonStartYear);

  const baseSwitched: CareerState = {
    ...career,
    userLeagueKey: target.leagueKey,
    userDivIndex: target.divIndex,
    userClubId: club.id,
    starterIds,
    benchIds,
    duties,
    boardConfidence: 72,
    boardTargets: generateBoardTargets(club, div),
    academyPlayers,
    availableSponsors: eligibleSponsors,
    activeSponsor: null,
    activeSponsors: [],
    careerStatus: 'ACTIVE',
    resignation: undefined,
    pendingClubSwitch: undefined,
    managerJobOffers: [],
    activeMatchId: null,
    news: [
      {
        id: `np-m-switch-${club.id}-${career.currentDateISO}`,
        dateISO: career.currentDateISO,
        category: 'KLUB',
        sourceLabel: 'The Newspaper | Breaking',
        clubTag: club.name,
        title: `Resmi: ${career.manager.name} Menjadi Manager Baru ${club.name}!`,
        body: `Setelah menandatangani kontrak (€${target.weeklySalaryEurK}K/mgg), ${career.manager.name} resmi memimpin proyek baru bersama ${club.name}.`,
      },
      ...career.news.slice(0, 29),
    ],
  };

  const builtStaff = buildInitialClubStaffAndMarket(baseSwitched);
  baseSwitched.coachingStaff = builtStaff.coachingStaff;
  baseSwitched.staffMarket = builtStaff.staffMarket;
  baseSwitched.staffWageCapEurK = builtStaff.staffWageCapEurK;
  baseSwitched.staffWeeklyWageEurK = getStaffSalarySummary(baseSwitched).totalWeeklyEurK;
  baseSwitched.ffpStatus = computeFfpStatus(baseSwitched);
  return baseSwitched;
}

export function submitManagerResignation(
  career: CareerState,
  reason: string
): { career: CareerState; ok: boolean; message: string } {
  if (career.careerStatus === 'UNEMPLOYED') {
    return { career, ok: false, message: 'Anda sedang berstatus tanpa klub.' };
  }
  const offers =
    career.managerJobOffers && career.managerJobOffers.length >= 3
      ? career.managerJobOffers
      : generateManagerJobOffers(career, career.userClubId);

  const { club } = resolveUserClubContext(career);
  if (!club) return { career, ok: false, message: 'Data klub tidak ditemukan.' };
  const switchYear = career.seasonStartYear + 1;

  return {
    career: {
      ...career,
      careerStatus: 'RESIGNED_FINISH_SEASON',
      resignation: { reason, dateISO: career.currentDateISO },
      managerJobOffers: offers,
      news: [
        {
          id: `np-resign-${career.currentDateISO}`,
          dateISO: career.currentDateISO,
          category: 'KLUB',
          sourceLabel: 'The Newspaper | Breaking',
          clubTag: club.name,
          title: `Pengunduran Diri: ${career.manager.name} Pamit dari ${club.name} Akhir Musim`,
          body: `Alasan: "${reason}" Manager wajib menuntaskan sisa laga musim ini dan dapat menegosiasikan kontrak klub baru untuk mulai melatih per 1 Juni ${switchYear}.`,
        },
        ...career.news.slice(0, 29),
      ],
    },
    ok: true,
    message: `Pengunduran diri diterima. Tuntaskan sisa musim ini; Anda sudah bisa bernegosiasi dengan klub peminat untuk bergabung per 1 Juni ${switchYear}.`,
  };
}

export function negotiateAndAcceptManagerJobOffer(
  career: CareerState,
  offerId: string,
  requestedWeeklySalaryEurK: number
): { career: CareerState; ok: boolean; message: string } {
  const offers = career.managerJobOffers || [];
  const offer = offers.find((o) => o.id === offerId);
  if (!offer) {
    return { career, ok: false, message: 'Tawaran klub tidak ditemukan.' };
  }

  const safeRequestedWage = Number.isFinite(requestedWeeklySalaryEurK)
    ? requestedWeeklySalaryEurK
    : offer.weeklySalaryEurK;
  const maxAcceptable = Math.round(offer.weeklySalaryEurK * 1.25);
  if (safeRequestedWage > maxAcceptable) {
    return {
      career,
      ok: false,
      message: `${offer.clubName} menolak permintaan gaji €${safeRequestedWage}K/mgg (batas maksimal direksi €${maxAcceptable}K/mgg). Turunkan permintaan Anda.`,
    };
  }

  const agreedWage = Math.max(8, Math.round(safeRequestedWage));
  const nextYear = career.seasonStartYear + 1;
  const june1DateISO = `${nextYear}-06-01`;

  // If currently unemployed, take over immediately!
  if (career.careerStatus === 'UNEMPLOYED' || career.currentDateISO >= june1DateISO) {
    const switched = applyManagerClubSwitch(career, {
      clubId: offer.clubId,
      clubName: offer.clubName,
      leagueKey: offer.leagueKey,
      divIndex: offer.divIndex,
      weeklySalaryEurK: agreedWage,
      reason: career.resignation?.reason || 'Penunjukan Manager Baru',
    });
    return {
      career: switched,
      ok: true,
      message: `Kesepakatan tercapai! Anda resmi mulai melatih ${offer.clubName} dengan gaji €${agreedWage}K/mgg.`,
    };
  }

  // Resigned manager finishes season and joins on 1 Juni
  const pendingSwitch = {
    clubId: offer.clubId,
    clubName: offer.clubName,
    leagueKey: offer.leagueKey,
    divIndex: offer.divIndex,
    effectiveDateISO: june1DateISO,
    weeklySalaryEurK: agreedWage,
    reason: career.resignation?.reason || 'Kepindahan 1 Juni',
  };

  return {
    career: {
      ...career,
      pendingClubSwitch: pendingSwitch,
      managerJobOffers: offers.map((o) =>
        o.id === offerId ? { ...o, weeklySalaryEurK: agreedWage, status: 'ACCEPTED' } : o
      ),
      news: [
        {
          id: `np-mdeal-${offer.clubId}-${career.currentDateISO}`,
          dateISO: career.currentDateISO,
          category: 'KLUB',
          sourceLabel: 'The Newspaper | Eksklusif',
          clubTag: offer.clubName,
          title: `Kontrak Disepakati: ${career.manager.name} Latih ${offer.clubName} Mulai 1 Juni!`,
          body: `Negosiasi rampung (€${agreedWage}K/mgg). ${career.manager.name} akan menuntaskan musim bersama klub sekarang sebelum resmi bergabung ke ${offer.clubName} pada ${june1DateISO}.`,
        },
        ...career.news.slice(0, 29),
      ],
    },
    ok: true,
    message: `Negosiasi sukses! Anda resmi sepakat melatih ${offer.clubName} mulai 1 Juni ${nextYear} (€${agreedWage}K/mgg).`,
  };
}

export function executePendingManagerSwitch(career: CareerState): CareerState {
  if (!career.pendingClubSwitch) return career;
  if (career.currentDateISO < career.pendingClubSwitch.effectiveDateISO) return career;
  return applyManagerClubSwitch(career, career.pendingClubSwitch);
}

export function evaluateManagerSacking(
  career: CareerState,
  isEndOfSeason = false
): CareerState {
  if (
    career.careerStatus === 'UNEMPLOYED' ||
    career.careerStatus === 'RESIGNED_FINISH_SEASON'
  ) {
    return career;
  }

  const div = career.leagues[career.userLeagueKey]?.divisions[career.userDivIndex];
  const club = div?.clubs.find((c) => c.id === career.userClubId);
  const row = div?.standings.find((r) => r.clubId === career.userClubId);
  if (!div || !club) return career;

  const played = row?.played || 0;
  const leagueTargetWaspada = career.boardTargets.some(
    (t) => t.id === 'target-league-pos' && t.status === 'WASPADA'
  );

  const shouldSackMidSeason = !isEndOfSeason && played >= 8 && career.boardConfidence <= 28;
  const shouldSackEndSeason =
    isEndOfSeason && ((leagueTargetWaspada && career.boardConfidence <= 40) || career.boardConfidence <= 30);

  if (!shouldSackMidSeason && !shouldSackEndSeason) return career;

  const sackReason = isEndOfSeason
    ? 'Target akhir musim gagal dicapai sehingga direksi memutus kontrak kerja.'
    : 'Kepercayaan direksi merosot tajam akibat hasil pertandingan yang tidak memuaskan.';

  const offers = generateManagerJobOffers(career, club.id);
  return {
    ...career,
    careerStatus: 'UNEMPLOYED',
    activeMatchId: null,
    managerJobOffers: offers,
    sackedHistory: [
      { clubName: club.name, dateISO: career.currentDateISO, reason: sackReason },
      ...(career.sackedHistory || []),
    ].slice(0, 15),
    news: [
      {
        id: `np-sack-${club.id}-${career.currentDateISO}`,
        dateISO: career.currentDateISO,
        category: 'KLUB',
        sourceLabel: 'The Newspaper | Breaking',
        clubTag: club.name,
        title: `RESMI DIPECAT: ${club.name} Akhiri Kerja Sama dengan ${career.manager.name}`,
        body: `${sackReason} Sebanyak ${offers.length} klub lain telah mengirimkan tawaran resmi untuk meminang ${career.manager.name}.`,
      },
      ...career.news.slice(0, 29),
    ],
  };
}

/**
 * Advances the calendar by 1 day, executes pending transfer arrivals,
 * updates training/fitness & academy prospects, deducts weekly wages/maintenance,
 * simulates scheduled AI fixtures, and checks if user has a match today.
 */
export interface UserCupMatchResult {
  compKey: CompetitionKey;
  compName: string;
  roundName: string;
  dateISO: string;
  home: string;
  away: string;
  homeGoals: number;
  awayGoals: number;
  score: string;
  events: MatchEvent[];
}

export function advanceCalendarDay(career: CareerState): {
  career: CareerState;
  userMatchToday: MatchFixture | null;
  userCupResults?: UserCupMatchResult[];
} {
  if (career.careerStatus !== 'UNEMPLOYED') {
    const pendingToday = getNextUserFixture(career);
    if (pendingToday && pendingToday.dateISO <= career.currentDateISO) {
      return {
        career: { ...career, activeMatchId: pendingToday.id },
        userMatchToday: pendingToday,
      };
    }
  }

  const nextDateISO = addDaysISO(career.currentDateISO, 1);
  let nextCareer: CareerState = {
    ...career,
    currentDateISO: nextDateISO,
  };

  nextCareer = processPendingTransfersOnDate(nextCareer);
  nextCareer = processTransferBidsAndContractsOnDate(nextCareer);
  nextCareer = processFacilityConstructionsOnDate(nextCareer);
  nextCareer = executePendingManagerSwitch(nextCareer);
  nextCareer = advanceStaffSystemsOnDate(nextCareer);

  const staffBonuses = computeStaffTrainingBonuses(nextCareer);
  const { club, squad: userSquad } = resolveUserClubContext(nextCareer);
  const dayNum = Number(nextDateISO.slice(-2));
  if (!club) {
    return { career: nextCareer, userMatchToday: null };
  }
  const gymRecoveryBonus = (club.facilities.gymLevel ?? 2) + staffBonuses.fitnessRecoveryBonus;
  const userLeagueData = nextCareer.leagues[nextCareer.userLeagueKey];
  const leaguePrestige = userLeagueData ? Math.min(1.25, Math.max(0.7, (userLeagueData.broadcastCoeff || 1.0) * 0.72)) : 1.0;
  const currentYear = Number(nextDateISO.slice(0, 4));
  const shouldUpdateMarketValue = isBiMonthlyMarketUpdateDate(nextDateISO);

  nextCareer.squads = {
    ...nextCareer.squads,
    [nextCareer.userClubId]: userSquad.map((p) => {
      const recovered = Math.min(100, p.fitness + 6 + gymRecoveryBonus);
      // Daily EXP delta driven strictly by age bracket, anomaly wonderkid status, minutes, and injury
      const { player: expUpdated } = applyDailyExpForPlayer({ ...p, fitness: recovered });
      if (shouldUpdateMarketValue) {
        const hypeMult = Math.max(0.85, Math.min(1.4, nextCareer.mediaHypeMap?.[p.name]?.multiplier ?? 1.0));
        const mv = computeRationalMarketValue(expUpdated, {
          clubReputation: club.reputation,
          leaguePrestige,
          currentYear,
          mediaHypeMultiplier: hypeMult,
        });
        return {
          ...expUpdated,
          marketValueEurM: mv.valueEurM,
          commercialValueEurM: mv.commercialValueEurM,
          lastMarketValueUpdateISO: nextDateISO,
          marketValueHistory: appendMarketValueSnapshot(
            expUpdated.marketValueHistory,
            nextDateISO,
            mv.valueEurM,
            expUpdated.ovr
          ),
        };
      }
      return expUpdated;
    }),
  };

  // Bi-monthly rational market value refresh for AI clubs too (lightweight snapshot)
  if (shouldUpdateMarketValue) {
    const updatedSquads = { ...nextCareer.squads };
    for (const [lKey, lData] of Object.entries(nextCareer.leagues)) {
      const lPrestige = Math.min(1.25, Math.max(0.7, (lData.broadcastCoeff || 1.0) * 0.72));
      for (const div of lData.divisions) {
        for (const c of div.clubs) {
          if (c.id === nextCareer.userClubId) continue;
          const sq = updatedSquads[c.id];
          if (!sq) continue;
          updatedSquads[c.id] = sq.map((p) => {
            const mv = computeRationalMarketValue(p, {
              clubReputation: c.reputation,
              leaguePrestige: lPrestige,
              currentYear,
            });
            return {
              ...p,
              marketValueEurM: mv.valueEurM,
              commercialValueEurM: mv.commercialValueEurM,
              lastMarketValueUpdateISO: nextDateISO,
              marketValueHistory: appendMarketValueSnapshot(
                p.marketValueHistory,
                nextDateISO,
                mv.valueEurM,
                p.ovr
              ),
            };
          });
        }
      }
      void lKey;
    }
    nextCareer.squads = updatedSquads;
  }

  // Trigger scheduled individual award ceremonies & H-15 cup draws
  nextCareer = applyScheduledCeremoniesForDate(nextCareer, nextDateISO, career.currentDateISO);

  // Weekly academy growth + weekly wage/staff/maintenance payment every 7 days
  if (dayNum % 7 === 1) {
    const youthBonus =
      (club.facilities.youthLevel || 2) >= 3 || staffBonuses.youthBoostPct >= 15 ? 1 : 0;
    if (nextCareer.academyPlayers && nextCareer.academyPlayers.length > 0) {
      nextCareer.academyPlayers = nextCareer.academyPlayers.map((ap, i) => {
        const grows = ap.ovr < ap.potential && (i + dayNum) % 3 === 0;
        const nextOvr = grows ? Math.min(ap.potential, ap.ovr + 1 + (youthBonus && i % 2 === 0 ? 1 : 0)) : ap.ovr;
        return {
          ...ap,
          ovr: nextOvr,
          marketValueEurM: computeMarketValueFromOvr(nextOvr, ap.age, ap.potential, 0, 0, club.reputation),
        };
      });
    }

    const totalWeeklyPlayerWageEurM = userSquad.reduce((s, p) => s + p.wageEurK, 0) / 1000;
    const staffSummary = getStaffSalarySummary(nextCareer);
    const weeklyStaffEurK = staffSummary.totalWeeklyEurK || nextCareer.staffWeeklyWageEurK || 25;
    nextCareer.staffWeeklyWageEurK = weeklyStaffEurK;
    const weeklyStaffEurM = weeklyStaffEurK / 1000;
    const facilityLevelSum =
      club.facilities.stadiumLevel +
      club.facilities.trainingLevel +
      club.facilities.youthLevel +
      (club.facilities.gymLevel ?? 2) +
      (club.facilities.physioLevel ?? 2) +
      (club.facilities.pitchLevel ?? 2);
    const hasServiceSponsor = getActiveSponsorsList(nextCareer).some(
      (s) => s.offer.contributionType === 'SERVICE'
    );
    const weeklyMaintEurM = facilityLevelSum * (hasServiceSponsor ? 0.009 : 0.012);
    const totalWeeklyOutEurM =
      Math.round((totalWeeklyPlayerWageEurM + weeklyStaffEurM + weeklyMaintEurM) * 100) / 100;

    const currentCash = getClubCashReserve(club);
    const cashPay = Math.min(currentCash, totalWeeklyOutEurM);
    const transferPay = Math.round((totalWeeklyOutEurM - cashPay) * 100) / 100;

    const updatedClub = {
      ...club,
      cashReserveEurM: Math.max(0, Math.round((currentCash - cashPay) * 100) / 100),
      transferBudgetEurM: Math.max(
        0,
        Math.round((club.transferBudgetEurM - transferPay) * 100) / 100
      ),
    };
    const nextDivs = nextCareer.leagues[nextCareer.userLeagueKey].divisions.map((d, dIdx) =>
      dIdx === nextCareer.userDivIndex
        ? {
            ...d,
            clubs: d.clubs.map((c) => (c.id === updatedClub.id ? updatedClub : c)),
          }
        : d
    );
    nextCareer.leagues = {
      ...nextCareer.leagues,
      [nextCareer.userLeagueKey]: {
        ...nextCareer.leagues[nextCareer.userLeagueKey],
        divisions: nextDivs,
      },
    };
    nextCareer.finances = [
      {
        id: `wk-out-${nextDateISO}`,
        dateISO: nextDateISO,
        label: `Gaji Skuad, Staf Pelatih & Perawatan Stadion`,
        amountEurM: -totalWeeklyOutEurM,
        category: 'GAJI',
      },
      ...nextCareer.finances.slice(0, 239),
    ];
  }

  // Trigger periodic retirement check around mid/late season
  if (dayNum === 15) {
    nextCareer = checkRetirementTrigger(nextCareer);
  }

  const mmdd = nextDateISO.slice(5);
  if (mmdd === '03-01') {
    nextCareer.news = [
      {
        id: `win-close-win-${nextDateISO}`,
        dateISO: nextDateISO,
        title: 'Bursa Transfer Musim Dingin Ditutup',
        body: 'Registrasi skuad dikunci hingga Bursa Musim Panas 1 Juli.',
        category: 'TRANSFER',
        sourceLabel: 'The Newspaper | Bursa',
      },
      ...nextCareer.news.slice(0, 29),
    ];
  } else if (mmdd === '09-01') {
    nextCareer.news = [
      {
        id: `win-close-sum-${nextDateISO}`,
        dateISO: nextDateISO,
        title: 'Bursa Transfer Musim Panas Ditutup',
        body: 'Registrasi skuad dikunci hingga Bursa Musim Dingin 1 Januari. Negosiasi pra-kontrak tetap bisa dilakukan kapan saja.',
        category: 'TRANSFER',
        sourceLabel: 'The Newspaper | Bursa',
      },
      ...nextCareer.news.slice(0, 29),
    ];
  } else if (mmdd === '01-01') {
    // Mid-season Youth Academy intake with strict global name deduplication
    const janUsed = collectUsedPlayerNames(nextCareer);
    const janBatch = generateAcademyPlayersForClub(
      club,
      nextCareer.leagues[nextCareer.userLeagueKey].country,
      nextCareer.seasonStartYear,
      3,
      janUsed,
      'jan'
    );
    const existingAcad = nextCareer.academyPlayers || [];
    nextCareer.academyPlayers = [...janBatch, ...existingAcad].slice(0, 10);
    nextCareer.news = [
      {
        id: `acad-jan-${nextDateISO}`,
        dateISO: nextDateISO,
        title: 'Angkatan Akademi Tengah Musim (1 Januari)!',
        body: `${janBatch.length} pemain muda baru berbakat dengan nama & kewarganegaraan bervariasi resmi masuk akademi klub.`,
        category: 'KLUB',
        sourceLabel: 'The Newspaper | Akademi',
      },
      {
        id: `win-jan-${nextDateISO}`,
        dateISO: nextDateISO,
        title: 'Bursa Transfer Musim Dingin Dibuka! (1 Jan – 28 Feb)',
        body: 'Pemain yang telah sepakat bergabung pada jendela musim dingin kini resmi masuk skuad.',
        category: 'TRANSFER',
        sourceLabel: 'The Newspaper | Bursa',
      },
      ...nextCareer.news.slice(0, 28),
    ];
  } else if (mmdd === '07-01') {
    nextCareer.news = [
      {
        id: `win-jul-${nextDateISO}`,
        dateISO: nextDateISO,
        title: 'Bursa Transfer Musim Panas Dibuka! (1 Jul – 31 Agu)',
        body: 'Jendela transfer musim panas resmi dibuka hingga 31 Agustus.',
        category: 'TRANSFER',
        sourceLabel: 'The Newspaper | Bursa',
      },
      ...nextCareer.news.slice(0, 29),
    ];
  } else {
    const pulse = generatePeriodicNewspaperItem(nextCareer, nextDateISO);
    if (pulse) {
      nextCareer.news = [pulse, ...nextCareer.news.slice(0, 29)];
    }
  }

  // Auto-promote academy players aged 22+ to senior squad
  nextCareer = promoteAgedOutAcademyPlayers(nextCareer);

  nextCareer = simulateAllPendingAiMatchesUpTo(nextCareer, nextDateISO);

  // Auto-advance global & continental competitions on scheduled matchdays
  const userCupResults: UserCupMatchResult[] = [];
  const userClubNameNorm = (club?.name || '').trim().toLowerCase();
  const cleanTeamForMatch = (s: string) =>
    s.replace(/^[\u{1F1E0}-\u{1F1FF}\u{1F3F4}\u{E0060}-\u{E007F}\s]+/u, '').trim().toLowerCase();
  for (const cKey of Object.keys(nextCareer.competitions) as CompetitionKey[]) {
    const comp = nextCareer.competitions[cKey];
    if (!comp || comp.champion) continue;
    const sched = comp.scheduledDates || [];
    const stepIdx = comp.history.length;
    let triggerISO: string | undefined;
    if (stepIdx < sched.length) {
      triggerISO = sched[stepIdx];
    } else {
      const koIdx = stepIdx - sched.length;
      const lastSched = sched[sched.length - 1] || `${nextCareer.seasonStartYear}-12-15`;
      const koBase =
        cKey === 'CWC' || cKey === 'WC'
          ? lastSched
          : lastSched > `${nextCareer.seasonStartYear + 1}-02-01`
          ? lastSched
          : `${nextCareer.seasonStartYear + 1}-02-11`;
      const gapDays = cKey === 'CWC' || cKey === 'WC' ? 4 : 18;
      triggerISO = addDaysISO(koBase, (koIdx + 1) * gapDays);
    }
    if (triggerISO && nextDateISO >= triggerISO) {
      const prevHistLen = comp.history.length;
      nextCareer = simulateCompetitionStep(nextCareer, cKey).career;
      const afterComp = nextCareer.competitions[cKey];
      if (afterComp && afterComp.history.length > prevHistLen && userClubNameNorm) {
        const latestRound = afterComp.history[0];
        for (const m of latestRound.matches) {
          const isUserInCupMatch =
            cleanTeamForMatch(m.home) === userClubNameNorm ||
            cleanTeamForMatch(m.away) === userClubNameNorm;
          if (!isUserInCupMatch) continue;
          const parts = m.score.replace(' (Pen.)', '').split(' - ').map(Number);
          const hg = m.homeGoals ?? (Number.isFinite(parts[0]) ? parts[0] : 0);
          const ag = m.awayGoals ?? (Number.isFinite(parts[1]) ? parts[1] : 0);
          userCupResults.push({
            compKey: cKey,
            compName: afterComp.title.replace(/\s+\d{4}(\/\d{4})?$/, ''),
            roundName: latestRound.roundName,
            dateISO: nextDateISO,
            home: m.home,
            away: m.away,
            homeGoals: hg,
            awayGoals: ag,
            score: m.score,
            events: m.events || [],
          });
        }
      }
    }
  }

  const evalRes = evaluateBoardTargets(nextCareer);
  nextCareer.boardTargets = evalRes.targets;
  nextCareer.boardConfidence = evalRes.confidence;
  nextCareer.ffpStatus = computeFfpStatus(nextCareer);
  nextCareer = evaluateManagerSacking(nextCareer, false);

  if (nextCareer.careerStatus === 'UNEMPLOYED') {
    return {
      career: nextCareer,
      userMatchToday: null,
    };
  }

  const userMatch = getNextUserFixture(nextCareer);
  const matchToday = userMatch && userMatch.dateISO === nextDateISO ? userMatch : null;
  if (matchToday) {
    nextCareer.activeMatchId = matchToday.id;
  }

  return {
    career: nextCareer,
    userMatchToday: matchToday,
    userCupResults: userCupResults.length > 0 ? userCupResults : undefined,
  };
}

/**
 * Records user match result, updates standings, player stats + dynamic OVR,
 * matchday ticket revenue, broadcast match income, red card / supporter fines,
 * simulates AI matches, and advances calendar 1 day.
 */
/**
 * Runs scheduled individual award ceremonies (Oct 27 Ballon d'Or, Dec 15 FIFA Best, Jun 30 League Best)
 * and official H-15 cup pot draws for any date reached (so advancing from a matchday can never skip them).
 */
export function applyScheduledCeremoniesForDate(
  career: CareerState,
  targetDateISO: string,
  prevDateISO?: string
): CareerState {
  let nextCareer = career;
  const currentYear = Number(targetDateISO.slice(0, 4));
  const scheduledAward = getAwardEventForDate(targetDateISO);
  if (scheduledAward) {
    const announced = nextCareer.announcedAwards || {
      ballonDorYears: [],
      fifaBestYears: [],
      leagueBestYears: [],
    };
    const alreadyDone =
      (scheduledAward.key === 'BALLON_DOR' && (announced.ballonDorYears || []).includes(currentYear)) ||
      (scheduledAward.key === 'FIFA_BEST' && (announced.fifaBestYears || []).includes(currentYear)) ||
      (scheduledAward.key === 'LEAGUE_BEST' && (announced.leagueBestYears || []).includes(currentYear));
    if (!alreadyDone) {
      const ceremony = runScheduledAwardCeremony(
        { ...nextCareer, currentDateISO: targetDateISO },
        scheduledAward.key
      );
      nextCareer = ceremony.updatedCareer;
    }
  }

  const announcedDraws = new Set(nextCareer.announcedDraws || []);
  let drewSomething = false;
  for (const [cKey, comp] of Object.entries(nextCareer.competitions || {})) {
    if (!comp || !comp.drawDateISO || comp.champion) continue;
    if (!isUserInCompetition(nextCareer, cKey, comp)) continue;
    const drawId = `${cKey}-${comp.cycleYear}`;
    if (announcedDraws.has(drawId)) continue;
    const hitExact = comp.drawDateISO === targetDateISO;
    const hitMissedWindow =
      Boolean(prevDateISO) &&
      comp.drawDateISO < targetDateISO &&
      comp.drawDateISO > prevDateISO!;
    if (hitExact || hitMissedWindow) {
      announcedDraws.add(drawId);
      drewSomething = true;
      const samplePair = comp.activePairs?.[0];
      const preview = samplePair
        ? ` Laga pembuka unggulan: ${samplePair[0]} vs ${samplePair[1]}.`
        : '';
      nextCareer.news = [
        {
          id: `np-draw-${drawId}-${targetDateISO}`,
          dateISO: targetDateISO,
          category: 'BREAKING' as const,
          sourceLabel: 'The Newspaper | Undian Resmi',
          title: `UNDIAN RESMI! Pembagian Pot & Grup ${comp.title} Telah Ditetapkan!`,
          body: `Tepat 15 hari sebelum kick-off (${comp.scheduledDates?.[0] || ''}), hasil pengundian ${comp.title} resmi diumumkan dengan sistem pot acak terbaru.${preview}`,
          likesCount: '198.4K',
          comments: [
            { author: 'Pengamat Turnamen', text: 'Grup musim ini benar-benar segar dan tak terduga!' },
            { author: 'Fans Bola', text: 'Gak sabar lihat big match sejak matchday pertama!' },
          ],
        },
        ...(nextCareer.news || []).slice(0, 35),
      ];
    }
  }
  if (drewSomething) {
    nextCareer = {
      ...nextCareer,
      announcedDraws: Array.from(announcedDraws),
    };
  }
  return nextCareer;
}

export function recordUserMatchResult(
  career: CareerState,
  fixtureId: string,
  homeGoals: number,
  awayGoals: number,
  events: MatchEvent[],
  broadcastStats?: MatchBroadcastStats,
  postMatchLive?: { fitnessById?: Record<string, number>; injuredIds?: string[] }
): CareerState {
  const { league, div, club } = resolveUserClubContext(career);
  if (!league || !div || !club) return career;
  const targetFx = div.fixtures.find((f) => f.id === fixtureId);
  if (!targetFx || targetFx.played) return career;

  const isDomesticCup = targetFx.competitionKey === 'DOMESTIC_CUP';
  const compScope: 'LEAGUE' | 'CUP' = isDomesticCup ? 'CUP' : 'LEAGUE';

  const isUserHome = targetFx.homeClubId === career.userClubId;
  const userGoals = isUserHome ? homeGoals : awayGoals;
  const oppGoals = isUserHome ? awayGoals : homeGoals;
  const won = userGoals > oppGoals;
  const drew = userGoals === oppGoals;

  const homeClub = div.clubs.find((c) => c.id === targetFx.homeClubId) || club;
  const awayClub = div.clubs.find((c) => c.id === targetFx.awayClubId) || club;
  const userStandingRow = div.standings.find((s) => s.clubId === career.userClubId);
  const userStandingIdx = div.standings.findIndex((s) => s.clubId === career.userClubId);
  const leaguePos = userStandingIdx >= 0 ? userStandingIdx + 1 : Math.ceil(div.clubs.length / 2);

  const activeTicketPrices = getClubTicketPrices(club);
  const stadiumProjection = projectMatchAttendanceAndRevenue({
    club,
    prices: activeTicketPrices,
    form: userStandingRow?.form || [],
    leaguePos,
    totalClubs: div.clubs.length,
    opponentRep: (isUserHome ? awayClub : homeClub)?.reputation || 72,
    isDerby: Boolean(targetFx.isDerby),
    isHomeMatch: isUserHome,
    wonMatch: won,
    rng: Math.random,
  });

  const attendance = isUserHome ? stadiumProjection.attendance : 0;
  const ticketIncomeEurM = isUserHome ? stadiumProjection.ticketRevenueEurM : 0;
  const merchLevel = club.facilities.merchandiseLevel ?? 2;
  const merchIncomeEurM = stadiumProjection.merchandiseRevenueEurM;
  const broadcastShareEurM =
    Math.round(((league.broadcastCoeff || 1.2) * (won ? 0.45 : drew ? 0.28 : 0.18)) * 100) / 100;

  const matchRevenueReport: MatchRevenueReport = {
    fixtureId,
    dateISO: targetFx.dateISO,
    competitionName: targetFx.competitionName || div.name,
    opponentName: isUserHome ? targetFx.awayClubName : targetFx.homeClubName,
    isHome: isUserHome,
    scoreLabel: `${homeGoals} - ${awayGoals}`,
    attendance,
    stadiumCapacity: club.facilities.stadiumCapacity,
    fillRatePct: isUserHome ? stadiumProjection.fillRatePct : 0,
    regularSold: stadiumProjection.regularSold,
    vipSold: stadiumProjection.vipSold,
    vvipSold: stadiumProjection.vvipSold,
    ticketPrices: activeTicketPrices,
    ticketRevenueEurM: ticketIncomeEurM,
    merchandiseRevenueEurM: merchIncomeEurM,
    broadcastRevenueEurM: broadcastShareEurM,
  };

  const userSide = isUserHome ? 'home' : 'away';
  const userRedCards = events.filter((e) => e.teamSide === userSide && e.type === 'RED').length;
  const userYellowCards = events.filter((e) => e.teamSide === userSide && e.type === 'YELLOW').length;
  const redCardFineEurM = Math.round(userRedCards * 0.12 * 100) / 100;
  const misconductFineEurM =
    isUserHome && (userRedCards > 0 || userYellowCards >= 3)
      ? Math.round((0.06 + userRedCards * 0.09) * 100) / 100
      : 0;
  const totalFinesEurM = Math.round((redCardFineEurM + misconductFineEurM) * 100) / 100;

  const netMatchCash =
    Math.round((ticketIncomeEurM + merchIncomeEurM + broadcastShareEurM - totalFinesEurM) * 100) /
    100;

  const nextStandings = isDomesticCup
    ? div.standings
    : applyMatchToStandings(
        div.standings,
        targetFx.homeClubId,
        targetFx.awayClubId,
        homeGoals,
        awayGoals
      );
  const nextClubs = div.clubs.map((c) => {
    if (c.id !== club.id) return c;
    const curCash = getClubCashReserve(c);
    const toCash = Math.round(netMatchCash * 0.72 * 100) / 100;
    const toTransfer = Math.round((netMatchCash - toCash) * 100) / 100;
    return {
      ...c,
      cashReserveEurM: Math.max(0, Math.round((curCash + toCash) * 100) / 100),
      transferBudgetEurM: Math.max(0, Math.round((c.transferBudgetEurM + toTransfer) * 100) / 100),
    };
  });
  const nextFixtures = div.fixtures.map((f) =>
    f.id === fixtureId
      ? {
          ...f,
          played: true,
          homeGoals,
          awayGoals,
          events,
          attendance,
          broadcastStats,
          matchRevenueDetails: matchRevenueReport,
        }
      : f
  );

  const homeSquad = career.squads[targetFx.homeClubId] || [];
  const awaySquad = career.squads[targetFx.awayClubId] || [];
  const userPhysioBonus = Math.max(0, (club.facilities.physioLevel ?? 2) - 1);

  const nextSquads = {
    ...career.squads,
    [targetFx.homeClubId]: applyLiveMatchDevelopment(
      homeSquad,
      {
        ...buildMatchStatsInput(
          events,
          'home',
          homeGoals > awayGoals,
          homeGoals === awayGoals,
          awayGoals,
          isUserHome ? career.starterIds : undefined
        ),
        liveFitnessById: isUserHome ? postMatchLive?.fitnessById : undefined,
        liveInjuredIds: isUserHome ? postMatchLive?.injuredIds : undefined,
        competitionScope: compScope,
      },
      isUserHome ? career.trainingFocus : 'Seimbang',
      homeClub.reputation,
      targetFx.dateISO,
      Math.random,
      isUserHome ? userPhysioBonus : 0
    ),
    [targetFx.awayClubId]: applyLiveMatchDevelopment(
      awaySquad,
      {
        ...buildMatchStatsInput(
          events,
          'away',
          awayGoals > homeGoals,
          homeGoals === awayGoals,
          homeGoals,
          !isUserHome ? career.starterIds : undefined
        ),
        liveFitnessById: !isUserHome ? postMatchLive?.fitnessById : undefined,
        liveInjuredIds: !isUserHome ? postMatchLive?.injuredIds : undefined,
        competitionScope: compScope,
      },
      !isUserHome ? career.trainingFocus : 'Seimbang',
      awayClub.reputation,
      targetFx.dateISO,
      Math.random,
      !isUserHome ? userPhysioBonus : 0
    ),
  };

  const newFinanceEntries = [...career.finances];
  if (ticketIncomeEurM > 0) {
    newFinanceEntries.unshift({
      id: `tiket-${fixtureId}`,
      dateISO: targetFx.dateISO,
      label: `Tiket Penonton Kandang vs ${targetFx.awayClubName} (${attendance.toLocaleString('id-ID')} hadir | Reg/VIP/VVIP)`,
      amountEurM: ticketIncomeEurM,
      category: 'TIKET',
    });
  }
  if (merchIncomeEurM > 0) {
    newFinanceEntries.unshift({
      id: `merch-${fixtureId}`,
      dateISO: targetFx.dateISO,
      label: `Penjualan Merchandise Klub (Lv ${merchLevel} | ${isUserHome ? 'Kandang' : 'Tandang'}) vs ${isUserHome ? targetFx.awayClubName : targetFx.homeClubName}`,
      amountEurM: merchIncomeEurM,
      category: 'MERCHANDISE',
    });
  }
  newFinanceEntries.unshift({
    id: `bc-${fixtureId}`,
    dateISO: targetFx.dateISO,
    label: `Hak Siar & Broadcast (${targetFx.competitionName || div.name}) vs ${isUserHome ? targetFx.awayClubName : targetFx.homeClubName}`,
    amountEurM: broadcastShareEurM,
    category: 'BROADCAST',
  });
  if (redCardFineEurM > 0) {
    newFinanceEntries.unshift({
      id: `rc-fine-${fixtureId}`,
      dateISO: targetFx.dateISO,
      label: `Denda Disiplin Kartu Merah (${userRedCards}x)`,
      amountEurM: -redCardFineEurM,
      category: 'DENDA',
    });
  }
  if (misconductFineEurM > 0) {
    newFinanceEntries.unshift({
      id: `fan-fine-${fixtureId}`,
      dateISO: targetFx.dateISO,
      label: `Sanksi Ketertiban Suporter & Flare Tribun`,
      amountEurM: -misconductFineEurM,
      category: 'DENDA',
    });
  }

  let nextCareer: CareerState = {
    ...career,
    activeMatchId: null,
    currentDateISO: addDaysISO(targetFx.dateISO, 1),
    seasonTicketRevenueEurM: Math.round(((career.seasonTicketRevenueEurM || 0) + ticketIncomeEurM) * 100) / 100,
    seasonMerchRevenueEurM: Math.round(((career.seasonMerchRevenueEurM || 0) + merchIncomeEurM) * 100) / 100,
    seasonBroadcastRevenueEurM: Math.round(((career.seasonBroadcastRevenueEurM || 0) + broadcastShareEurM) * 100) / 100,
    seasonRedCardFinesEurM: Math.round(((career.seasonRedCardFinesEurM || 0) + redCardFineEurM) * 100) / 100,
    seasonMisconductFinesEurM: Math.round(((career.seasonMisconductFinesEurM || 0) + misconductFineEurM) * 100) / 100,
    matchFinanceReports: [matchRevenueReport, ...(career.matchFinanceReports || [])].slice(0, 120),
    manager: {
      ...career.manager,
      wins: career.manager.wins + (won ? 1 : 0),
      draws: career.manager.draws + (drew ? 1 : 0),
      losses: career.manager.losses + (!won && !drew ? 1 : 0),
      reputation: Math.min(
        99,
        Math.max(20, career.manager.reputation + (won ? 1 : drew ? 0 : -1))
      ),
    },
    leagues: {
      ...career.leagues,
      [career.userLeagueKey]: {
        ...league,
        divisions: league.divisions.map((d, idx) =>
          idx === career.userDivIndex
            ? { ...d, clubs: nextClubs, standings: nextStandings, fixtures: nextFixtures }
            : d
        ),
      },
    },
    squads: nextSquads,
    finances: newFinanceEntries.slice(0, 240),
    news: [
      ...(targetFx.isDerby && targetFx.rivalryName
        ? [
            createDerbyMatchNewspaperItem(
              targetFx.dateISO,
              targetFx.rivalryName,
              targetFx.homeClubName,
              targetFx.awayClubName,
              homeGoals,
              awayGoals,
              club.name,
              career.manager.name
            ),
          ]
        : []),
      ...(totalFinesEurM > 0
        ? [
            {
              id: `disc-${fixtureId}`,
              dateISO: targetFx.dateISO,
              category: 'DISIPLIN' as const,
              sourceLabel: 'Komisi Disiplin Liga',
              clubTag: club.name,
              involvesUserClub: true,
              title: `Sanksi Disiplin Laga: ${club.name} Didenda €${totalFinesEurM}M`,
              body: `Komisi disiplin menjatuhkan denda akibat kartu merah dan ketidaktertiban tribun saat menghadapi ${isUserHome ? targetFx.awayClubName : targetFx.homeClubName}.`,
            },
          ]
        : []),
      {
        id: `res-${fixtureId}`,
        dateISO: targetFx.dateISO,
        clubTag: club.name,
        involvesUserClub: true,
        title: `${targetFx.homeClubName} ${homeGoals} - ${awayGoals} ${targetFx.awayClubName}`,
        body: won
          ? `Kemenangan penting diraih ${club.name} di ${targetFx.competitionName || div.name}! Tiket, merchandise, & kondisi skuad diperbarui.`
          : drew
          ? `${club.name} berbagi poin dalam laga ketat di ${targetFx.competitionName || div.name}.`
          : `${club.name} harus berbenah setelah hasil kurang maksimal di ${targetFx.competitionName || div.name}.`,
        category: 'LIGA',
      },
      ...career.news.slice(0, 45),
    ],
  };

  nextCareer = applyScheduledCeremoniesForDate(
    nextCareer,
    nextCareer.currentDateISO,
    targetFx.dateISO
  );
  nextCareer = processPendingTransfersOnDate(nextCareer);
  nextCareer = simulateAllPendingAiMatchesUpTo(nextCareer, nextCareer.currentDateISO);
  nextCareer = processAge18DualNationalities(nextCareer);
  const evalRes = evaluateBoardTargets(nextCareer);
  nextCareer.boardTargets = evalRes.targets;
  nextCareer.boardConfidence = evalRes.confidence;
  nextCareer.ffpStatus = computeFfpStatus(nextCareer);

  return nextCareer;
}

function sortCompetitionTable(rows: CompetitionTableRow[]): CompetitionTableRow[] {
  return [...rows].sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.teamName.localeCompare(b.teamName);
  });
}

function simulateKnockoutWithUnderdog(
  homeName: string,
  awayName: string,
  ovrMap: Map<string, number>,
  squadByClubName?: Map<string, { clubName: string; players: Player[] }>,
  playerStatsAcc?: Record<string, CompetitionPlayerStatEntry>
): CompetitionRoundMatch {
  const cleanName = (s: string) => s.replace(/^[\u{1F1E0}-\u{1F1FF}\u{1F3F4}\u{E0060}-\u{E007F}\s]+/u, '').trim();
  const hClean = cleanName(homeName);
  const aClean = cleanName(awayName);
  const hOvr = ovrMap.get(hClean) || ovrMap.get(homeName) || 78;
  const aOvr = ovrMap.get(aClean) || ovrMap.get(awayName) || 78;

  // Underdog dark-horse upset swing: lower OVR teams can pull dramatic upsets (~24% boost)
  const underdogSwing = Math.random() < 0.24 ? (hOvr < aOvr ? 6 : -6) : 0;
  const diff = (hOvr - aOvr + underdogSwing) * 0.045;
  const s1 = Math.max(0, Math.min(5, Math.floor(Math.random() * 3.1 + Math.max(0, diff))));
  const s2 = Math.max(0, Math.min(5, Math.floor(Math.random() * 3.1 + Math.max(0, -diff))));

  const winner =
    s1 > s2
      ? homeName
      : s2 > s1
      ? awayName
      : Math.random() < 0.5 + diff * 0.2
      ? homeName
      : awayName;

  const events: MatchEvent[] = [];
  const ensureStat = (
    p: { id: string; name: string; nationality: string; pos: Player['pos']; ovr: number },
    clubLabel: string
  ): CompetitionPlayerStatEntry | null => {
    if (!playerStatsAcc) return null;
    if (!playerStatsAcc[p.id]) {
      playerStatsAcc[p.id] = {
        playerId: p.id,
        playerName: p.name,
        nationality: p.nationality,
        clubName: clubLabel,
        pos: p.pos,
        ovr: p.ovr,
        goals: 0,
        assists: 0,
        saves: 0,
        cleanSheets: 0,
        apps: 0,
        ratingSum: 0,
      };
    }
    return playerStatsAcc[p.id];
  };

  const getTeamPool = (cleanLabel: string, fallbackPrefix: string) => {
    const found = squadByClubName?.get(cleanLabel.toLowerCase());
    if (found && found.players.length > 0) return found.players;
    // Lightweight deterministic fallback squad for non-league international/WC clubs
    const baseKey = cleanLabel.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) || fallbackPrefix;
    const nat = cleanLabel;
    return [
      { id: `syn-${baseKey}-gk`, name: `${cleanLabel} GK`, nationality: nat, pos: 'GK' as const, ovr: Math.max(68, Math.round(ovrMap.get(cleanLabel) || 76)) },
      { id: `syn-${baseKey}-df`, name: `Bek ${cleanLabel}`, nationality: nat, pos: 'DF' as const, ovr: Math.max(68, Math.round(ovrMap.get(cleanLabel) || 76)) },
      { id: `syn-${baseKey}-mf`, name: `Gelandang ${cleanLabel}`, nationality: nat, pos: 'MF' as const, ovr: Math.max(68, Math.round(ovrMap.get(cleanLabel) || 77)) },
      { id: `syn-${baseKey}-fw`, name: `Striker ${cleanLabel}`, nationality: nat, pos: 'FW' as const, ovr: Math.max(68, Math.round(ovrMap.get(cleanLabel) || 78)) },
    ];
  };

  const hPool = getTeamPool(hClean, 'h');
  const aPool = getTeamPool(aClean, 'a');

  const emitGoalsAndEvents = (
    pool: { id: string; name: string; nationality: string; pos: Player['pos']; ovr: number }[],
    goalsCount: number,
    concededCount: number,
    side: 'home' | 'away',
    clubLabel: string
  ) => {
    const attackers = pool.filter((p) => p.pos === 'FW' || p.pos === 'MF');
    const scorePool = attackers.length > 0 ? attackers : pool;
    const outfield = pool.filter((p) => p.pos !== 'GK');
    const discPool = outfield.length > 0 ? outfield : pool;
    const gk = pool.find((p) => p.pos === 'GK');

    // Track appearances & GK saves / clean sheets
    pool.slice(0, 11).forEach((p) => {
      const st = ensureStat(p, clubLabel);
      if (st) {
        st.apps += 1;
        st.ratingSum += Number((6.4 + Math.random() * 1.4 + (goalsCount > concededCount ? 0.35 : 0)).toFixed(2));
      }
    });
    if (gk) {
      const gkStat = ensureStat(gk, clubLabel);
      const saves = Math.max(0, Math.min(9, 1 + Math.floor(Math.random() * 5) + (concededCount === 0 ? 1 : 0)));
      if (gkStat) {
        gkStat.saves += saves;
        if (concededCount === 0) gkStat.cleanSheets += 1;
      }
      if (saves >= 4) {
        events.push({
          minute: 20 + Math.floor(Math.random() * 65),
          type: 'SAVE',
          teamSide: side,
          playerName: gk.name,
          detail: `Penyelamatan gemilang ${gk.name} (${saves} save)`,
        });
      }
    }

    for (let g = 0; g < goalsCount; g++) {
      const scorer = scorePool[Math.floor(Math.random() * Math.min(6, scorePool.length))];
      const assistPool = pool.filter((p) => p.id !== scorer.id && p.pos !== 'GK');
      const assister = assistPool.length > 0 && Math.random() < 0.72
        ? assistPool[Math.floor(Math.random() * Math.min(7, assistPool.length))]
        : undefined;
      const scStat = ensureStat(scorer, clubLabel);
      if (scStat) scStat.goals += 1;
      if (assister) {
        const asStat = ensureStat(assister, clubLabel);
        if (asStat) asStat.assists += 1;
      }
      events.push({
        minute: 4 + Math.floor(Math.random() * 85),
        type: 'GOAL',
        teamSide: side,
        playerName: scorer.name,
        assistPlayerName: assister?.name,
        detail: assister
          ? `Gol ${scorer.name} (Assist ${assister.name})`
          : `Gol ${scorer.name}`,
      });
    }

    const yellowCount = Math.random() < 0.35 ? 0 : Math.random() < 0.78 ? 1 : 2;
    for (let y = 0; y < yellowCount; y++) {
      const p = discPool[Math.floor(Math.random() * Math.min(10, discPool.length))];
      events.push({
        minute: 12 + Math.floor(Math.random() * 75),
        type: 'YELLOW',
        teamSide: side,
        playerName: p.name,
        detail: `Kartu kuning ${p.name}`,
      });
    }
    if (Math.random() < 0.05) {
      const p = discPool[Math.floor(Math.random() * Math.min(10, discPool.length))];
      events.push({
        minute: 22 + Math.floor(Math.random() * 64),
        type: 'RED',
        teamSide: side,
        playerName: p.name,
        detail: `Kartu merah ${p.name}`,
      });
    }
    if (Math.random() < 0.06) {
      const p = discPool[Math.floor(Math.random() * Math.min(10, discPool.length))];
      events.push({
        minute: 18 + Math.floor(Math.random() * 68),
        type: 'INJURY',
        teamSide: side,
        playerName: p.name,
        detail: `Cedera ringan ${p.name}`,
      });
    }
  };

  emitGoalsAndEvents(hPool, s1, s2, 'home', hClean);
  emitGoalsAndEvents(aPool, s2, s1, 'away', aClean);
  events.sort((a, b) => a.minute - b.minute);

  return {
    home: homeName,
    away: awayName,
    score: `${s1} - ${s2}${s1 === s2 ? ' (Pen.)' : ''}`,
    winner,
    homeGoals: s1,
    awayGoals: s2,
    events,
  };
}

/**
 * Full modern competition simulation from Matchday 1 / Group Stage / League Phase
 * all the way to Play-off / R32 / R16 / QF / SF / Final, with underdog upsets and real prize money.
 */
export function simulateCompetitionStep(
  career: CareerState,
  compKey: CompetitionKey
): { career: CareerState; message: string } {
  const comp = career.competitions[compKey];
  if (!comp || comp.champion) {
    return { career, message: 'Kompetisi ini sudah memiliki juara.' };
  }

  const ovrMap = new Map<string, number>();
  const squadByClubName = new Map<string, { clubName: string; players: Player[] }>();
  Object.values(career.leagues).forEach((l) =>
    l.divisions.forEach((d) =>
      d.clubs.forEach((c) => {
        ovrMap.set(c.name, c.baseOvr);
        const sq = career.squads[c.id];
        if (sq && sq.length > 0) {
          squadByClubName.set(c.name.toLowerCase(), { clubName: c.name, players: sq });
        }
      })
    )
  );
  career.fifaRankings.forEach((r) => ovrMap.set(r.name, r.ovr));
  const playerStatsAcc: Record<string, CompetitionPlayerStatEntry> = { ...(comp.playerStats || {}) };

  const { club: userClub } = resolveUserClubContext(career);
  const userClubName = userClub?.name || '';

  let nextComp: CompetitionBracket = { ...comp, playerStats: playerStatsAcc };
  let prizeBonusEurM = 0;
  let logMessage = '';

  const phase = comp.phase || 'R16';

  if (phase === 'LEAGUE_PHASE' && comp.table && comp.table.length > 0) {
    const md = (comp.leaguePhaseMatchday || 0) + 1;
    const totalMd = comp.totalLeaguePhaseMatchdays || 8;
    const tableCopy = comp.table.map((r) => ({ ...r }));
    // Swiss-style rotated pairings each matchday
    const rotated = [...tableCopy];
    const shift = (md * 3) % rotated.length;
    const ordered = [...rotated.slice(shift), ...rotated.slice(0, shift)];
    const roundMatches: CompetitionRoundMatch[] = [];

    for (let i = 0; i + 1 < ordered.length; i += 2) {
      const tA = ordered[i];
      const tB = ordered[i + 1];
      const res = simulateKnockoutWithUnderdog(tA.teamName, tB.teamName, ovrMap, squadByClubName, playerStatsAcc);
      const [g1, g2] = res.score.split(' ')[0] ? res.score.replace(' (Pen.)', '').split(' - ').map(Number) : [1, 1];
      roundMatches.push(res);

      const rowA = tableCopy.find((r) => r.teamName === tA.teamName);
      const rowB = tableCopy.find((r) => r.teamName === tB.teamName);
      if (!rowA || !rowB) continue;
      rowA.played += 1;
      rowB.played += 1;
      rowA.gf += g1;
      rowA.ga += g2;
      rowB.gf += g2;
      rowB.ga += g1;
      if (g1 > g2) {
        rowA.won += 1;
        rowA.pts += 3;
        rowB.lost += 1;
      } else if (g2 > g1) {
        rowB.won += 1;
        rowB.pts += 3;
        rowA.lost += 1;
      } else {
        rowA.drawn += 1;
        rowB.drawn += 1;
        rowA.pts += 1;
        rowB.pts += 1;
      }

      if (userClubName && (tA.teamName === userClubName || tB.teamName === userClubName)) {
        const userWon =
          (tA.teamName === userClubName && g1 > g2) ||
          (tB.teamName === userClubName && g2 > g1);
        const userDrew = g1 === g2;
        const winVal = compKey === 'UCL' ? 2.1 : compKey === 'UEL' ? 0.45 : 0.4;
        prizeBonusEurM += userWon ? winVal : userDrew ? winVal * 0.35 : 0;
      }
    }

    const sortedTable = sortCompetitionTable(tableCopy);
    if (md >= totalMd) {
      // Transition: Ranks 9-24 enter PLAYOFF, Top 8 wait in R16
      const playoffTeams = sortedTable.slice(8, 24);
      const playoffPairs: [string, string][] = [];
      for (let i = 0; i < 8; i++) {
        if (playoffTeams[i] && playoffTeams[15 - i]) {
          playoffPairs.push([playoffTeams[i].teamName, playoffTeams[15 - i].teamName]);
        }
      }
      nextComp = {
        ...nextComp,
        phase: 'PLAYOFF',
        leaguePhaseMatchday: md,
        table: sortedTable,
        activePairs: playoffPairs,
        history: [{ roundName: `Matchday ${md} (Akhir League Phase)`, matches: roundMatches }, ...comp.history],
      };
      logMessage = `League Phase ${compKey} tuntas! Peringkat 9–24 bertarung di Play-off Knockout.`;
    } else {
      const nextPairs: [string, string][] = [];
      const nextShift = ((md + 1) * 3) % sortedTable.length;
      const nextOrdered = [...sortedTable.slice(nextShift), ...sortedTable.slice(0, nextShift)];
      for (let i = 0; i + 1 < nextOrdered.length; i += 2) {
        nextPairs.push([nextOrdered[i].teamName, nextOrdered[i + 1].teamName]);
      }
      nextComp = {
        ...nextComp,
        leaguePhaseMatchday: md,
        table: sortedTable,
        activePairs: nextPairs,
        history: [{ roundName: `Matchday ${md}`, matches: roundMatches }, ...comp.history],
      };
      logMessage = `Matchday ${md}/${totalMd} ${compKey} selesai disimulasikan.`;
    }
  } else if (phase === 'GROUP_STAGE' && comp.table && comp.table.length > 0) {
    const md = (comp.leaguePhaseMatchday || 0) + 1;
    const totalMd = comp.totalLeaguePhaseMatchdays || 3;
    const tableCopy = comp.table.map((r) => ({ ...r }));
    const groupNames = Array.from(new Set(tableCopy.map((r) => r.groupName || 'Grup A')));
    const roundMatches: CompetitionRoundMatch[] = [];

    for (const gName of groupNames) {
      const members = tableCopy.filter((r) => (r.groupName || 'Grup A') === gName);
      for (let i = 0; i < members.length; i += 2) {
        const partnerIdx = (i + md) % members.length;
        const mA = members[i];
        const mB = members[partnerIdx === i ? (i + 1) % members.length : partnerIdx];
        if (!mA || !mB || mA.teamName === mB.teamName) continue;
        const res = simulateKnockoutWithUnderdog(mA.teamName, mB.teamName, ovrMap, squadByClubName, playerStatsAcc);
        const [g1, g2] = res.score.replace(' (Pen.)', '').split(' - ').map(Number);
        roundMatches.push(res);

        mA.played += 1;
        mB.played += 1;
        mA.gf += g1;
        mA.ga += g2;
        mB.gf += g2;
        mB.ga += g1;
        if (g1 > g2) {
          mA.won += 1;
          mA.pts += 3;
          mB.lost += 1;
        } else if (g2 > g1) {
          mB.won += 1;
          mB.pts += 3;
          mA.lost += 1;
        } else {
          mA.drawn += 1;
          mB.drawn += 1;
          mA.pts += 1;
          mB.pts += 1;
        }

        if (userClubName && (mA.teamName === userClubName || mB.teamName === userClubName)) {
          const userWon =
            (mA.teamName === userClubName && g1 > g2) ||
            (mB.teamName === userClubName && g2 > g1);
          prizeBonusEurM += userWon ? 0.65 : g1 === g2 ? 0.25 : 0;
        }
      }
    }

    const sortedByGroup: CompetitionTableRow[] = [];
    const topQualifiers: CompetitionTableRow[] = [];
    const thirdPlacers: CompetitionTableRow[] = [];
    for (const gName of groupNames) {
      const gSorted = sortCompetitionTable(tableCopy.filter((r) => (r.groupName || 'Grup A') === gName));
      sortedByGroup.push(...gSorted);
      if (gSorted[0]) topQualifiers.push(gSorted[0]);
      if (gSorted[1]) topQualifiers.push(gSorted[1]);
      if (gSorted[2]) thirdPlacers.push(gSorted[2]);
    }

    if (md >= totalMd) {
      let koPool: CompetitionTableRow[] = [];
      let nextKoPhase: CompetitionBracket['phase'] = 'R16';
      if (compKey === 'WC') {
        const best8Thirds = sortCompetitionTable(thirdPlacers).slice(0, 8);
        koPool = [...topQualifiers, ...best8Thirds].slice(0, 32);
        nextKoPhase = 'R32';
      } else {
        koPool = topQualifiers.slice(0, 16);
        nextKoPhase = koPool.length >= 16 ? 'R16' : 'QF';
      }
      const koPairs: [string, string][] = [];
      for (let i = 0; i < koPool.length; i += 2) {
        if (koPool[i] && koPool[i + 1]) koPairs.push([koPool[i].teamName, koPool[i + 1].teamName]);
      }
      nextComp = {
        ...nextComp,
        phase: nextKoPhase,
        leaguePhaseMatchday: md,
        table: sortedByGroup,
        activePairs: koPairs,
        history: [{ roundName: `Matchday ${md} (Akhir Fase Grup)`, matches: roundMatches }, ...comp.history],
      };
      logMessage =
        compKey === 'WC'
          ? 'Fase Grup Piala Dunia selesai! 32 Negara lolos ke Babak 32 Besar.'
          : `Fase Grup ${compKey} selesai! Melaju ke babak gugur.`;
    } else {
      nextComp = {
        ...nextComp,
        leaguePhaseMatchday: md,
        table: sortedByGroup,
        history: [{ roundName: `Fase Grup MD ${md}`, matches: roundMatches }, ...comp.history],
      };
      logMessage = `Fase Grup MD ${md}/${totalMd} ${compKey} selesai.`;
    }
  } else {
    // Knockout phases: PLAYOFF -> R32 -> R16 -> QF -> SF -> FINAL
    if (comp.activePairs.length === 0) return { career, message: 'Tidak ada laga aktif.' };
    const winners: string[] = [];
    const matchLogs = comp.activePairs.map(([home, away]) => {
      const res = simulateKnockoutWithUnderdog(home, away, ovrMap, squadByClubName, playerStatsAcc);
      winners.push(res.winner);
      if (userClubName && res.winner === userClubName) {
        prizeBonusEurM += compKey === 'UCL' ? 11.5 : compKey === 'CWC' ? 8.0 : 2.8;
      }
      return res;
    });

    const roundLabelMap: Record<string, string> = {
      PLAYOFF: 'Play-off Knockout (9–24)',
      R32: 'Babak 32 Besar',
      R16: 'Babak 16 Besar',
      QF: 'Perempat Final',
      SF: 'Semifinal',
      FINAL: 'Final',
    };
    const roundName = roundLabelMap[phase] || 'Babak Gugur';

    if (phase === 'PLAYOFF' && comp.table) {
      // Combine top 8 from table with 8 playoff winners -> 16 teams in R16
      const top8 = comp.table.slice(0, 8).map((r) => r.teamName);
      const r16Pairs: [string, string][] = [];
      for (let i = 0; i < 8; i++) {
        r16Pairs.push([top8[i], winners[i] || top8[(i + 1) % 8]]);
      }
      nextComp = {
        ...nextComp,
        phase: 'R16',
        currentRoundIndex: comp.currentRoundIndex + 1,
        activePairs: r16Pairs,
        history: [{ roundName, matches: matchLogs }, ...comp.history],
      };
      logMessage = `Play-off selesai! 16 klub bersiap di Babak 16 Besar ${compKey}.`;
    } else if (winners.length === 1) {
      // Champion crowned!
      const champName = winners[0];
      nextComp = {
        ...nextComp,
        phase: 'FINISHED',
        currentRoundIndex: comp.currentRoundIndex + 1,
        activePairs: [],
        history: [{ roundName: 'Final', matches: matchLogs }, ...comp.history],
        champion: champName,
      };
      if (userClubName && champName === userClubName) {
        prizeBonusEurM += compKey === 'UCL' ? 25.0 : compKey === 'CWC' ? 30.0 : 8.5;
      }
      logMessage = `JUARA ${compKey}: ${champName}!`;
    } else {
      const nextPairs: [string, string][] = [];
      for (let i = 0; i < winners.length; i += 2) {
        if (winners[i] && winners[i + 1]) nextPairs.push([winners[i], winners[i + 1]]);
      }
      const nextPhaseMap: Record<string, CompetitionBracket['phase']> = {
        R32: 'R16',
        R16: 'QF',
        QF: 'SF',
        SF: 'FINAL',
      };
      nextComp = {
        ...nextComp,
        phase: nextPairs.length === 1 ? 'FINAL' : nextPhaseMap[phase] || 'FINAL',
        currentRoundIndex: comp.currentRoundIndex + 1,
        activePairs: nextPairs,
        history: [{ roundName, matches: matchLogs }, ...comp.history],
      };
      logMessage = `Simulasi ${roundName} ${compKey} selesai.`;
    }
  }

  let nextFifa = career.fifaRankings;
  const cleanTeam = (s: string) =>
    s.replace(/^[\u{1F1E0}-\u{1F1FF}\u{1F3F4}\u{E0060}-\u{E007F}\s]+/u, '').trim();

  // Official FIFA Ranking SUM Formula update for every simulated World Cup match
  if (compKey === 'WC') {
    const latestMatches = nextComp.history[0]?.matches || [];
    const isKnockout = phase !== 'GROUP_STAGE';
    const importance: 50 | 60 =
      phase === 'QF' || phase === 'SF' || phase === 'FINAL' ? 60 : 50;
    for (const m of latestMatches) {
      const scoreParts = m.score.replace(' (Pen.)', '').split(' - ').map(Number);
      const g1 = Number.isFinite(scoreParts[0]) ? scoreParts[0] : 1;
      const g2 = Number.isFinite(scoreParts[1]) ? scoreParts[1] : 1;
      const nameA = cleanTeam(m.home);
      const nameB = cleanTeam(m.away);
      const winTeam = cleanTeam(m.winner);
      nextFifa = applyFifaMatchRankingUpdate(nextFifa, nameA, nameB, g1, g2, importance, {
        isKnockoutStage: isKnockout,
        decidedByPenaltiesWinner: m.score.includes('Pen.')
          ? winTeam === nameA
            ? 'A'
            : 'B'
          : undefined,
      });
    }
    if (nextComp.champion) {
      const cleanWinner = cleanTeam(nextComp.champion);
      nextFifa = nextFifa.map((c) =>
        cleanWinner === c.name
          ? {
              ...c,
              worldCupYears: [...(c.worldCupYears || []), nextComp.cycleYear],
              trophiesHistory: [
                ...(c.trophiesHistory || []),
                { title: `Juara Piala Dunia ${nextComp.cycleYear}`, year: nextComp.cycleYear },
              ],
            }
          : c
      );
    }
  }

  // UEFA Annex D club & association coefficient points from Continental matches
  const clubCoeffGain = new Map<string, number>();
  if (compKey !== 'WC' && compKey !== 'CWC') {
    const latestMatches = nextComp.history[0]?.matches || [];
    const isSingleLeg = latestMatches.length > 0 && phase !== 'LEAGUE_PHASE' && phase !== 'GROUP_STAGE';
    for (const m of latestMatches) {
      const scoreParts = m.score.replace(' (Pen.)', '').split(' - ').map(Number);
      const g1 = Number.isFinite(scoreParts[0]) ? scoreParts[0] : 1;
      const g2 = Number.isFinite(scoreParts[1]) ? scoreParts[1] : 1;
      if (isSingleLeg) {
        // Annex D.7 single-leg weighting: 3 win / 2 draw / 1 loss (club coeff uses 2/1 or scaled)
        const ptsH = g1 > g2 ? 2.0 : g1 === g2 ? 1.0 : 0.0;
        const ptsA = g2 > g1 ? 2.0 : g1 === g2 ? 1.0 : 0.0;
        clubCoeffGain.set(m.home, (clubCoeffGain.get(m.home) || 0) + ptsH);
        clubCoeffGain.set(m.away, (clubCoeffGain.get(m.away) || 0) + ptsA);
      } else {
        const ptsH = g1 > g2 ? 2.0 : g1 === g2 ? 1.0 : 0.0;
        const ptsA = g2 > g1 ? 2.0 : g1 === g2 ? 1.0 : 0.0;
        clubCoeffGain.set(m.home, (clubCoeffGain.get(m.home) || 0) + ptsH);
        clubCoeffGain.set(m.away, (clubCoeffGain.get(m.away) || 0) + ptsA);
      }
      // KO progression bonus (+1.5 UCL, +1.0 UEL, +0.5 UECL/others)
      if (phase === 'R16' || phase === 'QF' || phase === 'SF' || phase === 'FINAL') {
        const koBonus = compKey === 'UCL' ? 1.5 : compKey === 'UEL' ? 1.0 : 0.5;
        clubCoeffGain.set(m.winner, (clubCoeffGain.get(m.winner) || 0) + koBonus);
      }
    }
    // Annex D.5 League Phase bonus upon League Phase completion
    if (
      (compKey === 'UCL' || compKey === 'UEL' || compKey === 'UECL') &&
      phase === 'LEAGUE_PHASE' &&
      nextComp.phase === 'PLAYOFF' &&
      nextComp.table
    ) {
      nextComp.table.forEach((row, idx) => {
        const bonus = computeUefaLeaguePhaseBonus(compKey, idx + 1);
        if (bonus > 0) {
          clubCoeffGain.set(row.teamName, (clubCoeffGain.get(row.teamName) || 0) + bonus);
        }
      });
    }
  }

  // Apply prize money, coefficients & club trophy
  let nextLeagues = { ...career.leagues };
  if (clubCoeffGain.size > 0) {
    for (const lKey of Object.keys(nextLeagues)) {
      const l = nextLeagues[lKey];
      let sumGain = 0;
      let countGain = 0;
      const updatedDivs = l.divisions.map((d) => ({
        ...d,
        clubs: d.clubs.map((c) => {
          const g = clubCoeffGain.get(c.name) || 0;
          if (g <= 0) return c;
          sumGain += g;
          countGain += 1;
          const nextCurrent = Math.round(((c.seasonCoeffCurrent || 0) + g) * 1000) / 1000;
          const hist = c.seasonCoeffHistory || [];
          const last4 = hist.slice(-4).reduce((s, v) => s + v, 0);
          const last9 = hist.slice(-9).reduce((s, v) => s + v, 0);
          return {
            ...c,
            seasonCoeffCurrent: nextCurrent,
            coeff5Y: Math.round((last4 + nextCurrent) * 1000) / 1000,
            coeff10Y: Math.round((last9 + nextCurrent) * 1000) / 1000,
          };
        }),
      }));
      if (countGain > 0) {
        const avgSeasonGain = Math.round((sumGain / Math.max(4, countGain)) * 1000) / 1000;
        const nextAssoc5Y = Math.round(((l.assocCoeff5Y || 12) + avgSeasonGain) * 1000) / 1000;
        nextLeagues[lKey] = {
          ...l,
          assocCoeff5Y: nextAssoc5Y,
          divisions: updatedDivs,
        };
      }
    }
  }

  let nextFinances = career.finances;
  let nextManager = career.manager;
  if (userClub && (prizeBonusEurM > 0 || nextComp.champion === userClub.name)) {
    const roundedPrize = Math.round(prizeBonusEurM * 100) / 100;
    const targetLeague = nextLeagues[career.userLeagueKey];
    if (targetLeague) {
      nextLeagues = {
        ...nextLeagues,
        [career.userLeagueKey]: {
          ...targetLeague,
          divisions: targetLeague.divisions.map((d, dIdx) =>
            dIdx === career.userDivIndex
              ? {
                  ...d,
                  clubs: d.clubs.map((c) =>
                    c.id === userClub.id
                      ? {
                          ...c,
                          transferBudgetEurM: Math.round((c.transferBudgetEurM + roundedPrize) * 100) / 100,
                          trophiesHistory:
                            nextComp.champion === userClub.name
                              ? [
                                  ...(c.trophiesHistory || []),
                                  { title: `Juara ${comp.title}`, season: career.seasonLabel },
                                ]
                              : c.trophiesHistory,
                        }
                      : c
                  ),
                }
              : d
          ),
        },
      };
    }
    if (nextComp.champion === userClub.name) {
      nextManager = { ...nextManager, trophies: nextManager.trophies + 1 };
    }
    if (roundedPrize > 0) {
      nextFinances = [
        {
          id: `comp-prize-${compKey}-${Date.now()}`,
          dateISO: career.currentDateISO,
          label: `Hadiah Kompetisi ${compKey}`,
          amountEurM: roundedPrize,
          category: 'HADIAH',
        },
        ...career.finances.slice(0, 239),
      ];
    }
  }

  const nextCareer: CareerState = {
    ...career,
    fifaRankings: nextFifa,
    leagues: nextLeagues,
    manager: nextManager,
    finances: nextFinances,
    seasonCompPrizeEurM: Math.round(((career.seasonCompPrizeEurM || 0) + prizeBonusEurM) * 100) / 100,
    competitions: {
      ...career.competitions,
      [compKey]: nextComp,
    },
  };
  nextCareer.ffpStatus = computeFfpStatus(nextCareer);
  return { career: nextCareer, message: logMessage };
}

export function resetCompetitionBracket(
  career: CareerState,
  compKey: CompetitionKey
): CareerState {
  const nextYear =
    compKey === 'WC'
      ? career.competitions.WC.champion
        ? career.competitions.WC.cycleYear + 4
        : career.competitions.WC.cycleYear
      : career.seasonStartYear;
  const freshAll = buildInitialCompetitions(nextYear, career.fifaRankings);
  return {
    ...career,
    competitions: {
      ...career.competitions,
      [compKey]: freshAll[compKey],
    },
  };
}

/**
 * Transitions career to the next season:
 * - Pays League & Broadcast End-of-Season Prizes
 * - Checks Sponsor Target Bonus
 * - Evaluates Annual Ballon d'Or / FIFA Best / Best XI
 * - Executes Promotion & Relegation between Div 1 <-> Div 2 <-> Div 3
 * - Handles accepted Player Retirements
 * - Applies FFP sanction if violated
 * - Generates new season fixtures & competitions
 */
export function advanceToNextSeason(career: CareerState): CareerState {
  const awardsRes = evaluateAnnualAwards(career);
  const squadsWithAwards = awardsRes.updatedSquads;
  const userAwardBonusEurM = awardsRes.sponsorBonusesEurM[career.userClubId] || 0;

  const nextYear = career.seasonStartYear + 1;
  const nextLabel = `${nextYear}/${nextYear + 1}`;
  const nextDateISO = `${nextYear}-08-01`;

  // Calculate user league position, seasonal broadcast + league prize & sponsor bonus
  const { league: currentUserLeague, div: currentUserDiv } = resolveUserClubContext(career);
  if (!currentUserLeague || !currentUserDiv) return career;
  const userStandingIdx = currentUserDiv.standings.findIndex((s) => s.clubId === career.userClubId);
  const userPos = userStandingIdx >= 0 ? userStandingIdx + 1 : currentUserDiv.clubs.length;
  const userRow = currentUserDiv.standings[userStandingIdx];
  const leagueCoeff = currentUserLeague.broadcastCoeff || 1.2;
  const divFactor = career.userDivIndex === 0 ? 1.0 : career.userDivIndex === 1 ? 0.35 : 0.12;
  const positionRankBonus = Math.max(1, currentUserDiv.clubs.length - userPos + 1);
  const seasonPrizeEurM =
    Math.round((positionRankBonus * 1.45 * leagueCoeff * divFactor) * 100) / 100;

  // Multi-slot Sponsor target evaluation (including risky miss-target penalty)
  let sponsorBonusEurM = 0;
  let sponsorPenaltyEurM = 0;
  let sponsorAnnualEurM = 0;
  const activeSpList = getActiveSponsorsList(career);
  const sp = activeSpList[0]?.offer;
  for (const activeEntry of activeSpList) {
    const offer = activeEntry.offer;
    sponsorAnnualEurM = Math.round((sponsorAnnualEurM + offer.annualPaymentEurM * 0.5) * 100) / 100;
    const totalTeams = currentUserDiv.clubs.length;
    const achieved =
      (offer.targetType === 'LEAGUE_CHAMPION' && userPos === 1) ||
      (offer.targetType === 'LEAGUE_TOP_4' && userPos <= 4) ||
      (offer.targetType === 'LEAGUE_TOP_HALF' && userPos <= Math.ceil(totalTeams / 2)) ||
      (offer.targetType === 'GOALS_45' && (userRow?.gf || 0) >= 40);
    if (achieved) {
      sponsorBonusEurM = Math.round((sponsorBonusEurM + offer.targetBonusEurM) * 100) / 100;
    } else if (offer.missTargetPenaltyEurM && offer.missTargetPenaltyEurM > 0) {
      sponsorPenaltyEurM = Math.round((sponsorPenaltyEurM + offer.missTargetPenaltyEurM) * 100) / 100;
    }
  }

  // FFP end-of-season fine
  const ffp = computeFfpStatus(career);
  const ffpFineEurM = ffp.status === 'PELANGGARAN' ? ffp.fineEurM : 0;

  // Process Promotion & Relegation across all 13 leagues
  const nextLeagues = { ...career.leagues };
  let nextUserDivIndex = career.userDivIndex;
  const nextRetiredHistory = [...(career.retiredHistory || [])];
  const nextSquads: Record<string, Player[]> = {};
  let userWonLeagueTitle = false;

  for (const lKey of Object.keys(nextLeagues)) {
    const league = nextLeagues[lKey];
    const promoN = league.promoCount ?? 2;
    const relegN = league.relegCount ?? 2;

    // Deep-clone division club arrays before swapping promoted/relegated clubs
    const divClubs = league.divisions.map((div) =>
      div.clubs.map((c) => {
        const isChamp = div.standings[0]?.clubId === c.id;
        let nextTrophies = c.trophiesHistory || [];
        if (isChamp) {
          nextTrophies = [
            ...nextTrophies,
            { title: `Juara ${div.name}`, season: career.seasonLabel },
          ];
          if (c.id === career.userClubId) userWonLeagueTitle = true;
        }
        return { ...c, trophiesHistory: nextTrophies };
      })
    );

    // Swap Div 0 <-> Div 1 and Div 1 <-> Div 2
    for (let dIdx = 0; dIdx < league.divisions.length - 1; dIdx++) {
      const upperStandings = league.divisions[dIdx].standings;
      const lowerStandings = league.divisions[dIdx + 1].standings;
      const count = Math.min(promoN, relegN, Math.floor(upperStandings.length / 3), Math.floor(lowerStandings.length / 3));
      if (count <= 0) continue;

      const relegIds = new Set(upperStandings.slice(-count).map((r) => r.clubId));
      const promoIds = new Set(lowerStandings.slice(0, count).map((r) => r.clubId));

      const goingDown = divClubs[dIdx]
        .filter((c) => relegIds.has(c.id))
        .map((c) => ({ ...c, divIndex: dIdx + 1, relegatedFrom: league.divisions[dIdx].name }));
      const goingUp = divClubs[dIdx + 1]
        .filter((c) => promoIds.has(c.id))
        .map((c) => ({ ...c, divIndex: dIdx, promotedFrom: league.divisions[dIdx + 1].name }));

      divClubs[dIdx] = [...divClubs[dIdx].filter((c) => !relegIds.has(c.id)), ...goingUp];
      divClubs[dIdx + 1] = [...divClubs[dIdx + 1].filter((c) => !promoIds.has(c.id)), ...goingDown];

      if (lKey === career.userLeagueKey) {
        if (relegIds.has(career.userClubId) && nextUserDivIndex === dIdx) nextUserDivIndex = dIdx + 1;
        else if (promoIds.has(career.userClubId) && nextUserDivIndex === dIdx + 1) nextUserDivIndex = dIdx;
      }
    }

    nextLeagues[lKey] = {
      ...league,
      divisions: league.divisions.map((div, dIdx) => {
        const clubsInDiv = divClubs[dIdx];
        const leagueFx = generateDivisionFixtures(clubsInDiv, lKey, dIdx, nextYear, div.name);
        const cupFx =
          dIdx === 0
            ? generateDomesticCupFixturesForDiv(clubsInDiv, lKey, dIdx, leagueFx, nextYear)
            : [];
        const nextFixtures = [...leagueFx, ...cupFx].sort((a, b) =>
          a.dateISO.localeCompare(b.dateISO)
        );
        const nextStandings = clubsInDiv.map((c) => ({
          clubId: c.id,
          clubName: c.name,
          played: 0,
          won: 0,
          drawn: 0,
          lost: 0,
          gf: 0,
          ga: 0,
          pts: 0,
          form: [] as ('W' | 'D' | 'L')[],
        }));

        const updatedClubs = clubsInDiv.map((c) => {
          const awardBonus = awardsRes.sponsorBonusesEurM[c.id] || 0;
          const userExtra =
            c.id === career.userClubId
              ? seasonPrizeEurM + sponsorAnnualEurM + sponsorBonusEurM - ffpFineEurM
              : 0;
          const cashShare = Math.round((awardBonus + userExtra) * 0.55 * 100) / 100;
          const transferShare = Math.round((awardBonus + userExtra - cashShare) * 100) / 100;
          return {
            ...c,
            cashReserveEurM: Math.max(
              0.5,
              Math.round((getClubCashReserve(c) + cashShare) * 100) / 100
            ),
            transferBudgetEurM: Math.max(
              0.5,
              Math.round((c.transferBudgetEurM + transferShare) * 100) / 100
            ),
          };
        });

        // Determine division Top Scorer & Top Assist for end-of-season EXP bonuses
        const divPlayers: Player[] = [];
        updatedClubs.forEach((c) => {
          (squadsWithAwards[c.id] || []).forEach((p) => divPlayers.push(p));
        });
        const topScorer = [...divPlayers].sort((a, b) => b.goals - a.goals)[0];
        const topAssist = [...divPlayers].sort((a, b) => b.assists - a.assists)[0];

        updatedClubs.forEach((c) => {
          const sq = squadsWithAwards[c.id] || [];
          const withoutRetired = sq.filter((p) => {
            if (p.retirementProposal?.status === 'ACCEPTED') {
              nextRetiredHistory.unshift({
                name: p.name,
                age: p.age,
                pos: p.pos,
                season: career.seasonLabel,
                reason: p.retirementProposal.reason,
              });
              return false;
            }
            return true;
          });
          const filteredSq =
            withoutRetired.length > 15
              ? withoutRetired.filter((p) => !p.isLoan)
              : withoutRetired.map((p) => ({ ...p, isLoan: false }));
          const rankIdx = div.standings.findIndex((s) => s.clubId === c.id);
          const leagueRankExp =
            rankIdx === 0
              ? EXP_CONSTANTS.LEAGUE_1ST
              : rankIdx === 1
              ? EXP_CONSTANTS.LEAGUE_2ND
              : rankIdx === 2
              ? EXP_CONSTANTS.LEAGUE_3RD
              : 0;
          const clubOvrFocus = c.id === career.userClubId ? career.trainingFocus : 'Seimbang';
          const progressed = applySquadSeasonProgression(filteredSq, clubOvrFocus, c, nextLabel);
          nextSquads[c.id] = progressed.map((p) => {
            const seasonBonusExp =
              leagueRankExp +
              (topScorer && topScorer.id === p.id && topScorer.goals > 0
                ? EXP_CONSTANTS.TOP_SCORER_SEASON
                : 0) +
              (topAssist && topAssist.id === p.id && topAssist.assists > 0
                ? EXP_CONSTANTS.TOP_ASSIST_SEASON
                : 0);
            const withExp = seasonBonusExp > 0 ? applyPlayerExpDelta(p, seasonBonusExp).player : p;
            return {
              ...withExp,
              retirementProposal:
                p.retirementProposal?.status === 'PERSUADED' ? undefined : p.retirementProposal,
              clubTrophies:
                div.standings[0]?.clubId === c.id
                  ? [
                      ...(p.clubTrophies || []),
                      { title: `Juara ${div.name}`, season: career.seasonLabel, clubName: c.name },
                    ]
                  : p.clubTrophies,
            };
          });
        });

        return {
          ...div,
          clubs: updatedClubs,
          standings: nextStandings,
          fixtures: nextFixtures,
        };
      }),
    };
  }

  const userDiv = nextLeagues[career.userLeagueKey]?.divisions[nextUserDivIndex];
  const userClub = userDiv?.clubs.find((c) => c.id === career.userClubId) || userDiv?.clubs[0];
  if (!userDiv || !userClub) return career;
  const userSq = nextSquads[userClub.id] || [];
  const { starterIds: nextStarters, benchIds: nextBench } = pickBestLineupForFormation(
    userSq,
    career.formation,
    career.customFormationSlots
  );

  // Age academy prospects & auto-promote any who reach 22+, then replenish with unique names
  const agedAcademyAll = (career.academyPlayers || []).map((ap) => ({ ...ap, age: ap.age + 1 }));
  const preAcademyCareer = promoteAgedOutAcademyPlayers({
    ...career,
    currentDateISO: nextDateISO,
    leagues: nextLeagues,
    squads: nextSquads,
    academyPlayers: agedAcademyAll,
    starterIds: nextStarters,
    benchIds: nextBench,
  });
  const remainingAcademy = preAcademyCareer.academyPlayers || [];
  const usedNamesAfterPromo = collectUsedPlayerNames(preAcademyCareer);
  const freshProspects = generateAcademyPlayersForClub(
    userClub,
    nextLeagues[career.userLeagueKey].country,
    nextYear,
    Math.max(3, 8 - remainingAcademy.length),
    usedNamesAfterPromo,
    'aug'
  );

  const newFinances = [...career.finances];
  if (seasonPrizeEurM > 0) {
    newFinances.unshift({
      id: `season-prize-${nextYear}`,
      dateISO: nextDateISO,
      label: `Hadiah Peringkat #${userPos} & Koefisien Broadcast Liga (${career.seasonLabel})`,
      amountEurM: seasonPrizeEurM,
      category: 'HADIAH',
    });
  }
  if (sponsorBonusEurM > 0 && sp) {
    newFinances.unshift({
      id: `sp-target-bonus-${nextYear}`,
      dateISO: nextDateISO,
      label: `Bonus Target Sponsor ${sp.name}`,
      amountEurM: sponsorBonusEurM,
      category: 'SPONSOR',
    });
  }
  if (userAwardBonusEurM > 0) {
    newFinances.unshift({
      id: `award-bonus-${nextYear}`,
      dateISO: nextDateISO,
      label: `Bonus Sponsor Penghargaan Pemain (${career.seasonLabel})`,
      amountEurM: userAwardBonusEurM,
      category: 'SPONSOR',
    });
  }
  if (sponsorPenaltyEurM > 0) {
    newFinances.unshift({
      id: `sp-miss-penalty-${nextYear}`,
      dateISO: nextDateISO,
      label: `Penalti Target Sponsor (${career.seasonLabel})`,
      amountEurM: -sponsorPenaltyEurM,
      category: 'DENDA',
    });
  }
  if (ffpFineEurM > 0) {
    newFinances.unshift({
      id: `ffp-fine-${nextYear}`,
      dateISO: nextDateISO,
      label: `Denda Pelanggaran FFP (Rasio Skuad > 85%)`,
      amountEurM: -ffpFineEurM,
      category: 'DENDA',
    });
  }

  const remainingActiveSponsors = getActiveSponsorsList(career).filter(
    (s) => !getSponsorContractMeta(s, nextYear).isExpired
  );
  const activeBaseIds = new Set(
    remainingActiveSponsors.map((s) => s.offer.id.replace(/-\d{4}$/, ''))
  );

  let nextCareer: CareerState = {
    ...career,
    userDivIndex: nextUserDivIndex,
    seasonStartYear: nextYear,
    seasonLabel: nextLabel,
    currentDateISO: nextDateISO,
    manager: {
      ...career.manager,
      trophies: career.manager.trophies + (userWonLeagueTitle ? 1 : 0),
    },
    leagues: nextLeagues,
    squads: preAcademyCareer.squads,
    academyPlayers: [...remainingAcademy, ...freshProspects].slice(0, 10),
    starterIds: preAcademyCareer.starterIds,
    benchIds: preAcademyCareer.benchIds,
    retiredHistory: nextRetiredHistory.slice(0, 40),
    competitions: buildInitialCompetitions(nextYear, career.fifaRankings),
    awardsHistory: [awardsRes.record, ...(career.awardsHistory || [])],
    boardTargets: generateBoardTargets(userClub, userDiv),
    availableSponsors: generateSeasonalSponsorOffers(userClub, nextYear, activeBaseIds),
    activeSponsors: remainingActiveSponsors,
    activeSponsor:
      remainingActiveSponsors.find((s) => (s.offer.sponsorSlot || 'UTAMA') === 'UTAMA') || null,
    seasonRedCardFinesEurM: 0,
    seasonMisconductFinesEurM: 0,
    seasonTicketRevenueEurM: 0,
    seasonMerchRevenueEurM: 0,
    seasonBroadcastRevenueEurM: 0,
    seasonCompPrizeEurM: 0,
    cumulative3YBalanceEurM: ffp.threeYearBalanceEurM,
    finances: newFinances.slice(0, 240),
    news: [
      {
        id: `season-${nextYear}`,
        dateISO: nextDateISO,
        title: `Musim Baru ${nextLabel} Dimulai!`,
        body: `Hadiah akhir musim +€${seasonPrizeEurM}M diterima${nextUserDivIndex !== career.userDivIndex ? ` | Status divisi: ${userDiv.name}` : ''}. Nomor punggung kini terbuka untuk diatur ulang sebelum laga resmi dimulai!`,
        category: 'KLUB',
        sourceLabel: 'The Newspaper | Musim Baru',
      },
      awardsRes.headline,
      ...(agedAcademyAll.length > remainingAcademy.length
        ? preAcademyCareer.news.slice(0, agedAcademyAll.length - remainingAcademy.length)
        : []),
      ...career.news.slice(0, 26),
    ],
  };

  nextCareer.ffpStatus = computeFfpStatus(nextCareer);
  nextCareer = processPendingTransfersOnDate(nextCareer);
  nextCareer = processTransferBidsAndContractsOnDate(nextCareer);
  nextCareer = processAge18DualNationalities(nextCareer);
  nextCareer = executePendingManagerSwitch(nextCareer);

  // If resigned without choosing a new club yet, become UNEMPLOYED with offers upon season end
  if (nextCareer.careerStatus === 'RESIGNED_FINISH_SEASON') {
    const offers =
      nextCareer.managerJobOffers && nextCareer.managerJobOffers.length >= 3
        ? nextCareer.managerJobOffers
        : generateManagerJobOffers(nextCareer, nextCareer.userClubId);
    nextCareer = {
      ...nextCareer,
      careerStatus: 'UNEMPLOYED',
      managerJobOffers: offers,
    };
  } else {
    nextCareer = evaluateManagerSacking(nextCareer, true);
  }
  return nextCareer;
}
