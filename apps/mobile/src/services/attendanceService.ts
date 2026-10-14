import {
  AttendanceSession,
  AttendanceSubmissionPayload,
  AttendanceSubmissionResult,
  GeofenceValidationResult,
  LocationEvidence,
  ScoutAttendanceItem,
} from './types';
import { calculateDistanceMetres } from '@/utils/geo';

export interface IAttendanceService {
  getTodaySession(): Promise<AttendanceSession>;
  getRecentSessions(): Promise<AttendanceSession[]>;
  getSessionRoster(sessionId: string): Promise<ScoutAttendanceItem[]>;
  validateGeofence(
    evidence: LocationEvidence,
    session: AttendanceSession
  ): Promise<GeofenceValidationResult>;
  submitAttendance(
    payload: AttendanceSubmissionPayload
  ): Promise<AttendanceSubmissionResult>;
  resetSessionForTesting(): Promise<void>;
}

/**
 * MockAttendanceService provides isolated, verified mock data
 * reflecting the HSGA Telangana session schedule, Amberpet campus geofence perimeter,
 * and roster marking lifecycle.
 */
class MockAttendanceService implements IAttendanceService {
  private todaySession: AttendanceSession = {
    id: 'att_sess_today_01',
    title: 'Morning Troop Parade & Flag Ceremony',
    type: 'parade',
    date: new Date().toISOString().split('T')[0],
    displayDate: 'Tuesday, 13 Oct 2026',
    timeWindow: '08:00 AM – 10:30 AM',
    status: 'not_marked',
    memberCount: 38,
    presentCount: 0,
    absentCount: 0,
    geofenceRadiusMetres: 100,
    geofenceLocationName: 'Amberpet Campus Parade Grounds',
    isGeofenceActive: true,
    latitude: 17.38714,
    longitude: 78.51448,
  };

  private sampleRoster: ScoutAttendanceItem[] = [
    {
      studentId: 'std_001',
      memberId: 'HSGA-TG-SC-2025-0101',
      fullName: 'Aarav Sharma',
      section: 'Scout',
      patrolName: 'Patrol Cheetah',
      rankDisplay: 'Dwitiya Sopan',
      status: 'present',
    },
    {
      studentId: 'std_002',
      memberId: 'HSGA-TG-SC-2025-0102',
      fullName: 'Vikram Reddy',
      section: 'Scout',
      patrolName: 'Patrol Cheetah (PL)',
      rankDisplay: 'Tritiya Sopan',
      status: 'present',
    },
    {
      studentId: 'std_003',
      memberId: 'HSGA-TG-GD-2025-0201',
      fullName: 'Kavya Sree',
      section: 'Guide',
      patrolName: 'Patrol Falcon',
      rankDisplay: 'Pratham Sopan',
      status: 'present',
    },
    {
      studentId: 'std_004',
      memberId: 'HSGA-TG-SC-2025-0103',
      fullName: 'Mohammed Zeeshan',
      section: 'Scout',
      patrolName: 'Patrol Tiger',
      rankDisplay: 'Dwitiya Sopan',
      status: 'absent',
      remarks: 'Sick leave reported by guardian',
    },
    {
      studentId: 'std_005',
      memberId: 'HSGA-TG-GD-2025-0202',
      fullName: 'Ananya Rao',
      section: 'Guide',
      patrolName: 'Patrol Falcon',
      rankDisplay: 'Tritiya Sopan',
      status: 'present',
    },
    {
      studentId: 'std_006',
      memberId: 'HSGA-TG-SC-2025-0104',
      fullName: 'Karthik Varma',
      section: 'Scout',
      patrolName: 'Patrol Cheetah',
      rankDisplay: 'Pratham Sopan',
      status: 'present',
    },
    {
      studentId: 'std_007',
      memberId: 'HSGA-TG-SC-2025-0105',
      fullName: 'Sai Charan',
      section: 'Scout',
      patrolName: 'Patrol Tiger',
      rankDisplay: 'Dwitiya Sopan',
      status: 'present',
    },
    {
      studentId: 'std_008',
      memberId: 'HSGA-TG-GD-2025-0203',
      fullName: 'Divya Teja',
      section: 'Guide',
      patrolName: 'Patrol Falcon',
      rankDisplay: 'Dwitiya Sopan',
      status: 'present',
    },
  ];

