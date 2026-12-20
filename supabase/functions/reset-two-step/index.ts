// reset-two-step: removes a user's authenticator codes (lost or changed
// phone), on behalf of an administrator who manages users over one of that
// user's roles. If the user's role needs two-step sign-in, they set up a new
// code at their next sign-in.
//
// Removing codes needs the service-role key (Auth admin API), which must
// never reach a browser. The permission check and the audit run with the
// CALLER's own token, so the database decides who may reset whom and records
// the administrator as the actor.
//
// Never log request bodies or user details from here.
import { createClient } from 'npm:@supabase/supabase-js@2.120.1';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const allowedOrigins = (Deno.env.get('ALLOWED_ORIGINS') ?? 'http://localhost:5180,http://127.0.0.1:5180')
  .split(',')
  .map((o) => o.trim());

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('Origin') ?? '';
  return {
    'Access-Control-Allow-Origin': allowedOrigins.includes(origin) ? origin : allowedOrigins[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

function reply(req: Request, status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, 405, { error: 'Method not allowed.' });

  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return reply(req, 401, { error: 'Sign in first.' });

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  const asCaller = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Service role: used only to list and delete the user's factors.
  const asService = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let userId = '';
  try {
    const body = await req.json();
    userId = typeof body?.userId === 'string' ? body.userId : '';
  } catch {
    return reply(req, 400, { error: 'Invalid request.' });
  }
  if (!UUID.test(userId)) return reply(req, 400, { error: 'Invalid request.' });

  // Also false when the caller has not entered their own code yet.
  const { data: allowed, error: allowedError } = await asCaller.rpc('can_reset_two_step', { p_user_id: userId });
  if (allowedError || allowed !== true) {
    return reply(req, 403, { error: 'You are not allowed to reset this user\'s two-step sign-in.' });
  }

  const { data: factors, error: listError } = await asService.auth.admin.mfa.listFactors({ userId });
  if (listError) {
    console.error('reset-two-step: listFactors failed', listError.code ?? 'unknown');
    return reply(req, 500, { error: 'Could not reset two-step sign-in. Try again.' });
  }
  for (const factor of factors?.factors ?? []) {
    const { error } = await asService.auth.admin.mfa.deleteFactor({ userId, id: factor.id });
    if (error) {
      console.error('reset-two-step: deleteFactor failed', error.code ?? 'unknown');
      return reply(req, 500, { error: 'Could not reset two-step sign-in. Try again.' });
    }
  }

  const { error: auditError } = await asCaller.rpc('record_two_step_reset', { p_user_id: userId });
  if (auditError) console.error('reset-two-step: audit failed', auditError.code ?? 'unknown');

  return reply(req, 200, { removed: factors?.factors?.length ?? 0 });
});
