// admin-create-user: creates a login for a new staff user and assigns one
// role, on behalf of an administrator who holds users.manage.
//
// Why an Edge Function: creating Auth users needs the service-role key, which
// must never reach a browser or the mobile app. This function holds it on the
// server and uses it ONLY for the two steps that need it (create the Auth
// user, set its profile). The permission check and the role assignment run
// with the CALLER's own token, so the database checks users.manage and writes
// the audit event as that administrator.
//
// Never log request bodies, emails or passwords from here.
import { createClient } from 'npm:@supabase/supabase-js@2.120.1';

const ROLE_CODES = new Set([
  'super_admin',
  'state_official',
  'secretary',
  'treasurer',
  'district_official',
  'school_coordinator',
  'scout_master',
  'guide_captain',
]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

interface Payload {
  email: string;
  displayName: string;
  roleCode: string;
  organisationId: string;
  districtId?: string;
  schoolId?: string;
  unitId?: string;
}

function validate(raw: unknown): Payload | string {
  if (!raw || typeof raw !== 'object') return 'Invalid request.';
  const p = raw as Record<string, unknown>;
  const email = typeof p.email === 'string' ? p.email.trim().toLowerCase() : '';
  const displayName = typeof p.displayName === 'string' ? p.displayName.trim() : '';
  if (!EMAIL.test(email) || email.length > 254) return 'Enter a valid email address.';
  if (displayName.length < 2 || displayName.length > 100) return 'Enter a name of 2 to 100 characters.';
  if (typeof p.roleCode !== 'string' || !ROLE_CODES.has(p.roleCode)) return 'Choose a valid role.';
  if (typeof p.organisationId !== 'string' || !UUID.test(p.organisationId)) return 'Invalid organisation.';
  for (const key of ['districtId', 'schoolId', 'unitId'] as const) {
    const v = p[key];
    if (v !== undefined && v !== null && (typeof v !== 'string' || !UUID.test(v))) return 'Invalid scope.';
  }
  return {
    email,
    displayName,
    roleCode: p.roleCode,
    organisationId: p.organisationId,
    districtId: (p.districtId as string | undefined) ?? undefined,
    schoolId: (p.schoolId as string | undefined) ?? undefined,
    unitId: (p.unitId as string | undefined) ?? undefined,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return reply(req, 405, { error: 'Method not allowed.' });

  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return reply(req, 401, { error: 'Sign in first.' });

  const url = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  // Acts as the caller: RLS and function permission checks apply.
  const asCaller = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Service role: bypasses RLS. Used only for createUser/deleteUser/profile/audit.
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
  const input = validate(body);
  if (typeof input === 'string') return reply(req, 400, { error: input });

  const { data: allowed, error: allowedError } = await asCaller.rpc('can_manage_users', {
    p_organisation_id: input.organisationId,
  });
  if (allowedError || allowed !== true) {
    return reply(req, 403, { error: 'You are not allowed to create users here.' });
  }

  const password = temporaryPassword();
  const { data: created, error: createError } = await asService.auth.admin.createUser({
    email: input.email,
    password,
    email_confirm: true,
  });
  if (createError || !created.user) {
    const exists = createError?.code === 'email_exists' || /already/i.test(createError?.message ?? '');
    if (exists) return reply(req, 409, { error: 'An account with this email already exists.' });
    console.error('admin-create-user: createUser failed', createError?.code ?? 'unknown');
    return reply(req, 500, { error: 'Could not create the account. Try again.' });
  }
  const newUserId = created.user.id;

  const rollback = async () => {
    await asService.auth.admin.deleteUser(newUserId);
  };

  const { error: profileError } = await asService
    .from('profiles')
    .update({ display_name: input.displayName, must_change_password: true })
    .eq('id', newUserId);
  if (profileError) {
    await rollback();
    console.error('admin-create-user: profile update failed', profileError.code);
    return reply(req, 500, { error: 'Could not create the account. Try again.' });
  }

  const { error: assignError } = await asCaller.rpc('assign_role', {
    p_user_id: newUserId,
    p_role_code: input.roleCode,
    p_organisation_id: input.organisationId,
    p_district_id: input.districtId,
    p_school_id: input.schoolId,
    p_unit_id: input.unitId,
  });
  if (assignError) {
    await rollback();
    if (assignError.code === '23514') {
      return reply(req, 400, { error: 'This role must be assigned at a different level (state, district, school or unit).' });
    }
    if (assignError.code === '23503') return reply(req, 400, { error: 'The chosen district, school or unit is not valid.' });
    if (assignError.code === '42501') return reply(req, 403, { error: 'You are not allowed to create users here.' });
    console.error('admin-create-user: assign_role failed', assignError.code);
    return reply(req, 500, { error: 'Could not assign the role. Try again.' });
  }

  // No email or name in the audit details: the entity id is enough to trace it.
  const { error: auditError } = await asService.from('audit_events').insert({
    actor_user_id: callerId,
    organisation_id: input.organisationId,
    action: 'auth_user.created',
    entity_type: 'auth_user',
    entity_id: newUserId,
    details: { role_code: input.roleCode },
  });
  if (auditError) console.error('admin-create-user: audit insert failed', auditError.code);

  return reply(req, 201, { userId: newUserId, temporaryPassword: password });
});
