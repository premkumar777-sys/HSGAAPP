import { supabase } from '@/lib/supabase';

/**
 * Home-screen numbers (PRD §36), from the same server function as the web
 * dashboard: everything in the user's own area.
 * A group is null when the user may not see it.
 */
export interface DashboardMetrics {
  membersActive: number | null;
  scouts: number | null;
  guides: number | null;
  /** Leaders who should check in at the user's schools; null for leaders themselves. */
  leaders: number | null;
  leadersAtSchoolToday: number | null;
  leadersWithoutCheckIn7Days: number | null;
  trainingWaiting: number | null;
  trainingRework: number | null;
  badgesWaiting: number | null;
  documentsExpiring: number | null;
  documentsExpired: number | null;
}

export const dashboardService = {
  async metrics(): Promise<DashboardMetrics> {
    const { data, error } = await supabase.rpc('dashboard_metrics');
    const r = data?.[0];
    if (error || !r) throw new Error('Unable to load your unit summary. Pull down to try again.');
    return {
      membersActive: r.members_active,
      scouts: r.scouts,
      guides: r.guides,
      leaders: r.leaders,
      leadersAtSchoolToday: r.leaders_at_school_today,
      leadersWithoutCheckIn7Days: r.leaders_without_check_in_7_days,
      trainingWaiting: r.training_waiting,
      trainingRework: r.training_rework,
      badgesWaiting: r.badges_waiting,
      documentsExpiring: r.documents_expiring,
      documentsExpired: r.documents_expired,
    };
  },
};
