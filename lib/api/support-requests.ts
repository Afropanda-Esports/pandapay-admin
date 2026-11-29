import { apiFetch } from './client';
import { buildSupportRequestsQuery } from './support-requests-query';
import type {
  PaginatedResponse,
  SupportRequest,
  SupportRequestStatus,
  SupportThread,
} from '@/lib/types';

export { buildSupportRequestsQuery } from './support-requests-query';

export const listSupportRequests = (
  page = 1,
  limit = 20,
  status?: SupportRequestStatus,
) => {
  const q = buildSupportRequestsQuery(page, limit, status);
  return apiFetch<PaginatedResponse<SupportRequest>>(
    `/admin/support-requests?${q}`,
  );
};

export const resolveSupportRequest = (
  id: string,
  resolutionNote?: string,
) =>
  apiFetch<SupportRequest>(`/admin/support-requests/${id}/resolve`, {
    method: 'POST',
    body: JSON.stringify({ resolutionNote }),
  });

/** SUPPORT-005: take over the chat on WhatsApp. 409 `ALREADY_ACCEPTED` names who took it. */
export const acceptSupportRequest = (id: string) =>
  apiFetch<SupportRequest>(`/admin/support-requests/${id}/accept`, {
    method: 'POST',
  });

/** The chat thread; pass `after` to fetch only newer messages. */
export const getSupportThread = (id: string, after?: string) =>
  apiFetch<SupportThread>(
    `/admin/support-requests/${id}/messages${
      after ? `?after=${encodeURIComponent(after)}` : ''
    }`,
  );

export const sendSupportReply = (id: string, body: string) =>
  apiFetch<{ sentAt: string }>(`/admin/support-requests/${id}/messages`, {
    method: 'POST',
    body: JSON.stringify({ body }),
  });

export const endSupportChat = (id: string, resolutionNote?: string) =>
  apiFetch<SupportRequest>(`/admin/support-requests/${id}/end`, {
    method: 'POST',
    body: JSON.stringify({ resolutionNote }),
  });
