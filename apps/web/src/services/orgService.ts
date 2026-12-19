import { friendlyDbError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

import type {
  DashboardSummary,
  District,
  School,
  SchoolDetail,
  SchoolProfile,
  SchoolStatus,
  Unit,
  UnitWing,
} from './types';

export interface IOrgService {
  getDashboardSummary(): Promise<DashboardSummary>;
  getDistricts(): Promise<District[]>;
  getSchools(): Promise<School[]>;
  getUnits(): Promise<Unit[]>;
  getSchool(id: string): Promise<SchoolDetail>;

  createDistrict(organisationId: string, name: string, code: string): Promise<string>;
  updateDistrict(id: string, name: string, code: string): Promise<void>;
  createSchool(organisationId: string, districtId: string, profile: SchoolProfile): Promise<string>;
  updateSchool(id: string, profile: SchoolProfile): Promise<void>;
  /** Returns the HSGAUID issued to the school. */
  approveSchool(id: string): Promise<string>;
  createUnit(schoolId: string, name: string, code: string, wing: UnitWing | null): Promise<string>;
  updateUnit(id: string, name: string, code: string, wing: UnitWing | null): Promise<void>;
}

function fail(what: string): never {
  throw new Error(`Unable to load ${what}. Check your connection and try again.`);
}

export const EMPTY_SCHOOL_PROFILE: SchoolProfile = {
  name: '',
  code: '',
  udise_code: '',
  board: '',
  address: '',
  mandal: '',
  pin_code: '',
  latitude: '',
  longitude: '',
  attendance_radius_m: '',
  principal_name: '',
  coordinator_name: '',
  contact_phone: '',
  contact_email: '',
  mou_number: '',
  mou_date: '',
};

const SCHOOL_PROFILE_COLUMNS = Object.keys(EMPTY_SCHOOL_PROFILE).join(', ');
const text = (v: unknown) => (v === null || v === undefined ? '' : String(v));

/**
 * Reads run as the signed-in user, so row-level security returns only rows
 * in their scope. Writes go through database functions that check the
 * permission at the exact scope and record an audit event; the client has
 * no direct write access to these tables.
 */
class SupabaseOrgService implements IOrgService {
  async getDashboardSummary(): Promise<DashboardSummary> {
    const count = async (table: 'districts' | 'schools' | 'units' | 'members') => {
      const { count: n, error } = await supabase.from(table).select('id', { count: 'exact', head: true });
      if (error) fail('the dashboard');
      return n ?? 0;
    };
    const countPending = async () => {
      const { count: n, error } = await supabase
        .from('schools')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending');
      if (error) fail('the dashboard');
      return n ?? 0;
    };
    const [districts, schools, units, pendingSchools, members] = await Promise.all([
      count('districts'),
      count('schools'),
      count('units'),
      countPending(),
      count('members'),
    ]);
    return { districts, schools, units, pendingSchools, members };
  }

  async getDistricts(): Promise<District[]> {
    const [d, s, u] = await Promise.all([
      supabase.from('districts').select('id, organisation_id, name, code').order('name'),
      supabase.from('schools').select('district_id'),
      supabase.from('units').select('district_id'),
    ]);
    if (d.error || s.error || u.error) fail('districts');
    return d.data.map((row) => ({
      id: row.id,
      organisationId: row.organisation_id,
      name: row.name,
      code: row.code,
      schoolCount: s.data.filter((x) => x.district_id === row.id).length,
      unitCount: u.data.filter((x) => x.district_id === row.id).length,
    }));
  }

  async getSchools(): Promise<School[]> {
    const [s, d, u] = await Promise.all([
      supabase
        .from('schools')
        .select('id, organisation_id, district_id, name, code, status, hsgauid')
        .order('code'),
      supabase.from('districts').select('id, name'),
      supabase.from('units').select('school_id'),
    ]);
    if (s.error || d.error || u.error) fail('schools');
    const districtName = new Map(d.data.map((x) => [x.id, x.name]));
    return s.data.map((row) => ({
      id: row.id,
      organisationId: row.organisation_id,
      districtId: row.district_id,
      districtName: districtName.get(row.district_id) ?? '',
      name: row.name,
      code: row.code,
      unitCount: u.data.filter((x) => x.school_id === row.id).length,
      status: row.status as SchoolStatus,
      hsgauid: row.hsgauid,
    }));
  }

  async getUnits(): Promise<Unit[]> {
    const [u, s, d] = await Promise.all([
      supabase.from('units').select('id, organisation_id, district_id, school_id, name, code, wing').order('code'),
      supabase.from('schools').select('id, name'),
      supabase.from('districts').select('id, name'),
    ]);
    if (u.error || s.error || d.error) fail('units');
    const schoolName = new Map(s.data.map((x) => [x.id, x.name]));
    const districtName = new Map(d.data.map((x) => [x.id, x.name]));
    return u.data.map((row) => ({
      id: row.id,
      organisationId: row.organisation_id,
      districtId: row.district_id,
      schoolId: row.school_id,
      schoolName: schoolName.get(row.school_id) ?? '',
      districtName: districtName.get(row.district_id) ?? '',
      name: row.name,
      code: row.code,
      wing: row.wing as UnitWing | null,
    }));
  }

  async getSchool(id: string): Promise<SchoolDetail> {
    const { data: row, error } = await supabase
      .from('schools')
      .select(
        `id, organisation_id, district_id, status, hsgauid, approved_at, created_at, updated_at, ${SCHOOL_PROFILE_COLUMNS}`,
      )
      .eq('id', id)
      .maybeSingle();
    if (error) fail('the school');
    if (!row) throw new Error('School not found, or it is outside your area.');
    const r = row as unknown as Record<string, unknown>;

    const [district, units] = await Promise.all([
      supabase.from('districts').select('name').eq('id', String(r.district_id)).maybeSingle(),
      supabase
        .from('units')
        .select('id, organisation_id, district_id, school_id, name, code, wing')
        .eq('school_id', id)
        .order('code'),
    ]);
    if (district.error || units.error) fail('the school');

    const profile = { ...EMPTY_SCHOOL_PROFILE };
    for (const key of Object.keys(profile) as (keyof SchoolProfile)[]) profile[key] = text(r[key]);

    return {
      id,
      organisationId: String(r.organisation_id),
      districtId: String(r.district_id),
      districtName: district.data?.name ?? '',
      status: r.status as SchoolStatus,
      hsgauid: (r.hsgauid as string | null) ?? null,
      approvedAt: (r.approved_at as string | null) ?? null,
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
      profile,
      units: units.data.map((u) => ({
        id: u.id,
        organisationId: u.organisation_id,
        districtId: u.district_id,
        schoolId: u.school_id,
        schoolName: profile.name,
        districtName: district.data?.name ?? '',
        name: u.name,
        code: u.code,
        wing: u.wing as UnitWing | null,
      })),
    };
  }

  async createDistrict(organisationId: string, name: string, code: string): Promise<string> {
    const { data, error } = await supabase.rpc('create_district', {
      p_organisation_id: organisationId,
      p_name: name,
      p_code: code,
    });
    if (error) throw new Error(friendlyDbError(error, 'Could not add the district.'));
    return data;
  }

  async updateDistrict(id: string, name: string, code: string): Promise<void> {
    const { error } = await supabase.rpc('update_district', { p_district_id: id, p_name: name, p_code: code });
    if (error) throw new Error(friendlyDbError(error, 'Could not save the district.'));
  }

  async createSchool(organisationId: string, districtId: string, profile: SchoolProfile): Promise<string> {
    const { data, error } = await supabase.rpc('create_school', {
      p_organisation_id: organisationId,
      p_district_id: districtId,
      p_profile: { ...profile },
    });
    if (error) throw new Error(friendlyDbError(error, 'Could not add the school.'));
    return data;
  }

  async updateSchool(id: string, profile: SchoolProfile): Promise<void> {
    const { error } = await supabase.rpc('update_school', { p_school_id: id, p_profile: { ...profile } });
    if (error) throw new Error(friendlyDbError(error, 'Could not save the school.'));
  }

  async approveSchool(id: string): Promise<string> {
    const { data, error } = await supabase.rpc('approve_school', { p_school_id: id });
    if (error) throw new Error(friendlyDbError(error, 'Could not approve the school.'));
    return data;
  }

  async createUnit(schoolId: string, name: string, code: string, wing: UnitWing | null): Promise<string> {
    const { data, error } = await supabase.rpc('create_unit', {
      p_school_id: schoolId,
      p_name: name,
      p_code: code,
      p_wing: wing ?? '',
    });
    if (error) throw new Error(friendlyDbError(error, 'Could not add the unit.'));
    return data;
  }

  async updateUnit(id: string, name: string, code: string, wing: UnitWing | null): Promise<void> {
    const { error } = await supabase.rpc('update_unit', {
      p_unit_id: id,
      p_name: name,
      p_code: code,
      p_wing: wing ?? '',
    });
    if (error) throw new Error(friendlyDbError(error, 'Could not save the unit.'));
  }
}

export const orgService: IOrgService = new SupabaseOrgService();
