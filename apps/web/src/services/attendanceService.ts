import { friendlyDbError } from '@/lib/errors';
import { summariseLeaders } from '@/lib/leaderAttendance';
import { supabase } from '@/lib/supabase';

import { documentService } from './documentService';
import type {
  AttendanceExceptionRow,
  AttendancePercentageRow,
  AttendanceSessionDetail,
  AttendanceSessionSummary,
  AttendanceSettings,
  AttendanceStatus,
  AttendanceTodayRow,
  GeofenceResult,
  LeaderAttendanceRow,
} from './types';

export interface IAttendanceService {
  /** Every unit in the caller's scope with today's roll, if taken (not yet taken first). */
  getToday(): Promise<AttendanceTodayRow[]>;
  listSessions(from: string, to: string): Promise<AttendanceSessionSummary[]>;
  getSession(id: string): Promise<AttendanceSessionDetail>;
  /** The server refuses corrections to a roll the caller submitted, and requires a reason. */
  correctRecord(recordId: string, status: AttendanceStatus, reason: string): Promise<void>;
  getPercentages(from: string, to: string): Promise<AttendancePercentageRow[]>;
  listExceptions(from: string, to: string): Promise<AttendanceExceptionRow[]>;
  /**
   * Each leader's own attendance, from the rolls they took. With
   * includeWithoutRolls (needs documents.manage, which gives the leader list),
   * Scout Masters and Guide Captains who took no roll are listed too.
   */
  listLeaders(from: string, to: string, includeWithoutRolls: boolean): Promise<LeaderAttendanceRow[]>;
  getSettings(organisationId: string): Promise<AttendanceSettings>;
  updateSettings(settings: AttendanceSettings): Promise<void>;
}

/** The API returns at most this many rows (max_rows in supabase/config.toml). */
const API_ROW_LIMIT = 10_000;

const num = (v: number | string | null | undefined) => (v === null || v === undefined ? null : Number(v));

/** Unit id → { unit name, school name }, for everything visible to the caller. */
async function unitNames(): Promise<Map<string, { unit: string; school: string }>> {
  const [u, s] = await Promise.all([
    supabase.from('units').select('id, name, school_id'),
    supabase.from('schools').select('id, name'),
  ]);
  if (u.error || s.error) throw new Error('Unable to load units.');
  const school = new Map(s.data.map((x) => [x.id, x.name]));
  return new Map(u.data.map((x) => [x.id, { unit: x.name, school: school.get(x.school_id) ?? '' }]));
}

/**
 * Attendance is read with row-level security (each user sees their scope).
 * Rolls are taken from the mobile app; the portal reviews, corrects (with
 * a reason, audited) and reports.
 */
class SupabaseAttendanceService implements IAttendanceService {
  async getToday(): Promise<AttendanceTodayRow[]> {
    const { data, error } = await supabase.rpc('attendance_today');
    if (error) throw new Error('Unable to load today’s attendance.');
    return data.map((r) => ({
      id: r.unit_id,
      unitName: r.unit_name,
      schoolName: r.school_name,
      activeMembers: r.active_members,
      sessionId: r.session_id ?? null,
      submittedAt: r.submitted_at ?? null,
      geofenceResult: (r.geofence_result as GeofenceResult | null) ?? null,
    }));
  }

  async listSessions(from: string, to: string): Promise<AttendanceSessionSummary[]> {
    const [rows, names] = await Promise.all([
      supabase.rpc('attendance_session_summaries', { p_from: from, p_to: to }),
      unitNames(),
    ]);
    if (rows.error) throw new Error('Unable to load attendance.');
    return rows.data.map((r) => ({
      id: r.id,
      sessionDate: r.session_date,
      title: r.title,
      unitId: r.unit_id,
      unitName: names.get(r.unit_id)?.unit ?? '',
      schoolName: names.get(r.unit_id)?.school ?? '',
      submittedAt: r.submitted_at,
      submittedByName: r.submitted_by_name ?? '',
      geofenceResult: r.geofence_result as GeofenceResult,
      distanceM: num(r.distance_m),
      present: r.present,
      absent: r.absent,
      onLeave: r.on_leave,
      corrected: r.corrected,
    }));
  }

  async getSession(id: string): Promise<AttendanceSessionDetail> {
    const { data: s, error } = await supabase.from('attendance_sessions').select('*').eq('id', id).maybeSingle();
    if (error || !s) throw new Error('Session not found, or outside your area.');
    const [records, names] = await Promise.all([
      supabase
        .from('attendance_records')
        .select('id, member_id, status, corrected_at, correction_reason')
        .eq('session_id', id),
      unitNames(),
    ]);
    if (records.error) throw new Error('Unable to load the roll.');
    const memberIds = records.data.map((r) => r.member_id);
    const members = memberIds.length
      ? await supabase.from('members').select('id, member_code, full_name').in('id', memberIds)
      : { data: [], error: null };
    if (members.error) throw new Error('Unable to load the roll.');
    const member = new Map(members.data.map((m) => [m.id, m]));
    const rows = records.data
      .map((r) => ({
        id: r.id,
        memberId: r.member_id,
        memberCode: member.get(r.member_id)?.member_code ?? '',
        fullName: member.get(r.member_id)?.full_name ?? 'Member',
        status: r.status as AttendanceStatus,
        correctedAt: r.corrected_at,
        correctionReason: r.correction_reason,
      }))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
    const count = (status: AttendanceStatus) => rows.filter((r) => r.status === status).length;
    return {
      id: s.id,
      sessionDate: s.session_date,
      title: s.title,
      unitId: s.unit_id,
      unitName: names.get(s.unit_id)?.unit ?? '',
      schoolName: names.get(s.unit_id)?.school ?? '',
      submittedAt: s.submitted_at,
      submittedBy: s.submitted_by,
      submittedByName: s.submitted_by_name ?? '',
      geofenceResult: s.geofence_result as GeofenceResult,
      distanceM: num(s.distance_m),
      radiusM: num(s.geofence_radius_m),
      accuracyM: num(s.accuracy_m),
      locationMocked: s.location_mocked,
      deviceTime: s.device_time,
      present: count('present'),
      absent: count('absent'),
      onLeave: count('leave'),
      corrected: rows.filter((r) => r.correctedAt).length,
      records: rows,
    };
  }

