export const PAGE_SIZE_OPTIONS = [5, 10, 20] as const;

export type PageSizeOption = (typeof PAGE_SIZE_OPTIONS)[number];

export type PageToken = number | 'ellipsis';

export interface PaginationMeta {
  totalItems: number;
  pageSize: number;
  totalPages: number;
  safePage: number;
  startIdx: number;
  endIdx: number;
  startDisplay: number;
  endDisplay: number;
}

/**
 * Computes clamped pagination bounds and 1-based display indices.
 */
export function getPaginationMeta(
  totalItems: number,
  page: number,
  pageSize: number
): PaginationMeta {
  const safeTotal = Math.max(0, Math.floor(totalItems));
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalPages = Math.max(1, Math.ceil(safeTotal / safeSize));
  const requested = Number.isFinite(page) ? Math.floor(page) : 1;
  const safePage = Math.min(Math.max(1, requested), totalPages);
  const startIdx = (safePage - 1) * safeSize;
  const endIdx = Math.min(startIdx + safeSize, safeTotal);
  const startDisplay = safeTotal === 0 ? 0 : startIdx + 1;
  const endDisplay = safeTotal === 0 ? 0 : endIdx;

  return {
    totalItems: safeTotal,
    pageSize: safeSize,
    totalPages,
    safePage,
    startIdx,
    endIdx,
    startDisplay,
    endDisplay,
  };
}

/**
 * Builds compact numbered page tokens such as:
 * - totalPages <= 7: [1, 2, 3, 4, 5, 6, 7]
 * - near start:      [1, 2, 3, 4, 'ellipsis', N]
 * - middle:          [1, 'ellipsis', p-1, p, p+1, 'ellipsis', N]
 * - near end:        [1, 'ellipsis', N-3, N-2, N-1, N]
 */
export function buildPageNumbers(currentPage: number, totalPages: number): PageToken[] {
  const safeTotal = Math.max(1, Math.floor(totalPages));
  const safeCurrent = Math.min(Math.max(1, Math.floor(currentPage)), safeTotal);

  if (safeTotal <= 6) {
    return Array.from({ length: safeTotal }, (_, i) => i + 1);
  }

  if (safeCurrent <= 3) {
    return [1, 2, 3, 4, 'ellipsis', safeTotal];
  }

  if (safeCurrent >= safeTotal - 2) {
    return [1, 'ellipsis', safeTotal - 3, safeTotal - 2, safeTotal - 1, safeTotal];
  }

  return [1, 'ellipsis', safeCurrent - 1, safeCurrent, safeCurrent + 1, 'ellipsis', safeTotal];
}

/**
 * Parses a user-entered page jump string and clamps it into [1, totalPages].
 * Returns null if input is empty or invalid.
 */
export function parsePageJump(raw: string, totalPages: number): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = Number.parseInt(trimmed, 10);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed)) return null;
  const safeTotal = Math.max(1, Math.floor(totalPages));
  return Math.min(Math.max(1, parsed), safeTotal);
}
