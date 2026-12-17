/**
 * Partner (third-party API client) helpers for the admin panel. The backend
 * (pandapay-be SEC-004C, PARTNER-001) validates everything again; these give early,
 * readable feedback in forms.
 */

export const PARTNER_SCOPES = [
  {
    value: 'catalog:read',
    label: 'Read catalog',
    description: 'List products and prices.',
  },
  {
    value: 'orders:write',
    label: 'Create orders',
    description: 'Place orders for customers.',
  },
  {
    value: 'orders:read',
    label: 'Read own orders',
    description: 'See the status of orders this partner created.',
  },
  {
    value: 'accounts:link',
    label: 'Link player accounts',
    description:
      'Link their players to PandaPay accounts, verified on WhatsApp (e.g. Hero Dash bundles).',
  },
] as const;

export type PartnerScope = (typeof PARTNER_SCOPES)[number]['value'];

/** Scope values as a non-empty tuple, for form validation. */
export const PARTNER_SCOPE_VALUES = PARTNER_SCOPES.map((s) => s.value) as [
  PartnerScope,
  ...PartnerScope[],
];

export const DEFAULT_RATE_LIMIT_PER_MIN = 60;
export const MAX_RATE_LIMIT_PER_MIN = 6000;
export const MAX_IP_RULES = 20;
export const MAX_ACTIVE_KEYS = 2;

export function scopeLabel(scope: string): string {
  return PARTNER_SCOPES.find((s) => s.value === scope)?.label ?? scope;
}

const IPV4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
const IPV6 = /^[0-9a-fA-F:]+$/;

/** Single IP or CIDR subnet; catch-all ranges (/0) are refused. */
export function isValidIpRule(rule: string): boolean {
  const [address, prefix, extra] = rule.trim().split('/');
  if (extra !== undefined || !address) return false;
  const v4 = IPV4.test(address);
  const v6 = !v4 && IPV6.test(address) && address.includes(':');
  if (!v4 && !v6) return false;
  if (prefix === undefined) return true;
  if (!/^\d{1,3}$/.test(prefix)) return false;
  const n = Number(prefix);
  return n >= 1 && n <= (v4 ? 32 : 128);
}

/**
 * One rule per line (commas also accepted). Blank lines and duplicates are
 * dropped; invalid entries are returned so the form can name them.
 */
export function parseIpAllowlist(text: string): {
  rules: string[];
  invalid: string[];
} {
  const entries = text
    .split(/[\n,]/)
    .map((e) => e.trim())
    .filter((e) => e.length > 0);
  const rules: string[] = [];
  const invalid: string[] = [];
  for (const entry of entries) {
    if (!isValidIpRule(entry)) {
      invalid.push(entry);
    } else if (!rules.includes(entry)) {
      rules.push(entry);
    }
  }
  return { rules, invalid };
}

export type KeyState = 'active' | 'expired' | 'revoked';

export function keyState(
  key: { revokedAt: string | null; expiresAt: string | null },
  now: Date = new Date(),
): KeyState {
  if (key.revokedAt) return 'revoked';
  if (key.expiresAt && new Date(key.expiresAt).getTime() <= now.getTime()) {
    return 'expired';
  }
  return 'active';
}

/** How the key will look to the partner, with the secret hidden. */
export function maskedKey(environment: string, prefix: string): string {
  return `ppk_${environment}_${prefix}_…`;
}
