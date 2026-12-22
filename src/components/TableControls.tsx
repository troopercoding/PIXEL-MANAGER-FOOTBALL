import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import {
  buildPageNumbers,
  getPaginationMeta,
  PAGE_SIZE_OPTIONS,
  PageSizeOption,
  parsePageJump,
} from '../engine/pagination';
import { SortState } from '../engine/tableSort';

interface CornerSearchButtonProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

/**
 * Compact magnifying glass icon placed at the corner of cards/headers.
 * Clicking expands a sleek inline search input; closing clears/collapses it.
 */
export const CornerSearchButton: React.FC<CornerSearchButtonProps> = ({
  value,
  onChange,
  placeholder = 'Cari...',
  ariaLabel = 'Cari',
  className = '',
}) => {
  const [expanded, setExpanded] = useState(Boolean(value));
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (expanded) {
      inputRef.current?.focus();
    }
  }, [expanded]);

  useEffect(() => {
    if (value && !expanded) {
      setExpanded(true);
    }
  }, [value, expanded]);

  if (!expanded) {
    return (
      <button
        type="button"
        onClick={() => setExpanded(true)}
        aria-label={ariaLabel}
        title={ariaLabel}
        className={`w-8 h-8 rounded-full pxf-card-alt border border-[var(--pxf-border)] hover:border-sky-500/70 hover:text-sky-600 dark:hover:text-sky-300 flex items-center justify-center text-[var(--pxf-text-muted)] transition-colors cursor-pointer shrink-0 ${className}`}
      >
        <Search className="w-4 h-4" />
      </button>
    );
  }

  return (
    <div
      className={`flex items-center gap-1 rounded-full pxf-input border border-sky-500/60 px-2.5 py-1 shadow-xs max-w-full ${className}`}
    >
      <Search className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            onChange('');
            setExpanded(false);
          }
        }}
        className="bg-transparent text-xs text-[var(--pxf-text)] focus:outline-none w-28 sm:w-40"
      />
      <button
        type="button"
        onClick={() => {
          if (value) {
            onChange('');
            inputRef.current?.focus();
          } else {
            setExpanded(false);
          }
        }}
        aria-label={value ? 'Hapus pencarian' : 'Tutup pencarian'}
        className="w-5 h-5 rounded-full hover:bg-slate-500/15 flex items-center justify-center text-[var(--pxf-text-muted)] cursor-pointer shrink-0"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

interface SortArrowIconProps {
  active: boolean;
  dir: 'none' | 'desc' | 'asc';
}

const SortArrowIcon: React.FC<SortArrowIconProps> = ({ active, dir }) => {
  if (!active || dir === 'none') {
    return <ArrowUpDown className="w-3 h-3 opacity-45 group-hover:opacity-90 shrink-0" />;
  }
  if (dir === 'desc') {
    return <ArrowDown className="w-3 h-3 text-sky-600 dark:text-sky-400 shrink-0" />;
  }
  return <ArrowUp className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />;
};

interface SortableThProps<K extends string> {
  label: string;
  sortKey: K;
  sortState: SortState<K>;
  onSort: (key: K) => void;
  align?: 'left' | 'center' | 'right';
  className?: string;
}

/**
 * Clickable table header cell supporting 3-state arrow sorting:
 * click 1 -> desc (↓), click 2 -> asc (↑), click 3 -> default (↕).
 */
export function SortableTh<K extends string>({
  label,
  sortKey,
  sortState,
  onSort,
  align = 'left',
  className = '',
}: SortableThProps<K>) {
  const isActive = sortState.key === sortKey && sortState.dir !== 'none';
  const ariaSort = isActive
    ? sortState.dir === 'desc'
      ? 'descending'
      : 'ascending'
    : 'none';
  const justifyCls =
    align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : 'justify-start';
  const textCls =
    align === 'center' ? 'text-center' : align === 'right' ? 'text-right' : 'text-left';

  return (
    <th
      aria-sort={ariaSort}
      className={`${textCls} select-none ${className}`}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        title={`Urutkan ${label} (${
          !isActive ? 'Turun' : sortState.dir === 'desc' ? 'Naik' : 'Normal'
        })`}
        className={`group inline-flex items-center gap-1 font-bold transition-colors cursor-pointer whitespace-nowrap ${justifyCls} ${
          isActive
            ? sortState.dir === 'desc'
              ? 'text-sky-700 dark:text-sky-300'
              : 'text-emerald-700 dark:text-emerald-300'
            : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)]'
        }`}
      >
        <span>{label}</span>
        <SortArrowIcon active={isActive} dir={sortState.dir} />
      </button>
    </th>
  );
}

interface SortableHeaderButtonProps<K extends string> {
  label: string;
  sortKey: K;
  sortState: SortState<K>;
  onSort: (key: K) => void;
  className?: string;
}

/**
 * Compact clickable arrow-sort chip for card/list headers (e.g., Transfer Market & Staff Market).
 */
