/**
 * Domain types for the HSGA admin portal.
 *
 * Shapes mirror supabase/migrations/20261014000000_initial_foundation.sql so
 * the switch from mock services to Supabase changes the services, not the
 * pages. When the shared types package lands, these move to packages/shared
 * and are generated from the database.
 */

/** Permission codes, matching public.permissions.code in the database. */
export type PermissionCode =
  | 'organisations.read'
  | 'districts.read'
  | 'schools.read'
  | 'units.read'
  | 'users.manage'
  | 'audit.read'
  | 'finance.read'
  // Planned; not yet in the database.
  | 'members.read'
  | 'attendance.read'
  | 'certificates.read'
  | 'reports.read';

export interface AdminUser {
  id: string;
  displayName: string;
  email: string;
  roleName: string;
  scopeLabel: string;
  permissions: PermissionCode[];
}

export interface AdminSession {
  user: AdminUser;
  /** True while services are mocks; the UI shows a prototype notice. */
  isMockSession: boolean;
}

export interface SignInPayload {
  email: string;
  password: string;
}

export interface District {
  id: string;
  organisationId: string;
  name: string;
  code: string;
  schoolCount: number;
  unitCount: number;
}

export interface School {
  id: string;
  organisationId: string;
  districtId: string;
  districtName: string;
  name: string;
  /** School code; the permanent HSGAUID will be added with the school master. */
  code: string;
  unitCount: number;
  status: 'active' | 'pending';
}

export interface Unit {
  id: string;
  organisationId: string;
  districtId: string;
  schoolId: string;
  schoolName: string;
  name: string;
  code: string;
  section: 'scouts' | 'guides';
}

export interface DashboardSummary {
  districts: number;
  schools: number;
  units: number;
  pendingSchools: number;
}
