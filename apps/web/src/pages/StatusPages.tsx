import { Link } from 'react-router';

import { EmptyState, PageHeader } from '@/components/ui';

export function ComingSoonPage({ title, phase }: { title: string; phase: string }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="card">
        <EmptyState title="Coming soon" description={`Planned for ${phase} of the PRD roadmap.`} />
      </div>
    </>
  );
}

export function NotFoundPage() {
  return (
    <div className="card">
      <div className="state">
        <h3>Page not found</h3>
        <p>
          <Link to="/">Back to the dashboard</Link>
        </p>
      </div>
    </div>
  );
}
