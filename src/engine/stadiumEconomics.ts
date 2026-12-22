import {
  CareerState,
  ClubProfile,
  FinancialCategory,
  FinancialEntry,
  MatchRevenueReport,
  TicketPriceConfig,
} from '../types/game';

export const TIER_SEAT_RATIO = {
  regular: 0.75,
  vip: 0.18,
  vvip: 0.07,
} as const;

export function getFairTicketPrices(club: Pick<ClubProfile, 'reputation' | 'divIndex'>): TicketPriceConfig {
  const rep = Math.max(45, Math.min(99, club.reputation || 70));
  const divPenalty = (club.divIndex || 0) * 6;
  const regularEur = Math.max(10, Math.round(rep * 0.54 - 10 - divPenalty));
  const vipEur = Math.max(regularEur + 18, Math.round(regularEur * 2.6));
  const vvipEur = Math.max(vipEur + 35, Math.round(regularEur * 5.4));
  return { regularEur, vipEur, vvipEur };
}

export function getClubTicketPrices(club: ClubProfile): TicketPriceConfig {
  const custom = club.facilities.ticketPrices;
  const fair = getFairTicketPrices(club);
  if (!custom) return fair;
  return {
    regularEur: Math.max(5, Math.min(350, Math.round(custom.regularEur || fair.regularEur))),
    vipEur: Math.max(12, Math.min(950, Math.round(custom.vipEur || fair.vipEur))),
    vvipEur: Math.max(25, Math.min(2200, Math.round(custom.vvipEur || fair.vvipEur))),
  };
}

export function computeFormMomentumScore(form: ('W' | 'D' | 'L')[]): {
  score: number; // -1.0 to +1.0
  label: string;
  winStreak: number;
} {
  if (!form || form.length === 0) {
    return { score: 0.1, label: 'Awal Musim Netral', winStreak: 0 };
  }
  const recent = form.slice(-5);
  let weighted = 0;
  let totalW = 0;
  recent.forEach((res, idx) => {
    const w = idx + 1;
    totalW += w;
    weighted += (res === 'W' ? 1 : res === 'D' ? 0.15 : -0.95) * w;
  });
  const score = Math.max(-1, Math.min(1, weighted / Math.max(1, totalW)));

  let winStreak = 0;
  for (let i = form.length - 1; i >= 0; i--) {
    if (form[i] === 'W') winStreak++;
    else break;
  }

  let label = 'Performa Stabil';
  if (winStreak >= 3 || score >= 0.72) label = `Tren Positif (${winStreak > 0 ? `${winStreak}x Menang Beruntun` : 'On Fire'})`;
  else if (score >= 0.35) label = 'Tren Baik';
  else if (score <= -0.55) label = 'Tren Negatif (Suporter Kecewa)';
  else if (score <= -0.2) label = 'Performa Menurun';

  return { score, label, winStreak };
}

export interface AttendanceProjection {
  attendance: number;
  capacity: number;
  fillRatePct: number;
  regularSold: number;
  vipSold: number;
  vvipSold: number;
  ticketRevenueEurM: number;
  merchandiseRevenueEurM: number;
  pricingVerdict: 'MURAH' | 'WAJAR' | 'MAHAL' | 'TIDAK_MASUK_AKAL';
  pricingNote: string;
  formLabel: string;
}

function tierFillRatio(
  price: number,
  fairPrice: number,
  baseDemand: number,
  elasticity: number
): number {
  const ratio = price / Math.max(1, fairPrice);
  let priceFactor = 1;
  if (ratio <= 0.75) {
    priceFactor = 1.14;
  } else if (ratio <= 1.0) {
    priceFactor = 1 + (1 - ratio) * 0.45;
  } else if (ratio <= 1.25) {
    // Moderately pricey: slight drop
    priceFactor = 1 - (ratio - 1.0) * 0.85 * elasticity;
  } else if (ratio <= 1.75) {
    // Expensive: noticeable drop
    priceFactor = 1 - 0.21 * elasticity - (ratio - 1.25) * 1.1 * elasticity;
  } else {
    // Unreasonable / gouging price: steep collapse even on hot streaks
    priceFactor = Math.max(0.06, 0.28 - (ratio - 1.75) * 0.22);
  }
  return Math.max(0.05, Math.min(1, baseDemand * priceFactor));
}

