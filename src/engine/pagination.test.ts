import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildPageNumbers,
  getPaginationMeta,
  PAGE_SIZE_OPTIONS,
  parsePageJump,
} from './pagination';

describe('pagination helper', () => {
  it('exposes 5, 10, 20 per-page options in ascending order', () => {
    assert.deepEqual(PAGE_SIZE_OPTIONS, [5, 10, 20]);
  });

  it('handles empty collections safely', () => {
    const meta = getPaginationMeta(0, 3, 10);
    assert.deepEqual(meta, {
      totalItems: 0,
      pageSize: 10,
      totalPages: 1,
      safePage: 1,
      startIdx: 0,
      endIdx: 0,
      startDisplay: 0,
      endDisplay: 0,
    });
  });

  it('clamps out-of-range page numbers cleanly', () => {
    const low = getPaginationMeta(53, 0, 10);
    assert.equal(low.safePage, 1);
    assert.equal(low.startIdx, 0);
    assert.equal(low.endIdx, 10);
    assert.equal(low.totalPages, 6);

    const high = getPaginationMeta(53, 999, 10);
    assert.equal(high.safePage, 6);
    assert.equal(high.startIdx, 50);
    assert.equal(high.endIdx, 53);
    assert.equal(high.startDisplay, 51);
    assert.equal(high.endDisplay, 53);
  });

  it('calculates exact slice windows for 5, 10, and 20 per page', () => {
    const m5 = getPaginationMeta(24, 2, 5);
    assert.equal(m5.startIdx, 5);
    assert.equal(m5.endIdx, 10);
    assert.equal(m5.totalPages, 5);

    const m10 = getPaginationMeta(24, 3, 10);
    assert.equal(m10.startIdx, 20);
    assert.equal(m10.endIdx, 24);
    assert.equal(m10.totalPages, 3);

    const m20 = getPaginationMeta(24, 2, 20);
    assert.equal(m20.startIdx, 20);
    assert.equal(m20.endIdx, 24);
    assert.equal(m20.totalPages, 2);
  });

  it('builds compact numbered page tokens without duplicates', () => {
    assert.deepEqual(buildPageNumbers(1, 5), [1, 2, 3, 4, 5]);
    assert.deepEqual(buildPageNumbers(3, 6), [1, 2, 3, 4, 5, 6]);
    assert.deepEqual(buildPageNumbers(1, 20), [1, 2, 3, 4, 'ellipsis', 20]);
    assert.deepEqual(buildPageNumbers(3, 20), [1, 2, 3, 4, 'ellipsis', 20]);
    assert.deepEqual(buildPageNumbers(10, 20), [1, 'ellipsis', 9, 10, 11, 'ellipsis', 20]);
    assert.deepEqual(buildPageNumbers(18, 20), [1, 'ellipsis', 17, 18, 19, 20]);
    assert.deepEqual(buildPageNumbers(20, 20), [1, 'ellipsis', 17, 18, 19, 20]);

    for (const current of [1, 2, 3, 4, 5, 10, 17, 18, 19, 20]) {
      const nums = buildPageNumbers(current, 20).filter((t): t is number => typeof t === 'number');
      assert.equal(new Set(nums).size, nums.length);
      assert.equal(nums[0], 1);
      assert.equal(nums[nums.length - 1], 20);
    }
  });

  it('parses and clamps page jump input', () => {
    assert.equal(parsePageJump('', 12), null);
    assert.equal(parsePageJump('abc', 12), null);
    assert.equal(parsePageJump('0', 12), 1);
    assert.equal(parsePageJump('7', 12), 7);
    assert.equal(parsePageJump('99', 12), 12);
  });
});
