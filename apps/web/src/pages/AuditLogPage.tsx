import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { DataTable, ErrorAlert } from '@/components/DataTable';
import { ExportButtons, ExportResult } from '@/components/ReportExport';
import { Button, EmptyState, ErrorState, LoadingState, PageHeader } from '@/components/ui';
import { useReportExport } from '@/hooks/useReportExport';
import { useServiceData } from '@/hooks/useServiceData';
import type { ExportFormat } from '@/lib/reportFile';
import { AUDIT_PAGE_SIZE, auditService } from '@/services/auditService';
import type { AuditEvent, AuditFilters } from '@/services/types';

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

const MODULES: Record<string, string> = {
  attendance: 'Leader attendance',
  attendance_settings: 'Attendance settings',
  audit: 'Audit log',
  auth: 'Sign-in & security',
  auth_user: 'User accounts',
  badge: 'Badges',
  certificate: 'Certificates',
  certificate_template: 'Certificate templates',
  district: 'Districts',
  event: 'Camps & events',
  finance: 'Finance',
  document: 'Documents',
  member: 'Members',
  member_contacts: 'Member contacts (restricted)',
  member_login: 'Member app sign-in',
  school: 'Schools',
  training: 'Training progress',
  training_level: 'Syllabus levels',
  training_requirement: 'Syllabus requirements',
  unit: 'Units',
  user_assignment: 'Roles and access',
};

const VERBS: Record<string, string> = {
  created: 'Created',
  updated: 'Updated',
  registered: 'Registered',
  transferred: 'Transferred',
  approved: 'Approved',
  rejected: 'Rejected',
  revoked: 'Revoked',
  reissued: 'Reissued',
  recommended: 'Recommended',
  verified: 'Verified',
  rework: 'Sent back',
  issued: 'Issued',
  assessed: 'Assessed',
  progress_recorded: 'Progress recorded',
  submitted: 'Submitted',
  corrected: 'Corrected',
  checked_in: 'Leader checked in',
  blocked: 'Refused (location)',
  viewed: 'Viewed',
  exported: 'Exported',
  archived: 'Archived',
  signed_in: 'Signed in',
  signed_out: 'Signed out',
  sign_in_failed: 'Wrong password',
  sign_in_alert: 'Alert sent: repeated wrong passwords',
  unknown_account_alert: 'Alert sent: many unknown accounts tried',
  password_changed: 'Password changed',
  password_reset: 'Password reset by a leader',
  two_step_set_up: 'Two-step sign-in set up',
  two_step_failed: 'Wrong two-step code',
  two_step_alert: 'Alert sent: repeated wrong codes',
  two_step_reset: 'Two-step sign-in reset',
  two_step_rule_changed: 'Two-step rule changed',
  timeouts_changed: 'Sign-out times changed',
  uploaded: 'Uploaded',
  replaced: 'New version uploaded',
  downloaded: 'Downloaded',
  cancelled: 'Cancelled',
  staff_added: 'Staff added',
  staff_removed: 'Staff removed',
  programme_changed: 'Programme changed',
  members_registered: 'Members registered',
  member_withdrawn: 'Member withdrawn',
  roll_submitted: 'Camp roll taken',
  roll_blocked: 'Camp roll refused (location)',
  attendance_corrected: 'Camp attendance corrected',
  report_submitted: 'Final report submitted',
  fees_changed: 'Fees changed',
  bank_details_changed: 'HSGA bank details changed',
  uniforms_requested: 'Uniforms requested',
  request_approved: 'Uniform request approved',
  request_rejected: 'Uniform request rejected',
  school_billed: 'Fees sent to a school',
  bill_cancelled: 'Slip cancelled',
  payment_entered: 'Payment entered',
  payment_confirmed: 'Payment received',
  payment_not_received: 'Payment not received',
  payment_undone: 'Payment undone',
  uniforms_sent: 'Uniforms sent',
  uniforms_received: 'Uniforms received',
  expense_entered: 'Expense entered',
  expense_approved: 'Expense approved',
  expense_rejected: 'Expense rejected',
  expense_undone: 'Expense undone',
};

const humanise = (text: string) => text.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
const moduleLabel = (module: string) => MODULES[module] ?? humanise(module);

function actionLabel(action: string): string {
  const [module, verb = ''] = action.split('.');
  return `${moduleLabel(module)}: ${(VERBS[verb] ?? humanise(verb)).toLowerCase()}`;
}

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

function recordHref(e: AuditEvent): string | null {
  if (!e.entityId || !e.entityLabel) return null;
  switch (e.entityType) {
    case 'member':
      return `/members/${e.entityId}`;
    case 'school':
      return `/schools/${e.entityId}`;
    case 'certificate':
      return `/certificates/${e.entityId}`;
    case 'school_bill':
      return `/fees/${e.entityId}`;
    default:
      return null;
  }
}

