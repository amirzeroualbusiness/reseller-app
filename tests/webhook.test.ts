import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readEvent, sameSecret } from '../supabase/functions/subscription-webhook/event.ts';
const e = { type: 'RENEWAL', app_user_id: '11111111-1111-4111-8111-111111111111', environment: 'PRODUCTION', event_timestamp_ms: 1000, expiration_at_ms: 9000 };
const until = (x: object, s = false) => { const r = readEvent({ event: { ...e, ...x } }, s); return r && Date.parse(r.paidUntil); };
test('payment events', () => {
  assert.equal(until({}), 9000); assert.equal(until({ type: 'CANCELLATION', cancel_reason: 'UNSUBSCRIBE' }), 9000);
  assert.equal(until({ type: 'CANCELLATION', cancel_reason: 'CUSTOMER_SUPPORT' }), 1000);
  assert.equal(until({ environment: 'SANDBOX' }), null); assert.equal(until({ environment: 'SANDBOX' }, true), 9000);
  assert.equal(until({ app_user_id: '$RCAnonymousID:1' }), null); assert.equal(until({ type: 'TEST' }), null); assert.equal(until({ expiration_at_ms: null }), null);
  assert.equal(readEvent(null, true), null);
});
test('secret check', async () => { assert.equal(await sameSecret('a', 'a'), true); assert.equal(await sameSecret('a', 'b'), false); });
