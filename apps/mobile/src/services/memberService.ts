/**
 * Real member records for leaders (Scout Masters, Guide Captains, School
 * Coordinators). Row-level security returns only the members in the
 * signed-in user's scope; contact details come from an audited function.
 *
 * Registration and edits happen on the web portal for now.
 */
import { supabase } from '@/lib/supabase';

export type MemberWing = 'scouts' | 'guides';

export interface MemberListItem {
  id: string;
  memberCode: string;
  fullName: string;
  /** From the member's unit; null if the unit has no wing set. */
  wing: MemberWing | null;
  unitName: string;
  className: string | null;
  section: string | null;
  status: 'active' | 'inactive';
}

export interface MemberRecord extends MemberListItem {
  schoolName: string;
  dateOfBirth: string;
  academicYear: string | null;
  joinedOn: string;
  validUntil: string | null;
  consentGivenBy: 'guardian' | 'self';
}

export interface GuardianContacts {
  guardianName: string | null;
  guardianRelationship: string | null;
  guardianPhone: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
}

export class MemberServiceError extends Error {}

/** One line of the member's timeline (PRD §32), newest first. */
export interface MemberHistoryEntry {
  occurredOn: string;
  kind: string;
  title: string;
  detail: string | null;
}

export interface IMemberService {
  listMembers(): Promise<MemberListItem[]>;
  getMember(id: string): Promise<MemberRecord | null>;
  /** Restricted: every call is recorded in the audit log. */
  getGuardianContacts(id: string): Promise<GuardianContacts>;
  getHistory(id: string): Promise<MemberHistoryEntry[]>;
}

const LOAD_ERROR = 'Unable to load members. Check your connection and try again.';

class SupabaseMemberService implements IMemberService {
  private async unitAndSchoolNames() {
    const [units, schools] = await Promise.all([
      supabase.from('units').select('id, name, wing'),
      supabase.from('schools').select('id, name'),
    ]);
    if (units.error || schools.error) throw new MemberServiceError(LOAD_ERROR);
    return {
      units: new Map(units.data.map((u) => [u.id, u])),
      schoolName: new Map(schools.data.map((s) => [s.id, s.name])),
    };
  }

  async listMembers(): Promise<MemberListItem[]> {
    const [members, names] = await Promise.all([
      supabase
        .from('members')
        .select('id, member_code, full_name, unit_id, class_name, section, status')
        .order('full_name'),
      this.unitAndSchoolNames(),
    ]);
    if (members.error) throw new MemberServiceError(LOAD_ERROR);
    return members.data.map((m) => {
      const unit = names.units.get(m.unit_id);
      return {
        id: m.id,
        memberCode: m.member_code,
        fullName: m.full_name,
        wing: (unit?.wing ?? null) as MemberWing | null,
        unitName: unit?.name ?? '',
        className: m.class_name,
        section: m.section,
        status: m.status as 'active' | 'inactive',
      };
    });
  }

  async getMember(id: string): Promise<MemberRecord | null> {
    const [member, names] = await Promise.all([
      supabase
        .from('members')
        .select(
          'id, member_code, full_name, unit_id, school_id, class_name, section, status, date_of_birth, academic_year, joined_on, valid_until, consent_given_by',
        )
        .eq('id', id)
        .maybeSingle(),
      this.unitAndSchoolNames(),
    ]);
    if (member.error) throw new MemberServiceError(LOAD_ERROR);
    const m = member.data;
    if (!m) return null;
    const unit = names.units.get(m.unit_id);
    return {
      id: m.id,
      memberCode: m.member_code,
      fullName: m.full_name,
      wing: (unit?.wing ?? null) as MemberWing | null,
      unitName: unit?.name ?? '',
      schoolName: names.schoolName.get(m.school_id) ?? '',
      className: m.class_name,
      section: m.section,
      status: m.status as 'active' | 'inactive',
      dateOfBirth: m.date_of_birth,
      academicYear: m.academic_year,
      joinedOn: m.joined_on,
      validUntil: m.valid_until,
      consentGivenBy: m.consent_given_by as 'guardian' | 'self',
    };
  }

  async getGuardianContacts(id: string): Promise<GuardianContacts> {
    const { data, error } = await supabase.rpc('get_member_contacts', { p_member_id: id });
    if (error) {
      throw new MemberServiceError(
        error.code === '42501'
          ? 'You are not allowed to view these contact details.'
          : 'Unable to load contact details. Check your connection and try again.',
      );
    }
    const c = (data ?? {}) as Record<string, string | null>;
    return {
      guardianName: c.guardian_name ?? null,
      guardianRelationship: c.guardian_relationship ?? null,
      guardianPhone: c.guardian_phone ?? null,
      emergencyContactName: c.emergency_contact_name ?? null,
      emergencyContactPhone: c.emergency_contact_phone ?? null,
    };
  }

  async getHistory(id: string): Promise<MemberHistoryEntry[]> {
    const { data, error } = await supabase.rpc('member_history', { p_member_id: id });
    if (error) {
      throw new MemberServiceError(
        error.code === '42501'
          ? 'You are not allowed to view this history.'
          : 'Unable to load the history. Check your connection and try again.',
      );
    }
    return (data ?? []).map((r) => ({ occurredOn: r.occurred_on, kind: r.kind, title: r.title, detail: r.detail }));
  }
}

export const memberService: IMemberService = new SupabaseMemberService();

/** "Class 8 · A", "Class 8", or null. */
export function classLabel(m: Pick<MemberListItem, 'className' | 'section'>): string | null {
  if (!m.className) return null;
  return m.section ? `Class ${m.className} · ${m.section}` : `Class ${m.className}`;
}

/** YYYY-MM-DD → "15 Jun 2013" (no timezone shift). */
export function formatDate(value: string | null): string {
  if (!value) return '—';
  const [y, mo, d] = value.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d} ${months[mo - 1]} ${y}`;
}
