import { apiFetch } from './client';

/** SUPPORT-007: a one-time, 60-second ticket to open the realtime socket. */
export const getRealtimeTicket = () =>
  apiFetch<{ ticket: string; expiresInSeconds: number }>('/admin/realtime/ticket', {
    method: 'POST',
  });
