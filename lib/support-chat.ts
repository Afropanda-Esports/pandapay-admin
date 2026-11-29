/**
 * SUPPORT-005: pure helpers for the live support chat screen.
 * Kept free of React and `@/` imports so `node --test` can run them.
 */

/** WhatsApp's limit for a text message; the backend enforces the same. */
export const SUPPORT_REPLY_MAX_LENGTH = 4096;

export type ChatStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'EXPIRED';

export interface ChatMessage {
  id: string;
  direction: 'inbound' | 'outbound';
  body: string;
  reason: string | null;
  /** Admin who wrote it; null for the customer and the bot. */
  sentByAdmin: string | null;
  createdAt: string;
}

/** Adds a poll's messages to the thread: no duplicates, oldest first. */
export function mergeThread<T extends ChatMessage>(existing: T[], incoming: T[]): T[] {
  const byId = new Map<string, T>();
  for (const m of [...existing, ...incoming]) byId.set(m.id, m);
  return [...byId.values()].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}

/** The newest message time, sent as `?after=` on the next poll. */
export function latestMessageAt(messages: ChatMessage[]): string | undefined {
  let latest: ChatMessage | undefined;
  for (const m of messages) {
    if (!latest || new Date(m.createdAt) > new Date(latest.createdAt)) latest = m;
  }
  return latest?.createdAt;
}

export type MessageSide = 'customer' | 'bot' | 'agent';

export function messageSide(message: ChatMessage): MessageSide {
  if (message.direction === 'inbound') return 'customer';
  return message.sentByAdmin ? 'agent' : 'bot';
}

export type ReplyValidation =
  | { ok: true; body: string; length: number }
  | { ok: false; error: string; length: number };

export function validateReply(raw: string): ReplyValidation {
  const body = raw.trim();
  if (body.length === 0) {
    return { ok: false, error: 'Write a message first.', length: 0 };
  }
  if (body.length > SUPPORT_REPLY_MAX_LENGTH) {
    return {
      ok: false,
      error: `Messages can be at most ${SUPPORT_REPLY_MAX_LENGTH.toLocaleString('en-US')} characters.`,
      length: body.length,
    };
  }
  return { ok: true, body, length: body.length };
}

export function composerState(status: ChatStatus): { canSend: boolean; reason?: string } {
  switch (status) {
    case 'IN_PROGRESS':
      return { canSend: true };
    case 'OPEN':
      return { canSend: false, reason: 'Accept this request to start chatting with the customer.' };
    case 'EXPIRED':
      return { canSend: false, reason: 'This request expired, so you can no longer reply.' };
    default:
      return { canSend: false, reason: 'This chat has ended.' };
  }
}

/** The line shown at the end of a closed live chat; null when it never was one. */
export function chatEndedLabel(request: {
  status: ChatStatus;
  resolvedBy: string | null;
  handoffEndedAt?: string | null;
}): string | null {
  if (!request.handoffEndedAt) return null;
  if (request.status === 'EXPIRED') return 'Chat expired: the customer went quiet';
  if (request.resolvedBy === 'customer') return 'Customer ended the chat';
  return 'An admin ended the chat';
}

/**
 * SUPPORT-007: the customer is told only that a human admin joined, so the
 * admin introduces themselves. Their first reply starts with this, editable.
 */
export function introDraft(
  adminDisplayName: string | null | undefined,
  messages: ChatMessage[],
  acceptedAt?: string | null,
): string {
  const since = acceptedAt ? new Date(acceptedAt).getTime() : -Infinity;
  const replied = messages.some(
    (m) => messageSide(m) === 'agent' && new Date(m.createdAt).getTime() >= since,
  );
  if (replied) return '';
  const first = adminDisplayName?.trim().split(/\s+/)[0];
  return first ? `Hi, I'm ${first} from PandaPay support. ` : 'Hi, this is PandaPay support. ';
}