  async correctRecord(recordId: string, status: AttendanceStatus, reason: string): Promise<void> {
    const { error } = await supabase.rpc('correct_attendance', {
      p_record_id: recordId,
      p_status: status,
      p_reason: reason,
    });
    if (error) {
      if (error.code === '42501') {
        throw new Error('You cannot correct this roll. A roll is corrected by someone other than the person who took it.');
      }
      throw new Error(friendlyDbError(error, 'Could not save the correction.'));
    }
  }

  async getPercentages(from: string, to: string): Promise<AttendancePercentageRow[]> {
    const [rows, names] = await Promise.all([
      supabase.rpc('attendance_percentages', { p_from: from, p_to: to }),
      unitNames(),
    ]);
    if (rows.error) throw new Error('Unable to load attendance percentages.');
    return rows.data.map((r) => ({
      id: r.member_id,
      memberCode: r.member_code,
      fullName: r.full_name,
      unitName: names.get(r.unit_id)?.unit ?? '',
      present: r.present,
      absent: r.absent,
      onLeave: r.on_leave,
      percentage: num(r.percentage),
    }));
  }

  async listExceptions(from: string, to: string): Promise<AttendanceExceptionRow[]> {
    const [rows, names] = await Promise.all([
      supabase
        .from('attendance_exceptions')
        .select('*')
        .gte('session_date', from)
        .lte('session_date', to)
        .order('attempted_at', { ascending: false }),
      unitNames(),
    ]);
    if (rows.error) throw new Error('Unable to load attendance exceptions.');
    return rows.data.map((r) => ({
      id: r.id,
      sessionId: r.session_id ?? null,
      sessionDate: r.session_date,
      attemptedAt: r.attempted_at,
      attemptedByName: r.attempted_by_name ?? '',
      unitName: names.get(r.unit_id)?.unit ?? '',
      schoolName: names.get(r.unit_id)?.school ?? '',
      reason: r.reason as AttendanceExceptionRow['reason'],
      blocked: r.blocked,
      distanceM: num(r.distance_m),
      radiusM: num(r.geofence_radius_m),
      accuracyM: num(r.accuracy_m),
      locationMocked: r.location_mocked,
    }));
  }

  async listLeaders(from: string, to: string, includeWithoutRolls: boolean): Promise<LeaderAttendanceRow[]> {
    const [rolls, names, leaders] = await Promise.all([
      supabase
        .from('attendance_sessions')
        .select('unit_id, session_date, submitted_at, submitted_by, submitted_by_name, geofence_result, location_mocked')
        .gte('session_date', from)
        .lte('session_date', to),
      unitNames(),
      includeWithoutRolls ? documentService.leaderOptions() : [],
    ]);
    if (rolls.error) throw new Error('Unable to load leader attendance.');
    if (rolls.data.length >= API_ROW_LIMIT) throw new Error('Too many rolls in these dates. Choose a shorter period.');
    return summariseLeaders(
      rolls.data.map((r) => ({
        leaderId: r.submitted_by,
        leaderName: r.submitted_by_name ?? '',
        unitName: names.get(r.unit_id)?.unit ?? '',
        schoolName: names.get(r.unit_id)?.school ?? '',
        sessionDate: r.session_date,
        submittedAt: r.submitted_at,
        geofenceResult: r.geofence_result as GeofenceResult,
        locationMocked: r.location_mocked,
      })),
      leaders
        .filter((l) => /scout master|guide captain/i.test(l.roles))
        .map((l) => ({ id: l.userId, name: l.name })),
    );
  }

  async getSettings(organisationId: string): Promise<AttendanceSettings> {
    const { data, error } = await supabase
      .from('attendance_settings')
      .select('*')
      .eq('organisation_id', organisationId)
      .maybeSingle();
    if (error) throw new Error('Unable to load attendance settings.');
    // No row yet: the server applies these defaults.
    return {
      organisationId,
      geofenceMode: (data?.geofence_mode as 'warn' | 'block') ?? 'warn',
      defaultRadiusM: data?.default_radius_m ?? 100,
      lateSubmissionDays: data?.late_submission_days ?? 2,
    };
  }

  async updateSettings(settings: AttendanceSettings): Promise<void> {
    const { error } = await supabase.rpc('update_attendance_settings', {
      p_organisation_id: settings.organisationId,
      p_geofence_mode: settings.geofenceMode,
      p_default_radius_m: settings.defaultRadiusM,
      p_late_submission_days: settings.lateSubmissionDays,
    });
    if (error) throw new Error(friendlyDbError(error, 'Could not save the settings.'));
  }
}

export const attendanceService: IAttendanceService = new SupabaseAttendanceService();
