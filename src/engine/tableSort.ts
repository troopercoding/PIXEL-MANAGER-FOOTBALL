export type SortDirection = 'none' | 'desc' | 'asc';

export interface SortState<K extends string = string> {
  key: K | null;
  dir: SortDirection;
}

export const EMPTY_SORT_STATE = { key: null, dir: 'none' } as const;

/**
 * 3-state sort cycle matching user UX:
 * - First click (or switching to a new column): 'desc' (top-down / highest first)
 * - Second click on same column: 'asc' (bottom-up / lowest first)
 * - Third click on same column: 'none' (back to default / normal order)
 */
export function nextSortState<K extends string>(
  prev: SortState<K>,
  clickedKey: K
): SortState<K> {
  if (prev.key !== clickedKey || prev.dir === 'none') {
    return { key: clickedKey, dir: 'desc' };
  }
  if (prev.dir === 'desc') {
    return { key: clickedKey, dir: 'asc' };
  }
  return { key: null, dir: 'none' };
}

/**
 * Compares two values (numbers or strings) in 'desc' or 'asc' direction.
 */
export function compareSortValues(
  a: number | string | null | undefined,
  b: number | string | null | undefined,
  dir: Exclude<SortDirection, 'none'>
): number {
  const aEmpty = a === null || a === undefined;
  const bEmpty = b === null || b === undefined;
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  let diff = 0;
  if (typeof a === 'number' && typeof b === 'number') {
    diff = a - b;
  } else {
    diff = String(a).localeCompare(String(b), 'id', { sensitivity: 'base' });
  }
  if (diff === 0) return 0;
  return dir === 'asc' ? diff : -diff;
}

/**
 * Returns a deterministic numeric rank for football position groups.
 */
export function positionSortRank(pos: string): number {
  switch (pos) {
    case 'GK':
      return 1;
    case 'DF':
      return 2;
    case 'MF':
      return 3;
    case 'FW':
      return 4;
    default:
      return 5;
  }
}