const show = (value: unknown): string => {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'object') {
    return Object.keys(value as object).length === 0 ? 'None' : JSON.stringify(value);
  }
  return String(value);
};

/** Changes as field / before / after; anything else as field / value. */
const FIELDS: Record<string, string> = {
  ip: 'Network address',
  user_agent: 'Browser or device',
  failures_15_min: 'Wrong passwords in 15 minutes',
};
const fieldLabel = (key: string) => FIELDS[key] ?? humanise(key);

function detailRows(details: Record<string, unknown>): { field: string; before?: string; after: string }[] {
  const rows: { field: string; before?: string; after: string }[] = [];
  const oldValues = details.old as Record<string, unknown> | undefined;
  const newValues = details.new as Record<string, unknown> | undefined;
  if (oldValues && newValues && typeof oldValues === 'object' && typeof newValues === 'object') {
    for (const key of new Set([...Object.keys(oldValues), ...Object.keys(newValues)])) {
      rows.push({ field: fieldLabel(key), before: show(oldValues[key]), after: show(newValues[key]) });
    }
  }
  for (const [key, value] of Object.entries(details)) {
    if (key === 'old' || key === 'new') continue;
    rows.push({ field: fieldLabel(key), after: show(value) });
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

const fetchOptions = () => auditService.filterOptions();

export function AuditLogPage() {
  const [params, setParams] = useSearchParams();
  const filters: AuditFilters = useMemo(
    () => ({
      from: params.get('from') ?? '',
      to: params.get('to') ?? '',
      actorUserId: params.get('who') ?? '',
      module: params.get('module') ?? '',
      entityId: params.get('record') ?? '',
    }),
    [params],
  );
  const options = useServiceData(fetchOptions, 'Unable to load the filters.');

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const modules = options.data?.modules ?? [];
  const filtered = Boolean(filters.from || filters.to || filters.actorUserId || filters.module || filters.entityId);

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Every recorded change and sensitive action, newest first. Entries cannot be edited or deleted. Times are Indian Standard Time."
      />
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body toolbar toolbar-wrap">
          <div className="field field-inline">
            <label htmlFor="audit-from">From</label>
            <input
              id="audit-from"
              className="input"
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(e) => setFilter('from', e.target.value)}
            />
          </div>
          <div className="field field-inline">
            <label htmlFor="audit-to">To</label>
            <input
              id="audit-to"
              className="input"
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(e) => setFilter('to', e.target.value)}
            />
          </div>
          <div className="field field-inline">
            <label htmlFor="audit-who">Who</label>
            <select
              id="audit-who"
              className="input"
              value={filters.actorUserId}
              onChange={(e) => setFilter('who', e.target.value)}>
              <option value="">Anyone</option>
              {(options.data?.actors ?? []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="field field-inline">
            <label htmlFor="audit-module">Area</label>
            <select
              id="audit-module"
              className="input"
              value={filters.module}
              onChange={(e) => setFilter('module', e.target.value)}>
              <option value="">All areas</option>
              {[...modules]
                .sort((a, b) => moduleLabel(a).localeCompare(moduleLabel(b)))
                .map((m) => (
                  <option key={m} value={m}>
                    {moduleLabel(m)}
                  </option>
                ))}
            </select>
          </div>
          {filtered ? (
            <Button variant="outline" onClick={() => setParams({}, { replace: true })}>
              Clear filters
            </Button>
          ) : null}
        </div>
        {filters.entityId ? (
          <div className="card-body" style={{ paddingTop: 0 }}>
            <span className="muted small">Showing the history of one record.</span>{' '}
            <button type="button" className="link-button small" onClick={() => setFilter('record', '')}>
              Show all records
            </button>
          </div>
        ) : null}
      </div>
      <AuditResults key={JSON.stringify(filters)} filters={filters} />
    </>
  );
}

function AuditResults({ filters }: { filters: AuditFilters }) {
  const fetchFirst = useCallback(() => auditService.search(filters), [filters]);
  const { data, loading, error, reload } = useServiceData(fetchFirst, 'Unable to load the audit log.');
  const [more, setMore] = useState<AuditEvent[]>([]);
  const [end, setEnd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const exporter = useReportExport();

  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;

  const rows = [...data, ...more];
  const hasMore = !end && data.length === AUDIT_PAGE_SIZE;

  const loadMore = async () => {
    setBusy(true);
    setActionError('');
    try {
      const page = await auditService.search(filters, rows[rows.length - 1]);
      setMore((current) => [...current, ...page]);
      if (page.length < AUDIT_PAGE_SIZE) setEnd(true);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load more.');
    } finally {
      setBusy(false);
    }
  };

  // The server records this export itself, before it returns the entries.
  const onExport = (format: ExportFormat) =>
    void exporter.run(format, async () => {
      const events = await auditService.exportEvents(filters);
      return {
        title: 'Audit log',
        name: 'audit-log',
        details: [
          ['Dates', filters.from || filters.to ? `${filters.from || 'start'} to ${filters.to || 'today'}` : 'All'],
          ...(events.length === 5000 ? ([['Limit', 'the latest 5,000 entries; narrow the dates for the rest']] as [string, string][]) : []),
        ],
        headers: ['Time (IST)', 'Who', 'Roles', 'Action', 'Action code', 'Record', 'Record type', 'Record ID', 'Details'],
        rows: events.map((e) => [
          when(e.occurredAt),
          e.actorName,
          e.actorRoles,
          actionLabel(e.action),
          e.action,
          e.entityLabel,
          e.entityType,
          e.entityId,
          JSON.stringify(e.details),
        ]),
        print: {
          headers: ['Time (IST)', 'Who', 'Roles', 'Action', 'Record', 'Record type'],
          rows: events.map((e) => [
            when(e.occurredAt), e.actorName, e.actorRoles, actionLabel(e.action), e.entityLabel, e.entityType,
          ]),
        },
      };
    });

  return (
    <div className="card">
      <div className="card-body section-head">
        <span className="muted small">
          {rows.length === 0 ? 'No entries' : `${rows.length}${hasMore ? '+' : ''} ${rows.length === 1 ? 'entry' : 'entries'}`}
        </span>
        <ExportButtons state={exporter} disabled={rows.length === 0} onExport={onExport} />
      </div>
      <ExportResult state={exporter} />
      <div className="card-body" style={{ paddingTop: 0, paddingBottom: 0 }}>
        <ErrorAlert message={actionError} />
      </div>
      {rows.length === 0 ? (
        <EmptyState title="No entries" description="Nothing was recorded for these filters." />
      ) : (
        <DataTable<AuditEvent>
          rows={rows}
          expanded={(e) => (open === e.id ? <AuditDetails event={e} /> : null)}
          columns={[
            { header: 'When', cell: (e) => <span className="nowrap small">{when(e.occurredAt)}</span> },
            {
              header: 'Who',
              cell: (e) => (
                <div>
                  {e.actorName === 'System' && e.action.startsWith('auth.') ? 'Not signed in' : e.actorName}
                  {e.actorRoles ? <div className="muted small">{e.actorRoles}</div> : null}
                </div>
              ),
            },
            {
              header: 'Action',
              cell: (e) => (
                <div className="wrap">{actionLabel(e.action)}</div>
              ),
            },
            {
              header: 'Record',
              cell: (e) => {
                const href = recordHref(e);
                const label = e.entityLabel ?? (e.entityId ? `${humanise(e.entityType)} (no longer exists)` : '—');
                return (
                  <div className="wrap">
                    {href ? <Link to={href}>{label}</Link> : label}
                    {e.entityId ? (
                      <div>
                        <Link className="small" to={`/audit?record=${e.entityId}`}>
                          History
                        </Link>
                      </div>
                    ) : null}
                  </div>
                );
              },
            },
            {
              header: 'Details',
              cell: (e) =>
                Object.keys(e.details).length > 0 ? (
                  <button
                    type="button"
                    className="link-button small"
                    aria-expanded={open === e.id}
                    onClick={() => setOpen(open === e.id ? null : e.id)}>
                    {open === e.id ? 'Hide' : 'Show'}
                  </button>
                ) : (
                  <span className="muted small">—</span>
                ),
            },
          ]}
        />
      )}
      {hasMore ? (
        <div className="card-body" style={{ textAlign: 'center' }}>
          <Button variant="outline" loading={busy} onClick={() => void loadMore()}>
            Load more
          </Button>
        </div>
      ) : null}
      <p className="muted small card-body" style={{ paddingTop: 0 }}>
        Viewing a member’s restricted contact details is recorded too. Sign-ins, sign-outs, wrong passwords and
        password changes record the network address and browser or device.
      </p>
    </div>
  );
}

function AuditDetails({ event }: { event: AuditEvent }) {
  const rows = detailRows(event.details);
  const changes = rows.some((r) => r.before !== undefined);
  return (
    <table className="audit-details">
      <thead>
        <tr>
          <th scope="col">Field</th>
          {changes ? <th scope="col">Before</th> : null}
          <th scope="col">{changes ? 'After' : 'Value'}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.field}>
            <th scope="row">{r.field}</th>
            {changes ? <td>{r.before ?? ''}</td> : null}
            <td>{r.after}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
