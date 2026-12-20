// document-file: short-lived signed links for document uploads and
// downloads (PRD §20). The "documents" Storage bucket is private and has no
// client policies, so this is the only way to reach a file.
//
// Every permission check and audit event happens in the database, called
// with the CALLER's token:
// * upload:   document_upload_path(version) → only the caller's own
//             unfinished upload, less than an hour old
// * download: authorise_document_download(document, version) → checks the
//             caller may open it (restricted documents need
//             documents.sensitive) and records the download
// The service-role key is used only to sign the Storage link.
//
// Never log request bodies, file names or paths from here.
import { createClient } from 'npm:@supabase/supabase-js@2.120.1';

const BUCKET = 'documents';
const DOWNLOAD_SECONDS = 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const allowedOrigins = (
  Deno.env.get('ALLOWED_ORIGINS') ??
  // Local development: web portal and the mobile app's web preview. The
  // phone app sends no Origin, so it needs no entry.
  'http://localhost:5180,http://127.0.0.1:5180,http://localhost:8082'
)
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
  const asService = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let body: { action?: unknown; versionId?: unknown; documentId?: unknown } | null;
  try {
    body = await req.json();
  } catch {
    return reply(req, 400, { error: 'Invalid request.' });
  }
  const action = body?.action;
  const versionId = body?.versionId;
  const documentId = body?.documentId;
  if (versionId !== undefined && versionId !== null && (typeof versionId !== 'string' || !UUID.test(versionId))) {
    return reply(req, 400, { error: 'Invalid request.' });
  }

  if (action === 'upload') {
    if (typeof versionId !== 'string') return reply(req, 400, { error: 'Invalid request.' });
    const { data: path, error } = await asCaller.rpc('document_upload_path', { p_version_id: versionId });
    if (error || typeof path !== 'string' || !path) {
      return reply(req, 403, { error: 'This upload has expired or is not yours. Start again.' });
    }
    const { data: signed, error: signError } = await asService.storage.from(BUCKET).createSignedUploadUrl(path);
    if (signError || !signed) {
      console.error('document-file: signing upload failed', signError?.name ?? 'unknown');
      return reply(req, 500, { error: 'Could not start the upload. Try again.' });
    }
    return reply(req, 200, { path: signed.path, token: signed.token });
  }

  if (action === 'download') {
    if (typeof documentId !== 'string' || !UUID.test(documentId)) return reply(req, 400, { error: 'Invalid request.' });
    const { data: rows, error } = await asCaller.rpc('authorise_document_download', {
      p_document_id: documentId,
      p_version_id: typeof versionId === 'string' ? versionId : null,
    });
    const file = Array.isArray(rows) ? rows[0] : undefined;
    if (error || !file) {
      if (error?.code === '22023') return reply(req, 404, { error: 'File not found.' });
      return reply(req, 403, { error: 'You are not allowed to open this document.' });
    }
    const { data: signed, error: signError } = await asService.storage
      .from(BUCKET)
      .createSignedUrl(file.storage_path, DOWNLOAD_SECONDS, { download: file.file_name });
    if (signError || !signed) {
      console.error('document-file: signing download failed', signError?.name ?? 'unknown');
      return reply(req, 500, { error: 'Could not open the file. Try again.' });
    }
    // Only the part after /storage/v1: the app adds its own Supabase address
    // (inside the local stack this function sees an internal one).
    const link = new URL(signed.signedUrl);
    const path = link.pathname.replace(/^.*?\/storage\/v1/, '') + link.search;
    return reply(req, 200, { path });
  }

  return reply(req, 400, { error: 'Invalid request.' });
});
