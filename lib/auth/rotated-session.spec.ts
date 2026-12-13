import assert from 'node:assert/strict';
import { test } from 'node:test';

import { extractRotatedSession } from './rotated-session.ts';

const changed = JSON.stringify({
  success: true,
  access_token: 'new.jwt.token',
  must_change_password: false,
  role: 'ADMIN',
  email: 'a@example.com',
  display_name: 'A',
});

test('takes the new token from a successful password change and strips it from the body', () => {
  const rotated = extractRotatedSession('POST', 'admin/me/change-password', 201, changed);
  assert.ok(rotated);
  assert.equal(rotated.token, 'new.jwt.token');
  assert.equal(rotated.role, 'ADMIN');
  const body = JSON.parse(rotated.body) as Record<string, unknown>;
  assert.equal(body.access_token, undefined);
  assert.equal(body.success, true);
  assert.equal(body.email, 'a@example.com');
});

test('ignores other routes, methods and failed responses', () => {
  assert.equal(extractRotatedSession('POST', 'admin/orders/purchase', 201, changed), null);
  assert.equal(extractRotatedSession('GET', 'admin/me/change-password', 200, changed), null);
  assert.equal(extractRotatedSession('POST', 'admin/me/change-password', 401, changed), null);
});

test('ignores a response from a backend that does not rotate yet', () => {
  assert.equal(
    extractRotatedSession('POST', 'admin/me/change-password', 201, '{"success":true}'),
    null,
  );
  assert.equal(extractRotatedSession('POST', 'admin/me/change-password', 201, 'not json'), null);
});

test('does not pass an unexpected role through', () => {
  const body = JSON.stringify({ success: true, access_token: 't', role: 'OWNER' });
  assert.equal(
    extractRotatedSession('POST', 'admin/me/change-password', 201, body)?.role,
    undefined,
  );
});
