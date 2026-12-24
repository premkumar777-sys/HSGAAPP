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
  | 'members.read'
  | 'members.manage'
  | 'members.contacts.read'
  | 'attendance.read'
  | 'attendance.take'
  | 'attendance.correct'
  | 'attendance.configure'
  | 'training.read'
  | 'training.record'
  | 'training.verify'
  | 'training.approve'
  | 'training.configure'
  | 'certificates.read'
  | 'certificates.recommend'
  | 'certificates.verify'
  | 'certificates.approve'
  | 'certificates.configure'
  | 'documents.read'
  | 'documents.manage'
  | 'documents.sensitive'
  | 'events.read'
  | 'events.manage'
  | 'events.approve'
  | 'events.register'
  // Planned; not yet in the database.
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
  /** The user has set up an authenticator code (two-step sign-in). */
  twoStepSetUp: boolean;
  /** The user's role needs two-step sign-in (or they set it up themselves). */
  twoStepRequired: boolean;
  /** Sign out after this many minutes without activity (organisation setting). */
  idleMinutes: number;
}

export interface AdminSession {
  user: AdminUser;
}

/**
 * After the password: either signed in, or a code from an authenticator app
 * is still needed ('verify') or must first be set up ('set_up').
 */
export type AuthState = { kind: 'signed_in'; session: AdminSession } | { kind: 'two_step'; mode: 'verify' | 'set_up' };