export function projectMatchAttendanceAndRevenue(params: {
  club: ClubProfile;
  prices?: TicketPriceConfig;
  form?: ('W' | 'D' | 'L')[];
  leaguePos?: number;
  totalClubs?: number;
  opponentRep?: number;
  isDerby?: boolean;
  isHomeMatch?: boolean;
  wonMatch?: boolean;
  rng?: () => number;
}): AttendanceProjection {
  const {
    club,
    form = [],
    leaguePos = 6,
    totalClubs = 18,
    opponentRep = 74,
    isDerby = false,
    isHomeMatch = true,
    wonMatch,
    rng,
  } = params;

  const capacity = Math.max(5000, club.facilities.stadiumCapacity || 25000);
  const prices = params.prices || getClubTicketPrices(club);
  const fair = getFairTicketPrices(club);
  const momentum = computeFormMomentumScore(form);
  const merchLevel = club.facilities.merchandiseLevel ?? 2;

  if (!isHomeMatch) {
    const awayMerch = Math.round(
      (0.025 * merchLevel * (club.reputation / 75) * (wonMatch ? 1.25 : 0.92)) * 100
    ) / 100;
    return {
      attendance: 0,
      capacity,
      fillRatePct: 0,
      regularSold: 0,
      vipSold: 0,
      vvipSold: 0,
      ticketRevenueEurM: 0,
      merchandiseRevenueEurM: awayMerch,
      pricingVerdict: 'WAJAR',
      pricingNote: 'Laga tandang — penjualan merchandise resmi tetap berjalan.',
      formLabel: momentum.label,
    };
  }

  // Base demand driven by club reputation, standings position, opponent prestige, and recent form
  const posEdge = totalClubs > 1 ? Math.max(-0.08, ((totalClubs / 2 - leaguePos) / totalClubs) * 0.16) : 0;
  const oppBoost = opponentRep >= 84 ? 0.08 : opponentRep >= 78 ? 0.04 : 0;
  const derbyBoost = isDerby ? 0.12 : 0;
  const formDelta = momentum.score * 0.19; // hot streak pushes up toward full stadium, slump pulls down
  const baseDemand = Math.max(
    0.34,
    Math.min(1.0, 0.72 + formDelta + posEdge + oppBoost + derbyBoost + (club.reputation - 75) * 0.004)
  );

  const jitter = rng ? 0.97 + rng() * 0.06 : 1;

  const regCap = Math.round(capacity * TIER_SEAT_RATIO.regular);
  const vipCap = Math.round(capacity * TIER_SEAT_RATIO.vip);
  const vvipCap = Math.max(100, capacity - regCap - vipCap);

  // Regular fans are more price-sensitive; VIP/VVIP tolerant up to a point, then plunge
  const regFill = tierFillRatio(prices.regularEur, fair.regularEur, baseDemand * jitter, 1.05);
  const vipFill = tierFillRatio(prices.vipEur, fair.vipEur, Math.min(1, baseDemand * 0.98 * jitter), 0.92);
  const vvipFill = tierFillRatio(prices.vvipEur, fair.vvipEur, Math.min(1, baseDemand * 0.96 * jitter), 0.85);

  const regularSold = Math.min(regCap, Math.round(regCap * regFill));
  const vipSold = Math.min(vipCap, Math.round(vipCap * vipFill));
  const vvipSold = Math.min(vvipCap, Math.round(vvipCap * vvipFill));
  const attendance = Math.min(capacity, regularSold + vipSold + vvipSold);
  const fillRatePct = Math.round((attendance / capacity) * 1000) / 10;

  const rawTicketEur =
    regularSold * prices.regularEur +
    vipSold * prices.vipEur +
    vvipSold * prices.vvipEur;
  const ticketRevenueEurM = Math.round((rawTicketEur / 1_000_000) * 100) / 100;

  // Merchandise sales scale with stadium attendance, store level, reputation, and win mood
  const attendanceRatio = attendance / capacity;
  const winBoost = wonMatch === true ? 1.24 : wonMatch === false ? 0.94 : 1.05;
  const perFanMerchEur = (2.6 + merchLevel * 1.45) * (0.75 + club.reputation / 160);
  const merchandiseRevenueEurM = Math.max(
    0.02,
    Math.round(((attendance * perFanMerchEur * winBoost * (0.65 + attendanceRatio * 0.45)) / 1_000_000) * 100) / 100
  );

  // Average weighted ratio vs fair pricing for clear manager feedback
  const avgRatio =
    (prices.regularEur / fair.regularEur) * 0.55 +
    (prices.vipEur / fair.vipEur) * 0.25 +
    (prices.vvipEur / fair.vvipEur) * 0.2;

  let pricingVerdict: AttendanceProjection['pricingVerdict'] = 'WAJAR';
  let pricingNote = 'Harga tiket seimbang dengan reputasi klub dan daya beli suporter.';
  if (avgRatio >= 1.65) {
    pricingVerdict = 'TIDAK_MASUK_AKAL';
    pricingNote =
      'Harga tiket terlampau mahal! Banyak tribun kosong meski tim sedang dalam tren bagus.';
  } else if (avgRatio >= 1.22) {
    pricingVerdict = 'MAHAL';
    pricingNote =
      'Harga tiket di atas rata-rata wajar; sebagian suporter memilih tidak hadir ke stadion.';
  } else if (avgRatio <= 0.85) {
    pricingVerdict = 'MURAH';
    pricingNote =
      'Harga tiket sangat terjangkau — mendorong stadion penuh jika performa tim terjaga.';
  }

  return {
    attendance,
    capacity,
    fillRatePct,
    regularSold,
    vipSold,
    vvipSold,
    ticketRevenueEurM,
    merchandiseRevenueEurM,
    pricingVerdict,
    pricingNote,
    formLabel: momentum.label,
  };
}

