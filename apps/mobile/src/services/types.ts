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

export type BadgeAssessmentStatus =
  | 'pending'
  | 'in_review'
  | 'needs_evidence'
  | 'approved'
  | 'rejected';

export interface AssessmentRequirementItem {
  id: string;
  code: string;
  title: string;
  description: string;
  verified: boolean;
  verifiedBy?: string;
  verifiedDate?: string;
}

export interface AssessmentEvidenceItem {
  id: string;
  title: string;
  type: 'log_book_photo' | 'certificate_scan' | 'field_demonstration' | 'practical_checklist';
  typeDisplay: string;
  fileDescription: string;
  uploadedDate: string;
  isMockPlaceholder: boolean;
}

export interface AssessmentHistoryItem {
  id: string;
  action: string;
  actor: string;
  role: string;
  timestamp: string;
  notes?: string;
}

export interface BadgeAssessmentItem {
  id: string;
  studentId: string;
  studentName: string;
  memberId: string;
  patrolName: string;
  rankDisplay: string;
  section: 'Scout' | 'Guide';
  badgeName: string;
  badgeCategory: string;
  status: BadgeAssessmentStatus;
  statusDisplay: string;
  submittedDate: string;
  assignedAssessorName?: string;
  assignedAssessorRole?: string;
  targetSyllabusStage?: string;
}

export interface BadgeAssessmentDetail extends BadgeAssessmentItem {
  schoolName: string;
  unitName: string;
  requirements: AssessmentRequirementItem[];
  evidenceList: AssessmentEvidenceItem[];
  history: AssessmentHistoryItem[];
  assessorComments?: string;
  evidenceRequestExplanation?: string;
  rejectionReason?: string;
}

export interface AssessmentDecisionPayload {
  assessmentId: string;
  decision: 'approve' | 'reject' | 'request_evidence';
  reasonOrExplanation?: string;
  assessorComments?: string;
  assessorName: string;
  assessorRole: string;
  verifiedRequirementIds: string[];
  signatureAcknowledged: boolean;
  isMockPayload: boolean;
  simulateFailure?: boolean;
}

export interface AssessmentDecisionResult {
  success: boolean;
  receiptId: string;
  assessmentId: string;
  decision: 'approve' | 'reject' | 'request_evidence';
  status: BadgeAssessmentStatus;
  statusDisplay: string;
  assessorName: string;
  assessorRole: string;
  timestamp: string;
  message: string;
  isMockReceipt: boolean;
  disclaimer: string;
}

