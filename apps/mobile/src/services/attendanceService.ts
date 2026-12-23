/**
 * Attendance (PRD §11) against Supabase.
 *
 * The leader's phone captures its location once, when the roll is
 * submitted. The server computes the distance from the school and applies
 * HSGA's policy; `previewGeofence` is only a hint shown on screen before
 * submitting and is never trusted.
 */
import { supabase } from '@/lib/supabase';
import { classLabel } from '@/services/memberService';
import { calculateDistanceMetres } from '@/utils/geo';

import {
  AttendanceSession,
  AttendanceSubmissionPayload,
  AttendanceSubmissionResult,
  GeofenceResult,
  GeofenceValidationResult,
  LocationEvidence,
  MyAttendance,
  ScoutAttendanceItem,
} from './types';

export interface AttendanceUnit {
  id: string;
  name: string;
}

export class AttendanceError extends Error {}

export interface IAttendanceService {
  /** Units this user can take the roll for (one for a Scout Master; all of the school for a coordinator). */
  getMyUnits(): Promise<AttendanceUnit[]>;
  /** Today's session for a unit; the first of getMyUnits() when unitId is omitted. Null if the user takes no roll. */
  getTodaySession(unitId?: string): Promise<AttendanceSession | null>;
  getSessionRoster(unitId: string): Promise<ScoutAttendanceItem[]>;
  /** The leader's own attendance this month. Same rules as the portal's Leaders tab. */
  getMyAttendance(userId: string): Promise<MyAttendance>;
  previewGeofence(evidence: LocationEvidence, session: AttendanceSession): GeofenceValidationResult;
  submitAttendance(payload: AttendanceSubmissionPayload): Promise<AttendanceSubmissionResult>;
}

const DEFAULT_TITLE = 'Unit meeting';

/** YYYY-MM-DD in India Standard Time (UTC+5:30, no daylight saving), the server's calendar. */
const istDay = (value: string | number) => new Date(new Date(value).getTime() + 19_800_000).toISOString().slice(0, 10);

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

function displayDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

interface ContextRow {
  unit_id: string;
  unit_name: string;
  school_name: string;
  today: string;
  geofence_latitude: number | null;
  geofence_longitude: number | null;
  geofence_radius_m: number;
  geofence_mode: 'warn' | 'block';
  today_sessions: {
    title: string;
    submitted_at: string;
    geofence_result: GeofenceResult;
    present: number;
    absent: number;
    leave: number;
  }[];
}

function friendlySubmitError(error: { code?: string; message?: string }): string {
  switch (error.code) {
    case '23505':
      return 'Attendance for today has already been submitted for this unit. Ask your School Coordinator to correct it if needed.';
    case '42501':
      return 'You are not allowed to take attendance for this unit.';
    case '22023':
      return error.message ?? 'The roll could not be accepted.';
    default:
      return 'Could not submit attendance. Check your connection and try again.';
  }
}

class SupabaseAttendanceService implements IAttendanceService {
  async getMyUnits(): Promise<AttendanceUnit[]> {
    // RLS returns only the units in the user's scope.
    const { data, error } = await supabase.from('units').select('id, name').order('name');
    if (error) throw new AttendanceError('Unable to load your units. Check your connection and try again.');
    return data;
  }

  async getTodaySession(unitId?: string): Promise<AttendanceSession | null> {
    let id = unitId;
    if (!id) {
      const units = await this.getMyUnits();
      if (units.length === 0) return null;
      id = units[0].id;
    }
    const { data, error } = await supabase.rpc('attendance_context', { p_unit_id: id });
    if (error) {
      if (error.code === '42501') return null;
      throw new AttendanceError('Unable to load today’s attendance. Check your connection and try again.');
    }
    const ctx = data as unknown as ContextRow;

    const { count } = await supabase
      .from('members')
      .select('id', { count: 'exact', head: true })
      .eq('unit_id', ctx.unit_id)
      .eq('status', 'active');

    const done = ctx.today_sessions.find((s) => s.title.toLowerCase() === DEFAULT_TITLE.toLowerCase());
    const hasGeofence = ctx.geofence_latitude !== null && ctx.geofence_longitude !== null;
    return {
      id: ctx.unit_id,
      unitId: ctx.unit_id,
      unitName: ctx.unit_name,
      title: DEFAULT_TITLE,
      date: ctx.today,
      displayDate: displayDate(ctx.today),
      status: done ? 'marked' : 'not_marked',
      markedAt: done ? time(done.submitted_at) : undefined,
      memberCount: count ?? 0,
      presentCount: done?.present,
      absentCount: done?.absent,
      leaveCount: done?.leave,
      geofenceResult: done?.geofence_result,
      geofenceRadiusMetres: ctx.geofence_radius_m,
      geofenceLocationName: ctx.school_name,
      isGeofenceActive: hasGeofence,
      latitude: Number(ctx.geofence_latitude ?? 0),
      longitude: Number(ctx.geofence_longitude ?? 0),
      geofenceMode: ctx.geofence_mode,
    };
  }

