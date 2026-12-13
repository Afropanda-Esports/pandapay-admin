/**
 * Backend routes that revoke the caller's token and return a replacement
 * (pandapay-be SEC-004B: changing your password bumps the admin's session
 * epoch, so the token used for the request stops working, and the response
 * carries a new `access_token`).
 */
const ROTATING_ROUTES = new Set(['POST admin/me/change-password']);

export interface RotatedSession {
  token: string;
  role?: 'SUPER_ADMIN' | 'ADMIN';
  /** The response body for the browser, without the token. */
  body: string;
}

/**
 * If this proxied call rotated the session, returns the new token (for the
 * HttpOnly cookie) and the body with `access_token` removed, so the token
 * never reaches client JavaScript. Otherwise returns null.
 */
export function extractRotatedSession(
  method: string,
  path: string,
  status: number,
  bodyText: string,
): RotatedSession | null {
  if (status < 200 || status >= 300) return null;
  if (!ROTATING_ROUTES.has(`${method.toUpperCase()} ${path}`)) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object') return null;

  const { access_token: token, ...rest } = parsed as Record<string, unknown>;
  if (typeof token !== 'string' || token.length === 0) return null;

  const role =
    rest.role === 'SUPER_ADMIN' || rest.role === 'ADMIN' ? rest.role : undefined;
  return { token, role, body: JSON.stringify(rest) };
}
