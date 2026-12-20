import { friendlyDbError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

import type { EventCandidate, EventDetail, EventInput, EventParticipant, EventPerson, EventSummary } from './types';

export interface IEventService {
  list(when: 'upcoming' | 'past' | 'all'): Promise<EventSummary[]>;
  get(id: string): Promise<EventDetail>;
  /** Creates (id null) or edits a draft or returned event; returns its id. */
  save(id: string | null, organisationId: string, input: EventInput): Promise<string>;
  submit(id: string): Promise<void>;
  decide(id: string, approve: boolean, note: string): Promise<void>;
  cancel(id: string, reason: string): Promise<void>;
  people(organisationId: string, districtId: string | null, schoolId: string | null): Promise<EventPerson[]>;
  setStaff(id: string, userId: string, duty: string, remove?: boolean): Promise<void>;
  saveScheduleItem(
    eventId: string,
    itemId: string | null,
    item: { day: string; startsAt: string; endsAt: string; title: string; details: string },
  ): Promise<void>;
  deleteScheduleItem(itemId: string): Promise<void>;
  participants(id: string): Promise<EventParticipant[]>;
  candidates(id: string): Promise<EventCandidate[]>;
  register(id: string, memberIds: string[]): Promise<number>;
  withdraw(id: string, memberId: string): Promise<void>;
  submitReport(id: string, summary: string): Promise<void>;
}

const orNull = (value: string) => (value.trim() === '' ? null : value.trim());

function toDetails(organisationId: string, input: EventInput) {
  return {
    organisation_id: organisationId,
    title: input.title,
    kind: input.kind,
    level: input.level,
    district_id: input.level === 'district' ? orNull(input.districtId) : null,
    school_id: input.level === 'school' ? orNull(input.schoolId) : null,
    open_to: input.openTo,
    description: orNull(input.description),
    venue: input.venue,
    latitude: orNull(input.latitude),
    longitude: orNull(input.longitude),
    radius_m: orNull(input.radiusM),
    starts_on: orNull(input.startsOn),
    ends_on: orNull(input.endsOn),
    start_time: orNull(input.startTime),
    end_time: orNull(input.endTime),
    registration_closes_on: orNull(input.registrationClosesOn),
    capacity: orNull(input.capacity),
    requirements: orNull(input.requirements),
    emergency_contacts: orNull(input.emergencyContacts),
    head_user_id: orNull(input.headUserId),
  };
}

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));
const time = (value: unknown) => (value ? String(value).slice(0, 5) : '');

async function call<T>(
  promise: PromiseLike<{ data: T; error: { code?: string; message?: string } | null }>,
  fallback: string,
) {
  const { data, error } = await promise;
  if (error) throw new Error(friendlyDbError(error, fallback));
  // Functions returning void answer null; the others always return a value.
  return data as NonNullable<T>;
}

class SupabaseEventService implements IEventService {
  async list(when: 'upcoming' | 'past' | 'all'): Promise<EventSummary[]> {
    const rows = await call(supabase.rpc('list_events', { p_when: when }), 'Unable to load events.');
    return rows.map((r) => ({
      id: r.id,
      code: r.event_code,
      title: r.title,
      kind: r.kind as EventSummary['kind'],
      level: r.level as EventSummary['level'],
      status: r.status as EventSummary['status'],
      venue: r.venue,
      startsOn: r.starts_on,
      endsOn: r.ends_on,
      districtName: r.district_name,
      schoolName: r.school_name,
      openTo: r.open_to as EventSummary['openTo'],
      capacity: r.capacity,
      registered: r.registered,
      myUnitsRegistered: r.my_unit_registered,
      needsMyApproval: r.needs_my_approval,
      registrationOpen: r.registration_open,
    }));
  }

  async get(id: string): Promise<EventDetail> {
    const raw = (await call(supabase.rpc('event_detail', { p_event_id: id }), 'Unable to load this event.')) as Record<
      string,
      unknown
    >;
    const can = (raw.can ?? {}) as Record<string, boolean>;
    return {
      id: text(raw.id),
      organisationId: text(raw.organisation_id),
      code: text(raw.event_code),
      status: raw.status as EventDetail['status'],
      title: text(raw.title),
      kind: raw.kind as EventDetail['kind'],
      level: raw.level as EventDetail['level'],
      districtId: text(raw.district_id),
      schoolId: text(raw.school_id),
      openTo: raw.open_to as EventDetail['openTo'],
      description: text(raw.description),
      venue: text(raw.venue),
      latitude: text(raw.latitude),
      longitude: text(raw.longitude),
      radiusM: text(raw.radius_m),
      startsOn: text(raw.starts_on),
      endsOn: text(raw.ends_on),
      startTime: time(raw.start_time),
      endTime: time(raw.end_time),
      registrationClosesOn: text(raw.registration_closes_on),
      capacity: text(raw.capacity),
      requirements: text(raw.requirements),
      emergencyContacts: text(raw.emergency_contacts),
      headUserId: text(raw.head_user_id),
      districtName: (raw.district_name as string | null) ?? null,
      schoolName: (raw.school_name as string | null) ?? null,
      headName: (raw.head_name as string | null) ?? null,
      createdByName: (raw.created_by_name as string | null) ?? null,
      decidedByName: (raw.decided_by_name as string | null) ?? null,
      decidedAt: (raw.decided_at as string | null) ?? null,
      decisionNote: (raw.decision_note as string | null) ?? null,
      cancelReason: (raw.cancel_reason as string | null) ?? null,
      reportSummary: (raw.report_summary as string | null) ?? null,
      reportSubmittedAt: (raw.report_submitted_at as string | null) ?? null,
      registered: Number(raw.registered ?? 0),
      registrationOpen: Boolean(raw.registration_open),
      today: text(raw.today),
      can: {
        edit: !!can.edit,
        submit: !!can.submit,
        decide: !!can.decide,
        cancel: !!can.cancel,
        manageStaff: !!can.manage_staff,
        editProgramme: !!can.edit_programme,
        takeRoll: !!can.take_roll,
        report: !!can.report,
        register: !!can.register,
        seeParticipants: !!can.see_participants,
        seeDocuments: !!can.see_documents,
        addDocuments: !!can.add_documents,
      },
      staff: ((raw.staff ?? []) as { user_id: string; name: string; duty: string | null }[]).map((s) => ({
        userId: s.user_id,
        name: s.name,
        duty: s.duty,
      })),
      schedule: (
        (raw.schedule ?? []) as {
          id: string;
          day: string;
          starts_at: string | null;
          ends_at: string | null;
          title: string;
          details: string | null;
        }[]
      ).map((i) => ({
        id: i.id,
        day: i.day,
        startsAt: i.starts_at ? i.starts_at.slice(0, 5) : null,
        endsAt: i.ends_at ? i.ends_at.slice(0, 5) : null,
        title: i.title,
        details: i.details,
      })),
      days: (raw.days ?? []) as EventDetail['days'],
    };
  }

