import { FunctionsHttpError } from '@supabase/supabase-js';

import { friendlyDbError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

import type {
  Gender,
  MemberContacts,
  MemberDetail,
  MemberDetails,
  MemberLoginResult,
  MemberStatus,
  MemberSummary,
} from './types';

export interface IMemberService {
  listMembers(): Promise<MemberSummary[]>;
  getMember(id: string): Promise<MemberDetail>;
  createMember(
    unitId: string,
    details: MemberDetails,
    contacts: MemberContacts,
    consentConfirmed: boolean,
  ): Promise<string>;
  updateMember(id: string, details: MemberDetails, status: MemberStatus, unitId: string): Promise<void>;
  /** Restricted: the server records an audit event for every call. */
  getContacts(id: string): Promise<MemberContacts>;
  updateContacts(id: string, contacts: MemberContacts): Promise<void>;
  createLogin(id: string): Promise<MemberLoginResult>;
  /** New temporary password for a member's existing sign-in; signs them out everywhere. */
  resetLoginPassword(id: string): Promise<MemberLoginResult>;
}

export const EMPTY_MEMBER_DETAILS: MemberDetails = {
  full_name: '',
  gender: '',
  date_of_birth: '',
  class_name: '',
  section: '',
  academic_year: '',
  joined_on: '',
  valid_until: '',
};

export const EMPTY_MEMBER_CONTACTS: MemberContacts = {
  guardian_name: '',
  guardian_relationship: '',
  guardian_phone: '',
  emergency_contact_name: '',
  emergency_contact_phone: '',
  address: '',
};

const text = (v: unknown) => (v === null || v === undefined ? '' : String(v));

const MEMBER_MESSAGES: Record<string, string> = {
  members_academic_year_format: 'Academic year must look like 2026-27.',
  members_validity_after_joining: 'Valid until cannot be before the joining date.',
  members_date_of_birth_valid: 'Check the date of birth.',
  member_contacts_guardian_phone_format: 'Guardian phone can contain only digits, spaces, dashes and a leading +.',
  member_contacts_emergency_phone_format: 'Emergency phone can contain only digits, spaces, dashes and a leading +.',
};

function memberError(error: { code?: string; message?: string }, fallback: string): string {
  for (const [constraint, message] of Object.entries(MEMBER_MESSAGES)) {
    if (error.message?.includes(constraint)) return message;
  }
  return friendlyDbError(error, fallback);
}

/**
 * Member records are read with row-level security (the caller sees only
 * their scope). Writes and contact details go through database functions
 * that check permission and write the audit trail.
 */
class SupabaseMemberService implements IMemberService {
  async listMembers(): Promise<MemberSummary[]> {
    const [m, u, s] = await Promise.all([
      supabase
        .from('members')
        .select('id, member_code, full_name, gender, unit_id, school_id, status, user_id')
        .order('full_name'),
      supabase.from('units').select('id, name'),
      supabase.from('schools').select('id, name'),
    ]);
    if (m.error || u.error || s.error) throw new Error('Unable to load members.');
    const unitName = new Map(u.data.map((x) => [x.id, x.name]));
    const schoolName = new Map(s.data.map((x) => [x.id, x.name]));
    return m.data.map((row) => ({
      id: row.id,
      memberCode: row.member_code,
      fullName: row.full_name,
      gender: row.gender as Gender,
      unitId: row.unit_id,
      unitName: unitName.get(row.unit_id) ?? '',
      schoolName: schoolName.get(row.school_id) ?? '',
      status: row.status as MemberStatus,
      hasLogin: row.user_id !== null,
    }));
  }

  async getMember(id: string): Promise<MemberDetail> {
    const { data: row, error } = await supabase.from('members').select('*').eq('id', id).maybeSingle();
    if (error || !row) throw new Error('Member not found, or outside your area.');
    const [unit, school, district] = await Promise.all([
      supabase.from('units').select('name').eq('id', row.unit_id).maybeSingle(),
      supabase.from('schools').select('name').eq('id', row.school_id).maybeSingle(),
      supabase.from('districts').select('name').eq('id', row.district_id).maybeSingle(),
    ]);
    const details = { ...EMPTY_MEMBER_DETAILS };
    for (const key of Object.keys(details) as (keyof MemberDetails)[]) {
      (details as Record<string, string>)[key] = text(row[key]);
    }
    return {
      id: row.id,
      memberCode: row.member_code,
      fullName: row.full_name,
      gender: row.gender as Gender,
      unitId: row.unit_id,
      unitName: unit.data?.name ?? '',
      schoolId: row.school_id,
      schoolName: school.data?.name ?? '',
      districtName: district.data?.name ?? '',
      status: row.status as MemberStatus,
      hasLogin: row.user_id !== null,
      details,
      consentGivenBy: row.consent_given_by as 'guardian' | 'self',
      consentRecordedAt: row.consent_recorded_at,
      updatedAt: row.updated_at,
    };
  }

  async createMember(
    unitId: string,
    details: MemberDetails,
    contacts: MemberContacts,
    consentConfirmed: boolean,
  ): Promise<string> {
    const { data, error } = await supabase.rpc('create_member', {
      p_unit_id: unitId,
      p_details: { ...details },
      p_contacts: { ...contacts },
      p_consent_confirmed: consentConfirmed,
    });
    if (error) throw new Error(memberError(error, 'Could not register the member.'));
    return data;
  }

  async updateMember(id: string, details: MemberDetails, status: MemberStatus, unitId: string): Promise<void> {
    const { error } = await supabase.rpc('update_member', {
      p_member_id: id,
      p_details: { ...details, status, unit_id: unitId },
    });
    if (error) throw new Error(memberError(error, 'Could not save the member.'));
  }

  async getContacts(id: string): Promise<MemberContacts> {
    const { data, error } = await supabase.rpc('get_member_contacts', { p_member_id: id });
    if (error) throw new Error(memberError(error, 'Could not load contact details.'));
    const raw = (data ?? {}) as Record<string, unknown>;
    const contacts = { ...EMPTY_MEMBER_CONTACTS };
    for (const key of Object.keys(contacts) as (keyof MemberContacts)[]) contacts[key] = text(raw[key]);
    return contacts;
  }

  async updateContacts(id: string, contacts: MemberContacts): Promise<void> {
    const { error } = await supabase.rpc('update_member_contacts', {
      p_member_id: id,
      p_contacts: { ...contacts },
    });
    if (error) throw new Error(memberError(error, 'Could not save contact details.'));
  }

  createLogin(id: string): Promise<MemberLoginResult> {
    return this.memberLogin(id, 'create', 'Could not create the sign-in. Try again.');
  }

  resetLoginPassword(id: string): Promise<MemberLoginResult> {
    return this.memberLogin(id, 'reset', 'Could not reset the password. Try again.');
  }

  private async memberLogin(id: string, action: 'create' | 'reset', fallback: string): Promise<MemberLoginResult> {
    const { data, error } = await supabase.functions.invoke<MemberLoginResult & { error?: string }>(
      'create-member-login',
      { body: { memberId: id, action } },
    );
    if (error) {
      if (error instanceof FunctionsHttpError) {
        const body = (await error.context.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? fallback);
      }
      throw new Error('Could not reach the server. Check your connection and try again.');
    }
    if (!data?.temporaryPassword) throw new Error(fallback);
    return { memberCode: data.memberCode, temporaryPassword: data.temporaryPassword };
  }
}

export const memberService: IMemberService = new SupabaseMemberService();
