'use client';

import { useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';

import { getRealtimeTicket } from '@/lib/api/realtime';
import { realtimeSocketUrl } from '@/lib/realtime';

export type SupportNudgeEvent = 'support.message' | 'support.request';

const SOCKET_URL = realtimeSocketUrl(process.env.NEXT_PUBLIC_REALTIME_URL);

/**
 * SUPPORT-007: listens for "something changed" nudges about support requests.
 * The admin JWT stays in its HttpOnly cookie; each (re)connection asks the
 * BFF for a fresh one-time ticket. Nudges carry ids only, so callers refetch
 * over REST. `enabled` is false when NEXT_PUBLIC_REALTIME_URL is not set, and
 * polling then does all the work.
 */
export function useSupportRealtime(
  onNudge: (event: SupportNudgeEvent, payload: unknown) => void,
): { enabled: boolean; connected: boolean } {
  const [connected, setConnected] = useState(false);
  const handler = useRef(onNudge);
  useEffect(() => {
    handler.current = onNudge;
  }, [onNudge]);

  useEffect(() => {
    if (!SOCKET_URL) return;
    const socket: Socket = io(SOCKET_URL, {
      transports: ['websocket'],
      withCredentials: false,
      auth: (cb) => {
        getRealtimeTicket()
          .then(({ ticket }) => cb({ ticket }))
          .catch(() => cb({}));
      },
    });
    const onConnect = () => setConnected(true);
    const onDisconnect = (reason: Socket.DisconnectReason) => {
      setConnected(false);
      // The server drops a socket whose ticket was refused; try again with a new one.
      if (reason === 'io server disconnect') {
        setTimeout(() => socket.connect(), 5_000);
      }
    };
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', () => setConnected(false));
    socket.on('support.message', (p: unknown) => handler.current('support.message', p));
    socket.on('support.request', (p: unknown) => handler.current('support.request', p));
    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      setConnected(false);
    };
  }, []);

  return { enabled: SOCKET_URL !== null, connected };
}
