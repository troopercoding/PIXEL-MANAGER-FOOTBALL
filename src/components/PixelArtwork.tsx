import React from 'react';
import { KitPattern, ManagerAppearance } from '../types/game';
import { resolvePlayerAppearance } from '../utils/playerAppearance';
import { FlagIcon } from './FlagIcon';

interface ClubCrestProps {
  name: string;
  primaryColor: string;
  secondaryColor?: string;
  size?: number;
  className?: string;
}

/**
 * Renders rich heraldic football club crests without any 2-letter text initials.
 * Bespoke real-world inspired motifs for major clubs + 12 deterministic crest styles.
 */
export const ClubCrest: React.FC<ClubCrestProps> = ({
  name,
  primaryColor,
  secondaryColor = '#0f172a',
  size = 40,
  className = '',
}) => {
  const hash = Array.from(name).reduce((acc, c, i) => (acc + c.charCodeAt(0) * (i + 1)) >>> 0, 0);

  const renderRealEmblem = () => {
    switch (name) {
      case 'Real Madrid':
        return (
          <>
            <path d="M12 8 L15 3 L20 6 L25 3 L28 8 Z" fill="#f59e0b" stroke="#fbbf24" strokeWidth="0.8" />
            <circle cx="15" cy="3" r="1" fill="#ef4444" />
            <circle cx="20" cy="4.5" r="1.2" fill="#38bdf8" />
            <circle cx="25" cy="3" r="1" fill="#ef4444" />
            <circle cx="20" cy="23" r="13.5" fill="#f8fafc" stroke="#eab308" strokeWidth="2.4" />
            <circle cx="20" cy="23" r="10.2" fill="none" stroke="#1e3a8a" strokeWidth="1" />
            <line x1="11" y1="30" x2="29" y2="16" stroke="#1d4ed8" strokeWidth="4.2" />
            <circle cx="20" cy="23" r="3" fill="#eab308" />
          </>
        );
      case 'FC Barcelona':
        return (
          <>
            <path d="M6 6 H34 V20 C34 30 27 35 20 38 C13 35 6 30 6 20 Z" fill="#eab308" stroke="#facc15" strokeWidth="1.5" />
            <rect x="8.5" y="8" width="11" height="10" fill="#ffffff" />
            <rect x="13" y="8" width="2.2" height="10" fill="#dc2626" />
            <rect x="8.5" y="12" width="11" height="2.2" fill="#dc2626" />
            <rect x="20.5" y="8" width="11" height="10" fill="#facc15" />
            <rect x="22.5" y="8" width="2" height="10" fill="#dc2626" />
            <rect x="26.5" y="8" width="2" height="10" fill="#dc2626" />
            <path d="M8.5 21 H31.5 V22 C31.5 29 26 33 20 35.5 C14 33 8.5 29 8.5 22 Z" fill="#1d4ed8" />
            <rect x="13.5" y="21" width="4" height="12" fill="#b91c1c" />
            <rect x="22.5" y="21" width="4" height="12" fill="#b91c1c" />
            <rect x="8" y="18.2" width="24" height="3" fill="#f59e0b" />
            <circle cx="20" cy="27" r="3" fill="#facc15" stroke="#0f172a" strokeWidth="0.8" />
          </>
        );
      case 'Atletico Madrid':
        return (
          <>
            <path d="M7 5 H33 V22 C33 31 26 35.5 20 38 C14 35.5 7 31 7 22 Z" fill="#ffffff" stroke="#1e3a8a" strokeWidth="2.4" />
            <rect x="11" y="12" width="3.5" height="21" fill="#dc2626" />
            <rect x="18.2" y="12" width="3.5" height="23" fill="#dc2626" />
            <rect x="25.5" y="12" width="3.5" height="21" fill="#dc2626" />
            <polygon points="8,6 25,6 8,21" fill="#1e3a8a" />
            <circle cx="12" cy="10" r="1.2" fill="#ffffff" />
            <circle cx="16" cy="10" r="1.2" fill="#ffffff" />
            <circle cx="12" cy="14" r="1.2" fill="#ffffff" />
          </>
        );
      case 'Manchester City':
        return (
          <>
            <circle cx="20" cy="20" r="17" fill="#7dd3fc" stroke="#ffffff" strokeWidth="2" />
            <circle cx="20" cy="20" r="12.5" fill="#0284c7" stroke="#f8fafc" strokeWidth="1" />
            <path d="M12 19 L28 19 L25 23 L15 23 Z" fill="#f59e0b" />
            <rect x="18.5" y="11" width="3" height="8" fill="#fbbf24" />
            <polygon points="14,16 20,11 26,16" fill="#fef08a" />
            <line x1="13" y1="26" x2="27" y2="26" stroke="#ef4444" strokeWidth="3" />
          </>
        );
      case 'Arsenal':
        return (
          <>
            <path d="M7 5 H33 V21 C33 30 26 35 20 38 C14 35 7 30 7 21 Z" fill="#dc2626" stroke="#f59e0b" strokeWidth="2.2" />
            <path d="M10 8 H30 V20 C30 27 25 31 20 33.5 C15 31 10 27 10 20 Z" fill="#b91c1c" />
            <rect x="13" y="18" width="16" height="4.2" rx="1.5" fill="#facc15" />
            <circle cx="17" cy="24" r="3.6" fill="none" stroke="#facc15" strokeWidth="1.8" />
            <circle cx="17" cy="24" r="1.1" fill="#facc15" />
          </>
        );
      case 'Liverpool':
        return (
          <>
            <path d="M8 5 H32 V21 C32 30 25 35 20 38 C15 35 8 30 8 21 Z" fill="#b91c1c" stroke="#14b8a6" strokeWidth="2.2" />
            <path d="M15 27 C14 20 17 14 21 11 C22 15 25 18 24 26 Z" fill="#fef08a" />
            <path d="M11 22 L15 16 M29 22 L25 16" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" />
            <circle cx="20" cy="30" r="2.2" fill="#14b8a6" />
          </>
        );
      case 'Chelsea':
        return (
          <>
            <circle cx="20" cy="20" r="17" fill="#1d4ed8" stroke="#f8fafc" strokeWidth="2.2" />
            <circle cx="20" cy="20" r="11.5" fill="#1e40af" stroke="#facc15" strokeWidth="1.2" />
            <path d="M16 26 L17 16 L22 14 L25 17 L23 22 L25 27 Z" fill="#facc15" />
            <circle cx="21" cy="14" r="2.4" fill="#facc15" />
            <circle cx="12" cy="12" r="1.4" fill="#ef4444" />
            <circle cx="28" cy="28" r="1.4" fill="#ef4444" />
          </>
        );
      case 'Manchester United':
        return (
          <>
            <path d="M8 6 L20 2 L32 6 V22 C32 31 26 35 20 38 C14 35 8 31 8 22 Z" fill="#dc2626" stroke="#facc15" strokeWidth="2.2" />
            <path d="M12 12 H28 V21 C28 27 24 31 20 33 C16 31 12 27 12 21 Z" fill="#facc15" fillOpacity="0.22" />
            <line x1="20" y1="12" x2="20" y2="30" stroke="#facc15" strokeWidth="2.2" />
            <path d="M14 14 V19 H26 V14" fill="none" stroke="#facc15" strokeWidth="2" />
          </>
        );
      case 'Tottenham Hotspur':
        return (
          <>
            <circle cx="20" cy="20" r="16.5" fill="#f8fafc" stroke="#1e293b" strokeWidth="2.4" />
            <circle cx="20" cy="27" r="5" fill="#1e293b" />
            <path d="M19 23 L17 13 L21 9 L24 14 L21 23 Z" fill="#1e293b" />
            <circle cx="20" cy="27" r="2" fill="#f8fafc" />
          </>
        );
      case 'Brighton':
        return (
          <>
            <circle cx="20" cy="20" r="16.5" fill="#0284c7" stroke="#f8fafc" strokeWidth="2.4" />
            <circle cx="20" cy="20" r="11.5" fill="#f8fafc" stroke="#0284c7" strokeWidth="1.2" />
            <path d="M11 21 Q16 14 21 19 Q25 14 29 19" fill="none" stroke="#0284c7" strokeWidth="3" strokeLinecap="round" />
            <circle cx="20" cy="26" r="2.2" fill="#facc15" />
          </>
        );
      case 'Newcastle United':
        return (
          <>
            <path d="M7 6 H33 V22 C33 30 26 35 20 38 C14 35 7 30 7 22 Z" fill="#111827" stroke="#f8fafc" strokeWidth="2" />
            <rect x="12" y="10" width="4" height="22" fill="#f8fafc" />
            <rect x="24" y="10" width="4" height="22" fill="#f8fafc" />
            <rect x="14" y="6" width="12" height="5" fill="#eab308" />
          </>
        );
      case 'Bayern Munich':
        return (
          <>
            <circle cx="20" cy="20" r="17" fill="#dc2626" stroke="#f8fafc" strokeWidth="2.2" />
            <circle cx="20" cy="20" r="11" fill="#ffffff" stroke="#1d4ed8" strokeWidth="1.5" />
            <polygon points="20,10 28,20 20,30 12,20" fill="#0284c7" />
            <polygon points="20,14 24,20 20,26 16,20" fill="#ffffff" />
          </>
        );
      case 'Borussia Dortmund':
        return (
          <>
            <circle cx="20" cy="20" r="17" fill="#facc15" stroke="#111827" strokeWidth="2.5" />
            <circle cx="20" cy="20" r="12.5" fill="none" stroke="#111827" strokeWidth="1.8" />
            <line x1="9" y1="20" x2="31" y2="20" stroke="#111827" strokeWidth="3.2" />
            <line x1="20" y1="9" x2="20" y2="31" stroke="#111827" strokeWidth="3.2" />
            <circle cx="20" cy="20" r="4.2" fill="#facc15" stroke="#111827" strokeWidth="2" />
          </>
        );
      case 'Paris Saint-Germain':
        return (
          <>
            <circle cx="20" cy="20" r="17" fill="#1e3a8a" stroke="#f8fafc" strokeWidth="2.2" />
            <circle cx="20" cy="20" r="11.5" fill="#172554" stroke="#ef4444" strokeWidth="1.2" />
            <polygon points="20,9 25,27 22,27 20,21 18,27 15,27" fill="#ef4444" />
            <circle cx="20" cy="29" r="2" fill="#facc15" />
          </>
        );
      case 'Inter Milan':
        return (
          <>
            <circle cx="20" cy="20" r="17" fill="#0f172a" stroke="#eab308" strokeWidth="2" />
            <circle cx="20" cy="20" r="13" fill="#1d4ed8" stroke="#0f172a" strokeWidth="2" />
            <polygon points="20,9 22.8,17 31,17 24.4,21.8 27,30 20,25 13,30 15.6,21.8 9,17 17.2,17" fill="#f8fafc" />
          </>
        );
      case 'AC Milan':
        return (
          <>
            <ellipse cx="20" cy="20" rx="13" ry="17" fill="#0f172a" stroke="#f8fafc" strokeWidth="2" />
            <rect x="10" y="7" width="10" height="26" rx="4" fill="#ffffff" />
            <rect x="14" y="9" width="2.2" height="22" fill="#dc2626" />
            <rect x="10" y="18.5" width="10" height="2.2" fill="#dc2626" />
            <rect x="20" y="7" width="4" height="26" fill="#dc2626" />
            <rect x="24" y="7" width="4" height="26" fill="#111827" />
          </>
        );
      case 'Juventus':
        return (
          <>
            <path d="M8 5 H32 V22 C32 31 26 35 20 38 C14 35 8 31 8 22 Z" fill="#111827" stroke="#f8fafc" strokeWidth="2.2" />
            <rect x="13" y="8" width="4" height="22" fill="#ffffff" />
            <rect x="23" y="8" width="4" height="17" fill="#ffffff" />
            <path d="M23 25 C23 29 19 32 14 33" fill="none" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
          </>
        );
      case 'Persib Bandung':
        return (
          <>
            <path d="M7 5 H33 V21 C33 30 26 35 20 38 C14 35 7 30 7 21 Z" fill="#1d4ed8" stroke="#f8fafc" strokeWidth="2.2" />
            <polygon points="10,27 20,13 30,27" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.2" />
            <polygon points="16,27 20,17 24,27" fill="#f8fafc" />
            <circle cx="15" cy="9" r="1.4" fill="#facc15" />
            <circle cx="20" cy="8" r="1.6" fill="#facc15" />
            <circle cx="25" cy="9" r="1.4" fill="#facc15" />
          </>
        );
      case 'Persija Jakarta':
        return (
          <>
            <path d="M7 5 H33 V21 C33 30 26 35 20 38 C14 35 7 30 7 21 Z" fill="#ea580c" stroke="#f8fafc" strokeWidth="2.2" />
            <polygon points="20,9 22,25 18,25" fill="#f8fafc" />
            <rect x="14" y="25" width="12" height="3.5" fill="#f8fafc" />
            <circle cx="20" cy="8" r="2" fill="#facc15" />
          </>
        );
      case 'Persebaya Surabaya':
        return (
          <>
            <path d="M7 5 H33 V21 C33 30 26 35 20 38 C14 35 7 30 7 21 Z" fill="#16a34a" stroke="#facc15" strokeWidth="2.2" />
            <path d="M12 25 Q20 12 28 25" fill="none" stroke="#f8fafc" strokeWidth="3.2" />
            <circle cx="20" cy="14" r="3" fill="#facc15" />
            <rect x="15" y="26" width="10" height="3" fill="#f8fafc" />
          </>
        );
      case 'Bali United':
        return (
          <>
            <path d="M7 5 H33 V21 C33 30 26 35 20 38 C14 35 7 30 7 21 Z" fill="#dc2626" stroke="#111827" strokeWidth="2.2" />
            <rect x="11" y="10" width="4" height="22" fill="#111827" />
            <rect x="18" y="10" width="4" height="24" fill="#f8fafc" />
            <rect x="25" y="10" width="4" height="22" fill="#111827" />
            <circle cx="20" cy="19" r="4" fill="#facc15" stroke="#111827" strokeWidth="1.2" />
          </>
        );
      case 'Al-Hilal':
        return (
          <>
            <path d="M7 5 H33 V21 C33 30 26 35 20 38 C14 35 7 30 7 21 Z" fill="#1d4ed8" stroke="#f8fafc" strokeWidth="2.2" />
            <circle cx="20" cy="19" r="7.5" fill="#f8fafc" />
            <circle cx="22.5" cy="17.5" r="6" fill="#1d4ed8" />
            <circle cx="23.5" cy="19" r="2" fill="#facc15" />
          </>
        );
      case 'Al-Nassr':
        return (
          <>
            <path d="M7 6 H33 V22 C33 31 26 35 20 38 C14 35 7 31 7 22 Z" fill="#eab308" stroke="#1d4ed8" strokeWidth="2.4" />
            <path d="M12 10 L16 5 L20 8 L24 5 L28 10 Z" fill="#1d4ed8" />
            <polygon points="20,13 28,22 20,31 12,22" fill="#1d4ed8" />
            <circle cx="20" cy="22" r="3.5" fill="#facc15" />
          </>
        );
      case 'Inter Miami':
        return (
          <>
            <circle cx="20" cy="20" r="17" fill="#f472b6" stroke="#111827" strokeWidth="2.4" />
            <circle cx="20" cy="20" r="12" fill="#111827" stroke="#f472b6" strokeWidth="1.2" />
            <path d="M15 26 V16 L12 13 M25 26 V16 L28 13" stroke="#f472b6" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <circle cx="20" cy="21" r="2.6" fill="#f8fafc" />
          </>
        );
      default:
        return null;
    }
  };

  const bespoke = renderRealEmblem();
  const variant = hash % 10;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {bespoke ? (
        bespoke
      ) : (
        <>
          {variant === 0 && (
            <>
              <path
                d="M20 2 L35 8 V21 C35 30 27.5 35 20 38 C12.5 35 5 30 5 21 V8 Z"
                fill={primaryColor}
                stroke={secondaryColor}
                strokeWidth="2.4"
              />
              <rect x="17" y="7" width="6" height="26" fill={secondaryColor} />
              <rect x="9" y="16" width="22" height="5" fill={secondaryColor} />
              <circle cx="20" cy="18.5" r="3.4" fill="#facc15" />
            </>
          )}
          {variant === 1 && (
            <>
              <circle cx="20" cy="20" r="16.5" fill={primaryColor} stroke={secondaryColor} strokeWidth="2.5" />
              <polygon
                points="20,7 23.5,16 33,16 25.5,21.5 28.5,31 20,25.5 11.5,31 14.5,21.5 7,16 16.5,16"
                fill={secondaryColor}
              />
              <circle cx="20" cy="20" r="3" fill={primaryColor} />
            </>
          )}
          {variant === 2 && (
            <>
              <polygon
                points="20,2 36,11 36,29 20,38 4,29 4,11"
                fill={secondaryColor}
                stroke={primaryColor}
                strokeWidth="2.5"
              />
              <line x1="9" y1="29" x2="31" y2="11" stroke={primaryColor} strokeWidth="6" />
              <circle cx="20" cy="20" r="4.5" fill="#facc15" stroke={secondaryColor} strokeWidth="1.5" />
            </>
          )}
          {variant === 3 && (
            <>
              <path
                d="M7 6 H33 V21 C33 30 26 35 20 38 C14 35 7 30 7 21 Z"
                fill={primaryColor}
                stroke="#f8fafc"
                strokeWidth="2.2"
              />
              <path d="M10 13 L20 22 L30 13 V19 L20 28 L10 19 Z" fill={secondaryColor} />
              <circle cx="20" cy="11" r="2.4" fill="#facc15" />
            </>
          )}
          {variant === 4 && (
            <>
              <circle cx="20" cy="20" r="16.5" fill={primaryColor} stroke="#f8fafc" strokeWidth="2.2" />
              <rect x="13" y="6" width="4.5" height="28" fill={secondaryColor} />
              <rect x="22.5" y="6" width="4.5" height="28" fill={secondaryColor} />
              <circle cx="20" cy="20" r="5.5" fill="#f8fafc" stroke={primaryColor} strokeWidth="2" />
            </>
          )}
          {variant === 5 && (
            <>
              <polygon
                points="20,3 37,20 20,37 3,20"
                fill={primaryColor}
                stroke={secondaryColor}
                strokeWidth="2.5"
              />
              <polygon points="20,10 29,20 20,30 11,20" fill={secondaryColor} />
              <circle cx="20" cy="20" r="3.5" fill="#facc15" />
            </>
          )}
          {variant === 6 && (
            <>
              <path
                d="M8 8 L20 3 L32 8 V22 C32 30 26 35 20 38 C14 35 8 30 8 22 Z"
                fill={primaryColor}
                stroke="#facc15"
                strokeWidth="2"
              />
              <path d="M8 20 H32 V22 C32 30 26 35 20 38 C14 35 8 30 8 22 Z" fill={secondaryColor} />
              <circle cx="20" cy="20" r="4" fill="#f8fafc" stroke="#0f172a" strokeWidth="1" />
            </>
          )}
          {variant === 7 && (
            <>
              <ellipse cx="20" cy="20" rx="14" ry="17" fill={primaryColor} stroke={secondaryColor} strokeWidth="2.5" />
              <rect x="9" y="13" width="22" height="4" fill={secondaryColor} />
              <rect x="9" y="23" width="22" height="4" fill={secondaryColor} />
              <circle cx="20" cy="20" r="3" fill="#facc15" />
            </>
          )}
          {variant === 8 && (
            <>
              <path
                d="M6 6 H34 V20 C34 30 27 35 20 38 C13 35 6 30 6 20 Z"
                fill={secondaryColor}
                stroke={primaryColor}
                strokeWidth="2.4"
              />
              <path d="M13 10 L17 6 L20 9 L23 6 L27 10 Z" fill="#facc15" />
              <polygon points="20,12 28,22 20,32 12,22" fill={primaryColor} />
              <circle cx="20" cy="22" r="3.2" fill="#f8fafc" />
            </>
          )}
          {variant === 9 && (
            <>
              <circle cx="20" cy="20" r="16.5" fill={secondaryColor} stroke={primaryColor} strokeWidth="2.6" />
              <path d="M20 5 A15 15 0 0 1 20 35 Z" fill={primaryColor} />
              <circle cx="20" cy="20" r="6" fill="#0f172a" stroke="#facc15" strokeWidth="1.5" />
              <circle cx="20" cy="20" r="2.2" fill="#f8fafc" />
            </>
          )}
        </>
      )}
    </svg>
  );
};

