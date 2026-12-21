import { createClient } from '@supabase/supabase-js';

import type { Database } from './database.types';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

if (!url || !publishableKey) {
  throw new Error(
    'Supabase is not configured. Copy apps/web/.env.example to apps/web/.env.local and fill in the values.',
  );
}

/**
 * Read before the client starts: a password-reset email link lands on
 * /reset-password with the session (or an error) in the address's #part,
 * which the client then consumes and clears.
 */
const linkHash = typeof window === 'undefined' ? '' : window.location.hash;
export const openedFromRecoveryLink = /(^|[#&])type=recovery(&|$)/.test(linkHash);
export const authLinkFailed = /(^|[#&])error(_code)?=/.test(linkHash);

/**
 * Browser Supabase client. Uses ONLY the publishable key: every request runs
 * as the signed-in user and is limited by row-level security on the server.
 */
export const supabase = createClient<Database>(url, publishableKey, {
  auth: { persistSession: true, autoRefreshToken: true },
});
