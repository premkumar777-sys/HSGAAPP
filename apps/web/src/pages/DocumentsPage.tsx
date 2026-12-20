import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { DocumentForm, DocumentsTable } from '@/components/Documents';
import { Button, EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { type DocumentView, documentService } from '@/services/documentService';

const TABS: { id: DocumentView; label: string; empty: string }[] = [
  { id: 'expiring', label: 'Expiring', empty: 'Nothing expires in the next 30 days, and nothing has expired.' },
  {
    id: 'active',
    label: 'All current',
    empty: 'No documents yet. Add them from a school, member or camp page, or for a leader here.',
  },
  { id: 'archived', label: 'Archived', empty: 'No archived documents.' },
];

export function DocumentsPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get('tab')) ?? TABS[0];
  return (
    <>
      <PageHeader
        title="Documents"
        description="Documents of the schools, members, leaders, camps and events in your area. Add school, member and camp documents from their pages. Restricted documents open only for district officials, school coordinators and the Super Admin."
      />
      <div className="tabs" role="tablist" aria-label="Documents">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab.id === t.id}
            className={`tab${tab.id === t.id ? ' tab-active' : ''}`}
            onClick={() => setParams({ tab: t.id }, { replace: true })}>
            {t.label}
          </button>
        ))}
      </div>
      <DocumentList key={tab.id} view={tab.id} empty={tab.empty} />
    </>
  );
}

function DocumentList({ view, empty }: { view: DocumentView; empty: string }) {
  const { can } = useAuth();
  const fetch = useCallback(() => Promise.all([documentService.list(view), documentService.types()]), [view]);
  const { data, loading, error, reload } = useServiceData(fetch, 'Unable to load documents.');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [adding, setAdding] = useState(false);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.[0] ?? []).filter(
      (d) =>
        !q ||
        d.ownerName.toLowerCase().includes(q) ||
        (d.ownerDetail ?? '').toLowerCase().includes(q) ||
        d.typeName.toLowerCase().includes(q) ||
        (d.title ?? '').toLowerCase().includes(q),
    );
  }, [data, query]);

  if (loading && !data)
    return (
      <div className="card">
        <LoadingState />
      </div>
    );
  if (error || !data)
    return (
      <div className="card">
        <ErrorState message={error ?? 'Unable to load.'} onRetry={reload} />
      </div>
    );
  const [, types] = data;

  const changed = (message: string) => {
    setAdding(false);
    setNotice(message);
    reload();
  };

  return (
    <div className="card">
      <div className="card-body section-head">
        <div className="field field-inline">
          <label htmlFor="document-search">Search</label>
          <input
            id="document-search"
            className="input"
            style={{ minWidth: 260 }}
            placeholder="School, member, leader, event or type"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        {view === 'active' && can('documents.manage') && !adding ? (
          <Button variant="outline" onClick={() => setAdding(true)}>
            Add a leader’s document
          </Button>
        ) : null}
      </div>
      {notice ? (
        <div className="card-body" style={{ paddingTop: 0 }}>
          <div className="alert alert-info" role="status">
            {notice}
          </div>
        </div>
      ) : null}
      {adding ? <LeaderDocumentForm types={types} onDone={changed} onCancel={() => setAdding(false)} /> : null}
      {rows.length === 0 ? (
        <EmptyState title={query ? 'No matches' : 'No documents'} description={query ? 'Try another search.' : empty} />
      ) : (
        <DocumentsTable rows={rows} types={types} showOwner onChanged={changed} />
      )}
    </div>
  );
}

const fetchLeaders = () => documentService.leaderOptions();

function LeaderDocumentForm({
  types,
  onDone,
  onCancel,
}: {
  types: Parameters<typeof DocumentForm>[0]['types'];
  onDone: (message: string) => void;
  onCancel: () => void;
}) {
  const { data, loading, error, reload } = useServiceData(fetchLeaders, 'Unable to load leaders.');
  const [leaderId, setLeaderId] = useState('');
  if (loading && !data) return <LoadingState />;
  if (error || !data) return <ErrorState message={error ?? 'Unable to load.'} onRetry={reload} />;
  return (
    <>
      <div className="card-body document-form" style={{ borderBottom: 0, paddingBottom: 0 }}>
        <div className="field" style={{ maxWidth: 420 }}>
          <label htmlFor="leader-picker">Leader</label>
          <select id="leader-picker" className="input" value={leaderId} onChange={(e) => setLeaderId(e.target.value)}>
            <option value="">Choose a leader…</option>
            {data.map((l) => (
              <option key={l.userId} value={l.userId}>
                {l.name} ({l.roles})
              </option>
            ))}
          </select>
        </div>
        {!leaderId ? (
          <div className="form-actions">
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        ) : null}
      </div>
      {leaderId ? (
        <DocumentForm
          key={leaderId}
          mode={{ kind: 'add', ownerType: 'leader', ownerId: leaderId }}
          types={types}
          onDone={onDone}
          onCancel={onCancel}
        />
      ) : null}
    </>
  );
}
