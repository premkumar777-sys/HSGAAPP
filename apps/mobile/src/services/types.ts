/**
 * Domain Models & Typed Service Interfaces for HSGA Mobile Platform
 * Organisation: Hindustan Scouts & Guides Association, Telangana State Branch
 */

/** Role codes, matching public.roles.code in the database (PRD §6). */
export type UserRole =
  | 'super_admin'
  | 'state_official'
  | 'secretary'
  | 'treasurer'
  | 'district_official'
  | 'school_coordinator'
  | 'scout_master'
  | 'guide_captain'
  | 'member';

export interface UserProfile {
  id: string;
  fullName: string;
  role: UserRole;
  roleDisplay: string;
  rankBadge?: string;
  /** HSGA Member ID; empty until the Members module issues one. */
  memberId?: string;
  unitName: string;
  schoolName: string;
  districtName: string;
  stateBranch: string;
  phone?: string;
  email?: string;
  joinedDate?: string;
  validUntil?: string;
  membershipStatus?: 'active' | 'provisional' | 'unverified' | 'inactive';
  warrantRef?: string;
  classificationDisplay?: string;
}

export type AttendanceStatus = 'not_marked' | 'marked' | 'closed';

/** Today's roll for one unit (from attendance_context on the server). */
export interface AttendanceSession {
  /** The unit's id: one default session ("Unit meeting") per unit per day. */
  id: string;
  unitId: string;
  unitName: string;
  title: string;
  /** YYYY-MM-DD, today in India Standard Time (server). */
  date: string;
  displayDate: string;
  status: AttendanceStatus;
  markedAt?: string;
  memberCount: number;
  presentCount?: number;
  absentCount?: number;
  leaveCount?: number;
  /** Where the roll was taken, as judged by the server. */
  geofenceResult?: GeofenceResult;
  geofenceRadiusMetres: number;
  /** The school's name: the geofence is centred on the school. */
  geofenceLocationName: string;
  /** False when the school has no approved location yet. */
  isGeofenceActive: boolean;
  latitude: number;
  longitude: number;
  /** HSGA policy: 'warn' accepts and flags, 'block' refuses outside the geofence. */
  geofenceMode: 'warn' | 'block';
}

export type GeofenceResult = 'inside' | 'outside' | 'no_location' | 'no_geofence';

export type ScoutSyllabusRank =
  | 'pravesh'
  | 'pratham_sopan'
  | 'dwitiya_sopan'
  | 'tritiya_sopan'
  | 'rajya_puraskar'
  | 'rashtrapati';

export interface StudentSummary {
  id: string;
  memberId: string;
  fullName: string;
  section: 'Scout' | 'Guide';
  patrolName: string;
  rank: ScoutSyllabusRank;
  rankDisplay: string;
  attendanceRate: number; // percentage (0 - 100)
  status: 'active' | 'leave';
  lastSeenDate: string;
}

export interface SyllabusRequirement {
  id: string;
  code: string;
  title: string;
  description: string;
  completed: boolean;
  verifiedDate?: string;
  verifiedBy?: string;
}

export interface StudentSyllabusStage {
  stageId: string;
  rank: ScoutSyllabusRank;
  rankTitle: string;
  status: 'completed' | 'in_progress' | 'locked';
  requirementsCount: number;
  completedCount: number;
  requirements: SyllabusRequirement[];
}

export interface StudentBadgeRecord {
  id: string;
  badgeName: string;
  category: string;
  status: 'verified' | 'issued' | 'recommended' | 'in_progress';
  statusDisplay: string;
  awardedDate?: string;
  assessorName?: string;
  assessorRole?: string;
}

export interface StudentCampParticipation {
  id: string;
  eventTitle: string;
  level: 'State' | 'District' | 'Unit';
  dateRange: string;
  location: string;
  attendanceConfirmed: boolean;
}

export interface StudentDetail extends StudentSummary {
  dob: string;
  parentContact: string;
  guardianName: string;
  schoolName: string;
  unitName: string;
  joinedDate: string;
  paradesAttended: number;
  totalParadesConducted: number;
  syllabusStages: StudentSyllabusStage[];
  badges: StudentBadgeRecord[];
  campsAttended: StudentCampParticipation[];
}

export interface StudentRecommendationPayload {
  studentId: string;
  studentName: string;
  targetRank: ScoutSyllabusRank;
  targetRankTitle: string;
  recommendationNotes: string;
  submittingLeaderName: string;
  submissionDate: string;
  isMockPayload: boolean;
  simulateFailure?: boolean;
}

