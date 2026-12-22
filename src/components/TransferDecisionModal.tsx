import React, { useEffect } from 'react';
import { CurrencyCode } from '../types/game';
import { soundEngine } from '../utils/audio';
import { formatMoney, formatWeeklyWage } from '../utils/format';
import { CountryBadge } from './FlagIcon';

export type TransferDecisionOutcome = 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'FIRED';

export interface TransferDecisionEvent {
  id: string;
  outcome: TransferDecisionOutcome;
  playerName: string;
  nationality?: string;
  role?: string;
  ovr?: number;
  clubName: string;
  fromClubName?: string;
  dealType?: 'PERMANENT' | 'LOAN';
  feeEurM?: number;
  wageEurK?: number;
  contractYears?: number;
  reason?: string;
  titleOverride?: string;
  subtitleOverride?: string;
  isOutgoing?: boolean;
  currency: CurrencyCode;
  ctaLabel?: string;
  feeLabel?: string;
  badgePrefix?: string;
  targetLabel?: string;
  clauseLabel?: string;
  headerStripLabel?: string;
}

interface TransferDecisionModalProps {
  event: TransferDecisionEvent;
  queueIndex?: number;
  queueTotal?: number;
  onClose: () => void;
}

const SPARKLES = [
  { left: '12%', top: '18%', delay: '0s', color: 'bg-emerald-400' },
  { left: '84%', top: '16%', delay: '0.25s', color: 'bg-amber-300' },
  { left: '22%', top: '76%', delay: '0.4s', color: 'bg-sky-400' },
  { left: '78%', top: '72%', delay: '0.15s', color: 'bg-emerald-300' },
  { left: '50%', top: '8%', delay: '0.55s', color: 'bg-amber-400' },
  { left: '8%', top: '50%', delay: '0.35s', color: 'bg-emerald-300' },
  { left: '90%', top: '48%', delay: '0.6s', color: 'bg-sky-300' },
];

