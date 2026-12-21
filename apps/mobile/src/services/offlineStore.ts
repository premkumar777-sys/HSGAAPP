/**
 * What the app keeps on the phone so the camp roll works without signal:
 * the signed-in account (name, role, permissions) and, for camps the user
 * runs, the event details and the list of registered members.
 *
 * Kept in the app's private storage, only what the camp roll needs, and
 * removed on sign-out and a few days after each camp ends. The server checks
 * everything again when the roll is sent.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { EventDetail, EventSummary, RollEntry } from './eventService';
import { todayIst } from './trainingService';
import type { AuthSession } from './types';

const SESSION_KEY = 'hsga.offline.session';
const campsKey = (userId: string) => `hsga.offline.camps.${userId}`;
/** Days after a camp ends that its saved list is kept. */
const KEEP_DAYS = 3;

export interface SavedRoster {
  date: string;
  rows: RollEntry[];
  savedAt: string;
}

export interface SavedEvent {
  detail: EventDetail;
  savedAt: string;
  roster: SavedRoster | null;
}

interface CampsCache {
  list: { events: EventSummary[]; savedAt: string } | null;
  events: Record<string, SavedEvent>;
}

async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

// One change at a time, so saves made together do not overwrite each other.
let queue: Promise<unknown> = Promise.resolve();
function updateCamps(userId: string, change: (cache: CampsCache) => void): Promise<void> {
  const run = queue.then(async () => {
    const cache = (await readJson<CampsCache>(campsKey(userId))) ?? { list: null, events: {} };
    change(cache);
    const oldest = todayIst(-KEEP_DAYS);
    for (const [id, saved] of Object.entries(cache.events)) {
      if (saved.detail.endsOn < oldest) delete cache.events[id];
    }
    await AsyncStorage.setItem(campsKey(userId), JSON.stringify(cache));
  });
  queue = run.catch(() => undefined);
  return run.catch(() => undefined);
}

export const offlineStore = {
  /** The account as last loaded with signal. */
  async saveSession(session: AuthSession): Promise<void> {
    const { offline: _offline, ...plain } = session;
    await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(plain)).catch(() => undefined);
  },

  loadSession(): Promise<AuthSession | null> {
    return readJson<AuthSession>(SESSION_KEY);
  },

  /** On sign-out: the account and its saved camps. Unsent rolls stay (see campRollQueue). */
  async clearUser(userId: string | null): Promise<void> {
    await AsyncStorage.removeItem(SESSION_KEY).catch(() => undefined);
    if (userId) await AsyncStorage.removeItem(campsKey(userId)).catch(() => undefined);
  },

  saveEventList(userId: string, events: EventSummary[]): Promise<void> {
    return updateCamps(userId, (cache) => {
      cache.list = { events, savedAt: new Date().toISOString() };
    });
  },

  async loadEventList(userId: string): Promise<{ events: EventSummary[]; savedAt: string } | null> {
    return (await readJson<CampsCache>(campsKey(userId)))?.list ?? null;
  },

  saveEvent(userId: string, detail: EventDetail): Promise<void> {
    return updateCamps(userId, (cache) => {
      const roster = cache.events[detail.id]?.roster ?? null;
      cache.events[detail.id] = { detail, savedAt: new Date().toISOString(), roster };
    });
  },

  saveRoster(userId: string, eventId: string, date: string, rows: RollEntry[]): Promise<void> {
    return updateCamps(userId, (cache) => {
      const saved = cache.events[eventId];
      if (saved) saved.roster = { date, rows, savedAt: new Date().toISOString() };
    });
  },

  async loadEvent(userId: string, eventId: string): Promise<SavedEvent | null> {
    return (await readJson<CampsCache>(campsKey(userId)))?.events[eventId] ?? null;
  },
};
