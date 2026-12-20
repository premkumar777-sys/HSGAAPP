import { Link } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { ErrorState, LoadingState, PageHeader } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { attendanceService } from '@/services/attendanceService';
import { orgService } from '@/services/orgService';
import { certificateService } from '@/services/certificateService';
import { type DashboardMetrics, dashboardService } from '@/services/dashboardService';
import { trainingService } from '@/services/trainingService';

const fetchSummary = () => orgService.getDashboardSummary();
const fetchToday = () => attendanceService.getToday();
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
            showToday={can('attendance.read')}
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
  showToday,
  showTrainingQueue,
  showCertificateQueue,
}: {
  showToday: boolean;
  showTrainingQueue: boolean;
  showCertificateQueue: boolean;
}) {
  const { data, error, reload } = useServiceData(fetchMetrics, 'Unable to load the dashboard numbers.');
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <LoadingState />;
  const m: DashboardMetrics = data;
  const attention =
    m.unitsWithoutRoll7Days !== null ||
    m.trainingRework !== null ||
    m.documentsExpiring !== null ||
    showTrainingQueue ||
    showCertificateQueue;

  return (
    <>
      {m.membersActive !== null || m.attendancePercentageThisMonth !== null || showToday ? (
        <>
          <h2 className="dashboard-heading">Members and attendance</h2>
          <div className="stats">
            {m.membersActive !== null ? (
              <Stat
                label="Active members"
                value={m.membersActive}
                to="/members"
                hint={`${m.scouts ?? 0} Scouts · ${m.guides ?? 0} Guides`}
              />
            ) : null}
            {m.rollsThisMonth !== null ? (
              <Stat
                label="Attendance this month"
                value={m.attendancePercentageThisMonth === null ? '—' : `${m.attendancePercentageThisMonth}%`}
                to="/attendance?tab=register"
                hint={
                  m.rollsThisMonth === 0
                    ? 'No rolls taken yet this month'
                    : `${m.rollsThisMonth} roll${m.rollsThisMonth === 1 ? '' : 's'} · leave not counted`
                }
              />
            ) : null}
            {showToday ? <TodayStat /> : null}
          </div>
        </>
      ) : null}

      {attention ? (
        <>
          <h2 className="dashboard-heading">Needs attention</h2>
          <div className="stats">
            {m.unitsWithoutRoll7Days !== null ? (
              <Stat
                label="Units with no roll in 7 days"
                value={`${m.unitsWithoutRoll7Days} of ${m.unitsWithMembers ?? 0}`}
                to="/attendance?tab=today"
                warn={m.unitsWithoutRoll7Days > 0}
                hint={m.unitsWithoutRoll7Days > 0 ? 'Units with members but no recent roll' : 'Every unit has a recent roll'}
              />
            ) : null}
            {m.flaggedRollsThisMonth !== null ? (
              <Stat
                label="Flagged rolls this month"
                value={m.flaggedRollsThisMonth}
                to="/attendance"
                warn={m.flaggedRollsThisMonth > 0}
                hint={m.flaggedRollsThisMonth > 0 ? 'Outside the school area, no location or fake location' : undefined}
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

/** Units that have taken today's roll, out of those with members. */
function TodayStat() {
  const { data, error } = useServiceData(fetchToday, 'Unable to load today’s attendance.');
  if (error) return <Stat label="Rolls taken today" value="—" to="/attendance?tab=today" hint="Could not load" />;
  if (!data) return <Stat label="Rolls taken today" value="…" to="/attendance?tab=today" />;
  const withMembers = data.filter((u) => u.activeMembers > 0);
  const taken = withMembers.filter((u) => u.sessionId).length;
  const flagged = data.filter((u) => u.geofenceResult === 'outside' || u.geofenceResult === 'no_location').length;
  return (
    <Stat
      label="Rolls taken today"
      value={`${taken} of ${withMembers.length}`}
      to="/attendance?tab=today"
      hint={flagged ? `${flagged} flagged` : `${withMembers.length - taken} not yet`}
      warn={flagged > 0}
    />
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