export function SortableHeaderButton<K extends string>({
  label,
  sortKey,
  sortState,
  onSort,
  className = '',
}: SortableHeaderButtonProps<K>) {
  const isActive = sortState.key === sortKey && sortState.dir !== 'none';
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      aria-pressed={isActive}
      className={`group inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
        isActive
          ? sortState.dir === 'desc'
            ? 'bg-sky-500/15 border-sky-500/45 text-sky-700 dark:text-sky-300'
            : 'bg-emerald-500/15 border-emerald-500/45 text-emerald-700 dark:text-emerald-300'
          : 'pxf-card-alt border-[var(--pxf-border)] text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)] hover:border-sky-500/40'
      } ${className}`}
    >
      <span>{label}</span>
      <SortArrowIcon active={isActive} dir={sortState.dir} />
    </button>
  );
}

interface PaginationBarProps {
  page: number;
  totalItems: number;
  pageSize: PageSizeOption;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange: (nextSize: PageSizeOption) => void;
  compact?: boolean;
  pageSizeOptions?: readonly PageSizeOption[];
  ariaLabel?: string;
}

/**
 * Compact numbered pagination footer with per-page toggle (5 | 10 | 20)
 * and optional direct page jump input for large lists.
 */
export const PaginationBar: React.FC<PaginationBarProps> = ({
  page,
  totalItems,
  pageSize,
  onPageChange,
  onPageSizeChange,
  compact = false,
  pageSizeOptions = PAGE_SIZE_OPTIONS,
  ariaLabel = 'Navigasi halaman',
}) => {
  const [jumpText, setJumpText] = useState('');
  const meta = getPaginationMeta(totalItems, page, pageSize);
  const tokens = buildPageNumbers(meta.safePage, meta.totalPages);

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const target = parsePageJump(jumpText, meta.totalPages);
    if (target !== null) {
      onPageChange(target);
      setJumpText('');
    }
  };

  return (
    <div
      aria-label={ariaLabel}
      className={`border-t border-[var(--pxf-border)] pxf-card-alt ${
        compact ? 'px-3 py-2 space-y-2' : 'px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5'
      } text-[11px]`}
    >
      <div className="flex items-center justify-between sm:justify-start gap-2.5">
        <span className="font-mono-num text-[var(--pxf-text-muted)] whitespace-nowrap">
          {meta.startDisplay}–{meta.endDisplay} / {meta.totalItems.toLocaleString('id-ID')}
        </span>
        <div
          className="inline-flex items-center rounded-lg border border-[var(--pxf-border)] overflow-hidden bg-[var(--pxf-card)]"
          role="group"
          aria-label="Jumlah pemain per halaman"
        >
          {pageSizeOptions.map((opt) => {
            const active = opt === pageSize;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => onPageSizeChange(opt)}
                aria-pressed={active}
                title={`Tampilkan ${opt} pemain per halaman`}
                className={`px-2 py-0.5 font-mono-num font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white'
                    : 'text-[var(--pxf-text-muted)] hover:text-[var(--pxf-text)] hover:bg-sky-500/10'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      </div>

      <div className={`flex flex-wrap items-center gap-1 ${compact ? 'justify-between' : 'justify-end'}`}>
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={meta.safePage <= 1}
            onClick={() => onPageChange(meta.safePage - 1)}
            aria-label="Halaman sebelumnya"
            className="w-7 h-7 rounded-lg border border-[var(--pxf-border)] pxf-card flex items-center justify-center text-[var(--pxf-text)] hover:border-sky-500/60 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          {tokens.map((tok, idx) =>
            tok === 'ellipsis' ? (
              <span
                key={`el-${idx}`}
                className="px-1 text-[var(--pxf-text-muted)] select-none"
                aria-hidden="true"
              >
                …
              </span>
            ) : (
              <button
                key={tok}
                type="button"
                onClick={() => onPageChange(tok)}
                aria-current={tok === meta.safePage ? 'page' : undefined}
                className={`min-w-7 h-7 px-1.5 rounded-lg font-mono-num font-bold border transition-colors cursor-pointer ${
                  tok === meta.safePage
                    ? 'bg-gradient-to-r from-sky-600 to-emerald-600 border-transparent text-white shadow-xs'
                    : 'pxf-card border-[var(--pxf-border)] text-[var(--pxf-text)] hover:border-sky-500/60'
                }`}
              >
                {tok}
              </button>
            )
          )}

          <button
            type="button"
            disabled={meta.safePage >= meta.totalPages}
            onClick={() => onPageChange(meta.safePage + 1)}
            aria-label="Halaman berikutnya"
            className="w-7 h-7 rounded-lg border border-[var(--pxf-border)] pxf-card flex items-center justify-center text-[var(--pxf-text)] hover:border-sky-500/60 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {meta.totalPages > 6 && (
          <form onSubmit={handleJumpSubmit} className="inline-flex items-center gap-1 ml-1">
            <input
              type="number"
              min={1}
              max={meta.totalPages}
              inputMode="numeric"
              value={jumpText}
              onChange={(e) => setJumpText(e.target.value)}
              placeholder="Hal"
              aria-label="Lompat ke halaman"
              className="w-12 h-7 px-1.5 rounded-lg pxf-input border border-[var(--pxf-border)] text-[11px] font-mono-num text-center text-[var(--pxf-text)] focus:outline-none focus:border-sky-500/70"
            />
            <button
              type="submit"
              className="h-7 px-2 rounded-lg pxf-card border border-[var(--pxf-border)] hover:border-emerald-500/60 text-[10px] font-bold text-[var(--pxf-text)] cursor-pointer transition-colors"
            >
              Ke
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

