import assert from 'node:assert/strict';
import test from 'node:test';
import {
  compareSortValues,
  nextSortState,
  positionSortRank,
  SortState,
} from './tableSort';

test('nextSortState cycles none -> desc -> asc -> none on same column', () => {
  const s0: SortState<'ovr' | 'name'> = { key: null, dir: 'none' };
  const s1 = nextSortState(s0, 'ovr');
  assert.deepEqual(s1, { key: 'ovr', dir: 'desc' });

  const s2 = nextSortState(s1, 'ovr');
  assert.deepEqual(s2, { key: 'ovr', dir: 'asc' });

  const s3 = nextSortState(s2, 'ovr');
  assert.deepEqual(s3, { key: null, dir: 'none' });
});

test('nextSortState resets to desc when clicking a different column', () => {
  const s1 = nextSortState< 'ovr' | 'name' >({ key: 'ovr', dir: 'asc' }, 'name');
  assert.deepEqual(s1, { key: 'name', dir: 'desc' });
});

test('compareSortValues sorts numbers and strings in desc and asc directions', () => {
  assert.ok(compareSortValues(90, 75, 'desc') < 0);
  assert.ok(compareSortValues(90, 75, 'asc') > 0);
  assert.ok(compareSortValues('Mbappe', 'Alaba', 'desc') < 0);
  assert.ok(compareSortValues('Alaba', 'Mbappe', 'asc') < 0);
  assert.equal(compareSortValues(80, 80, 'desc'), 0);
  assert.ok(compareSortValues(null, 50, 'desc') > 0);
});

test('positionSortRank orders GK -> DF -> MF -> FW deterministically', () => {
  assert.ok(positionSortRank('GK') < positionSortRank('DF'));
  assert.ok(positionSortRank('DF') < positionSortRank('MF'));
  assert.ok(positionSortRank('MF') < positionSortRank('FW'));
});
