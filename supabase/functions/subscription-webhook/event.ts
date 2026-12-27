// Turns a RevenueCat webhook event into "paid until", or null when there is nothing to do.
export type Change = { user: string; paidUntil: string; eventAt: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GRANTS = ['INITIAL_PURCHASE', 'RENEWAL', 'PRODUCT_CHANGE', 'UNCANCELLATION', 'SUBSCRIPTION_EXTENDED', 'CANCELLATION', 'EXPIRATION', 'BILLING_ISSUE'];
export function readEvent(body: unknown, allowSandbox: boolean): Change | null {
  const e = (body as { event?: Record<string, unknown> } | null)?.event;
  if (!e || !GRANTS.includes(String(e.type)) || !UUID.test(String(e.app_user_id))) return null;
  if (e.environment !== 'PRODUCTION' && !allowSandbox) return null;
  const at = Number(e.event_timestamp_ms);
  // A refund ends the plan now. A normal cancellation keeps it until the paid period ends.
  const refunded = e.type === 'CANCELLATION' && e.cancel_reason === 'CUSTOMER_SUPPORT';
  const until = refunded ? at : Math.max(Number(e.expiration_at_ms), Number(e.grace_period_expiration_at_ms) || 0);
  if (!(at > 0) || !(until > 0) || until > 8.64e15) return null;
  return { user: String(e.app_user_id), paidUntil: new Date(until).toISOString(), eventAt: new Date(at).toISOString() };
}
export async function sameSecret(a: string, b: string): Promise<boolean> {
  const h = async (s: string) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([h(a), h(b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i]! ^ y[i]!;
  return d === 0;
}
