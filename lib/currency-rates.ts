import { formatDistanceStrict } from 'date-fns';

import type { RateManagement } from '@/lib/types';

/**
 * The Currency rates page — GBP-010.
 *
 *   USD → NGN  automatic: CoinGecko USDT/NGN. Read-only here.
 *   GBP → NGN  automatic: CoinGecko USDT NGN÷GBP, stored in fx_rates. Read-only.
 *   Super Admin sets one general markup (not a typed GBP/NGN rate).
 *
 * Nothing here decides whether a rate is accepted — the backend does. These
 * helpers only describe what it returned.
 */

/** DECISION Q: warn when the manual rate is older than this. Never blocks checkout. */
export const RATE_STALE_AFTER_DAYS = 3;

const DAY_MS = 86_400_000;

export function managementLabel(management: RateManagement): string {
  return management === 'ORACLE' ? 'Automatic · oracle' : 'Manual';
}

export function rateAgeLabel(effectiveFrom: string, now: Date): string {
  return `Set ${formatDistanceStrict(new Date(effectiveFrom), now)} ago`;
}

/**
 * The admin warning for a manual rate older than three days, or null. A rate
 * that has never been set is not "stale" — the card says it is not set.
 */
export function staleRateWarning(
  currency: string,
  effectiveFrom: string | null,
  now: Date,
): string | null {
  if (!effectiveFrom) return null;
  const ageMs = now.getTime() - new Date(effectiveFrom).getTime();
  if (ageMs <= RATE_STALE_AFTER_DAYS * DAY_MS) return null;
  const days = Math.floor(ageMs / DAY_MS);
  return `The ${currency}/NGN rate was set ${days} day${days === 1 ? '' : 's'} ago — older than ${RATE_STALE_AFTER_DAYS} days. Check it is still right. Checkout is not blocked.`;
}

/** Live (non-archived) products priced in `currency` — the ones a rate change reprices. */
export function affectedProductCount(
  products: ReadonlyArray<{ baseCurrency: string; archivedAt?: string | null }>,
  currency: string,
): number {
  return products.filter((p) => p.baseCurrency === currency && !p.archivedAt)
    .length;
}