export interface FinancialCategoryBreakdown {
  category: FinancialCategory;
  label: string;
  incomeEurM: number;
  expenseEurM: number;
  netEurM: number;
}

export interface FinancialPeriodBucket {
  periodKey: string; // YYYY-MM
  label: string;
  incomeEurM: number;
  expenseEurM: number;
  netEurM: number;
}

export interface FinancialOverview {
  totalIncomeEurM: number;
  totalExpenseEurM: number;
  netCashflowEurM: number;
  categories: FinancialCategoryBreakdown[];
  monthlySeries: FinancialPeriodBucket[];
}

const CATEGORY_LABELS: Record<FinancialCategory, string> = {
  TIKET: 'Tiket Stadion',
  MERCHANDISE: 'Merchandise Klub',
  BROADCAST: 'Hak Siar TV',
  SPONSOR: 'Sponsor & Komersial',
  HADIAH: 'Hadiah Kompetisi',
  TRANSFER: 'Bursa Transfer',
  GAJI: 'Gaji & Operasional',
  STAF: 'Staf Pelatih & Lisensi',
  FASILITAS: 'Pembangunan Fasilitas',
  DENDA: 'Denda & Sanksi',
};

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function computeFinancialOverview(entries: FinancialEntry[]): FinancialOverview {
  let totalIncomeEurM = 0;
  let totalExpenseEurM = 0;
  const catMap = new Map<FinancialCategory, { inc: number; exp: number }>();
  const monthMap = new Map<string, { inc: number; exp: number }>();

  for (const e of entries) {
    const amt = Number(e.amountEurM) || 0;
    if (amt >= 0) totalIncomeEurM += amt;
    else totalExpenseEurM += Math.abs(amt);

    const cBucket = catMap.get(e.category) || { inc: 0, exp: 0 };
    if (amt >= 0) cBucket.inc += amt;
    else cBucket.exp += Math.abs(amt);
    catMap.set(e.category, cBucket);

    const ym = (e.dateISO || '').slice(0, 7) || '2026-08';
    const mBucket = monthMap.get(ym) || { inc: 0, exp: 0 };
    if (amt >= 0) mBucket.inc += amt;
    else mBucket.exp += Math.abs(amt);
    monthMap.set(ym, mBucket);
  }

  const categories: FinancialCategoryBreakdown[] = (Object.keys(CATEGORY_LABELS) as FinancialCategory[])
    .map((category) => {
      const b = catMap.get(category) || { inc: 0, exp: 0 };
      const inc = Math.round(b.inc * 100) / 100;
      const exp = Math.round(b.exp * 100) / 100;
      return {
        category,
        label: CATEGORY_LABELS[category],
        incomeEurM: inc,
        expenseEurM: exp,
        netEurM: Math.round((inc - exp) * 100) / 100,
      };
    })
    .filter((c) => c.incomeEurM > 0 || c.expenseEurM > 0)
    .sort((a, b) => b.incomeEurM + b.expenseEurM - (a.incomeEurM + a.expenseEurM));

  const monthlySeries: FinancialPeriodBucket[] = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8)
    .map(([ym, b]) => {
      const [yStr, mStr] = ym.split('-');
      const mIdx = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
      const inc = Math.round(b.inc * 100) / 100;
      const exp = Math.round(b.exp * 100) / 100;
      return {
        periodKey: ym,
        label: `${MONTHS_SHORT[mIdx]} '${(yStr || '26').slice(-2)}`,
        incomeEurM: inc,
        expenseEurM: exp,
        netEurM: Math.round((inc - exp) * 100) / 100,
      };
    });

  totalIncomeEurM = Math.round(totalIncomeEurM * 100) / 100;
  totalExpenseEurM = Math.round(totalExpenseEurM * 100) / 100;

  return {
    totalIncomeEurM,
    totalExpenseEurM,
    netCashflowEurM: Math.round((totalIncomeEurM - totalExpenseEurM) * 100) / 100,
    categories,
    monthlySeries,
  };
}

