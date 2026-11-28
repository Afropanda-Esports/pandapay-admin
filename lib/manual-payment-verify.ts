/**
 * Whether the "Verify / record credit" button shows on a manual-payment card.
 *
 * PAY-028: a customer who reported paying (REPORTED), a claim an operator is
 * working (UNDER_REVIEW) and an escalated one (NEEDS_ACTION) are held open by
 * the backend past the payment window, and the backend accepts a confirmation
 * for them. The button used to disappear as soon as the window passed, which
 * left those real payments with no way to settle.
 */
const TERMINAL_ATTEMPT_STATUSES = new Set(['CONFIRMED', 'REJECTED', 'EXPIRED']);
const HELD_ATTEMPT_STATUSES = new Set(['REPORTED', 'UNDER_REVIEW', 'NEEDS_ACTION']);

export function canVerifyManualPayment(
  row: Readonly<{ canManage: boolean; expiresAt: string | null; attemptStatus: string }>,
  now: Date = new Date(),
): boolean {
  if (!row.canManage) return false;
  if (TERMINAL_ATTEMPT_STATUSES.has(row.attemptStatus)) return false;
  const expired = row.expiresAt ? new Date(row.expiresAt) <= now : false;
  return !expired || HELD_ATTEMPT_STATUSES.has(row.attemptStatus);
}