export interface StudentRecommendationResult {
  success: boolean;
  recommendationId: string;
  studentId: string;
  status: 'recommended';
  message: string;
  serverTimestamp: string;
  isMockResponse: boolean;
}

export type ScoutAttendanceStatus = 'present' | 'absent' | 'leave';

export interface ScoutAttendanceItem {
  studentId: string;
  memberId: string;
  fullName: string;
  /** Class and section, e.g. "Class 8 · A"; empty when not recorded. */
  classLabel: string;
  status: ScoutAttendanceStatus;
}

export interface LocationEvidence {
  latitude: number;
  longitude: number;
  accuracy: number; // Metres
  altitude?: number | null;
  timestamp: number; // Epoch ms
  mocked?: boolean;
}

export interface GeofenceValidationResult {
  isWithinGeofence: boolean;
  calculatedDistanceMetres: number;
  geofenceRadiusMetres: number;
  geofenceLocationName: string;
  accuracyAcceptable: boolean;
  accuracyMetres: number;
  statusMessage: string;
  fixTimestamp: string;
}

export interface AttendanceSubmissionPayload {
  unitId: string;
  sessionDate: string;
  title: string;
  /** Null when the device could not get a location (recorded as an exception). */
  locationEvidence: LocationEvidence | null;
  roster: {
    studentId: string;
    status: ScoutAttendanceStatus;
  }[];
}

/** The signed-in leader's own attendance this month, from the rolls they took. */
export interface MyAttendance {
  daysAtSchool: number;
  /** Days whose roll does not prove it: outside, no location, test location or sent late. */
  daysToCheck: number;
}

export interface AttendanceSubmissionResult {
  /** True when HSGA policy refused the roll (outside the geofence in block mode). */
  blocked: boolean;
  sessionId?: string;
  geofenceResult: GeofenceResult;
  distanceMetres: number | null;
  radiusMetres: number;
  presentCount: number;
  absentCount: number;
  leaveCount: number;
}

export interface ActivityItem {
  id: string;
  title: string;
  subtitle: string;
  timestampDisplay: string;
  type: 'attendance' | 'training' | 'badge' | 'announcement';
}

export type NotificationCategory =
  | 'circular'
  | 'camp'
  | 'attendance'
  | 'assessment'
  | 'certificate'
  | 'administrative'
  | 'state_directive'
  | 'system'
  | 'reminder';

export type NotificationPriority = 'normal' | 'important' | 'urgent';

export interface NotificationRelatedReference {
  type: 'event' | 'assessment' | 'attendance' | 'certificate' | 'student';
  id?: string;
  route?: string;
  label?: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestampDisplay: string;
  unread: boolean;
  category: NotificationCategory;
  categoryDisplay: string;
  priority?: NotificationPriority;
  circularRef?: string;
  issuingAuthority?: string;
  fullAnnouncementText?: string;
  publishedDate?: string;
  effectiveDate?: string;
  deadlineDate?: string;
  hasAttachment?: boolean;
  attachmentName?: string;
  relatedReference?: NotificationRelatedReference;
  isMock: boolean;
}

export type LoginMethod = 'email' | 'memberId';

export interface PasswordSignInPayload {
  method: LoginMethod;
  /** Email address, or HSGA Member ID (mapped to an internal email server-side). */
  identifier: string;
  password: string;
}

// TODO(auth): phone-OTP login is out of scope (needs paid SMS). Remove these
// OTP payload types once userService no longer exposes OTP methods.
export interface AuthSession {
  user: UserProfile;
  /** Union of permission codes from all of the user's roles. UI hints only. */
  permissions: string[];
  /** Account was created with a temporary password that must be changed. */
  mustChangePassword: boolean;
  /** Sign out when the app was not opened for this many minutes (organisation setting). */
  idleMinutes: number;
  /**
   * Opened without signal: the account as last loaded with signal, from the
   * phone. Only the camp roll works offline; the app reloads the account when
   * the signal returns.
   */
  offline?: boolean;
}

/**
 * After the password: signed in, or a code from an authenticator app is
 * still needed ('verify') or must first be set up ('set_up').
 */
export type MobileAuthState =
  | { kind: 'signed_in'; session: AuthSession }
  | { kind: 'two_step'; mode: 'verify' | 'set_up' };

export interface TwoStepSetUp {
  factorId: string;
  /** The key to type into the authenticator app. */
  secret: string;
  /** otpauth:// link: opens the authenticator app with the key filled in. */
  uri: string;
}
