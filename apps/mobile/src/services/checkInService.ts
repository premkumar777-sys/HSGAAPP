/**
 * Leaders' own attendance (PRD §11): a Scout Master or Guide Captain checks
 * in at their school. The phone reads its location once, when they tap; the
 * server measures the distance, sets the date and time, and decides whether
 * it counts.
 */
import { noAnswer, OfflineError } from '@/lib/network';
import { supabase } from '@/lib/supabase';

import { GeofencePlace, GeofenceResult, LocationEvidence, MyAttendance } from './types';

export interface CheckInRecord {
  at: string;
  geofenceResult: GeofenceResult;
  distanceMetres: number | null;
  /** Refused by HSGA policy: kept, but it does not count. */
  blocked: boolean;
  /** Inside the school area with a real location. */
  proven: boolean;
}

export interface CheckInSchool {
  id: string;
  name: string;
  unitNames: string;
  place: GeofencePlace;
  today: CheckInRecord[];
}

export interface CheckInContext {
  /** YYYY-MM-DD, today in India (server). */
  today: string;
  /** The schools this user leads a unit at; empty for everyone else. */
  schools: CheckInSchool[];
  month: MyAttendance;
}

export interface CheckInResult extends CheckInRecord {
  /** They had already checked in there today; nothing was added. */
  already: boolean;
  radiusMetres: number;
}

interface ContextRow {
  today: string;
  month: { days_at_school: number; days_to_check: number };
  schools: {
    school_id: string;
    school_name: string;
    unit_names: string;
    latitude: number | null;
    longitude: number | null;
    radius_m: number;
    geofence_mode: 'warn' | 'block';
    today: RecordRow[];
  }[];
}

interface RecordRow {
  checked_in_at: string;
  geofence_result: GeofenceResult;
  distance_m: number | null;
  blocked: boolean;
  proven: boolean;
}

const num = (value: number | string | null) => (value === null ? null : Number(value));

const toRecord = (r: RecordRow): CheckInRecord => ({
  at: r.checked_in_at,
  geofenceResult: r.geofence_result,
  distanceMetres: num(r.distance_m),
  blocked: r.blocked,
  proven: r.proven,
});

/** The check-in that says most about today: a proven one, otherwise the last one that was accepted. */
export function bestCheckIn(school: CheckInSchool): CheckInRecord | null {
  const accepted = school.today.filter((c) => !c.blocked);
  return accepted.find((c) => c.proven) ?? accepted[accepted.length - 1] ?? null;
}

export const checkInTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

export const checkInService = {
  async context(): Promise<CheckInContext> {
    const { data, error, status } = await supabase.rpc('check_in_context');
    if (error) {
      if (noAnswer({ status })) throw new OfflineError('No signal. Checking in needs a connection.');
      throw new Error('Unable to load your attendance. Try again.');
    }
    const c = data as unknown as ContextRow;
    return {
      today: c.today,
      month: { daysAtSchool: c.month.days_at_school, daysToCheck: c.month.days_to_check },
      schools: c.schools.map((s) => ({
        id: s.school_id,
        name: s.school_name,
        unitNames: s.unit_names,
        place: {
          name: s.school_name,
          latitude: num(s.latitude),
          longitude: num(s.longitude),
          radiusMetres: s.radius_m,
          mode: s.geofence_mode,
        },
        today: s.today.map(toRecord),
      })),
    };
  },

  /** Safe to repeat after a lost answer: once at the school, the server returns the same check-in. */
  async checkIn(schoolId: string, location: LocationEvidence | null): Promise<CheckInResult> {
    const { data, error, status } = await supabase.rpc('check_in', {
      p_school_id: schoolId,
      p_location: {
        device_info: 'HSGA mobile app',
        ...(location
          ? {
              latitude: location.latitude,
              longitude: location.longitude,
              accuracy_m: Math.round(location.accuracy * 10) / 10,
              device_time: new Date(location.timestamp).toISOString(),
              mocked: location.mocked ?? null,
            }
          : {}),
      },
    });
    if (error) {
      if (noAnswer({ status })) {
        throw new OfflineError('No signal, so the check-in was not confirmed. Move to where there is signal and try again.');
      }
      // Messages written for the leader (not a leader here, too many tries, unreadable location).
      if (error.code === '42501' || error.code === '22023') throw new Error(error.message);
      throw new Error('Could not check in. Try again.');
    }
    const r = data as unknown as RecordRow & { already: boolean; radius_m: number };
    return { ...toRecord(r), already: r.already, radiusMetres: r.radius_m };
  },
};
