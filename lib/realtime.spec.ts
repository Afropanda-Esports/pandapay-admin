import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  isNudgeFor,
  realtimeConnectSrc,
  pollIntervalMs,
  realtimeSocketUrl,
} from './realtime.ts';

describe('realtimeSocketUrl (SUPPORT-007)', () => {
  it('points at the admin namespace on the API', () => {
    assert.equal(
      realtimeSocketUrl('https://api.pandapay.africa/'),
      'https://api.pandapay.africa/admin-realtime',
    );
  });

  it('is off when no URL is configured', () => {
    assert.equal(realtimeSocketUrl(undefined), null);
    assert.equal(realtimeSocketUrl('  '), null);
  });

  it('refuses anything that is not http(s)', () => {
    assert.equal(realtimeSocketUrl('javascript:alert(1)'), null);
    assert.equal(realtimeSocketUrl('not a url'), null);
  });
});

describe('pollIntervalMs', () => {
  it('polls slowly as a safety net while realtime is connected', () => {
    assert.equal(pollIntervalMs('thread', true), 30_000);
    assert.equal(pollIntervalMs('list', true), 30_000);
  });

  it('falls back to the old speeds when realtime is down', () => {
    assert.equal(pollIntervalMs('thread', false), 5_000);
    assert.equal(pollIntervalMs('list', false), 15_000);
  });
});

describe('isNudgeFor', () => {
  it('matches nudges about this request only', () => {
    assert.equal(isNudgeFor({ supportRequestId: 'req-1' }, 'req-1'), true);
    assert.equal(isNudgeFor({ supportRequestId: 'req-2' }, 'req-1'), false);
  });

  it('ignores malformed payloads', () => {
    assert.equal(isNudgeFor(null, 'req-1'), false);
    assert.equal(isNudgeFor('req-1', 'req-1'), false);
    assert.equal(isNudgeFor({}, 'req-1'), false);
  });
});

describe('realtimeConnectSrc (CSP)', () => {
  it('allows the socket origin over wss for an https API', () => {
    assert.equal(realtimeConnectSrc('https://api.pandapay.africa/'), ' wss://api.pandapay.africa');
  });

  it('uses ws for a local http API', () => {
    assert.equal(realtimeConnectSrc('http://localhost:3000'), ' ws://localhost:3000');
  });

  it('adds nothing when realtime is off or the URL is bad', () => {
    assert.equal(realtimeConnectSrc(undefined), '');
    assert.equal(realtimeConnectSrc('javascript:alert(1)'), '');
  });
});