  async save(id: string | null, organisationId: string, input: EventInput): Promise<string> {
    return call(
      supabase.rpc('save_event', { p_event_id: id as string, p_details: toDetails(organisationId, input) }),
      'Could not save the event.',
    );
  }

  async submit(id: string): Promise<void> {
    await call(supabase.rpc('submit_event', { p_event_id: id }), 'Could not send the event for approval.');
  }

  async decide(id: string, approve: boolean, note: string): Promise<void> {
    await call(
      supabase.rpc('decide_event', { p_event_id: id, p_approve: approve, p_note: note }),
      'Could not save the decision.',
    );
  }

  async cancel(id: string, reason: string): Promise<void> {
    await call(supabase.rpc('cancel_event', { p_event_id: id, p_reason: reason }), 'Could not cancel the event.');
  }

  async people(organisationId: string, districtId: string | null, schoolId: string | null): Promise<EventPerson[]> {
    const rows = await call(
      supabase.rpc('event_staff_options', {
        p_organisation_id: organisationId,
        p_district_id: districtId as string,
        p_school_id: schoolId as string,
      }),
      'Unable to load people.',
    );
    return rows
      .map((r) => ({ userId: r.user_id, name: r.display_name, roleName: r.role_name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async setStaff(id: string, userId: string, duty: string, remove = false): Promise<void> {
    await call(
      supabase.rpc('set_event_staff', { p_event_id: id, p_user_id: userId, p_duty: duty, p_remove: remove }),
      'Could not change the staff.',
    );
  }

  async saveScheduleItem(
    eventId: string,
    itemId: string | null,
    item: { day: string; startsAt: string; endsAt: string; title: string; details: string },
  ): Promise<void> {
    await call(
      supabase.rpc('save_event_schedule_item', {
        p_event_id: eventId,
        p_item_id: itemId as string,
        p_day: item.day,
        p_starts_at: orNull(item.startsAt) as string,
        p_ends_at: orNull(item.endsAt) as string,
        p_title: item.title,
        p_details: item.details,
      }),
      'Could not save the programme item.',
    );
  }

  async deleteScheduleItem(itemId: string): Promise<void> {
    await call(supabase.rpc('delete_event_schedule_item', { p_item_id: itemId }), 'Could not remove the item.');
  }

  async participants(id: string): Promise<EventParticipant[]> {
    const rows = await call(supabase.rpc('event_participants', { p_event_id: id }), 'Unable to load participants.');
    return rows.map((r) => ({
      id: r.member_id,
      memberCode: r.member_code,
      fullName: r.full_name,
      unitName: r.unit_name,
      schoolName: r.school_name,
      districtName: r.district_name,
      registeredAt: r.registered_at,
      daysPresent: r.days_present,
    }));
  }

  async candidates(id: string): Promise<EventCandidate[]> {
    const rows = await call(
      supabase.rpc('event_registration_candidates', { p_event_id: id }),
      'Unable to load your members.',
    );
    return rows.map((r) => ({
      id: r.member_id,
      memberCode: r.member_code,
      fullName: r.full_name,
      unitName: r.unit_name,
      schoolName: r.school_name,
      registered: r.registered,
    }));
  }

  async register(id: string, memberIds: string[]): Promise<number> {
    return call(
      supabase.rpc('register_event_members', { p_event_id: id, p_member_ids: memberIds }),
      'Could not register these members.',
    );
  }

  async withdraw(id: string, memberId: string): Promise<void> {
    await call(
      supabase.rpc('withdraw_event_member', { p_event_id: id, p_member_id: memberId }),
      'Could not withdraw the member.',
    );
  }

  async submitReport(id: string, summary: string): Promise<void> {
    await call(
      supabase.rpc('submit_event_report', { p_event_id: id, p_summary: summary }),
      'Could not save the report.',
    );
  }
}

export const eventService: IEventService = new SupabaseEventService();
