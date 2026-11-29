import assert from 'node:assert/strict';
import { test } from 'node:test';

import { canVerifyManualPayment } from './manual-payment-verify.ts';

const now = new Date('2026-11-28T15:00:00.000Z');
const past = '2026-11-28T14:00:00.000Z';
const future = '2026-11-28T18:00:00.000Z';

test('an operator can verify a payment inside its window', () => {
  for (const attemptStatus of ['AWAITING', 'REPORTED', 'UNDER_REVIEW', 'NEEDS_ACTION']) {
    assert.equal(canVerifyManualPayment({ canManage: true, expiresAt: future, attemptStatus }, now), true);
  }
});

test('PAY-028: a held claim stays verifiable after the window closes', () => {
  for (const attemptStatus of ['REPORTED', 'UNDER_REVIEW', 'NEEDS_ACTION']) {
    assert.equal(canVerifyManualPayment({ canManage: true, expiresAt: past, attemptStatus }, now), true);
  }
});

test('an unreported payment is not verifiable after the window closes', () => {
  assert.equal(canVerifyManualPayment({ canManage: true, expiresAt: past, attemptStatus: 'AWAITING' }, now), false);
});

test('a finished attempt is never verifiable', () => {
  for (const attemptStatus of ['CONFIRMED', 'REJECTED', 'EXPIRED']) {
    assert.equal(canVerifyManualPayment({ canManage: true, expiresAt: future, attemptStatus }, now), false);
  }
});

test('only someone who can manage orders can verify', () => {
  assert.equal(canVerifyManualPayment({ canManage: false, expiresAt: future, attemptStatus: 'REPORTED' }, now), false);
});

test('a payment with no expiry is treated as open', () => {
  assert.equal(canVerifyManualPayment({ canManage: true, expiresAt: null, attemptStatus: 'AWAITING' }, now), true);
});
