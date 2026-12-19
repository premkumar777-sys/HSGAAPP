import { Link } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { ErrorState, LoadingState, PageHeader } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { attendanceService } from '@/services/attendanceService';
import { orgService } from '@/services/orgService';
import { certificateService } from '@/services/certificateService';
import { trainingService } from '@/services/trainingService';

const fetchSummary = () => orgService.getDashboardSummary();
const fetchToday = () => attendanceService.getToday();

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
        <div className="stats">
          <Stat label="Districts" value={data.districts} to="/districts" />
          <Stat label="Schools" value={data.schools} to="/schools" />
          <Stat label="Units" value={data.units} to="/units" />
          <Stat label="Schools pending approval" value={data.pendingSchools} to="/schools" />
          {can('members.read') ? <Stat label="Members" value={data.members} to="/members" /> : null}
          {can('attendance.read') ? <TodayStat /> : null}
          {can('training.verify') || can('training.approve') ? <TrainingQueueStat /> : null}
          {can('certificates.verify') || can('certificates.approve') ? <CertificateQueueStat /> : null}
        </div>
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
