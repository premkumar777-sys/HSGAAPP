// create-member-login: creates the app sign-in for a registered member, on
// behalf of a leader or official who holds members.manage for that member.
//
// The member signs in with their HSGA Member ID. Supabase Auth needs an
// email, so the account uses <member id lowercase>@members.hsga-tg.invalid
// (a reserved, never-deliverable domain; see apps/mobile/src/lib/memberLogin.ts).
//
// The permission check runs with the CALLER's token. The service-role key is
// used only to create/delete the Auth user and to call link_member_account,
// which links the member, assigns the member role and writes the audit event
// in one transaction.
//
// Never log request bodies, Member IDs or passwords from here.
import { createClient } from 'npm:@supabase/supabase-js@2.120.1';

const MEMBER_LOGIN_DOMAIN = 'members.hsga-tg.invalid';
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

/** 16 characters from an alphabet without look-alikes (0/O, 1/l/I). */
function temporaryPassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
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
  const asService = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: callerData, error: callerError } = await asCaller.auth.getUser();
  if (callerError || !callerData.user) return reply(req, 401, { error: 'Sign in first.' });
  const callerId = callerData.user.id;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return reply(req, 400, { error: 'Invalid request.' });
  }
  const memberId = (body as { memberId?: unknown } | null)?.memberId;
  if (typeof memberId !== 'string' || !UUID.test(memberId)) return reply(req, 400, { error: 'Invalid member.' });

  const { data: targets, error: targetError } = await asCaller.rpc('member_login_target', {
    p_member_id: memberId,
  });
  const target = Array.isArray(targets) ? targets[0] : undefined;
  if (targetError || !target) {
    return reply(req, 403, { error: 'You are not allowed to create a sign-in for this member.' });
  }
  if (target.has_login) return reply(req, 409, { error: 'This member already has an app sign-in.' });

  const loginEmail = `${String(target.member_code).toLowerCase()}@${MEMBER_LOGIN_DOMAIN}`;
  const password = temporaryPassword();
  const { data: created, error: createError } = await asService.auth.admin.createUser({
    email: loginEmail,
    password,
    email_confirm: true,
  });
  if (createError || !created.user) {
    const exists = createError?.code === 'email_exists' || /already/i.test(createError?.message ?? '');
    if (exists) return reply(req, 409, { error: 'This member already has an app sign-in.' });
    console.error('create-member-login: createUser failed', createError?.code ?? 'unknown');
    return reply(req, 500, { error: 'Could not create the sign-in. Try again.' });
  }
  const newUserId = created.user.id;

  const { error: linkError } = await asService.rpc('link_member_account', {
    p_member_id: memberId,
    p_user_id: newUserId,
    p_actor_user_id: callerId,
  });
  if (linkError) {
    await asService.auth.admin.deleteUser(newUserId);
    if (linkError.code === '23505') return reply(req, 409, { error: 'This member already has an app sign-in.' });
    console.error('create-member-login: link failed', linkError.code);
    return reply(req, 500, { error: 'Could not create the sign-in. Try again.' });
  }

  return reply(req, 201, { memberCode: target.member_code, temporaryPassword: password });
});