  async getSessionRoster(unitId: string): Promise<ScoutAttendanceItem[]> {
    const { data, error } = await supabase
      .from('members')
      .select('id, member_code, full_name, class_name, section')
      .eq('unit_id', unitId)
      .eq('status', 'active')
      .order('full_name');
    if (error) throw new AttendanceError('Unable to load the roll. Check your connection and try again.');
    return data.map((m) => ({
      studentId: m.id,
      memberId: m.member_code,
      fullName: m.full_name,
      classLabel: classLabel({ className: m.class_name, section: m.section }) ?? '',
      status: 'present',
    }));
  }

  async getMyAttendance(userId: string): Promise<MyAttendance> {
    const { data, error } = await supabase
      .from('attendance_sessions')
      .select('session_date, submitted_at, geofence_result, location_mocked')
      .eq('submitted_by', userId)
      .gte('session_date', `${istDay(Date.now()).slice(0, 7)}-01`);
    if (error) throw new AttendanceError('Unable to load your attendance.');
    // A roll proves presence only from inside the school area, with a real
    // location, on the day itself (apps/web/src/lib/leaderAttendance.ts).
    const days = new Map<string, boolean>();
    for (const r of data) {
      const proven =
        r.geofence_result === 'inside' && r.location_mocked !== true && istDay(r.submitted_at) === r.session_date;
      days.set(r.session_date, days.get(r.session_date) === true || proven);
    }
    const atSchool = [...days.values()].filter(Boolean).length;
    return { daysAtSchool: atSchool, daysToCheck: days.size - atSchool };
  }

  previewGeofence(evidence: LocationEvidence, session: AttendanceSession): GeofenceValidationResult {
    const fixTimestamp = new Date(evidence.timestamp).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const accuracyAcceptable = evidence.accuracy <= 50;
    if (!session.isGeofenceActive) {
      return {
        isWithinGeofence: false,
        calculatedDistanceMetres: 0,
        geofenceRadiusMetres: session.geofenceRadiusMetres,
        geofenceLocationName: session.geofenceLocationName,
        accuracyAcceptable,
        accuracyMetres: evidence.accuracy,
        statusMessage:
          'The school’s location has not been approved yet, so it cannot be checked. Your location is still recorded with the roll.',
        fixTimestamp,
      };
    }
    const distance = calculateDistanceMetres(
      evidence.latitude,
      evidence.longitude,
      session.latitude,
      session.longitude,
    );
    const inside = distance <= session.geofenceRadiusMetres;
    let statusMessage: string;
    if (inside) {
      statusMessage = `About ${Math.round(distance)} m from ${session.geofenceLocationName}: inside the ${session.geofenceRadiusMetres} m area.`;
    } else if (session.geofenceMode === 'block') {
      statusMessage = `About ${Math.round(distance)} m from ${session.geofenceLocationName}, outside the ${session.geofenceRadiusMetres} m area. HSGA policy will not accept this roll from here.`;
    } else {
      statusMessage = `About ${Math.round(distance)} m from ${session.geofenceLocationName}, outside the ${session.geofenceRadiusMetres} m area. You can still submit; it will be flagged for review.`;
    }
    if (!accuracyAcceptable) {
      statusMessage += ` GPS accuracy is low (±${Math.round(evidence.accuracy)} m); moving to an open area may help.`;
    }
    return {
      isWithinGeofence: inside,
      calculatedDistanceMetres: distance,
      geofenceRadiusMetres: session.geofenceRadiusMetres,
      geofenceLocationName: session.geofenceLocationName,
      accuracyAcceptable,
      accuracyMetres: evidence.accuracy,
      statusMessage,
      fixTimestamp,
    };
  }

  async submitAttendance(payload: AttendanceSubmissionPayload): Promise<AttendanceSubmissionResult> {
    const loc = payload.locationEvidence;
    const { data, error } = await supabase.rpc('submit_attendance', {
      p_unit_id: payload.unitId,
      p_session_date: payload.sessionDate,
      p_title: payload.title,
      p_records: payload.roster.map((r) => ({ member_id: r.studentId, status: r.status })),
      p_location: loc
        ? {
            latitude: loc.latitude,
            longitude: loc.longitude,
            accuracy_m: Math.round(loc.accuracy * 10) / 10,
            device_time: new Date(loc.timestamp).toISOString(),
            mocked: loc.mocked ?? null,
            device_info: 'HSGA mobile app',
          }
        : { device_info: 'HSGA mobile app' },
    });
    if (error) throw new AttendanceError(friendlySubmitError(error));
    const r = data as Record<string, unknown>;
    return {
      blocked: r.blocked === true,
      sessionId: typeof r.session_id === 'string' ? r.session_id : undefined,
      geofenceResult: r.geofence_result as GeofenceResult,
      distanceMetres: r.distance_m === null || r.distance_m === undefined ? null : Number(r.distance_m),
      radiusMetres: Number(r.radius_m),
      presentCount: Number(r.present ?? 0),
      absentCount: Number(r.absent ?? 0),
      leaveCount: Number(r.leave ?? 0),
    };
  }
}

export const attendanceService: IAttendanceService = new SupabaseAttendanceService();
