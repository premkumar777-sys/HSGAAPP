import { useCallback } from 'react';

import { ErrorState, LoadingState } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { type HistoryKind, searchService } from '@/services/searchService';

const KIND_LABEL: Record<HistoryKind, string> = {
  membership: 'Membership',
  attendance: 'Attendance',
  training: 'Training',
  badge: 'Badge',
  event: 'Camp or event',
  certificate: 'Certificate',
  document: 'Document',
};

const formatDay = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/**
 * One timeline for the member (PRD §32): joining, transfers, attendance by
 * academic year, training, badges, camps and events, certificates and
 * documents. Each part appears only for those allowed to see it; projects
 * and finance join it as those modules are built.
 */
export function MemberHistoryCard({ memberId }: { memberId: string }) {
  const fetchHistory = useCallback(() => searchService.memberHistory(memberId), [memberId]);
  const { data, loading, error, reload } = useServiceData(fetchHistory, 'Unable to load the history.');

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-body">
        <h2>History</h2>
        {loading && !data ? (
          <LoadingState />
        ) : error || !data ? (
          <ErrorState message={error ?? 'Unable to load the history.'} onRetry={reload} />
        ) : data.length === 0 ? (
          <p className="muted">Nothing recorded yet.</p>
        ) : (
          <ol className="history" aria-label="Member history, newest first">
            {data.map((entry, index) => (
              <li key={`${entry.occurredOn}-${entry.kind}-${entry.title}-${index}`}>
                <time dateTime={entry.occurredOn}>{formatDay(entry.occurredOn)}</time>
                <div>
                  <span className="sr-only">{KIND_LABEL[entry.kind]}: </span>
                  {entry.title}
                  {entry.detail ? <span className="history-detail">{entry.detail}</span> : null}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
