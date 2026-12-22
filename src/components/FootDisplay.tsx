import React from 'react';

interface FootDisplayProps {
  left: number;
  right: number;
  compact?: boolean;
  className?: string;
}

/**
 * Uniform formatter for player left/right foot ratings (1-5) across all tables, cards, and modals.
 */
export const FootDisplay: React.FC<FootDisplayProps> = ({
  left,
  right,
  compact = false,
  className = '',
}) => {
  const dominant =
    left === right ? 'Keduanya' : left > right ? 'Kiri' : 'Kanan';

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 font-mono-num text-[11px] whitespace-nowrap ${className}`}
        title={`Kaki Dominan: ${dominant} (Kiri ${left}/5 | Kanan ${right}/5)`}
      >
        <span className={left >= right ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
          Kiri {left}
        </span>
        <span className="text-slate-600">|</span>
        <span className={right >= left ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
          Kanan {right}
        </span>
      </span>
    );
  }

  return (
    <div className={`space-y-1.5 font-mono-num text-xs ${className}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-sans text-slate-300 w-11">Kiri</span>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((lvl) => (
            <span
              key={lvl}
              className={`w-3.5 h-2 rounded-xs ${
                lvl <= left
                  ? left >= right
                    ? 'bg-emerald-400'
                    : 'bg-sky-400'
                  : 'bg-slate-800'
              }`}
            />
          ))}
          <span className="ml-1 font-bold text-white w-7 text-right">{left}/5</span>
        </div>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-sans text-slate-300 w-11">Kanan</span>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((lvl) => (
            <span
              key={lvl}
              className={`w-3.5 h-2 rounded-xs ${
                lvl <= right
                  ? right >= left
                    ? 'bg-emerald-400'
                    : 'bg-sky-400'
                  : 'bg-slate-800'
              }`}
            />
          ))}
          <span className="ml-1 font-bold text-white w-7 text-right">{right}/5</span>
        </div>
      </div>
    </div>
  );
};