export interface AssessmentQueueMetrics {
  total: number;
  pending: number;
  inReview: number;
  needsEvidence: number;
  approved: number;
  rejected: number;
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

export interface PendingTask {
  id: string;
  title: string;
  category: 'assessment' | 'attendance' | 'camp' | 'certificate';
  categoryDisplay: string;
  dueDate: string;
  priority: 'normal' | 'high';
  status: 'pending' | 'in_progress';
  count?: number;
}

export type EventLevel = 'state' | 'district' | 'unit';
export type EventCategory = 'camp' | 'rally' | 'training' | 'circular';
export type EventStatus =
  | 'registration_open'
  | 'upcoming'
  | 'registration_closed'
  | 'completed';

export interface CampEvent {
  id: string;
  title: string;
  level: EventLevel;
  levelDisplay: string;
  category?: EventCategory;
  categoryDisplay?: string;
  location: string;
  startDate: string;
  endDate: string;
  dateRangeDisplay: string;
  seatsRemaining: number;
  totalCapacity?: number;
  status: EventStatus;
  statusDisplay?: string;
  organizer?: string;
  circularRef?: string;
  feeDisplay?: string;
  isPastEvent?: boolean;
}

export interface CampEventDetail extends CampEvent {
  description: string;
  registrationClosesDate: string;
  eligibleSections: ('Scout' | 'Guide' | 'Rover' | 'Ranger' | 'Patrol Leader')[];
  prerequisiteSummary: string;
  requiredDocuments: string[];
  requiredGear: string[];
  quotaText: string;
  contactPersonName: string;
  contactPersonPhone: string;
  circularSummary: string;
}

export type ParticipantEligibilityStatus =
  | 'eligible'
  | 'ineligible'
  | 'requires_manual_review';

export interface ParticipantEligibility {
  studentId: string;
  studentName: string;
  memberId: string;
  section: 'Scout' | 'Guide';
  rankDisplay: string;
  patrolName: string;
  status: ParticipantEligibilityStatus;
  statusDisplay: string;
  reason: string;
  attendanceRate: number;
  meetsPrerequisites: boolean;
}

export interface CampRegistrationPayload {
  eventId: string;
  eventTitle: string;
  contingentLeaderName: string;
  emergencyContactPhone: string;
  selectedStudentIds: string[];
  parentConsentConfirmed: boolean;
  medicalVerified: boolean;
  isDraft?: boolean;
  isMockPayload: boolean;
  simulateFailure?: boolean;
}

export interface CampRegistrationResult {
  success: boolean;
  registrationId: string;
  eventId: string;
  contingentCount: number;
  status: 'registered' | 'draft_saved';
  timestamp: string;
  message: string;
  isMockReceipt: boolean;
  disclaimer: string;
}

export type CampMusterStatus = 'present' | 'absent' | 'not_marked';

export interface CampMusterItem {
  studentId: string;
  studentName: string;
  memberId: string;
  section: 'Scout' | 'Guide';
  patrolName: string;
  rankDisplay: string;
  status: CampMusterStatus;
  checkInTime?: string;
  remarks?: string;
}

export interface CampMusterSubmissionResult {
  success: boolean;
  eventId: string;
  markedCount: number;
  presentCount: number;
  absentCount: number;
  timestamp: string;
  isMockResponse: boolean;
}

export type OfflineSyncStatus = 'draft' | 'pending_sync' | 'synced' | 'failed';

export interface OfflineRegistrationDraft {
  id: string;
  eventId: string;
  eventTitle: string;
  createdAt: string;
  studentIds: string[];
  contingentLeaderName: string;
  emergencyContactPhone: string;
  syncStatus: OfflineSyncStatus;
  lastSyncAttempt?: string;
  syncError?: string;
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
}

// -----------------------------------------------------------------------------
// Digital Identity & Certificate Wallet Types
// -----------------------------------------------------------------------------

export type IdentityClassification =
  | 'Scout'
  | 'Guide'
  | 'Rover'
  | 'Ranger'
  | 'Scout Master'
  | 'Guide Captain'
  | 'Commissioner';

export type MembershipStatus =
  | 'active'
  | 'provisional'
  | 'expired'
  | 'unverified';

export type VerificationStatus =
  | 'demo_preview'
  | 'verified'
  | 'pending_verification'
  | 'unavailable';

export interface DigitalIdentityCard {
  id: string;
  memberId: string;
  fullName: string;
  classification: IdentityClassification;
  roleDisplay: string;
  unitName: string;
  schoolName: string;
  districtName: string;
  stateBranch: string;
  currentRank: string;
  currentRankDisplay: string;
  membershipStatus: MembershipStatus;
  statusDisplay: string;
  validFrom: string;
  validUntil: string;
  bloodGroup?: string;
  emergencyContact?: string;
  avatarUrl?: string;
  verificationToken: string;
  verificationUrl: string;
  verificationStatus: VerificationStatus;
  isMock: boolean;
  isIncompleteProfile?: boolean;
}

export type CertificateCategory =
  | 'advancement'
  | 'badge'
  | 'camp'
  | 'warrant';

export type CertificateStatus =
  | 'issued'
  | 'provisional'
  | 'revoked'
  | 'pending_verification';

export interface CertificateItem {
  id: string;
  certNumber: string;
  title: string;
  category: CertificateCategory;
  categoryDisplay: string;
  recipientName: string;
  recipientMemberId: string;
  recipientSection: string;
  awardingAuthority: string;
  issueDate: string;
  expiryDate?: string;
  relatedEntityTitle?: string;
  relatedEntityType?: 'badge' | 'syllabus_stage' | 'camp' | 'warrant';
  status: CertificateStatus;
  statusDisplay: string;
  verificationUrl: string;
  verificationHash: string;
  signatoryName: string;
  signatoryDesignation: string;
  isMock: boolean;
  description: string;
  criteriaMetSummary: string[];
}

