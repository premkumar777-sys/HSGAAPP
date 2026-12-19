import { supabase } from '@/lib/supabase';

import type { DashboardSummary, District, School, Unit } from './types';

export interface IOrgService {
  getDashboardSummary(): Promise<DashboardSummary>;
  getDistricts(): Promise<District[]>;
  getSchools(): Promise<School[]>;
  getUnits(): Promise<Unit[]>;
}

function fail(what: string): never {
  throw new Error(`Unable to load ${what}. Check your connection and try again.`);
}

/**
 * Reads the hierarchy as the signed-in user. Row-level security returns only
 * rows inside the user's assigned scope, so there is no client-side filtering.
 * Sizes are small (33 districts, a few hundred schools/units), so counts are
 * computed here from id-only queries.
 */
class SupabaseOrgService implements IOrgService {
  async getDashboardSummary(): Promise<DashboardSummary> {
    const count = async (table: 'districts' | 'schools' | 'units') => {
      const { count: n, error } = await supabase.from(table).select('id', { count: 'exact', head: true });
      if (error) fail('the dashboard');
      return n ?? 0;
    };
    const [districts, schools, units] = await Promise.all([count('districts'), count('schools'), count('units')]);
    return { districts, schools, units };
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
      supabase.from('schools').select('id, organisation_id, district_id, name, code').order('code'),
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
    }));
  }

  async getUnits(): Promise<Unit[]> {
    const [u, s, d] = await Promise.all([
      supabase.from('units').select('id, organisation_id, district_id, school_id, name, code').order('code'),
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
    }));
  }
}

export const orgService: IOrgService = new SupabaseOrgService();
