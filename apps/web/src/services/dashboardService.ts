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
  /** Leaders who should check in at the caller's schools. Null for leaders themselves, like the three below. */
  leaders: number | null;
  leadersAtSchoolToday: number | null;
  leadersWithoutCheckIn7Days: number | null;
  /** Leader-days this month with only check-ins that do not prove the leader was at the school. */
  leaderDaysToCheckThisMonth: number | null;
  trainingWaiting: number | null;
  trainingRework: number | null;
  badgesWaiting: number | null;
  documentsExpiring: number | null;
  documentsExpired: number | null;
}

export const dashboardService = {
  async metrics(): Promise<DashboardMetrics> {
    const { data, error } = await supabase.rpc('dashboard_metrics');
    if (error) throw new Error(friendlyDbError(error, 'Unable to load the dashboard numbers.'));
    const r = data[0];
    if (!r) throw new Error('Unable to load the dashboard numbers.');
    return {
      membersActive: r.members_active,
      scouts: r.scouts,
      guides: r.guides,
      leaders: r.leaders,
      leadersAtSchoolToday: r.leaders_at_school_today,
      leadersWithoutCheckIn7Days: r.leaders_without_check_in_7_days,
      leaderDaysToCheckThisMonth: r.leader_days_to_check_this_month,
      trainingWaiting: r.training_waiting,
      trainingRework: r.training_rework,
      badgesWaiting: r.badges_waiting,
      documentsExpiring: r.documents_expiring,
      documentsExpired: r.documents_expired,
    };
  },
};
