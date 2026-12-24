import { Link } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { ErrorState, LoadingState, PageHeader } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { orgService } from '@/services/orgService';
import { certificateService } from '@/services/certificateService';
import { type DashboardMetrics, dashboardService } from '@/services/dashboardService';
import { trainingService } from '@/services/trainingService';

const fetchSummary = () => orgService.getDashboardSummary();
const fetchMetrics = () => dashboardService.metrics();

export function DashboardPage() {
  const { can } = useAuth();
  const { data, loading, error, reload } = useServiceData(
    fetchSummary,
    'Unable to load the dashboard summary.',
  );

  return (
    <>
      <PageHeader title="Dashboard" description="Overview of the districts, schools and units in your scope." />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : data ? (
        <>
          <h2 className="dashboard-heading">Organisation</h2>
          <div className="stats">
            <Stat label="Districts" value={data.districts} to="/districts" />
            <Stat label="Schools" value={data.schools} to="/schools" />
            <Stat label="Units" value={data.units} to="/units" />
            <Stat
              label="Schools pending approval"
              value={data.pendingSchools}
              to="/schools"
              warn={data.pendingSchools > 0 && can('schools.approve')}
              hint={data.pendingSchools > 0 && can('schools.approve') ? 'Waiting for your approval' : undefined}
            />
          </div>
          <MetricStats
            showTrainingQueue={can('training.verify') || can('training.approve')}
            showCertificateQueue={can('certificates.verify') || can('certificates.approve')}
          />
        </>
      ) : null}
    </>
  );
}

/**
 * Members, attendance, training and documents for the caller's area, from
 * dashboard_metrics. A group the caller may not see comes back null and is
 * left out.
 */
function MetricStats({
  showTrainingQueue,
  showCertificateQueue,
}: {
  showTrainingQueue: boolean;
  showCertificateQueue: boolean;
}) {
  const { data, error, reload } = useServiceData(fetchMetrics, 'Unable to load the dashboard numbers.');
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <LoadingState />;
  const m: DashboardMetrics = data;
  const attention =
    m.leaders !== null ||
    m.trainingRework !== null ||
    m.documentsExpiring !== null ||
    showTrainingQueue ||
    showCertificateQueue;

  return (
    <>
      {m.membersActive !== null || m.leaders !== null ? (
        <>
          <h2 className="dashboard-heading">Members and leaders</h2>
          <div className="stats">
            {m.membersActive !== null ? (
              <Stat
                label="Active members"
                value={m.membersActive}
                to="/members"
                hint={`${m.scouts ?? 0} Scouts · ${m.guides ?? 0} Guides`}
              />
            ) : null}
            {m.leaders !== null ? (
              <Stat
                label="Leaders at school today"
                value={`${m.leadersAtSchoolToday ?? 0} of ${m.leaders}`}
                to="/attendance?tab=today"
                hint="From their check-ins in the app"
              />
            ) : null}
          </div>
        </>
      ) : null}

      {attention ? (
        <>
          <h2 className="dashboard-heading">Needs attention</h2>
          <div className="stats">
            {m.leadersWithoutCheckIn7Days !== null ? (
              <Stat
                label="Leaders with no check-in in 7 days"
                value={`${m.leadersWithoutCheckIn7Days} of ${m.leaders ?? 0}`}
                to="/attendance?tab=leaders"
                warn={m.leadersWithoutCheckIn7Days > 0}
              />
            ) : null}
            {m.leaderDaysToCheckThisMonth !== null ? (
              <Stat
                label="Leaders’ days to look at this month"
                value={m.leaderDaysToCheckThisMonth}
                to="/attendance?tab=check-ins&show=to-look-at"
                warn={m.leaderDaysToCheckThisMonth > 0}
                hint={
                  m.leaderDaysToCheckThisMonth > 0 ? 'Outside the school area, no location or a fake location' : undefined
                }
              />
            ) : null}
            {showTrainingQueue ? (
              <TrainingQueueStat />
            ) : m.trainingWaiting !== null ? (
              <Stat
                label="Training waiting for review"
                value={m.trainingWaiting + (m.badgesWaiting ?? 0)}
                to="/training"
                hint={`${m.trainingWaiting} requirements · ${m.badgesWaiting ?? 0} badges`}
              />
            ) : null}
            {m.trainingRework !== null ? (
              <Stat
                label="Training sent back for rework"
                value={m.trainingRework}
                to="/training"
                warn={m.trainingRework > 0}
              />
            ) : null}
            {showCertificateQueue ? <CertificateQueueStat /> : null}
            {m.documentsExpiring !== null ? (
              <Stat
                label="Documents expiring or expired"
                value={m.documentsExpiring + (m.documentsExpired ?? 0)}
                to="/documents?tab=expiring"
                warn={m.documentsExpiring + (m.documentsExpired ?? 0) > 0}
                hint={`${m.documentsExpiring} within 30 days · ${m.documentsExpired ?? 0} expired`}
              />
            ) : null}
          </div>
        </>
      ) : null}
    </>
  );
}

const fetchTrainingQueue = () => trainingService.getQueue();

/** Training progress and badges waiting for the caller's verification or approval. */
function TrainingQueueStat() {
  const { data, error } = useServiceData(fetchTrainingQueue, 'Unable to load the training queue.');
  const label = 'Training to verify or approve';
  if (error) return <Stat label={label} value="—" to="/training" hint="Could not load" />;
  if (!data) return <Stat label={label} value="…" to="/training" />;
  const badges = data.filter((item) => item.kind === 'badge').length;
  return (
    <Stat
      label={label}
      value={data.length}
      to="/training"
      hint={data.length ? `${data.length - badges} requirements · ${badges} badges` : undefined}
      warn={data.length > 0}
    />
  );
}

const fetchCertificateQueue = () => certificateService.getQueue();

/** Certificate recommendations waiting for the caller's verification or approval. */
function CertificateQueueStat() {
  const { data, error } = useServiceData(fetchCertificateQueue, 'Unable to load the certificate queue.');
  const label = 'Certificates to verify or approve';
  if (error) return <Stat label={label} value="—" to="/certificates" hint="Could not load" />;
  if (!data) return <Stat label={label} value="…" to="/certificates" />;
  return <Stat label={label} value={data.length} to="/certificates" warn={data.length > 0} />;
}

function Stat({
  label,
  value,
  to,
  hint,
  warn = false,
}: {
  label: string;
  value: number | string;
  to: string;
  hint?: string;
  warn?: boolean;
}) {
  return (
    <Link to={to} className="card" style={{ textDecoration: 'none' }}>
      <div className="card-body">
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
        {hint ? <div className={`stat-hint${warn ? ' stat-hint-warn' : ''}`}>{hint}</div> : null}
      </div>
    </Link>
  );
}
