/**
 * Camp rolls saved on the phone, then sent: at once when there is signal,
 * otherwise when it returns (see CampRollSender).
 *
 * Every roll is saved here before it is sent, with an id made on the phone.
 * If the answer is lost on a weak signal the roll is sent again, and the
 * server recognises the id and returns its first answer, so nothing is saved
 * twice. A roll is sent only with the sign-in of the leader who took it.
 *
 * Kept in the app's private storage. After a roll is sent only its counts
 * and any skipped names are kept, for three days, so the leader can see
 * what happened; then it is removed.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { noAnswer } from '@/lib/network';
import { supabase } from '@/lib/supabase';

const KEY = 'hsga.campRoll.queue.v1';
const KEEP_SENT_DAYS = 3;

type Mark = 'present' | 'absent';

export interface RollMark {
  memberId: string;
  fullName: string;
  status: Mark;
}

export interface RollLocation {
  latitude: number;
  longitude: number;
  accuracy_m: number;
  device_time: string;
  mocked: boolean | null;
}

/** A mark from this phone the server did not use. */
export interface SkippedMark {
  memberId: string;
  fullName: string;
  /** What this phone said. */
  marked: Mark;
  /** already_marked: another roll for the day arrived first. not_registered: withdrawn meanwhile. */
  reason: 'already_marked' | 'not_registered';
  /** The mark the server has, when already marked. */
  savedStatus: Mark | null;
}

export interface RollOutcome {
  blocked: boolean;
  geofenceResult: 'inside' | 'outside' | 'no_location' | 'no_geofence';
  distanceM: number | null;
  radiusM: number;
  present: number;
  absent: number;
  skipped: SkippedMark[];
}

export interface QueuedRoll {
  /** The phone's id for this roll (sent as client_id). */
  id: string;
  userId: string;
  eventId: string;
  eventTitle: string;
  /** The camp day, yyyy-mm-dd. */
  date: string;
  marks: RollMark[];
  location: RollLocation | null;
  /** When the roll was taken, by the phone's clock. */
  takenAt: string;
  state: 'waiting' | 'failed' | 'sent';
  /** Why it failed; the server's words. */
  error: string | null;
  attempts: number;
  lastTriedAt: string | null;
  sentAt: string | null;
  outcome: RollOutcome | null;
}

export type NewRoll = Pick<
  QueuedRoll,
  'id' | 'userId' | 'eventId' | 'eventTitle' | 'date' | 'marks' | 'location' | 'takenAt'
>;

export type SendResult =
  | { kind: 'sent'; outcome: RollOutcome }
  /** Not sent yet (no signal, or not signed in as the leader who took it). Kept and tried again. */
  | { kind: 'waiting' }
  /** The server refused it; the reason is kept on the roll. */
  | { kind: 'failed'; message: string };

/** A random id in the UUID v4 format. */
export function newRollId(): string {
  const bytes = new Uint8Array(16);
  const cryptoApi = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (cryptoApi?.getRandomValues) cryptoApi.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const listeners = new Set<() => void>();

async function load(): Promise<QueuedRoll[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as QueuedRoll[]) : [];
  } catch {
    return [];
  }
}

// One change at a time, so a send finishing and a new roll being saved do
// not overwrite each other.
let chain: Promise<unknown> = Promise.resolve();
function update(change: (items: QueuedRoll[]) => QueuedRoll[]): Promise<QueuedRoll[]> {
  const run = chain.then(async () => {
    const cutoff = Date.now() - KEEP_SENT_DAYS * 86_400_000;
    const next = change(await load()).filter(
      (i) => i.state !== 'sent' || !i.sentAt || new Date(i.sentAt).getTime() > cutoff,
    );
    await AsyncStorage.setItem(KEY, JSON.stringify(next));
    return next;
  });
  chain = run.catch(() => undefined);
  return run.then((items) => {
    listeners.forEach((l) => l());
    return items;
  });
}

const patch = (id: string, fields: Partial<QueuedRoll>) =>
  update((items) => items.map((i) => (i.id === id ? { ...i, ...fields } : i)));

const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));

