/**
 * Telling "no signal" apart from a real answer from the server.
 *
 * Supabase reports a request that never reached the server (no signal,
 * timed out after REQUEST_TIMEOUT_MS) with HTTP status 0. A server that is
 * up but failing answers 5xx. Neither says anything about the request
 * itself, so it is safe to try again later.
 */

/** The phone could not reach the server. Nothing was decided; try again later. */
export class OfflineError extends Error {
  constructor(message = 'No signal. Try again when you have a connection.') {
    super(message);
    this.name = 'OfflineError';
  }
}

/** True for a Supabase result that never got an answer, or got a server failure. */
export function noAnswer(result: { status?: number | null }): boolean {
  const status = result.status ?? 0;
  return status === 0 || status >= 500;
}

/** True for a Supabase Auth error raised because the server could not be reached. */
export function isAuthOffline(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { name?: string; status?: number };
  return e.name === 'AuthRetryableFetchError' || e.status === 0;
}