export const TransferDecisionModal: React.FC<TransferDecisionModalProps> = ({
  event,
  queueIndex,
  queueTotal,
  onClose,
}) => {
  const isAccepted = event.outcome === 'ACCEPTED';
  const isExpired = event.outcome === 'EXPIRED';
  const isFired = event.outcome === 'FIRED';

  useEffect(() => {
    if (isAccepted) {
      soundEngine.play('goal');
    } else {
      soundEngine.play('cancel');
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [event.id, isAccepted, onClose]);

  const headline =
    event.titleOverride ||
    (isAccepted
      ? event.isOutgoing
        ? 'SEPAKAT LEPAS!'
        : 'SETUJU BERGABUNG!'
      : isFired
      ? 'KONTRAK DIPUTUS!'
      : isExpired
      ? 'TAWARAN HANGUS!'
      : 'TAWARAN DITOLAK!');

  const stampText = isAccepted
    ? 'SETUJU'
    : isFired
    ? 'DIPECAT'
    : isExpired
    ? 'HANGUS'
    : 'DITOLAK';

  const subtitle =
    event.subtitleOverride ||
    (isAccepted
      ? event.isOutgoing
        ? `${event.playerName} setuju dilepas ke ${event.clubName}.`
        : `${event.playerName} setuju menandatangani kontrak bersama ${event.clubName}.`
      : isFired
      ? `${event.playerName} resmi diberhentikan dari ${event.clubName}.`
      : isExpired
      ? `Tawaran untuk ${event.playerName} hangus sebelum tenggat selesai.`
      : `${event.playerName} menolak tawaran ini.`);

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950/85 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={headline}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-md rounded-3xl bg-[var(--pxf-surface-solid)] border-2 p-5 sm:p-6 text-center shadow-2xl overflow-hidden animate-pxf-pop-in ${
          isAccepted
            ? 'border-emerald-400/80 shadow-emerald-950/50'
            : isExpired
            ? 'border-amber-400/80 shadow-amber-950/50'
            : 'border-rose-500/80 shadow-rose-950/50 animate-pxf-reject-shake'
        }`}
      >
        {/* Lightweight radial glow (smooth on Android) */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 h-52 opacity-30 ${
            isAccepted
              ? 'bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.55),transparent_72%)]'
              : isExpired
              ? 'bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.55),transparent_72%)]'
              : 'bg-[radial-gradient(ellipse_at_top,rgba(244,63,94,0.55),transparent_72%)]'
          }`}
        />

        {/* Floating pixel sparkles on accept */}
        {isAccepted &&
          SPARKLES.map((s, idx) => (
            <span
              key={idx}
              style={{
                left: s.left,
                top: s.top,
                animationDelay: s.delay,
              }}
              className={`pointer-events-none absolute w-2 h-2 rounded-[1px] ${s.color} animate-pxf-sparkle`}
            />
          ))}

        {/* Queue indicator */}
        {typeof queueTotal === 'number' && queueTotal > 1 && typeof queueIndex === 'number' && (
          <div className="relative z-10 flex justify-end mb-1">
            <span className="px-2 py-0.5 rounded bg-slate-800/80 text-slate-200 text-[10px] font-mono-num font-bold">
              {queueIndex + 1} / {queueTotal}
            </span>
          </div>
        )}

        {/* Animated Contract / Reject Illustration */}
        <div className="relative z-10 mx-auto w-44 h-44 flex items-center justify-center my-1">
          {/* Contract Paper SVG */}
          <svg
            viewBox="0 0 180 180"
            className="w-40 h-40 drop-shadow-xl"
            aria-hidden="true"
          >
            {/* Paper Shadow */}
            <rect x="34" y="22" width="114" height="140" rx="8" fill="rgba(15,23,42,0.45)" />

            {/* Paper Body */}
            <rect
              x="28"
              y="16"
              width="114"
              height="140"
              rx="8"
              fill={isAccepted ? '#f8fafc' : isExpired ? '#fef3c7' : '#fff1f2'}
              stroke={isAccepted ? '#10b981' : isExpired ? '#f59e0b' : '#f43f5e'}
              strokeWidth="4"
            />

            {/* Header Strip */}
            <rect
              x="40"
              y="28"
              width="90"
              height="14"
              rx="3"
              fill={isAccepted ? '#10b981' : isExpired ? '#d97706' : '#e11d48'}
            />
            <text
              x="85"
              y="38"
              textAnchor="middle"
              fill="#ffffff"
              fontSize={event.headerStripLabel && event.headerStripLabel.length > 9 ? '7.2' : '8.5'}
              fontWeight="800"
              letterSpacing={event.headerStripLabel && event.headerStripLabel.length > 9 ? '0.6' : '1'}
            >
              {event.headerStripLabel || 'KONTRAK'}
            </text>

            {/* Contract Lines */}
            <rect x="42" y="54" width="84" height="6" rx="2" fill="#cbd5e1" />
            <rect x="42" y="67" width="70" height="6" rx="2" fill="#cbd5e1" />
            <rect x="42" y="80" width="80" height="6" rx="2" fill="#cbd5e1" />
            <rect x="42" y="93" width="54" height="6" rx="2" fill="#cbd5e1" />

            {/* Signature baseline */}
            <line x1="42" y1="132" x2="108" y2="132" stroke="#64748b" strokeWidth="2" />

            {isAccepted ? (
              <>
                {/* Wax Seal / Badge */}
                <circle cx="118" cy="128" r="13" fill="#059669" />
                <path
                  d="M112 128 L116.5 132.5 L125 123"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Animated handwritten signature */}
                <path
                  d="M44 127 C52 114, 58 134, 66 122 C72 113, 76 131, 86 120 C91 115, 96 126, 102 124"
                  fill="none"
                  stroke="#0f766e"
                  strokeWidth="3"
                  strokeLinecap="round"
                  className="animate-pxf-signature"
                />
                {/* Animated Pen */}
                <g className="animate-pxf-pen">
                  <polygon points="74,116 98,92 104,98 80,122" fill="#0f172a" />
                  <polygon points="74,116 80,122 70,126" fill="#f59e0b" />
                  <rect x="97" y="90" width="7" height="7" rx="1" transform="rotate(45 100 94)" fill="#10b981" />
                </g>
              </>
            ) : (
              <>
                {/* Big Red Cross on Contract */}
                <path
                  d="M52 60 L118 126"
                  stroke={isExpired ? '#d97706' : '#e11d48'}
                  strokeWidth="9"
                  strokeLinecap="round"
                />
                <path
                  d="M118 60 L52 126"
                  stroke={isExpired ? '#d97706' : '#e11d48'}
                  strokeWidth="9"
                  strokeLinecap="round"
                />
              </>
            )}
          </svg>

          {/* Animated Rubber Stamp */}
          <div
            className={`absolute bottom-2 right-0 px-3 py-1 rounded-md border-[3px] font-black text-base tracking-widest uppercase shadow-lg select-none animate-pxf-stamp ${
              isAccepted
                ? 'border-emerald-400 bg-emerald-950 text-emerald-300'
                : isExpired
                ? 'border-amber-400 bg-amber-950 text-amber-300'
                : 'border-rose-400 bg-rose-950 text-rose-300'
            }`}
          >
            {stampText}
          </div>
        </div>

        {/* Headline & Player Summary */}
        <div className="relative z-10 space-y-1.5">
          <h2
            className={`font-display text-2xl sm:text-3xl font-black tracking-tight uppercase ${
              isAccepted
                ? 'text-emerald-600 dark:text-emerald-400'
                : isExpired
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {headline}
          </h2>
          <p className="text-xs sm:text-sm font-medium text-[var(--pxf-text)]">
            {subtitle}
          </p>
        </div>

        {/* Info Grid */}
        <div className="relative z-10 mt-4 rounded-xl pxf-card-alt border p-3 text-xs space-y-2 text-left">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="font-bold text-[var(--pxf-text)] truncate">{event.playerName}</p>
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--pxf-text-muted)] mt-0.5">
                {event.nationality && <CountryBadge nationality={event.nationality} size={13} />}
                {event.fromClubName && <span className="truncate">| {event.fromClubName}</span>}
              </div>
            </div>
            {(event.role || event.ovr) && (
              <span className="px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-700 dark:text-sky-300 font-mono-num text-[11px] font-bold shrink-0">
                {event.role ? `${event.role}` : ''}
                {event.role && event.ovr ? ' | ' : ''}
                {event.ovr ? `${event.badgePrefix || 'OVR'} ${event.ovr}` : ''}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[var(--pxf-border)] font-mono-num text-center">
            <div>
              <span className="block text-[10px] text-[var(--pxf-text-muted)]">
                {event.feeLabel || 'Biaya'}
              </span>
              <span
                className={`font-bold text-[11px] ${
                  isFired
                    ? event.feeEurM === 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {typeof event.feeEurM === 'number'
                  ? event.feeEurM === 0 && isFired
                    ? 'Bebas Denda'
                    : formatMoney(event.feeEurM, event.currency)
                  : '-'}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[var(--pxf-text-muted)]">Gaji</span>
              <span className="font-bold text-[var(--pxf-text)] text-[11px]">
                {typeof event.wageEurK === 'number'
                  ? formatWeeklyWage(event.wageEurK, event.currency)
                  : '-'}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[var(--pxf-text-muted)]">Durasi</span>
              <span className="font-bold text-[var(--pxf-text)] text-[11px]">
                {event.dealType === 'LOAN'
                  ? '1 Musim'
                  : typeof event.contractYears === 'number'
                  ? `${event.contractYears} Thn`
                  : '-'}
              </span>
            </div>
          </div>

          {(event.targetLabel || event.clauseLabel) && (
            <div className="pt-2 border-t border-[var(--pxf-border)] text-[10.5px] space-y-0.5 text-[var(--pxf-text-muted)]">
              {event.targetLabel && (
                <p>
                  Target: <strong className="text-[var(--pxf-text)]">{event.targetLabel}</strong>
                </p>
              )}
              {event.clauseLabel && (
                <p>
                  Klausul: <strong className="text-amber-700 dark:text-amber-300">{event.clauseLabel}</strong>
                </p>
              )}
            </div>
          )}

          {event.reason && (
            <p
              className={`pt-2 border-t border-[var(--pxf-border)] text-[11px] font-medium ${
                isAccepted
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : isExpired
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              {isFired ? 'Alasan: ' : ''}
              {event.reason}
            </p>
          )}
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className={`relative z-10 mt-4 w-full py-2.5 rounded-xl font-bold text-sm text-white cursor-pointer shadow-md transition-colors ${
            isAccepted
              ? 'bg-emerald-600 hover:bg-emerald-500'
              : isExpired
              ? 'bg-amber-600 hover:bg-amber-500'
              : 'bg-rose-600 hover:bg-rose-500'
          }`}
        >
          {event.ctaLabel ||
            (typeof queueTotal === 'number' &&
            typeof queueIndex === 'number' &&
            queueIndex + 1 < queueTotal
              ? 'Lanjut'
              : 'Tutup')}
        </button>
      </div>
    </div>
  );
};