interface JerseyKitSVGProps {
  primaryColor: string;
  secondaryColor: string;
  pattern?: KitPattern;
  label?: string;
  size?: number;
}

function isHexColorDark(hex: string): boolean {
  const clean = (hex || '').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (full.length !== 6) return true;
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.42;
}

/**
 * Renders a crisp 2.5D-styled football jersey icon for Club Home/Away/Third kits.
 */
export const JerseyKitSVG: React.FC<JerseyKitSVGProps> = ({
  primaryColor,
  secondaryColor,
  pattern = 'solid',
  label,
  size = 48,
}) => {
  const uid = React.useId().replace(/:/g, '');
  const darkKit = isHexColorDark(primaryColor);
  const rimStroke = darkKit ? 'rgba(248, 250, 252, 0.55)' : 'rgba(15, 23, 42, 0.35)';
  const plateBg = darkKit ? 'bg-slate-200/15' : 'bg-slate-900/10';
  return (
    <div className="inline-flex flex-col items-center gap-1">
      <div
        className={`rounded-lg p-1 border border-[var(--pxf-border)] ${plateBg} flex items-center justify-center`}
      >
        <svg
          width={size - 6}
          height={size - 6}
          viewBox="0 0 44 44"
          className="shrink-0"
          aria-label={label ? `Jersey ${label}` : 'Jersey Klub'}
        >
          <defs>
            <clipPath id={`shirt-${uid}`}>
              <path d="M14 6 L22 10 L30 6 L40 13 L35 21 L32 19 V38 H12 V19 L9 21 L4 13 Z" />
            </clipPath>
          </defs>
          <g clipPath={`url(#shirt-${uid})`}>
            <rect x="0" y="0" width="44" height="44" fill={primaryColor} />
            {pattern === 'stripes' && (
              <>
                <rect x="13" y="4" width="4" height="36" fill={secondaryColor} />
                <rect x="20" y="4" width="4" height="36" fill={secondaryColor} />
                <rect x="27" y="4" width="4" height="36" fill={secondaryColor} />
              </>
            )}
            {pattern === 'hoops' && (
              <>
                <rect x="4" y="13" width="36" height="4.5" fill={secondaryColor} />
                <rect x="4" y="22" width="36" height="4.5" fill={secondaryColor} />
                <rect x="4" y="31" width="36" height="4.5" fill={secondaryColor} />
              </>
            )}
            {pattern === 'sash' && (
              <polygon points="8,36 30,6 36,10 14,40" fill={secondaryColor} />
            )}
            {pattern === 'halves' && (
              <rect x="22" y="4" width="18" height="36" fill={secondaryColor} />
            )}
            {pattern === 'chevron' && (
              <polygon points="10,16 22,25 34,16 34,21 22,30 10,21" fill={secondaryColor} />
            )}
          </g>
          <path
            d="M14 6 L22 10 L30 6 L40 13 L35 21 L32 19 V38 H12 V19 L9 21 L4 13 Z"
            fill="none"
            stroke={rimStroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M16 6 Q22 12 28 6"
            fill="none"
            stroke={secondaryColor === primaryColor ? rimStroke : secondaryColor}
            strokeWidth="2.1"
          />
        </svg>
      </div>
      {label && (
        <span className="text-[10px] font-semibold text-[var(--pxf-text-muted)] tracking-wide">
          {label}
        </span>
      )}
    </div>
  );
};

interface ManagerPixelAvatarProps {
  appearance: ManagerAppearance;
  size?: number;
  className?: string;
}

export const ManagerPixelAvatar: React.FC<ManagerPixelAvatarProps> = ({
  appearance,
  size = 72,
  className = '',
}) => {
  const {
    skinTone,
    bgColor = '#e2e8f0',
    hairStyle,
    hairColor,
    suitColor,
    outfitStyle = 'suit',
    accessory = 'none',
    glasses,
    glassesStyle,
    glassesColor = '#1e293b',
    beard,
    facialHair,
    eyeStyle = 'normal',
    mouthStyle = 'neutral',
  } = appearance;

  const resolvedGlassesStyle = glassesStyle ?? (glasses ? 'square' : 'none');
  const resolvedFacialHair = facialHair ?? (beard ? 'beard_mustache' : 'none');

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`rounded-xl border border-slate-500 shrink-0 ${className}`}
      aria-label="Avatar Manager Pixel"
    >
      {/* Studio Backdrop (default slate-light so dark hair stands out cleanly) */}
      <rect width="16" height="16" fill={bgColor} />
      <rect x="0" y="13" width="16" height="3" fill="#0f172a" fillOpacity="0.08" />

      {/* Outfit */}
      <rect x="3" y="11" width="10" height="5" fill={suitColor} />
      {outfitStyle === 'suit' && (
        <>
          <rect x="6" y="11" width="4" height="5" fill="#f8fafc" />
          <rect x="7" y="12" width="2" height="4" fill="#0f172a" />
        </>
      )}
      {outfitStyle === 'tracksuit' && (
        <>
          <rect x="7" y="11" width="2" height="5" fill="#f8fafc" fillOpacity="0.85" />
          <rect x="3" y="11" width="2" height="1" fill="#f8fafc" fillOpacity="0.65" />
          <rect x="11" y="11" width="2" height="1" fill="#f8fafc" fillOpacity="0.65" />
        </>
      )}
      {outfitStyle === 'turtleneck' && (
        <>
          <rect x="6" y="10" width="4" height="2" fill={suitColor} />
          <rect x="5" y="12" width="6" height="4" fill="#0f172a" fillOpacity="0.28" />
        </>
      )}

      {/* Neck & Face */}
      <rect x="6" y="9" width="4" height="2" fill={skinTone} />
      <rect x="5" y="4" width="6" height="6" fill={skinTone} />
      {/* Ears */}
      <rect x="4" y="6" width="1" height="2" fill={skinTone} />
      <rect x="11" y="6" width="1" height="2" fill={skinTone} />

      {/* Hair Styles (10 variations) */}
      {hairStyle === 'short' && (
        <>
          <rect x="5" y="3" width="6" height="2" fill={hairColor} />
          <rect x="4" y="4" width="1" height="2" fill={hairColor} />
          <rect x="11" y="4" width="1" height="2" fill={hairColor} />
        </>
      )}
      {hairStyle === 'fade' && (
        <>
          <rect x="5" y="2" width="6" height="2" fill={hairColor} />
          <rect x="5" y="4" width="1" height="1" fill={hairColor} />
          <rect x="10" y="4" width="1" height="1" fill={hairColor} />
        </>
      )}
      {hairStyle === 'curly' && (
        <>
          <rect x="4" y="2" width="8" height="2" fill={hairColor} />
          <rect x="4" y="4" width="1" height="3" fill={hairColor} />
          <rect x="11" y="4" width="1" height="3" fill={hairColor} />
          <rect x="6" y="1" width="4" height="1" fill={hairColor} />
        </>
      )}
      {hairStyle === 'pompadour' && (
        <>
          <rect x="4" y="1" width="7" height="2" fill={hairColor} />
          <rect x="5" y="3" width="6" height="1" fill={hairColor} />
          <rect x="11" y="4" width="1" height="2" fill={hairColor} />
        </>
      )}
      {hairStyle === 'long' && (
        <>
          <rect x="4" y="2" width="8" height="2" fill={hairColor} />
          <rect x="4" y="4" width="1" height="6" fill={hairColor} />
          <rect x="11" y="4" width="1" height="6" fill={hairColor} />
        </>
      )}
      {hairStyle === 'buzz' && (
        <rect x="5" y="3" width="6" height="1" fill={hairColor} fillOpacity="0.88" />
      )}
      {hairStyle === 'undercut' && (
        <>
          <rect x="5" y="1" width="6" height="2" fill={hairColor} />
          <rect x="4" y="3" width="8" height="1" fill={hairColor} />
          <rect x="4" y="4" width="1" height="1" fill={hairColor} fillOpacity="0.5" />
          <rect x="11" y="4" width="1" height="1" fill={hairColor} fillOpacity="0.5" />
        </>
      )}
      {hairStyle === 'afro' && (
        <>
          <rect x="4" y="1" width="8" height="3" fill={hairColor} />
          <rect x="3" y="2" width="1" height="4" fill={hairColor} />
          <rect x="12" y="2" width="1" height="4" fill={hairColor} />
        </>
      )}
      {hairStyle === 'sidepart' && (
        <>
          <rect x="5" y="2" width="6" height="2" fill={hairColor} />
          <rect x="4" y="3" width="2" height="2" fill={hairColor} />
          <rect x="10" y="3" width="2" height="1" fill={hairColor} />
          <rect x="7" y="4" width="3" height="1" fill={hairColor} />
        </>
      )}

      {/* Cap Accessory */}
      {accessory === 'cap' && (
        <>
          <rect x="4" y="2" width="8" height="2" fill={suitColor} />
          <rect x="4" y="4" width="9" height="1" fill="#f8fafc" fillOpacity="0.85" />
        </>
      )}

      {/* Eyebrows & Eyes */}
      {eyeStyle === 'sharp' && (
        <>
          <rect x="5" y="5" width="2" height="1" fill={hairColor} fillOpacity="0.7" />
          <rect x="9" y="5" width="2" height="1" fill={hairColor} fillOpacity="0.7" />
          <rect x="6" y="6" width="1" height="1" fill="#0f172a" />
          <rect x="9" y="6" width="1" height="1" fill="#0f172a" />
        </>
      )}
      {eyeStyle === 'relaxed' && (
        <>
          <rect x="6" y="6" width="1" height="1" fill="#1e293b" />
          <rect x="9" y="6" width="1" height="1" fill="#1e293b" />
          <rect x="6" y="5" width="1" height="1" fill={skinTone} />
          <rect x="9" y="5" width="1" height="1" fill={skinTone} />
        </>
      )}
      {eyeStyle === 'determined' && (
        <>
          <rect x="6" y="5" width="2" height="1" fill="#0f172a" fillOpacity="0.65" />
          <rect x="8" y="5" width="2" height="1" fill="#0f172a" fillOpacity="0.65" />
          <rect x="6" y="6" width="1" height="1" fill="#0f172a" />
          <rect x="9" y="6" width="1" height="1" fill="#0f172a" />
        </>
      )}
      {eyeStyle === 'normal' && (
        <>
          <rect x="6" y="6" width="1" height="1" fill="#0f172a" />
          <rect x="9" y="6" width="1" height="1" fill="#0f172a" />
        </>
      )}

      {/* Facial Hair (Separated Mustache / Beard+Mustache / Goatee / Stubble) */}
      {resolvedFacialHair === 'stubble' && (
        <rect x="5" y="8" width="6" height="2" fill={hairColor} fillOpacity="0.32" />
      )}
      {resolvedFacialHair === 'mustache' && (
        <rect x="6" y="7" width="4" height="1" fill={hairColor} fillOpacity="0.92" />
      )}
      {resolvedFacialHair === 'goatee' && (
        <>
          <rect x="6" y="7" width="4" height="1" fill={hairColor} fillOpacity="0.88" />
          <rect x="7" y="9" width="2" height="1" fill={hairColor} fillOpacity="0.92" />
        </>
      )}
      {resolvedFacialHair === 'beard_mustache' && (
        <>
          <rect x="6" y="7" width="4" height="1" fill={hairColor} fillOpacity="0.9" />
          <rect x="5" y="8" width="6" height="2" fill={hairColor} fillOpacity="0.88" />
        </>
      )}

      {/* Mouth Style */}
      {mouthStyle === 'neutral' && (
        <rect x="7" y="8" width="2" height="1" fill="#7c2d12" fillOpacity="0.6" />
      )}
      {mouthStyle === 'smile' && (
        <>
          <rect x="7" y="8" width="2" height="1" fill="#f8fafc" />
          <rect x="6" y="8" width="1" height="1" fill="#7c2d12" fillOpacity="0.55" />
          <rect x="9" y="8" width="1" height="1" fill="#7c2d12" fillOpacity="0.55" />
        </>
      )}
      {mouthStyle === 'smirk' && (
        <>
          <rect x="7" y="8" width="2" height="1" fill="#7c2d12" fillOpacity="0.65" />
          <rect x="9" y="7" width="1" height="1" fill="#7c2d12" fillOpacity="0.55" />
        </>
      )}
      {mouthStyle === 'serious' && (
        <rect x="6" y="8" width="4" height="1" fill="#7c2d12" fillOpacity="0.65" />
      )}

      {/* Glasses (Round or Square with custom frame color) */}
      {resolvedGlassesStyle === 'square' && (
        <>
          <rect x="5" y="5" width="3" height="2" fill={glassesColor} fillOpacity="0.45" />
          <rect x="8" y="5" width="3" height="2" fill={glassesColor} fillOpacity="0.45" />
          <rect x="5" y="5" width="3" height="1" fill={glassesColor} />
          <rect x="8" y="5" width="3" height="1" fill={glassesColor} />
          <rect x="7" y="6" width="2" height="1" fill={glassesColor} />
        </>
      )}
      {resolvedGlassesStyle === 'round' && (
        <>
          <rect x="5" y="6" width="2" height="1" fill="#bae6fd" fillOpacity="0.55" />
          <rect x="9" y="6" width="2" height="1" fill="#bae6fd" fillOpacity="0.55" />
          <rect x="5" y="5" width="2" height="1" fill={glassesColor} />
          <rect x="9" y="5" width="2" height="1" fill={glassesColor} />
          <rect x="5" y="7" width="2" height="1" fill={glassesColor} fillOpacity="0.7" />
          <rect x="9" y="7" width="2" height="1" fill={glassesColor} fillOpacity="0.7" />
          <rect x="7" y="6" width="2" height="1" fill={glassesColor} />
        </>
      )}

      {/* Headset */}
      {accessory === 'headset' && (
        <>
          <rect x="4" y="5" width="1" height="3" fill="#38bdf8" />
          <rect x="11" y="5" width="1" height="3" fill="#38bdf8" />
          <rect x="4" y="7" width="3" height="1" fill="#94a3b8" />
        </>
      )}

      {/* Whistle Lanyard */}
      {accessory === 'whistle' && (
        <>
          <rect x="6" y="10" width="1" height="3" fill="#facc15" />
          <rect x="9" y="10" width="1" height="3" fill="#facc15" />
          <rect x="7" y="13" width="2" height="1" fill="#e2e8f0" />
        </>
      )}
    </svg>
  );
};