export function extractMatchFinanceReports(career: CareerState): MatchRevenueReport[] {
  if (career.matchFinanceReports && career.matchFinanceReports.length > 0) {
    return [...career.matchFinanceReports].sort((a, b) => b.dateISO.localeCompare(a.dateISO));
  }
  const div = career.leagues[career.userLeagueKey]?.divisions[career.userDivIndex];
  const club = div?.clubs.find((c) => c.id === career.userClubId);
  if (!div || !club) return [];

  const played = div.fixtures
    .filter(
      (f) =>
        f.played &&
        (f.homeClubId === career.userClubId || f.awayClubId === career.userClubId)
    )
    .sort((a, b) => b.dateISO.localeCompare(a.dateISO));

  return played.map((f) => {
    if (f.matchRevenueDetails) return f.matchRevenueDetails;
    const isHome = f.homeClubId === career.userClubId;
    const prices = getClubTicketPrices(club);
    const cap = club.facilities.stadiumCapacity || 25000;
    const att = isHome ? f.attendance || Math.round(cap * 0.8) : 0;
    const reg = Math.round(att * TIER_SEAT_RATIO.regular);
    const vip = Math.round(att * TIER_SEAT_RATIO.vip);
    const vvip = Math.max(0, att - reg - vip);
    const ticketRev = isHome
      ? Math.round(((reg * prices.regularEur + vip * prices.vipEur + vvip * prices.vvipEur) / 1_000_000) * 100) / 100
      : 0;
    const merchLv = club.facilities.merchandiseLevel ?? 2;
    const merchRev = isHome
      ? Math.round(0.06 * merchLv * (club.reputation / 75) * 100) / 100
      : Math.round(0.02 * merchLv * 100) / 100;
    return {
      fixtureId: f.id,
      dateISO: f.dateISO,
      competitionName: f.competitionName || div.name,
      opponentName: isHome ? f.awayClubName : f.homeClubName,
      isHome,
      scoreLabel: `${f.homeGoals ?? 0} - ${f.awayGoals ?? 0}`,
      attendance: att,
      stadiumCapacity: cap,
      fillRatePct: isHome ? Math.round((att / Math.max(1, cap)) * 1000) / 10 : 0,
      regularSold: reg,
      vipSold: vip,
      vvipSold: vvip,
      ticketPrices: prices,
      ticketRevenueEurM: ticketRev,
      merchandiseRevenueEurM: merchRev,
      broadcastRevenueEurM: 0.3,
    };
  });
}
