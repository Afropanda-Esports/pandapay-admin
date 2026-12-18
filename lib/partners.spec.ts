import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  PARTNER_SCOPES,
  PARTNER_SCOPE_VALUES,
  isValidIpRule,
  keyState,
  maskedKey,
  parseIpAllowlist,
  scopeLabel,
} from './partners.ts';

test('accepts single IPs and CIDR subnets, IPv4 and IPv6', () => {
  for (const rule of ['203.0.113.7', '203.0.113.0/24', '10.0.0.0/8', '2001:db8::1', '2001:db8::/32']) {
    assert.equal(isValidIpRule(rule), true, rule);
  }
});

test('refuses malformed rules and catch-all ranges', () => {
  for (const rule of ['', '203.0.113', '256.1.1.1', '203.0.113.0/33', '0.0.0.0/0', '::/0', 'abc', '1.2.3.4/24/1']) {
    assert.equal(isValidIpRule(rule), false, rule);
  }
});

test('parses one rule per line or comma, dropping blanks and duplicates', () => {
  const { rules, invalid } = parseIpAllowlist(
    '203.0.113.0/24\n\n 198.51.100.9 , 203.0.113.0/24\nnope\n',
  );
  assert.deepEqual(rules, ['203.0.113.0/24', '198.51.100.9']);
  assert.deepEqual(invalid, ['nope']);
});

test('an empty allowlist means any address', () => {
  assert.deepEqual(parseIpAllowlist('  \n '), { rules: [], invalid: [] });
});

test('key state: revoked beats expired beats active', () => {
  const now = new Date('2026-12-13T12:00:00Z');
  assert.equal(keyState({ revokedAt: null, expiresAt: null }, now), 'active');
  assert.equal(keyState({ revokedAt: null, expiresAt: '2026-12-14T00:00:00Z' }, now), 'active');
  assert.equal(keyState({ revokedAt: null, expiresAt: '2026-12-13T11:59:59Z' }, now), 'expired');
  assert.equal(
    keyState({ revokedAt: '2026-12-01T00:00:00Z', expiresAt: '2026-12-13T11:59:59Z' }, now),
    'revoked',
  );
});

test('labels scopes and masks keys', () => {
  assert.equal(scopeLabel('orders:read'), 'Read own orders');
  assert.equal(scopeLabel('something:else'), 'something:else');
  assert.equal(maskedKey('live', 'AbCdEf12'), 'ppk_live_AbCdEf12_…');
});

test('offers the account-linking scope (pandapay-be PARTNER-001)', () => {
  assert.ok(PARTNER_SCOPES.some((s) => s.value === 'accounts:link'));
  assert.equal(scopeLabel('accounts:link'), 'Link player accounts');
  assert.deepEqual(
    PARTNER_SCOPE_VALUES,
    PARTNER_SCOPES.map((s) => s.value),
  );
});
