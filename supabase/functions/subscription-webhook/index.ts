// Deploy with JWT verification off: RevenueCat signs in with its own shared secret.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { readEvent, sameSecret } from './event.ts';
const secret = Deno.env.get('REVENUECAT_WEBHOOK_SECRET') ?? '';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  if (secret.length < 32 || !(await sameSecret(req.headers.get('authorization') ?? '', `Bearer ${secret}`))) return new Response(null, { status: 401 });
  let body: unknown;
  try { body = await req.json(); } catch { return new Response(null, { status: 400 }); }
  const c = readEvent(body, Deno.env.get('ALLOW_SANDBOX') === 'true');
  if (!c) return new Response('ignored');
  const { error } = await db.rpc('apply_subscription', { p_user: c.user, p_paid_until: c.paidUntil, p_event_at: c.eventAt });
  return error ? new Response(null, { status: 500 }) : new Response('ok');
});
