import type { DashboardSummary, District, School, Unit } from './types';

export interface IOrgService {
  getDashboardSummary(): Promise<DashboardSummary>;
  getDistricts(): Promise<District[]>;
  getSchools(): Promise<School[]>;
  getUnits(): Promise<Unit[]>;
}

const ORG_ID = 'org_hsga_tg';

/*
 * Synthetic sample data for UI development only. District names are public
 * geography; schools and units are invented placeholders. No real people.
 */
const DISTRICTS: Omit<District, 'schoolCount' | 'unitCount'>[] = [
  { id: 'dst_hyd', organisationId: ORG_ID, name: 'Hyderabad', code: 'HYD' },
  { id: 'dst_rr', organisationId: ORG_ID, name: 'Ranga Reddy', code: 'RR' },
  { id: 'dst_mdl', organisationId: ORG_ID, name: 'Medchal–Malkajgiri', code: 'MDL' },
  { id: 'dst_hnk', organisationId: ORG_ID, name: 'Hanumakonda', code: 'HNK' },
  { id: 'dst_krm', organisationId: ORG_ID, name: 'Karimnagar', code: 'KRM' },
  { id: 'dst_nzb', organisationId: ORG_ID, name: 'Nizamabad', code: 'NZB' },
];

const SCHOOLS: Omit<School, 'unitCount'>[] = [
  { id: 'sch_001', organisationId: ORG_ID, districtId: 'dst_hyd', districtName: 'Hyderabad', name: 'Demo Government High School A', code: 'HYD-001', status: 'active' },
  { id: 'sch_002', organisationId: ORG_ID, districtId: 'dst_hyd', districtName: 'Hyderabad', name: 'Demo Model School B', code: 'HYD-002', status: 'active' },
  { id: 'sch_003', organisationId: ORG_ID, districtId: 'dst_rr', districtName: 'Ranga Reddy', name: 'Demo ZP High School C', code: 'RR-001', status: 'active' },
  { id: 'sch_004', organisationId: ORG_ID, districtId: 'dst_mdl', districtName: 'Medchal–Malkajgiri', name: 'Demo Public School D', code: 'MDL-001', status: 'pending' },
  { id: 'sch_005', organisationId: ORG_ID, districtId: 'dst_krm', districtName: 'Karimnagar', name: 'Demo Residential School E', code: 'KRM-001', status: 'active' },
];

const UNITS: Unit[] = [
  { id: 'unt_001', organisationId: ORG_ID, districtId: 'dst_hyd', schoolId: 'sch_001', schoolName: 'Demo Government High School A', name: 'Scout Troop 1', code: 'HYD-001-S1', section: 'scouts' },
  { id: 'unt_002', organisationId: ORG_ID, districtId: 'dst_hyd', schoolId: 'sch_001', schoolName: 'Demo Government High School A', name: 'Guide Company 1', code: 'HYD-001-G1', section: 'guides' },
  { id: 'unt_003', organisationId: ORG_ID, districtId: 'dst_hyd', schoolId: 'sch_002', schoolName: 'Demo Model School B', name: 'Scout Troop 1', code: 'HYD-002-S1', section: 'scouts' },
  { id: 'unt_004', organisationId: ORG_ID, districtId: 'dst_rr', schoolId: 'sch_003', schoolName: 'Demo ZP High School C', name: 'Guide Company 1', code: 'RR-001-G1', section: 'guides' },
  { id: 'unt_005', organisationId: ORG_ID, districtId: 'dst_krm', schoolId: 'sch_005', schoolName: 'Demo Residential School E', name: 'Scout Troop 1', code: 'KRM-001-S1', section: 'scouts' },
];

const delay = <T,>(value: T, ms = 350) =>
  new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

/** MockOrgService: prototype data until the Supabase-backed service exists. */
class MockOrgService implements IOrgService {
  async getDashboardSummary(): Promise<DashboardSummary> {
    return delay({
      districts: DISTRICTS.length,
      schools: SCHOOLS.length,
      units: UNITS.length,
      pendingSchools: SCHOOLS.filter((s) => s.status === 'pending').length,
    });
  }

  async getDistricts(): Promise<District[]> {
    return delay(
      DISTRICTS.map((d) => ({
        ...d,
        schoolCount: SCHOOLS.filter((s) => s.districtId === d.id).length,
        unitCount: UNITS.filter((u) => u.districtId === d.id).length,
      })),
    );
  }

  async getSchools(): Promise<School[]> {
    return delay(
      SCHOOLS.map((s) => ({
        ...s,
        unitCount: UNITS.filter((u) => u.schoolId === s.id).length,
      })),
    );
  }

  async getUnits(): Promise<Unit[]> {
    return delay([...UNITS]);
  }
}

export const orgService: IOrgService = new MockOrgService();