export interface PlayerVisualTraits {
  skin: string;
  hair: string;
  hairStyleIndex: number;
  hasFacialHair: boolean;
  hasBeardFull: boolean;
}

export function getPlayerVisualTraits(name: string, nationality?: string): PlayerVisualTraits {
  const hash = Array.from(name).reduce((acc, c, i) => (acc + c.charCodeAt(0) * (i + 3)) >>> 0, 17);
  const resolved = resolvePlayerAppearance(name, nationality);
  return {
    skin: resolved.skin,
    hair: resolved.hair,
    hairStyleIndex: resolved.styleIdx,
    hasFacialHair: ((hash >>> 6) % 5) === 0 || ((hash >>> 6) % 5) === 2,
    hasBeardFull: ((hash >>> 6) % 5) === 2,
  };
}

interface PlayerPixelAvatarProps {
  name: string;
  kitColor: string;
  secondaryColor?: string;
  kitPattern?: KitPattern;
  size?: number;
  nationality?: string;
  outfit?: 'jersey' | 'tuxedo';
  bowtieColor?: string;
}

export const PlayerPixelAvatar: React.FC<PlayerPixelAvatarProps> = ({
  name,
  kitColor,
  secondaryColor = '#f8fafc',
  kitPattern = 'solid',
  size = 36,
  nationality,
  outfit = 'jersey',
  bowtieColor = '#eab308',
}) => {
  const { skin, hair, hairStyleIndex, hasFacialHair, hasBeardFull } = getPlayerVisualTraits(
    name,
    nationality
  );

  const svgEl = (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`rounded-lg shrink-0 ${
        outfit === 'tuxedo'
          ? 'bg-slate-950 border border-amber-400/70 shadow-md'
          : 'bg-slate-800 border border-slate-600'
      }`}
      aria-hidden="true"
    >
      <rect
        width="16"
        height="16"
        fill={outfit === 'tuxedo' ? '#f59e0b' : '#cbd5e1'}
        fillOpacity={outfit === 'tuxedo' ? '0.09' : '0.16'}
      />
      {outfit === 'tuxedo' ? (
        <>
          {/* Formal Tuxedo Suit Jacket */}
          <rect x="2" y="11" width="12" height="5" fill="#0f172a" />
          <rect x="2" y="11" width="2" height="5" fill="#1e293b" />
          <rect x="12" y="11" width="2" height="5" fill="#1e293b" />
          {/* Crisp White Dress Shirt */}
          <rect x="6" y="11" width="4" height="5" fill="#f8fafc" />
          {/* Satin Lapels */}
          <rect x="5" y="11" width="1" height="4" fill="#334155" />
          <rect x="10" y="11" width="1" height="4" fill="#334155" />
          <rect x="6" y="14" width="1" height="2" fill="#0f172a" />
          <rect x="9" y="14" width="1" height="2" fill="#0f172a" />
          {/* Bowtie / Gala Tie */}
          <rect x="6" y="11" width="1" height="1" fill={bowtieColor} />
          <rect x="7" y="11" width="2" height="1" fill={bowtieColor} fillOpacity="0.9" />
          <rect x="9" y="11" width="1" height="1" fill={bowtieColor} />
          {/* Shirt buttons */}
          <rect x="7" y="13" width="2" height="1" fill="#0f172a" fillOpacity="0.22" />
          {/* Gold Pocket Square */}
          <rect x="10" y="13" width="2" height="1" fill="#facc15" />
        </>
      ) : (
        <>
          {/* Club Kit Base */}
          <rect x="3" y="11" width="10" height="5" fill={kitColor} />
          {kitPattern === 'stripes' && (
            <>
              <rect x="5" y="11" width="2" height="5" fill={secondaryColor} />
              <rect x="9" y="11" width="2" height="5" fill={secondaryColor} />
            </>
          )}
          {kitPattern === 'hoops' && (
            <>
              <rect x="3" y="12" width="10" height="1" fill={secondaryColor} />
              <rect x="3" y="14" width="10" height="1" fill={secondaryColor} />
            </>
          )}
          {kitPattern === 'halves' && (
            <rect x="8" y="11" width="5" height="5" fill={secondaryColor} />
          )}
          {kitPattern === 'sash' && (
            <>
              <rect x="4" y="11" width="2" height="2" fill={secondaryColor} />
              <rect x="6" y="12" width="2" height="2" fill={secondaryColor} />
              <rect x="8" y="13" width="2" height="2" fill={secondaryColor} />
              <rect x="10" y="14" width="2" height="2" fill={secondaryColor} />
            </>
          )}
          {kitPattern === 'chevron' && (
            <>
              <rect x="4" y="12" width="2" height="1" fill={secondaryColor} />
              <rect x="6" y="13" width="4" height="1" fill={secondaryColor} />
              <rect x="10" y="12" width="2" height="1" fill={secondaryColor} />
            </>
          )}
          {/* Collar & Sleeves */}
          <rect x="6" y="11" width="4" height="1" fill={secondaryColor} fillOpacity="0.85" />
          <rect x="3" y="11" width="1" height="2" fill={secondaryColor} fillOpacity="0.7" />
          <rect x="12" y="11" width="1" height="2" fill={secondaryColor} fillOpacity="0.7" />
        </>
      )}

      {/* Neck & Head */}
      <rect x="6" y="9" width="4" height="2" fill={skin} />
      <rect x="5" y="4" width="6" height="5" fill={skin} />

      {/* Deterministic Hair Styles */}
      {hairStyleIndex === 0 && <rect x="5" y="3" width="6" height="2" fill={hair} />}
      {hairStyleIndex === 1 && (
        <>
          <rect x="5" y="2" width="6" height="2" fill={hair} />
          <rect x="4" y="4" width="1" height="2" fill={hair} />
          <rect x="11" y="4" width="1" height="2" fill={hair} />
        </>
      )}
      {hairStyleIndex === 2 && (
        <>
          <rect x="4" y="2" width="8" height="2" fill={hair} />
          <rect x="4" y="4" width="1" height="3" fill={hair} />
          <rect x="11" y="4" width="1" height="3" fill={hair} />
        </>
      )}
      {hairStyleIndex === 3 && <rect x="5" y="3" width="6" height="1" fill={hair} fillOpacity="0.85" />}
      {hairStyleIndex === 4 && (
        <>
          <rect x="5" y="2" width="5" height="2" fill={hair} />
          <rect x="10" y="3" width="2" height="1" fill={hair} />
        </>
      )}
      {/* hairStyleIndex === 5 -> clean buzz/bald */}

      {/* Eyes */}
      <rect x="6" y="6" width="1" height="1" fill="#0f172a" />
      <rect x="9" y="6" width="1" height="1" fill="#0f172a" />

      {/* Unique Facial Hair */}
      {hasFacialHair && !hasBeardFull && (
        <rect x="6" y="8" width="4" height="1" fill={hair} fillOpacity="0.7" />
      )}
      {hasBeardFull && (
        <rect x="5" y="8" width="6" height="2" fill={hair} fillOpacity="0.82" />
      )}
    </svg>
  );

  if (!nationality) return svgEl;

  return (
    <div className="relative inline-flex shrink-0">
      {svgEl}
      <span className="absolute -bottom-1 -right-1">
        <FlagIcon country={nationality} size={14} />
      </span>
    </div>
  );
};
