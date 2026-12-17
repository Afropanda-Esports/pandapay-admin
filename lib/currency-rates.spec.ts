import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

import {
  RATE_STALE_AFTER_DAYS,
  affectedProductCount,
  managementLabel,
  rateAgeLabel,
  staleRateWarning,
} from './currency-rates.ts';

/**
 * GBP-005/010 — the Currency rates page. USD and GBP both come from the
 * oracle (read-only); nothing on it sets a rate by hand (TEST-001).
 */

const NOW = new Date('2026-10-05T12:00:00.000Z');
const daysAgo = (d: number, extraMs = 0) =>
  new Date(NOW.getTime() - d * 86_400_000 - extraMs).toISOString();

describe('managementLabel', () => {
  test('names who keeps the rate; no rate is set by hand here (TEST-001)', () => {
    assert.equal(managementLabel('ORACLE'), 'Automatic · oracle');
    assert.equal(managementLabel('MANUAL'), 'Manual');
  });
});

describe('rateAgeLabel', () => {
  test('reads as "Set … ago"', () => {
    assert.equal(rateAgeLabel(daysAgo(2), NOW), 'Set 2 days ago');
    assert.equal(rateAgeLabel(daysAgo(0, 5 * 60_000), NOW), 'Set 5 minutes ago');
  });
});

describe('staleRateWarning — DECISION Q: warn after 3 days, never block', () => {
  test('the threshold is 3 days', () => {
    assert.equal(RATE_STALE_AFTER_DAYS, 3);
  });

  test('exactly 3 days is not yet stale', () => {
    assert.equal(staleRateWarning('GBP', daysAgo(3), NOW), null);
  });

  test('older than 3 days warns, and says checkout is not blocked', () => {
    const w = staleRateWarning('GBP', daysAgo(3, 1), NOW);
    assert.ok(w);
    assert.match(w, /GBP\/NGN rate was set 3 days ago/);
    assert.match(w, /not blocked/);
  });

  test('a much older rate names its age', () => {
    assert.match(staleRateWarning('GBP', daysAgo(9), NOW)!, /9 days ago/);
  });

  test('no rate at all is not a staleness warning (the card says "not set")', () => {
    assert.equal(staleRateWarning('GBP', null, NOW), null);
  });
});

describe('affectedProductCount', () => {
  test('counts live products priced in the currency', () => {
    const products = [
      { baseCurrency: 'GBP', archivedAt: null },
      { baseCurrency: 'GBP', archivedAt: '2026-09-01T00:00:00Z' },
      { baseCurrency: 'USD', archivedAt: null },
      { baseCurrency: 'GBP' },
    ];
    assert.equal(affectedProductCount(products, 'GBP'), 2);
    assert.equal(affectedProductCount(products, 'USD'), 1);
  });
});
