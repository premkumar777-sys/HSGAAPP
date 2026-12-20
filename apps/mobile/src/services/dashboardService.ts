import { supabase } from '@/lib/supabase';

/**
 * Home-screen numbers (PRD §36), from the same server function as the web
 * dashboard. With a unit, only that unit (and the leader's own documents).
 * A group is null when the user may not see it.
 */
export interface DashboardMetrics {
  membersActive: number | null;
  scouts: number | null;
  guides: number | null;
  rollsThisMonth: number | null;
  unitsWithoutRoll7Days: number | null;
  attendancePercentageThisMonth: number | null;
  trainingWaiting: number | null;
  trainingRework: number | null;
  badgesWaiting: number | null;
  documentsExpiring: number | null;
  documentsExpired: number | null;
}

export const dashboardService = {
  async metrics(unitId?: string): Promise<DashboardMetrics> {
    const { data, error } = await supabase.rpc('dashboard_metrics', unitId ? { p_unit_id: unitId } : {});
    const r = data?.[0];
    if (error || !r) throw new Error('Unable to load your unit summary. Pull down to try again.');
    return {
      membersActive: r.members_active,
      scouts: r.scouts,
      guides: r.guides,
      rollsThisMonth: r.rolls_this_month,
      unitsWithoutRoll7Days: r.units_without_roll_7_days,
      attendancePercentageThisMonth:
        r.attendance_percentage_this_month === null ? null : Number(r.attendance_percentage_this_month),
      trainingWaiting: r.training_waiting,
      trainingRework: r.training_rework,
      badgesWaiting: r.badges_waiting,
      documentsExpiring: r.documents_expiring,
      documentsExpired: r.documents_expired,
    };
  },
};