export interface TwoStepSetUp {
  factorId: string;
  /** SVG image (data URL) of the QR code for the authenticator app. */
  qrCode: string;
  /** The same key, for typing in by hand. */
  secret: string;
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
  /** Members visible to the user (0 if they cannot read members). */
  members: number;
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

// ---------------------------------------------------------------------------
// Members (PRD §10)
// ---------------------------------------------------------------------------

export type Gender = 'male' | 'female' | 'other';
export type MemberStatus = 'active' | 'inactive';

/** Editable member fields. Empty string = not set. Dates are YYYY-MM-DD. */
export interface MemberDetails {
  full_name: string;
  gender: Gender | '';
  date_of_birth: string;
  class_name: string;
  section: string;
  academic_year: string;
  joined_on: string;
  valid_until: string;
}

/** Restricted contact details (PRD §29); every read is audited. */
export interface MemberContacts {
  guardian_name: string;
  guardian_relationship: string;
  guardian_phone: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  address: string;
}

export interface MemberSummary {
  id: string;
  memberCode: string;
  fullName: string;
  gender: Gender;
  unitId: string;
  unitName: string;
  schoolName: string;
  status: MemberStatus;
  hasLogin: boolean;
}

export interface MemberDetail extends MemberSummary {
  details: MemberDetails;
  schoolId: string;
  districtName: string;
  consentGivenBy: 'guardian' | 'self';
  consentRecordedAt: string;
  updatedAt: string;
}

export interface MemberLoginResult {
  memberCode: string;
  temporaryPassword: string;
}

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------

export type AttendanceStatus = 'present' | 'absent' | 'leave';
export type GeofenceResult = 'inside' | 'outside' | 'no_location' | 'no_geofence';

export interface AttendanceSessionSummary {
  id: string;
  sessionDate: string;
  title: string;
  unitId: string;
  unitName: string;
  schoolName: string;
  submittedAt: string;
  submittedByName: string;
  geofenceResult: GeofenceResult;
  distanceM: number | null;
  present: number;
  absent: number;
  onLeave: number;
  corrected: number;
}

export interface AttendanceRecordRow {
  id: string;
  memberId: string;
  memberCode: string;
  fullName: string;
  status: AttendanceStatus;
  correctedAt: string | null;
  correctionReason: string | null;
}

export interface AttendanceSessionDetail extends AttendanceSessionSummary {
  submittedBy: string | null;
  deviceTime: string | null;
  accuracyM: number | null;
  locationMocked: boolean | null;
  radiusM: number | null;
  records: AttendanceRecordRow[];
}

export interface AttendancePercentageRow {
  id: string;
  memberCode: string;
  fullName: string;
  unitName: string;
  present: number;
  absent: number;
  onLeave: number;
  /** Null when the member had no present or absent marks in the range. */
  percentage: number | null;
}

/** A leader's own attendance, worked out from the rolls they took. */
export interface LeaderAttendanceRow {
  id: string;
  fullName: string;
  unitName: string;
  schoolName: string;
  /** Days with a roll sent from inside the school area on the day itself. */
  daysAtSchool: number;
  /** Days with a roll that does not prove it: outside, no location, test location or sent late. */
  daysToCheck: number;
  lastRollDate: string | null;
}

export interface AttendanceExceptionRow {
  id: string;
  sessionId: string | null;
  sessionDate: string;
  attemptedAt: string;
  attemptedByName: string;
  unitName: string;
  schoolName: string;
  reason: 'outside_geofence' | 'no_location';
  blocked: boolean;
  distanceM: number | null;
  radiusM: number | null;
  accuracyM: number | null;
  locationMocked: boolean | null;
}

export interface AttendanceSettings {
  organisationId: string;
  geofenceMode: 'warn' | 'block';
  defaultRadiusM: number;
  lateSubmissionDays: number;
}

export interface AttendanceTodayRow {
  id: string;
  unitName: string;
  schoolName: string;
  activeMembers: number;
  sessionId: string | null;
  submittedAt: string | null;
  geofenceResult: GeofenceResult | null;
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

export interface NotificationItem {
  id: string;
  kind: string;
  title: string;
  body: string;
  /** A path inside the portal. */
  link: string | null;
  createdAt: string;
  read: boolean;
}

// ---------------------------------------------------------------------------
// Training: syllabus, progress and badges
// ---------------------------------------------------------------------------

export const REQUIREMENT_CATEGORIES = {
  scouting_knowledge: 'Scouting knowledge',
  knots_lashings: 'Knots and lashings',
  first_aid: 'First aid',
  pioneering: 'Pioneering',
  fire_cooking: 'Fire and cooking',
  estimation: 'Estimation',
  mapping: 'Mapping',
  signalling: 'Signalling',
  hikes: 'Hikes',
  projects: 'Projects',
  exercise_yoga: 'Exercise and yoga',
  proficiency_badges: 'Proficiency badges',
  other: 'Other',
} as const;
export type RequirementCategory = keyof typeof REQUIREMENT_CATEGORIES;

export interface TrainingRequirement {
  id: string;
  levelId: string;
  category: RequirementCategory;
  title: string;
  description: string;
  mandatory: boolean;
  requiresApproval: boolean;
  sequence: number;
  active: boolean;
}

export interface TrainingLevel {
  id: string;
  organisationId: string;
  code: string;
  name: string;
  sequence: number;
  durationMonths: number | null;
  description: string;
  active: boolean;
  requirements: TrainingRequirement[];
}

export interface Badge {
  id: string;
  organisationId: string;
  code: string;
  name: string;
  description: string;
  requiresApproval: boolean;
  active: boolean;
}

export type ProgressStatus = 'in_training' | 'submitted' | 'verified' | 'approved' | 'rework';
export type MemberBadgeStatus = 'not_passed' | 'submitted' | 'verified' | 'issued' | 'rework';

export interface RequirementProgress {
  id: string;
  requirementId: string;
  status: ProgressStatus;
  completedOn: string | null;
  assessorName: string | null;
  score: number | null;
  notes: string | null;
  submittedByName: string | null;
  verifiedByName: string | null;
  approvedByName: string | null;
  decisionNote: string | null;
}

export interface MemberBadge {
  id: string;
  badgeId: string;
  badgeName: string;
  status: MemberBadgeStatus;
  result: 'pass' | 'fail';
  assessedOn: string;
  examinerName: string;
  badgeNumber: string | null;
  issuedOn: string | null;
  decisionNote: string | null;
}

export interface MemberTraining {
  levels: TrainingLevel[];
  progress: RequirementProgress[];
  badges: MemberBadge[];
}

export interface TrainingQueueItem {
  id: string;
  kind: 'requirement' | 'badge';
  step: 'verify' | 'approve';
  memberId: string;
  memberCode: string;
  fullName: string;
  unitName: string;
  itemName: string;
  levelName: string | null;
  category: RequirementCategory | null;
  doneOn: string | null;
  assessorName: string | null;
  score: number | null;
  notes: string | null;
  submittedByName: string | null;
  submittedAt: string | null;
  verifiedByName: string | null;
  /** Whether a state approval follows verification. */
  requiresApproval: boolean;
}

// ---------------------------------------------------------------------------
// Certificates
// ---------------------------------------------------------------------------

export type CertificateStatus = 'recommended' | 'verified' | 'issued' | 'rework' | 'revoked';

/** What is printed, frozen when the certificate is issued. */
export interface CertificateSnapshot {
  title: string;
  body: string;
  member_name: string;
  member_code: string;
  level_name: string;
  unit_name: string;
  school_name: string;
  district_name: string;
  completion_date: string;
  issued_on: string;
  certificate_number: string;
  organisation_name: string;
  signatory_name: string | null;
  signatory_designation: string | null;
}

export interface Certificate {
  id: string;
  memberId: string;
  memberCode: string;
  memberName: string;
  unitName: string;
  levelId: string;
  levelName: string;
  status: CertificateStatus;
  completionDate: string;
  recommendedByName: string | null;
  recommendedAt: string;
  recommendationNote: string | null;
  verifiedByName: string | null;
  verifiedAt: string | null;
  approvedByName: string | null;
  approvedAt: string | null;
  decisionNote: string | null;
  certificateNumber: string | null;
  verificationToken: string | null;
  issuedOn: string | null;
  snapshot: CertificateSnapshot | null;
  revokedByName: string | null;
  revokedAt: string | null;
  revocationReason: string | null;
  replacesId: string | null;
  /** The certificate that replaced this one, if it was reissued. */
  replacedById: string | null;
}

export interface CertificateTemplate {
  id: string;
  levelId: string;
  levelName: string;
  levelSequence: number;
  title: string;
  body: string;
  signatoryName: string;
  signatoryDesignation: string;
  requiresApproval: boolean;
  active: boolean;
}

export interface CertificateQueueItem {
  id: string;
  step: 'verify' | 'approve';
  memberId: string;
  memberCode: string;
  fullName: string;
  unitName: string;
  levelName: string;
  completionDate: string;
  recommendedByName: string | null;
  recommendedAt: string;
  recommendationNote: string | null;
  verifiedByName: string | null;
  requiresApproval: boolean;
}

export interface PublicVerification {
  certificateNumber: string;
  status: 'issued' | 'revoked';
  title: string;
  memberName: string;
  levelName: string;
  issuedOn: string;
  revokedOn: string | null;
  replaced: boolean;
  organisationName: string;
}

// ---------------------------------------------------------------------------
// Audit log
// ---------------------------------------------------------------------------

export interface AuditEvent {
  id: string;
  occurredAt: string;
  actorUserId: string | null;
  /** "System" for server actions with no user. */
  actorName: string;
  /** The actor's current roles in the organisation, comma-separated. */
  actorRoles: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  /** Current name of the record, when it still exists. */
  entityLabel: string | null;
  details: Record<string, unknown>;
}

export interface AuditFilters {
  from?: string;
  to?: string;
  actorUserId?: string;
  module?: string;
  entityId?: string;
}

export interface AuditFilterOptions {
  actors: { id: string; name: string }[];
  modules: string[];
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------

export type ReportGroup = 'district' | 'school' | 'unit';

export interface SummaryRow {
  id: string;
  name: string;
  districtName: string | null;
  schoolName: string | null;
  schoolsApproved: number | null;
  schoolsPending: number | null;
  units: number;
  membersActive: number;
  scouts: number;
  guides: number;
  membersWithLevel: number;
  badgesIssued: number;
  certificatesIssued: number;
  rollsTaken: number;
  attendancePercentage: number | null;
}

export interface MemberRegisterRow {
  id: string;
  memberCode: string;
  fullName: string;
  gender: string;
  className: string | null;
  section: string | null;
  status: 'active' | 'inactive';
  joinedOn: string;
  validUntil: string | null;
  districtName: string;
  schoolName: string;
  unitName: string;
  wing: string | null;
  levelsCompleted: number;
  highestLevel: string | null;
  badgesIssued: number;
  certificatesIssued: number;
  present: number;
  absent: number;
  onLeave: number;
  attendancePercentage: number | null;
}

export interface BadgeRegisterRow {
  id: string;
  memberId: string;
  memberCode: string;
  fullName: string;
  unitName: string;
  schoolName: string;
  districtName: string;
  badgeName: string;
  badgeNumber: string;
  issuedOn: string | null;
  examinerName: string | null;
}

export type ReportName =
  'summary' | 'members' | 'attendance_members' | 'attendance_sessions' | 'badges' | 'certificates';

// ---------------------------------------------------------------------------
// Camps and events
// ---------------------------------------------------------------------------

export type EventStatus = 'draft' | 'submitted' | 'approved' | 'rejected' | 'cancelled' | 'completed';
export type EventLevel = 'state' | 'district' | 'school';
export type EventKind = 'camp' | 'rally' | 'jamboree' | 'hike' | 'training_camp' | 'competition' | 'service' | 'other';
export type EventOpenTo = 'all' | 'scouts' | 'guides';

export interface EventSummary {
  id: string;
  code: string;
  title: string;
  kind: EventKind;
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
  needsMyApproval: boolean;
  registrationOpen: boolean;
}

/** One line of the camps and events report. */
export interface CampReportRow extends EventSummary {
  headName: string | null;
  staff: number;
  days: number;
  /** Null unless the viewer runs the event: only they see its camp roll. */
  roll: {
    daysSoFar: number;
    daysTaken: number;
    /** Days with a roll taken away from the site, or without a location that can be checked. */
    daysToCheck: number;
    present: number;
    absent: number;
  } | null;
  reportSubmittedOn: string | null;
}

/** What the planner fills in. Dates are YYYY-MM-DD, times HH:MM; empty means not set. */
export interface EventInput {
  title: string;
  kind: EventKind;
  level: EventLevel;
  districtId: string;
  schoolId: string;
  openTo: EventOpenTo;
  description: string;
  venue: string;
  latitude: string;
  longitude: string;
  radiusM: string;
  startsOn: string;
  endsOn: string;
  startTime: string;
  endTime: string;
  registrationClosesOn: string;
  capacity: string;
  requirements: string;
  emergencyContacts: string;
  headUserId: string;
}

export interface EventScheduleItem {
  id: string;
  day: string;
  startsAt: string | null;
  endsAt: string | null;
  title: string;
  details: string | null;
}

export interface EventDay {
  date: string;
  present: number;
  absent: number;
  flagged: number;
  /** Rolls that reached the server more than 30 minutes after they were taken (no signal at the site). */
  sent_later: number;
}

export interface EventDetail extends EventInput {
  id: string;
  organisationId: string;
  code: string;
  status: EventStatus;
  districtName: string | null;
  schoolName: string | null;
  headName: string | null;
  createdByName: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  cancelReason: string | null;
  reportSummary: string | null;
  reportSubmittedAt: string | null;
  registered: number;
  registrationOpen: boolean;
  today: string;
  can: {
    edit: boolean;
    submit: boolean;
    decide: boolean;
    cancel: boolean;
    manageStaff: boolean;
    editProgramme: boolean;
    takeRoll: boolean;
    report: boolean;
    register: boolean;
    seeParticipants: boolean;
    seeDocuments: boolean;
    addDocuments: boolean;
  };
  staff: { userId: string; name: string; duty: string | null }[];
  schedule: EventScheduleItem[];
  days: EventDay[];
}

export interface EventParticipant {
  id: string;
  memberCode: string;
  fullName: string;
  unitName: string;
  schoolName: string;
  districtName: string;
  registeredAt: string;
  daysPresent: number;
}

export interface EventCandidate {
  id: string;
  memberCode: string;
  fullName: string;
  unitName: string;
  schoolName: string;
  registered: boolean;
}

export interface EventPerson {
  userId: string;
  name: string;
  roleName: string;
}
