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
  | 'districts.manage'
  | 'schools.manage'
  | 'schools.approve'
  | 'units.manage'
  // Planned; not yet in the database.
  | 'members.read'
  | 'attendance.read'
  | 'certificates.read'
  | 'reports.read';

export interface AdminUser {
  id: string;
  displayName: string;
  email: string;
  /** The user's highest-level role, e.g. "Super Administrator". */
  roleName: string;
  /** Where that role applies, e.g. "HSGA Telangana" or "Hyderabad district". */
  scopeLabel: string;
  /** Number of further role assignments beyond the one shown. */
  extraRoleCount: number;
  organisationId: string;
  /** Union of permission codes from all of the user's roles. UI hints only. */
  permissions: PermissionCode[];
  /** Account was created with a temporary password that must be changed. */
  mustChangePassword: boolean;
}

export interface AdminSession {
  user: AdminUser;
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
  /** School code chosen by the district; HSGAUID is the permanent ID. */
  code: string;
  unitCount: number;
  status: SchoolStatus;
  /** Issued when the school is approved; null while pending. */
  hsgauid: string | null;
}

export type SchoolStatus = 'pending' | 'approved';

/** Editable school master fields (PRD §9). Empty string = not set. */
export interface SchoolProfile {
  name: string;
  code: string;
  udise_code: string;
  board: string;
  address: string;
  mandal: string;
  pin_code: string;
  latitude: string;
  longitude: string;
  attendance_radius_m: string;
  principal_name: string;
  coordinator_name: string;
  contact_phone: string;
  contact_email: string;
  mou_number: string;
  mou_date: string;
}

export interface SchoolDetail {
  id: string;
  organisationId: string;
  districtId: string;
  districtName: string;
  status: SchoolStatus;
  hsgauid: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  profile: SchoolProfile;
  units: Unit[];
}

export type UnitWing = 'scouts' | 'guides';

export interface Unit {
  id: string;
  organisationId: string;
  districtId: string;
  schoolId: string;
  schoolName: string;
  districtName: string;
  name: string;
  code: string;
  wing: UnitWing | null;
}

export interface DashboardSummary {
  districts: number;
  schools: number;
  units: number;
  pendingSchools: number;
}

export type RoleCode =
  | 'super_admin'
  | 'state_official'
  | 'secretary'
  | 'treasurer'
  | 'district_official'
  | 'school_coordinator'
  | 'scout_master'
  | 'guide_captain'
  | 'member';

export type ScopeLevel = 'organisation' | 'district' | 'school' | 'unit';

export interface Role {
  code: RoleCode;
  name: string;
  scopeLevel: ScopeLevel;
}

/** One role assignment of one user, as listed for administrators. */
export interface UserAssignmentRow {
  assignmentId: string;
  userId: string;
  email: string;
  displayName: string | null;
  isActive: boolean;
  roleCode: RoleCode;
  roleName: string;
  scopeLabel: string;
  assignedAt: string;
}

export interface CreateUserPayload {
  email: string;
  displayName: string;
  roleCode: RoleCode;
  organisationId: string;
  districtId?: string;
  schoolId?: string;
  unitId?: string;
}

export interface CreateUserResult {
  userId: string;
  /** Shown to the administrator once; the user must change it at first sign-in. */
  temporaryPassword: string;
}
