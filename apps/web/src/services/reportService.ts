import { friendlyDbError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

import { eventService } from './eventService';
import type {
  BadgeRegisterRow,
  CampReportRow,
  EventSummary,
  MemberRegisterRow,
  ReportGroup,
  ReportName,
  SummaryRow,
} from './types';

const num = (v: number | string | null | undefined) => (v === null || v === undefined ? null : Number(v));

/** How many camps are loaded at a time. */
const CAMPS_AT_ONCE = 6;

async function campRow(summary: EventSummary): Promise<CampReportRow> {
  const event = await eventService.get(summary.id);
  const taken = event.days.filter((d) => d.present + d.absent > 0);
  const sum = (pick: (d: (typeof taken)[number]) => number) => taken.reduce((total, d) => total + pick(d), 0);
  return {
    ...summary,
    headName: event.headName,
    staff: event.staff.length,
    days: Math.round((Date.parse(summary.endsOn) - Date.parse(summary.startsOn)) / 86_400_000) + 1,
    roll: event.can.seeParticipants
      ? {
          daysSoFar: event.days.length,
          daysTaken: taken.length,
          daysToCheck: taken.filter((d) => d.flagged > 0).length,
          present: sum((d) => d.present),
          absent: sum((d) => d.absent),
        }
      : null,
    reportSubmittedOn: event.reportSubmittedAt
      ? new Date(event.reportSubmittedAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
      : null,
  };
}

/**
 * Reports run with the caller's own access: each person sees only their
 * area. Date of birth and contact details are never included.
 */
export const reportService = {
  async summary(group: ReportGroup, from: string, to: string): Promise<SummaryRow[]> {
    const { data, error } = await supabase.rpc('report_summary', { p_group: group, p_from: from, p_to: to });
    if (error) throw new Error(friendlyDbError(error, 'Unable to load the summary.'));
    return data.map((r) => ({
      id: r.group_id,
      name: r.group_name,
      districtName: r.district_name,
      schoolName: r.school_name,
      schoolsApproved: r.schools_approved,
      schoolsPending: r.schools_pending,
      units: r.units,
      membersActive: r.members_active,
      scouts: r.scouts,
      guides: r.guides,
      membersWithLevel: r.members_with_level,
      badgesIssued: r.badges_issued,
      certificatesIssued: r.certificates_issued,
      rollsTaken: r.rolls_taken,
      attendancePercentage: num(r.attendance_percentage),
    }));
  },

  /**
   * The most useful grouping for the caller: districts if they see several,
   * otherwise schools, otherwise units.
   */
  async summaryAuto(from: string, to: string): Promise<{ group: ReportGroup; rows: SummaryRow[] }> {
    for (const group of ['district', 'school'] as ReportGroup[]) {
      const rows = await this.summary(group, from, to);
      if (rows.length > 1) return { group, rows };
    }
    return { group: 'unit', rows: await this.summary('unit', from, to) };
  },

  async memberRegister(from: string, to: string): Promise<MemberRegisterRow[]> {
    const { data, error } = await supabase.rpc('report_member_register', { p_from: from, p_to: to });
    if (error) throw new Error(friendlyDbError(error, 'Unable to load the member register.'));
    return data.map((r) => ({
      id: r.member_id,
      memberCode: r.member_code,
      fullName: r.full_name,
      gender: r.gender,
      className: r.class_name,
      section: r.section,
      status: r.status as 'active' | 'inactive',
      joinedOn: r.joined_on,
      validUntil: r.valid_until,
      districtName: r.district_name,
      schoolName: r.school_name,
      unitName: r.unit_name,
      wing: r.wing,
      levelsCompleted: r.levels_completed,
      highestLevel: r.highest_level,
      badgesIssued: r.badges_issued,
      certificatesIssued: r.certificates_issued,
      present: r.present,
      absent: r.absent,
      onLeave: r.on_leave,
      attendancePercentage: num(r.attendance_percentage),
    }));
  },

  async badgeRegister(): Promise<BadgeRegisterRow[]> {
    const { data, error } = await supabase.rpc('report_badge_register');
    if (error) throw new Error(friendlyDbError(error, 'Unable to load the badge register.'));
    return data.map((r) => ({
      id: r.member_badge_id,
      memberId: r.member_id,
      memberCode: r.member_code,
      fullName: r.full_name,
      unitName: r.unit_name,
      schoolName: r.school_name,
      districtName: r.district_name,
      badgeName: r.badge_name,
      badgeNumber: r.badge_number,
      issuedOn: r.issued_on,
      examinerName: r.examiner_name,
    }));
  },

  /**
   * Camps and events on any day from `from` to `to` (no `to`: everything
   * planned), latest first. The final report's text and the emergency
   * contacts are left out: they stay on the event's own page.
   */
  async camps(from: string, to: string): Promise<CampReportRow[]> {
    const events = (await eventService.list('all'))
      .filter((e) => e.endsOn >= from && (!to || e.startsOn <= to))
      .sort((a, b) => b.startsOn.localeCompare(a.startsOn) || a.code.localeCompare(b.code));
    const rows: CampReportRow[] = [];
    for (let i = 0; i < events.length; i += CAMPS_AT_ONCE) {
      rows.push(...(await Promise.all(events.slice(i, i + CAMPS_AT_ONCE).map(campRow))));
    }
    return rows;
  },

  /** Records the export in the audit log. Call before handing over the file. */
  async logExport(report: ReportName, filters: Record<string, string>, rows: number): Promise<void> {
    const { error } = await supabase.rpc('log_report_export', { p_report: report, p_filters: filters, p_rows: rows });
    if (error) throw new Error(friendlyDbError(error, 'Could not record the export, so it was not downloaded.'));
  },
};
