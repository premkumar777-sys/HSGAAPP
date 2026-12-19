import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { AppConfig } from '@/constants/config';

import type { Database } from './database.types';

const { url, publishableKey } = AppConfig.supabase;

if (!url || !publishableKey) {
  throw new Error(
    'Supabase is not configured. Copy apps/mobile/.env.example to apps/mobile/.env.local and fill in the values.',
  );
}

/** Requests that get no answer in this time fail instead of hanging. */
const REQUEST_TIMEOUT_MS = 20_000;

/**
 * fetch with a timeout. On weak mobile networks a request can stall with no
 * error at all; without this the user would watch a spinner forever.
 */
const fetchWithTimeout: typeof fetch = (input, init) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const callerSignal = init?.signal;
  if (callerSignal) {
    if (callerSignal.aborted) controller.abort();
    else callerSignal.addEventListener('abort', () => controller.abort(), { once: true });
  }
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
};

/**
 * App Supabase client. Publishable key only: every request runs as the
 * signed-in user and is limited by row-level security on the server.
 * The session is kept in the app's private storage so the user stays
 * signed in between launches.
 */
export const supabase = createClient<Database>(url, publishableKey, {
  auth: {
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
  global: { fetch: fetchWithTimeout },
});

// Refresh tokens only while the app is in the foreground (Supabase guidance
// for React Native), so a backgrounded app does not keep waking up.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
