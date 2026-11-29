/**
 * SUPPORT-007: pure helpers for the admin realtime socket.
 * Kept free of React and `@/` imports so `node --test` can run them.
 */

export const ADMIN_REALTIME_NAMESPACE = '/admin-realtime';

/** The socket URL from NEXT_PUBLIC_REALTIME_URL; null turns realtime off. */
export function realtimeSocketUrl(raw: string | undefined): string | null {
  const value = raw?.trim();
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  return `${url.origin}${url.pathname.replace(/\/+$/, '')}${ADMIN_REALTIME_NAMESPACE}`;
}

/**
 * Polling stays on as a safety net. While the socket is connected, nudges do
 * the work and polling slows down; without it, the SUPPORT-005 speeds return.
 */
export function pollIntervalMs(kind: 'thread' | 'list', connected: boolean): number {
  if (connected) return 30_000;
  return kind === 'thread' ? 5_000 : 15_000;
}

/** Whether a nudge payload is about this support request. */
export function isNudgeFor(payload: unknown, supportRequestId: string): boolean {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    (payload as { supportRequestId?: unknown }).supportRequestId === supportRequestId
  );
}

/** The CSP `connect-src` addition for the socket (leading space), or ''. */
export function realtimeConnectSrc(raw: string | undefined): string {
  const socketUrl = realtimeSocketUrl(raw);
  if (!socketUrl) return '';
  const { protocol, host } = new URL(socketUrl);
  return ` ${protocol === 'https:' ? 'wss:' : 'ws:'}//${host}`;
}
