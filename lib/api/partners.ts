import { apiFetch } from './client';
import type { ApiKeyEnvironment, Partner, PartnerKey } from '@/lib/types';

/** Partner (third-party API client) management — Super Admin only. */

export interface PartnerSettings {
  name: string;
  scopes: string[];
  rateLimitPerMin: number;
  ipAllowlist: string[];
}

export const getPartners = () => apiFetch<Partner[]>('/admin/api-clients');

export const getPartner = (id: string) =>
  apiFetch<Partner>(`/admin/api-clients/${id}`);

export const createPartner = (body: PartnerSettings) =>
  apiFetch<Partner>('/admin/api-clients', {
    method: 'POST',
    body: JSON.stringify(body),
  });

export const updatePartner = (
  id: string,
  body: Partial<PartnerSettings> & { status?: 'ACTIVE' | 'SUSPENDED' },
) =>
  apiFetch<Partner>(`/admin/api-clients/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });

export const revokePartner = (id: string) =>
  apiFetch<Partner>(`/admin/api-clients/${id}/revoke`, { method: 'POST' });

/** The response's `secret` is the full key. It is shown once and never again. */
export const issuePartnerKey = (
  id: string,
  body: { environment: ApiKeyEnvironment; expiresInDays?: number },
) =>
  apiFetch<{ key: PartnerKey; secret: string }>(
    `/admin/api-clients/${id}/keys`,
    { method: 'POST', body: JSON.stringify(body) },
  );

export const revokePartnerKey = (id: string, keyId: string) =>
  apiFetch<PartnerKey>(`/admin/api-clients/${id}/keys/${keyId}/revoke`, {
    method: 'POST',
  });
