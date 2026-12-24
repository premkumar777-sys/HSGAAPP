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

/** A place whose surroundings a location is checked against: a school, or a camp site. */
export interface GeofencePlace {
  name: string;
  /** Null until a location has been approved. */
  latitude: number | null;
  longitude: number | null;
  radiusMetres: number;
  /** HSGA policy: 'warn' accepts and marks, 'block' refuses outside the area. */
  mode: 'warn' | 'block';
}

export type GeofenceResult = 'inside' | 'outside' | 'no_location' | 'no_geofence';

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

/** The signed-in leader's own attendance this month, from their check-ins. */
export interface MyAttendance {
  daysAtSchool: number;
  /** Days whose check-ins do not prove it: outside, no location or a test location. */
  daysToCheck: number;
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
