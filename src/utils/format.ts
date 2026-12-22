import { CurrencyCode } from '../types/game';

const EUR_TO_IDR = 17200;

export function formatMoney(eurMillions: number, currency: CurrencyCode): string {
  const safeVal = Number.isFinite(eurMillions) ? eurMillions : 0;
  const sign = safeVal < -0.0001 ? '-' : '';
  const absVal = Math.abs(safeVal);
  if (currency === 'IDR') {
    const rpBillions = (absVal * EUR_TO_IDR) / 1000;
    if (absVal === 0) return 'Rp 0';
    if (rpBillions >= 1000) return `${sign}Rp ${(rpBillions / 1000).toFixed(2)} T`;
    if (rpBillions >= 1) return `${sign}Rp ${rpBillions.toFixed(1)} M`;
    return `${sign}Rp ${Math.round(rpBillions * 1000)} Jt`;
  }
  if (absVal === 0) return '€0';
  if (absVal >= 1000) return `${sign}€${(absVal / 1000).toFixed(2)}B`;
  if (absVal < 1) {
    return `${sign}€${Math.round(absVal * 1000)}K`;
  }
  return `${sign}€${absVal.toFixed(1)}M`;
}

export function formatWeeklyWage(eurK: number, currency: CurrencyCode): string {
  const safeVal = Number.isFinite(eurK) ? eurK : 0;
  const sign = safeVal < 0 ? '-' : '';
  const absVal = Math.abs(safeVal);
  if (currency === 'IDR') {
    const rpMillions = (absVal * EUR_TO_IDR) / 1000;
    return `${sign}Rp ${Math.round(rpMillions)} Jt/mgg`;
  }
  return `${sign}€${Math.round(absVal)}K/mgg`;
}

export function formatTicketSeatPrice(eurSeat: number, currency: CurrencyCode): string {
  const safe = Math.max(0, Math.round(Number(eurSeat) || 0));
  if (currency === 'IDR') {
    const rpThousands = (safe * EUR_TO_IDR) / 1000;
    if (rpThousands >= 1000) {
      return `Rp ${(rpThousands / 1000).toFixed(2)} Jt`;
    }
    return `Rp ${Math.round(rpThousands)} Rb`;
  }
  return `€${safe}`;
}

const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function formatDateID(dateISO: string, includeDay = true): string {
  if (typeof dateISO !== 'string' || !dateISO.trim()) {
    return '-';
  }
  const parts = dateISO.slice(0, 10).split('-').map(Number);
  const [y, m, d] = parts;
  if (
    parts.length !== 3 ||
    !Number.isFinite(y) ||
    !Number.isFinite(m) ||
    !Number.isFinite(d) ||
    m < 1 ||
    m > 12 ||
    d < 1 ||
    d > 31
  ) {
    return dateISO;
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) {
    return dateISO;
  }
  const dayName = DAYS_ID[dt.getUTCDay()] || 'Senin';
  const monthName = MONTHS_ID[m - 1] || 'Jan';
  return includeDay ? `${dayName}, ${d} ${monthName} ${y}` : `${d} ${monthName} ${y}`;
}
