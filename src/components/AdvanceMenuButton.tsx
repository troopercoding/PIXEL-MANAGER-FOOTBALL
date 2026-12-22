import React, { useEffect, useRef, useState } from 'react';
import { CalendarPlus, ChevronDown, FastForward, PlayCircle } from 'lucide-react';

interface AdvanceMenuButtonProps {
  onAdvanceDay: () => void;
  onAdvanceToMatchday: () => void;
  onSkipMatches?: () => void;
  label?: string;
  compact?: boolean;
  align?: 'left' | 'right';
  testIdPrefix?: string;
  className?: string;
}

export const AdvanceMenuButton: React.FC<AdvanceMenuButtonProps> = ({
  onAdvanceDay,
  onAdvanceToMatchday,
  onSkipMatches,
  label = 'Lanjut',
  compact = false,
  align = 'right',
  testIdPrefix = 'advance',
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleSelect = (fn: () => void) => {
    setOpen(false);
    fn();
  };

  return (
    <div ref={rootRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        data-testid={`${testIdPrefix}-menu-btn`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-bold whitespace-nowrap shadow-sm shadow-emerald-500/30 cursor-pointer transition-colors ${
          compact
            ? 'px-2.5 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs'
            : 'px-4 py-2.5 text-xs sm:text-sm rounded-xl'
        }`}
      >
        <span>{label}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          data-testid={`${testIdPrefix}-menu-dropdown`}
          className={`absolute top-full mt-1.5 z-50 w-56 rounded-xl bg-[var(--pxf-surface-solid)] border border-emerald-500/40 shadow-2xl p-1.5 space-y-1 text-left ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <button
            type="button"
            role="menuitem"
            data-testid={`${testIdPrefix}-day-option`}
            onClick={() => handleSelect(onAdvanceDay)}
            className="w-full px-2.5 py-2 rounded-lg hover:bg-sky-500/12 flex items-center gap-2.5 text-left cursor-pointer transition-colors"
          >
            <span className="w-7 h-7 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
              <CalendarPlus className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-bold text-[var(--pxf-text)]">+1 Hari</span>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            data-testid={`${testIdPrefix}-matchday-option`}
            onClick={() => handleSelect(onAdvanceToMatchday)}
            className="w-full px-2.5 py-2 rounded-lg hover:bg-emerald-500/12 flex items-center gap-2.5 text-left cursor-pointer transition-colors"
          >
            <span className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <PlayCircle className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-xs font-bold text-[var(--pxf-text)]">
                Langsung Pertandingan
              </span>
            </span>
          </button>

          {onSkipMatches && (
            <button
              type="button"
              role="menuitem"
              data-testid={`${testIdPrefix}-skip-option`}
              onClick={() => handleSelect(onSkipMatches)}
              className="w-full px-2.5 py-2 rounded-lg hover:bg-amber-500/15 flex items-center gap-2.5 text-left cursor-pointer transition-colors"
            >
              <span className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <FastForward className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-bold text-[var(--pxf-text)]">
                  Lewati Pertandingan
                </span>
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
