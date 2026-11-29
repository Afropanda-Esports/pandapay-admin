import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  SUPPORT_REPLY_MAX_LENGTH,
  chatEndedLabel,
  composerState,
  introDraft,
  latestMessageAt,
  mergeThread,
  messageSide,
  validateReply,
} from './support-chat.ts';

const msg = (id: string, createdAt: string, extra: Record<string, unknown> = {}) => ({
  id,
  direction: 'inbound' as const,
  body: id,
  reason: null,
  sentByAdmin: null,
  createdAt,
  ...extra,
});

describe('mergeThread (SUPPORT-005)', () => {
  it('appends new messages in time order without duplicates', () => {
    const merged = mergeThread(
      [msg('a', '2026-11-29T10:00:00Z'), msg('b', '2026-11-29T10:01:00Z')],
      [msg('b', '2026-11-29T10:01:00Z'), msg('c', '2026-11-29T10:02:00Z')],
    );
    assert.deepEqual(merged.map((m) => m.id), ['a', 'b', 'c']);
  });

  it('sorts a poll that arrives out of order', () => {
    const merged = mergeThread([], [msg('late', '2026-11-29T10:05:00Z'), msg('early', '2026-11-29T10:00:00Z')]);
    assert.deepEqual(merged.map((m) => m.id), ['early', 'late']);
  });
});

describe('latestMessageAt', () => {
  it('is the newest timestamp, for ?after=', () => {
    assert.equal(
      latestMessageAt([msg('a', '2026-11-29T10:00:00Z'), msg('b', '2026-11-29T10:01:00Z')]),
      '2026-11-29T10:01:00Z',
    );
    assert.equal(latestMessageAt([]), undefined);
  });
});

describe('messageSide', () => {
  it('puts the customer left, the bot grey and the agent right', () => {
    assert.equal(messageSide(msg('a', 'x')), 'customer');
    assert.equal(messageSide(msg('b', 'x', { direction: 'outbound' })), 'bot');
    assert.equal(messageSide(msg('c', 'x', { direction: 'outbound', sentByAdmin: 'Ada' })), 'agent');
  });
});

describe('validateReply', () => {
  it('trims and accepts a normal message', () => {
    assert.deepEqual(validateReply('  hi  '), { ok: true, body: 'hi', length: 2 });
  });

  it('refuses an empty message', () => {
    assert.equal(validateReply('   ').ok, false);
  });

  it('refuses a message over WhatsApp\'s limit', () => {
    const result = validateReply('a'.repeat(SUPPORT_REPLY_MAX_LENGTH + 1));
    assert.equal(result.ok, false);
    assert.match(result.error ?? '', /4,096|4096/);
  });
});

describe('composerState', () => {
  it('lets an admin type only in a live chat', () => {
    assert.deepEqual(composerState('IN_PROGRESS'), { canSend: true });
    assert.equal(composerState('OPEN').canSend, false);
    assert.match(composerState('OPEN').reason ?? '', /Accept/);
    assert.match(composerState('RESOLVED').reason ?? '', /ended/);
    assert.match(composerState('EXPIRED').reason ?? '', /expired/);
  });
});

describe('chatEndedLabel', () => {
  it('says who ended a chat', () => {
    assert.equal(chatEndedLabel({ status: 'RESOLVED', resolvedBy: 'customer', handoffEndedAt: 'x' }), 'Customer ended the chat');
    assert.equal(chatEndedLabel({ status: 'EXPIRED', resolvedBy: 'system', handoffEndedAt: 'x' }), 'Chat expired: the customer went quiet');
    assert.equal(chatEndedLabel({ status: 'RESOLVED', resolvedBy: 'admin-1', handoffEndedAt: 'x' }), 'An admin ended the chat');
    assert.equal(chatEndedLabel({ status: 'IN_PROGRESS', resolvedBy: null, handoffEndedAt: null }), null);
    assert.equal(chatEndedLabel({ status: 'RESOLVED', resolvedBy: 'admin-1', handoffEndedAt: null }), null);
  });
});

describe('introDraft (SUPPORT-007)', () => {
  const agent = { id: 'a', direction: 'outbound' as const, body: 'Hi', reason: null, sentByAdmin: 'Ada', createdAt: '2026-11-29T15:00:00Z' };
  const customer = { id: 'c', direction: 'inbound' as const, body: 'Help', reason: null, sentByAdmin: null, createdAt: '2026-11-29T14:59:00Z' };

  it('suggests an introduction with the admin\'s first name before their first reply', () => {
    assert.equal(introDraft('Ada Obi', [customer]), "Hi, I'm Ada from PandaPay support. ");
  });

  it('suggests nothing once an admin has replied in this chat', () => {
    assert.equal(introDraft('Ada Obi', [customer, agent]), '');
  });

  it('ignores replies from an earlier chat shown for context', () => {
    assert.equal(
      introDraft('Ada Obi', [agent, customer], '2026-11-29T15:30:00Z'),
      "Hi, I'm Ada from PandaPay support. ",
    );
  });

  it('works without a name', () => {
    assert.equal(introDraft(null, []), 'Hi, this is PandaPay support. ');
    assert.equal(introDraft('   ', []), 'Hi, this is PandaPay support. ');
  });
});
