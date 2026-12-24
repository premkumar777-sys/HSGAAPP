import { friendlyDbError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

import type { AttendanceSettings, CheckInRow, GeofenceResult, LeaderAttendanceRow } from './types';

/** The API returns at most this many rows (max_rows in supabase/config.toml). */
const API_ROW_LIMIT = 10_000;

const num = (v: number | string | null | undefined) => (v === null || v === undefined ? null : Number(v));

/**
 * Leaders' attendance: Scout Masters and Guide Captains check in at their
 * school in the mobile app. The server decides what counts; the portal shows
 * it. Officials see the schools in their area, a leader only their own.
 */
export const attendanceService = {
  /** One line per leader: everyone who should check in, and anyone who did in these dates. */
  async listLeaders(from: string, to: string): Promise<LeaderAttendanceRow[]> {
    const { data, error } = await supabase.rpc('leader_attendance', { p_from: from, p_to: to });
    if (error) throw new Error(friendlyDbError(error, 'Unable to load leaders’ attendance.'));
    return data.map((r) => ({
      // A deleted account keeps only the name saved with the check-in.
      id: r.user_id ?? `name:${r.full_name}`,
      fullName: r.full_name,
      unitName: r.unit_names ?? '',
      schoolName: r.school_names ?? '',
      expected: r.expected,
      daysAtSchool: r.days_at_school,
      daysToCheck: r.days_to_check,
      lastCheckInAt: r.last_check_in_at ?? null,
    }));
  },

  /** Every check-in and refused attempt, latest first. */
  async listCheckIns(from: string, to: string): Promise<CheckInRow[]> {
    const [rows, schools] = await Promise.all([
      supabase
        .from('leader_check_ins')
        .select(
          'id, check_in_date, checked_in_at, user_name, unit_names, school_id, geofence_result, distance_m, geofence_radius_m, accuracy_m, location_mocked, blocked, proven',
        )
        .gte('check_in_date', from)
        .lte('check_in_date', to)
        .order('checked_in_at', { ascending: false }),
      supabase.from('schools').select('id, name'),
    ]);
    if (rows.error || schools.error) throw new Error('Unable to load check-ins.');
    if (rows.data.length >= API_ROW_LIMIT) throw new Error('Too many check-ins in these dates. Choose a shorter period.');
    const school = new Map(schools.data.map((s) => [s.id, s.name]));
    return rows.data.map((r) => ({
      id: r.id,
      date: r.check_in_date,
      checkedInAt: r.checked_in_at,
      fullName: r.user_name,
      unitName: r.unit_names,
      schoolName: school.get(r.school_id) ?? '',
      geofenceResult: r.geofence_result as GeofenceResult,
      distanceM: num(r.distance_m),
      radiusM: r.geofence_radius_m,
      accuracyM: num(r.accuracy_m),
      locationMocked: r.location_mocked === true,
      blocked: r.blocked,
      proven: r.proven,
    }));
  },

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
    };
  },

  async updateSettings(settings: AttendanceSettings): Promise<void> {
    const { error } = await supabase.rpc('update_attendance_settings', {
      p_organisation_id: settings.organisationId,
      p_geofence_mode: settings.geofenceMode,
      p_default_radius_m: settings.defaultRadiusM,
    });
    if (error) throw new Error(friendlyDbError(error, 'Could not save the settings.'));
  },
};
