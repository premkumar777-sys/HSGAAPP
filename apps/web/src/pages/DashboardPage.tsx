import { Link } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { ErrorState, LoadingState, PageHeader } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { orgService } from '@/services/orgService';

const fetchSummary = () => orgService.getDashboardSummary();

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
        </div>
      ) : null}
    </>
  );
}

function Stat({ label, value, to }: { label: string; value: number; to: string }) {
  return (
    <Link to={to} className="card" style={{ textDecoration: 'none' }}>
      <div className="card-body">
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value}</div>
      </div>
    </Link>
  );
}