  private recentSessions: AttendanceSession[] = [
    {
      id: 'att_sess_past_01',
      title: 'Saturday Troop Meeting & Knotcraft',
      type: 'troop_meeting',
      date: '2026-10-10',
      displayDate: 'Saturday, 10 Oct 2026',
      timeWindow: '02:00 PM – 04:30 PM',
      status: 'closed',
      markedAt: '02:14 PM',
      memberCount: 38,
      presentCount: 36,
      absentCount: 2,
      geofenceRadiusMetres: 100,
      geofenceLocationName: 'Amberpet Campus Parade Grounds',
      isGeofenceActive: true,
      latitude: 17.38714,
      longitude: 78.51448,
    },
    {
      id: 'att_sess_past_02',
      title: 'Mid-Week Patrol Leader Council',
      type: 'troop_meeting',
      date: '2026-10-07',
      displayDate: 'Wednesday, 07 Oct 2026',
      timeWindow: '04:00 PM – 05:30 PM',
      status: 'closed',
      markedAt: '04:08 PM',
      memberCount: 8,
      presentCount: 8,
      absentCount: 0,
      geofenceRadiusMetres: 100,
      geofenceLocationName: 'Scout Room 4B',
      isGeofenceActive: true,
      latitude: 17.38714,
      longitude: 78.51448,
    },
  ];

  async getTodaySession(): Promise<AttendanceSession> {
    return Promise.resolve({ ...this.todaySession });
  }

  async getRecentSessions(): Promise<AttendanceSession[]> {
    return Promise.resolve([...this.recentSessions]);
  }

  async getSessionRoster(_sessionId: string): Promise<ScoutAttendanceItem[]> {
    return Promise.resolve([...this.sampleRoster]);
  }

  async validateGeofence(
    evidence: LocationEvidence,
    session: AttendanceSession
  ): Promise<GeofenceValidationResult> {
    const distance = calculateDistanceMetres(
      evidence.latitude,
      evidence.longitude,
      session.latitude,
      session.longitude
    );

    const isWithin = distance <= session.geofenceRadiusMetres;
    const accuracyAcceptable = evidence.accuracy <= 50;

    let statusMessage = '';
    if (!accuracyAcceptable) {
      statusMessage = `GPS fix accuracy (±${evidence.accuracy.toFixed(1)}m) is too degraded. Move to an open area with clear sky view.`;
    } else if (isWithin) {
      statusMessage = `Verified within school boundary (${distance.toFixed(1)}m from center).`;
    } else {
      statusMessage = `Device is ${distance.toFixed(1)}m from center, exceeding the ${session.geofenceRadiusMetres}m perimeter.`;
    }

    return Promise.resolve({
      isWithinGeofence: isWithin && accuracyAcceptable,
      calculatedDistanceMetres: distance,
      geofenceRadiusMetres: session.geofenceRadiusMetres,
      geofenceLocationName: session.geofenceLocationName,
      accuracyAcceptable,
      accuracyMetres: evidence.accuracy,
      statusMessage,
      fixTimestamp: new Date(evidence.timestamp).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    });
  }

  async submitAttendance(
    payload: AttendanceSubmissionPayload
  ): Promise<AttendanceSubmissionResult> {
    // Simulate brief network delay
    await new Promise((resolve) => setTimeout(resolve, 800));

    const presentCount = payload.roster.filter((r) => r.status === 'present').length;
    const absentCount = payload.roster.filter((r) => r.status === 'absent').length;
    const leaveCount = payload.roster.filter((r) => r.status === 'leave').length;

    // Update in-memory session status for UI responsiveness
    this.todaySession.status = 'marked';
    this.todaySession.markedAt = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    this.todaySession.presentCount = presentCount;
    this.todaySession.absentCount = absentCount;

    return Promise.resolve({
      success: true,
      submissionId: `MOCK-ATT-${Date.now().toString().slice(-6)}`,
      serverTimestamp: new Date().toISOString(),
      presentCount,
      absentCount,
      leaveCount,
      geofenceVerified: true,
      isMockResponse: true,
      message: 'Attendance record submitted successfully in Frontend Mock Mode.',
    });
  }

  async resetSessionForTesting(): Promise<void> {
    this.todaySession.status = 'not_marked';
    this.todaySession.markedAt = undefined;
    this.todaySession.presentCount = 0;
    this.todaySession.absentCount = 0;
  }
}

export const attendanceService: IAttendanceService = new MockAttendanceService();
