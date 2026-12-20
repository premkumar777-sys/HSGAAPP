/**
 * Camps and events for leaders: the approved events in their area, their
 * members' registrations, and the daily camp roll for those running it.
 * Planning, approval, staff and the final report are on the web portal.
 * The server decides everything (permissions, capacity, the location check);
 * this file only carries the requests.
 */
import { supabase } from '@/lib/supabase';

import type { LocationEvidence } from './types';

export type EventStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'cancelled' | 'completed';
export type EventLevel = 'state' | 'district' | 'school';
export type EventOpenTo = 'all' | 'scouts' | 'guides';

export interface EventSummary {
  id: string;
  code: string;
  title: string;
  kind: string;
  level: EventLevel;
  status: EventStatus;
  venue: string;
  startsOn: string;
  endsOn: string;
  districtName: string | null;
  schoolName: string | null;
  openTo: EventOpenTo;
  capacity: number | null;
  registered: number;
  myUnitsRegistered: number;
  registrationOpen: boolean;
}

export interface EventDetail extends EventSummary {
  description: string | null;
  startTime: string | null;
  endTime: string | null;
  registrationClosesOn: string | null;
  requirements: string | null;
  emergencyContacts: string | null;
  headName: string | null;
  latitude: number | null;
  longitude: number | null;
  radiusM: number;
  geofenceMode: 'warn' | 'block';
  cancelReason: string | null;
  today: string;
  canRegister: boolean;
  canTakeRoll: boolean;
  runsEvent: boolean;
  seeDocuments: boolean;
  addDocuments: boolean;
  staff: { name: string; duty: string | null }[];
  schedule: { id: string; day: string; startsAt: string | null; endsAt: string | null; title: string; details: string | null }[];
}

export interface EventCandidate {
  id: string;
  memberCode: string;
  fullName: string;
  unitName: string;
  registered: boolean;
}

export interface EventParticipant {
  id: string;
  memberCode: string;
  fullName: string;
  unitName: string;
  schoolName: string;
  daysPresent: number;
}

export interface RollEntry {
  memberId: string;
  memberCode: string;
  fullName: string;
  unitName: string;
  schoolName: string;
  /** Null until marked for the day. */
  status: 'present' | 'absent' | null;
  recordId: string | null;
}

export interface RollResult {
  blocked: boolean;
  geofenceResult: 'inside' | 'outside' | 'no_location' | 'no_geofence';
  distanceM: number | null;
  radiusM: number;
  present: number;
  absent: number;
}

export const KIND_LABELS: Record<string, string> = {
  camp: 'Camp',
  rally: 'Rally',
  jamboree: 'Jamboree',
  hike: 'Hike',
  training_camp: 'Training camp',
  competition: 'Competition',
  service: 'Service project',
  other: 'Event',
};

export const OPEN_TO_LABELS: Record<EventOpenTo, string> = {
  all: 'Scouts and Guides',
  scouts: 'Scouts only',
  guides: 'Guides only',
};

export function placeLabel(e: { level: EventLevel; districtName: string | null; schoolName: string | null }): string {
  if (e.level === 'state') return 'State level';
  if (e.level === 'district') return `${e.districtName ?? 'District'} district`;
  return e.schoolName ?? 'School';
}

export function formatEventDate(value: string | null): string {
  if (!value) return '';
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateRange(from: string, to: string): string {
  return from === to ? formatEventDate(from) : `${formatEventDate(from)} – ${formatEventDate(to)}`;
}

function dbMessage(error: { code?: string; message?: string } | null, fallback: string): string {
  if (!error) return fallback;
  if (error.code === '22023' && error.message) return error.message;
  if (error.code === '42501') return error.message && !error.message.startsWith('permission') ? error.message : 'You do not have permission to do this.';
  return fallback;
}

const str = (v: unknown) => (v === null || v === undefined ? null : String(v));
const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));

