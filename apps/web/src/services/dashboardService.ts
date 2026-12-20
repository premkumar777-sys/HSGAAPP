import { friendlyDbError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

/**
 * Dashboard numbers for the caller's own area (PRD §36). A group is null
 * when the caller lacks the permission for it.
 */
export interface DashboardMetrics {
  membersActive: number | null;
  scouts: number | null;
  guides: number | null;
  unitsWithMembers: number | null;
  rollsToday: number | null;
  unitsWithoutRoll7Days: number | null;
  rollsThisMonth: number | null;
  flaggedRollsThisMonth: number | null;
  attendancePercentageThisMonth: number | null;
  trainingWaiting: number | null;
  trainingRework: number | null;
  badgesWaiting: number | null;
  documentsExpiring: number | null;
  documentsExpired: number | null;
}

const num = (v: number | string | null | undefined) => (v === null || v === undefined ? null : Number(v));

export const dashboardService = {
  async metrics(unitId?: string): Promise<DashboardMetrics> {
    const { data, error } = await supabase.rpc('dashboard_metrics', unitId ? { p_unit_id: unitId } : {});
    if (error) throw new Error(friendlyDbError(error, 'Unable to load the dashboard numbers.'));
    const r = data[0];
    if (!r) throw new Error('Unable to load the dashboard numbers.');
    return {
      membersActive: r.members_active,
      scouts: r.scouts,
      guides: r.guides,
      unitsWithMembers: r.units_with_members,
      rollsToday: r.rolls_today,
      unitsWithoutRoll7Days: r.units_without_roll_7_days,
      rollsThisMonth: r.rolls_this_month,
      flaggedRollsThisMonth: r.flagged_rolls_this_month,
      attendancePercentageThisMonth: num(r.attendance_percentage_this_month),
      trainingWaiting: r.training_waiting,
      trainingRework: r.training_rework,
      badgesWaiting: r.badges_waiting,
      documentsExpiring: r.documents_expiring,
      documentsExpired: r.documents_expired,
    };
  },
};