function readOutcome(data: unknown, roll: QueuedRoll): RollOutcome {
  const r = (data ?? {}) as Record<string, unknown>;
  const byId = new Map(roll.marks.map((m) => [m.memberId, m]));
  const skipped = ((r.skipped ?? []) as { member_id: string; reason: string; saved_status: Mark | null }[]).map(
    (s) => ({
      memberId: s.member_id,
      fullName: byId.get(s.member_id)?.fullName ?? 'A member',
      marked: byId.get(s.member_id)?.status ?? 'present',
      reason: s.reason === 'not_registered' ? ('not_registered' as const) : ('already_marked' as const),
      savedStatus: s.saved_status ?? null,
    }),
  );
  return {
    blocked: Boolean(r.blocked),
    geofenceResult: r.geofence_result as RollOutcome['geofenceResult'],
    distanceM: num(r.distance_m),
    radiusM: Number(r.radius_m ?? 0),
    present: Number(r.present ?? 0),
    absent: Number(r.absent ?? 0),
    skipped,
  };
}

const inFlight = new Map<string, Promise<SendResult>>();

async function sendOnce(id: string): Promise<SendResult> {
  const roll = (await load()).find((i) => i.id === id);
  if (!roll) return { kind: 'failed', message: 'This roll is no longer on the phone.' };
  if (roll.state === 'sent' && roll.outcome) return { kind: 'sent', outcome: roll.outcome };

  // Only with the sign-in of the leader who took it. Without signal the
  // sign-in cannot be refreshed, so this also waits for the signal.
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session || auth.session.user.id !== roll.userId) return { kind: 'waiting' };

  const res = await supabase.rpc('sync_event_roll', {
    p_client_id: roll.id,
    p_event_id: roll.eventId,
    p_date: roll.date,
    p_records: roll.marks.map((m) => ({ member_id: m.memberId, status: m.status })),
    p_location: roll.location ?? {},
    p_taken_at: roll.takenAt,
  });
  const triedAt = new Date().toISOString();

  if (res.error) {
    const { code, message } = res.error;
    // A refusal from the server: kept with its reason for the leader to see.
    if (!noAnswer(res) && (code === '22023' || code === '42501' || code === '22P02')) {
      const reason =
        code === '22023' && message
          ? message
          : code === '42501' && message && !message.startsWith('permission')
            ? message
            : 'You are not allowed to send this camp roll.';
      await patch(id, { state: 'failed', error: reason, attempts: roll.attempts + 1, lastTriedAt: triedAt });
      return { kind: 'failed', message: reason };
    }
    // No signal, a timeout, or the server not ready: try again later.
    await patch(id, { attempts: roll.attempts + 1, lastTriedAt: triedAt });
    return { kind: 'waiting' };
  }

  const outcome = readOutcome(res.data, roll);
  // Once sent, keep only what the leader needs to see.
  await patch(id, {
    state: 'sent',
    error: null,
    sentAt: triedAt,
    lastTriedAt: triedAt,
    attempts: roll.attempts + 1,
    outcome,
    marks: [],
    location: null,
  });
  return { kind: 'sent', outcome };
}

export const campRollQueue = {
  /** Called after every change. Returns the unsubscribe function. */
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  /** This user's rolls, oldest first. */
  async list(userId: string): Promise<QueuedRoll[]> {
    return (await load()).filter((i) => i.userId === userId).sort((a, b) => a.takenAt.localeCompare(b.takenAt));
  },

  /** Saves the roll on the phone. Throws only if the phone's storage fails. */
  async add(roll: NewRoll): Promise<void> {
    await update((items) => [
      ...items,
      { ...roll, state: 'waiting', error: null, attempts: 0, lastTriedAt: null, sentAt: null, outcome: null },
    ]);
  },

  /** Removes a failed roll, or the note of a sent one. */
  async remove(id: string): Promise<void> {
    await update((items) => items.filter((i) => i.id !== id || i.state === 'waiting'));
  },

  /** Sends one roll. The same roll is never sent twice at the same time. */
  send(id: string): Promise<SendResult> {
    const running = inFlight.get(id);
    if (running) return running;
    const run = sendOnce(id)
      .catch((): SendResult => ({ kind: 'waiting' }))
      .finally(() => inFlight.delete(id));
    inFlight.set(id, run);
    return run;
  },

  /** Sends this user's waiting rolls, oldest first; stops at the first one that cannot go yet. */
  async sendWaiting(userId: string): Promise<void> {
    const waiting = (await campRollQueue.list(userId)).filter((i) => i.state === 'waiting');
    for (const roll of waiting) {
      const result = await campRollQueue.send(roll.id);
      if (result.kind === 'waiting') return;
    }
  },
};