export const eventService = {
  async list(when: 'upcoming' | 'past'): Promise<EventSummary[]> {
    const { data, error } = await supabase.rpc('list_events', { p_when: when });
    if (error) throw new Error(dbMessage(error, 'Unable to load camps and events.'));
    return (data ?? []).map((r) => ({
      id: r.id,
      code: r.event_code,
      title: r.title,
      kind: r.kind,
      level: r.level as EventLevel,
      status: r.status as EventStatus,
      venue: r.venue,
      startsOn: r.starts_on,
      endsOn: r.ends_on,
      districtName: r.district_name,
      schoolName: r.school_name,
      openTo: r.open_to as EventOpenTo,
      capacity: r.capacity,
      registered: r.registered,
      myUnitsRegistered: r.my_unit_registered,
      registrationOpen: r.registration_open,
    }));
  },

  async get(id: string): Promise<EventDetail> {
    const { data, error } = await supabase.rpc('event_detail', { p_event_id: id });
    if (error) throw new Error(dbMessage(error, 'Unable to load this event.'));
    const r = data as Record<string, unknown>;
    const can = (r.can ?? {}) as Record<string, boolean>;
    return {
      id: String(r.id),
      code: String(r.event_code),
      title: String(r.title),
      kind: String(r.kind),
      level: r.level as EventLevel,
      status: r.status as EventStatus,
      venue: String(r.venue),
      startsOn: String(r.starts_on),
      endsOn: String(r.ends_on),
      districtName: str(r.district_name),
      schoolName: str(r.school_name),
      openTo: r.open_to as EventOpenTo,
      capacity: num(r.capacity),
      registered: Number(r.registered ?? 0),
      myUnitsRegistered: 0,
      registrationOpen: Boolean(r.registration_open),
      description: str(r.description),
      startTime: r.start_time ? String(r.start_time).slice(0, 5) : null,
      endTime: r.end_time ? String(r.end_time).slice(0, 5) : null,
      registrationClosesOn: str(r.registration_closes_on),
      requirements: str(r.requirements),
      emergencyContacts: str(r.emergency_contacts),
      headName: str(r.head_name),
      latitude: num(r.latitude),
      longitude: num(r.longitude),
      radiusM: Number(r.radius_m ?? 300),
      geofenceMode: r.geofence_mode === 'block' ? 'block' : 'warn',
      cancelReason: str(r.cancel_reason),
      today: String(r.today),
      canRegister: !!can.register,
      canTakeRoll: !!can.take_roll,
      runsEvent: !!can.see_participants,
      seeDocuments: !!can.see_documents,
      addDocuments: !!can.add_documents,
      staff: ((r.staff ?? []) as { name: string; duty: string | null }[]).map((s) => ({ name: s.name, duty: s.duty })),
      schedule: (
        (r.schedule ?? []) as { id: string; day: string; starts_at: string | null; ends_at: string | null; title: string; details: string | null }[]
      ).map((i) => ({
        id: i.id,
        day: i.day,
        startsAt: i.starts_at ? i.starts_at.slice(0, 5) : null,
        endsAt: i.ends_at ? i.ends_at.slice(0, 5) : null,
        title: i.title,
        details: i.details,
      })),
    };
  },

  async candidates(id: string): Promise<EventCandidate[]> {
    const { data, error } = await supabase.rpc('event_registration_candidates', { p_event_id: id });
    if (error) throw new Error(dbMessage(error, 'Unable to load your members.'));
    return (data ?? []).map((r) => ({
      id: r.member_id,
      memberCode: r.member_code,
      fullName: r.full_name,
      unitName: r.unit_name,
      registered: r.registered,
    }));
  },

  async register(id: string, memberIds: string[]): Promise<number> {
    const { data, error } = await supabase.rpc('register_event_members', { p_event_id: id, p_member_ids: memberIds });
    if (error) throw new Error(dbMessage(error, 'Could not register these members.'));
    return data ?? 0;
  },

  async withdraw(id: string, memberId: string): Promise<void> {
    const { error } = await supabase.rpc('withdraw_event_member', { p_event_id: id, p_member_id: memberId });
    if (error) throw new Error(dbMessage(error, 'Could not withdraw the member.'));
  },

  async participants(id: string): Promise<EventParticipant[]> {
    const { data, error } = await supabase.rpc('event_participants', { p_event_id: id });
    if (error) throw new Error(dbMessage(error, 'Unable to load participants.'));
    return (data ?? []).map((r) => ({
      id: r.member_id,
      memberCode: r.member_code,
      fullName: r.full_name,
      unitName: r.unit_name,
      schoolName: r.school_name,
      daysPresent: r.days_present,
    }));
  },

  async rollSheet(id: string, date: string): Promise<RollEntry[]> {
    const { data, error } = await supabase.rpc('event_attendance_sheet', { p_event_id: id, p_date: date });
    if (error) throw new Error(dbMessage(error, 'Unable to load the camp roll.'));
    return (data ?? []).map((r) => ({
      memberId: r.member_id,
      memberCode: r.member_code,
      fullName: r.full_name,
      unitName: r.unit_name,
      schoolName: r.school_name,
      status: (r.status as RollEntry['status']) ?? null,
      recordId: r.record_id,
    }));
  },

  async submitRoll(
    id: string,
    date: string,
    marks: { memberId: string; status: 'present' | 'absent' }[],
    location: LocationEvidence | null,
  ): Promise<RollResult> {
    const { data, error } = await supabase.rpc('submit_event_attendance', {
      p_event_id: id,
      p_date: date,
      p_records: marks.map((m) => ({ member_id: m.memberId, status: m.status })),
      p_location: location
        ? {
            latitude: location.latitude,
            longitude: location.longitude,
            accuracy_m: Math.round(location.accuracy * 10) / 10,
            device_time: new Date(location.timestamp).toISOString(),
            mocked: location.mocked ?? null,
          }
        : {},
    });
    if (error) throw new Error(dbMessage(error, 'Could not save the camp roll.'));
    const r = data as Record<string, unknown>;
    return {
      blocked: Boolean(r.blocked),
      geofenceResult: r.geofence_result as RollResult['geofenceResult'],
      distanceM: num(r.distance_m),
      radiusM: Number(r.radius_m ?? 0),
      present: Number(r.present ?? 0),
      absent: Number(r.absent ?? 0),
    };
  },

  async correct(recordId: string, status: 'present' | 'absent', reason: string): Promise<void> {
    const { error } = await supabase.rpc('correct_event_attendance', {
      p_record_id: recordId,
      p_status: status,
      p_reason: reason,
    });
    if (error) throw new Error(dbMessage(error, 'Could not correct the mark.'));
  },
};
