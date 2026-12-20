import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { DataTable, ErrorAlert } from '@/components/DataTable';
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { downloadCsv, toCsv } from '@/lib/csv';
import { attendanceService } from '@/services/attendanceService';
import { certificateService } from '@/services/certificateService';
import { reportService } from '@/services/reportService';
import type {
  AttendanceSessionSummary,
  BadgeRegisterRow,
  Certificate,
  MemberRegisterRow,
  ReportGroup,
  ReportName,
  SummaryRow,
} from '@/services/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const istDate = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const today = () => istDate(new Date());
const daysAgo = (n: number) => istDate(new Date(Date.now() - n * 86_400_000));
const day = (value: string | null) =>
  value
    ? new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';
const pct = (value: number | null) => (value === null ? '—' : `${value}%`);

const GROUP_LABEL: Record<ReportGroup, string> = { district: 'District', school: 'School', unit: 'Unit' };

/** Records the export in the audit log, then hands over the file. */
function useExport() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const run = async (
    report: ReportName,
    filters: Record<string, string>,
    name: string,
    headers: string[],
    rows: (string | number | null | undefined)[][],
  ) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await reportService.logExport(report, filters, rows.length);
      downloadCsv(`hsga-${name}-${today()}.csv`, toCsv(headers, rows));
      setNotice(`Exported ${rows.length} ${rows.length === 1 ? 'row' : 'rows'}. The export is recorded in the audit log.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not export.');
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, notice, run };
}

function ExportBar({
  count,
  label,
  state,
  onExport,
  children,
}: {
  count: number;
  label: string;
  state: ReturnType<typeof useExport>;
  onExport: () => void;
  children?: React.ReactNode;
}) {
  return (
    <>
      <div className="card-body section-head">
        <span className="muted small">
          {count} {label}
        </span>
        <div>
          {children}
          <Button variant="outline" loading={state.busy} disabled={count === 0} onClick={onExport}>
            Export CSV
          </Button>
        </div>
      </div>
      {state.notice || state.error ? (
        <div className="card-body" style={{ paddingTop: 0 }}>
          {state.notice ? (
            <div className="alert alert-info" role="status">
              {state.notice}
            </div>
          ) : null}
          <ErrorAlert message={state.error} />
        </div>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

type Tab = 'summary' | 'members' | 'attendance' | 'badges' | 'certificates';
const TABS: { id: Tab; label: string }[] = [
  { id: 'summary', label: 'Summary' },
  { id: 'members', label: 'Member register' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'badges', label: 'Badges' },
  { id: 'certificates', label: 'Certificates' },
];

export function ReportsPage() {
  const [params, setParams] = useSearchParams();
  const tab = (TABS.find((t) => t.id === params.get('tab'))?.id ?? 'summary') as Tab;
  const from = params.get('from') || daysAgo(29);
  const to = params.get('to') || today();
  const datesApply = tab !== 'badges' && tab !== 'certificates';

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Reports"
        description="Registers and totals for your area, with CSV export. You see only the districts, schools and units you are responsible for. Date of birth and contact details are never exported."
      />
      <div className="tabs" role="tablist" aria-label="Reports">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`tab${tab === t.id ? ' tab-active' : ''}`}
            onClick={() => set('tab', t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {datesApply ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-body toolbar toolbar-wrap">
            <div className="field field-inline">
              <label htmlFor="report-from">Attendance from</label>
              <input
                id="report-from"
                className="input"
                type="date"
                value={from}
                max={to}
                onChange={(e) => e.target.value && set('from', e.target.value)}
              />
            </div>
            <div className="field field-inline">
              <label htmlFor="report-to">To</label>
              <input
                id="report-to"
                className="input"
                type="date"
                value={to}
                min={from}
                max={today()}
                onChange={(e) => e.target.value && set('to', e.target.value)}
              />
            </div>
            <span className="muted small">
              The dates apply to attendance. Members, training, badges and certificates are as of today.
            </span>
          </div>
        </div>
      ) : null}
      {tab === 'summary' ? (
        <SummaryReport key={`${from}${to}${params.get('group')}`} from={from} to={to} group={params.get('group') as ReportGroup | null} onGroup={(g) => set('group', g)} />
      ) : tab === 'members' ? (
        <MemberRegister key={`${from}${to}`} from={from} to={to} />
      ) : tab === 'attendance' ? (
        <AttendanceReport key={`${from}${to}`} from={from} to={to} />
      ) : tab === 'badges' ? (
        <BadgeRegister />
      ) : (
        <CertificateRegister />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

function SummaryReport({
  from,
  to,
  group,
  onGroup,
}: {
  from: string;
  to: string;
  group: ReportGroup | null;
  onGroup: (group: ReportGroup) => void;
}) {
  const fetch = useCallback(
    async () => (group ? { group, rows: await reportService.summary(group, from, to) } : reportService.summaryAuto(from, to)),
    [group, from, to],
  );
  const { data, loading, error, reload } = useServiceData(fetch, 'Unable to load the summary.');
  const exporter = useExport();
  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;

  const g = data.group;
  const rows = data.rows;
  const total = (pick: (r: SummaryRow) => number | null) => rows.reduce((sum, r) => sum + (pick(r) ?? 0), 0);

  const onExport = () =>
    void exporter.run(
      'summary',
      { group: g, from, to },
      `summary-by-${g}`,
      [
        GROUP_LABEL[g],
        ...(g !== 'district' ? ['District'] : []),
        ...(g === 'unit' ? ['School'] : []),
        ...(g !== 'unit' ? ['Approved schools', 'Pending schools'] : []),
        'Units',
        'Active members',
        'Scouts',
        'Guides',
        'Members with a level complete',
        'Badges issued',
        'Certificates issued',
        `Rolls taken ${from} to ${to}`,
        `Attendance % ${from} to ${to}`,
      ],
      rows.map((r) => [
        r.name,
        ...(g !== 'district' ? [r.districtName] : []),
        ...(g === 'unit' ? [r.schoolName] : []),
        ...(g !== 'unit' ? [r.schoolsApproved, r.schoolsPending] : []),
        r.units,
        r.membersActive,
        r.scouts,
        r.guides,
        r.membersWithLevel,
        r.badgesIssued,
        r.certificatesIssued,
        r.rollsTaken,
        r.attendancePercentage,
      ]),
    );

  return (
    <div className="card">
      <ExportBar count={rows.length} label={`${GROUP_LABEL[g].toLowerCase()}${rows.length === 1 ? '' : 's'}`} state={exporter} onExport={onExport}>
        <label className="sr-only" htmlFor="summary-group">
          Group by
        </label>
        <select
          id="summary-group"
          className="input input-inline"
          value={g}
          onChange={(e) => onGroup(e.target.value as ReportGroup)}>
          <option value="district">By district</option>
          <option value="school">By school</option>
          <option value="unit">By unit</option>
        </select>{' '}
      </ExportBar>
      {rows.length === 0 ? (
        <EmptyState title="Nothing in your area" description="No districts, schools or units are visible to you." />
      ) : (
        <>
          <div className="report-totals">
            <div>
              <span className="stat-label">Active members</span>
              <strong>{total((r) => r.membersActive)}</strong>
            </div>
            <div>
              <span className="stat-label">Scouts / Guides</span>
              <strong>
                {total((r) => r.scouts)} / {total((r) => r.guides)}
              </strong>
            </div>
            <div>
              <span className="stat-label">With a level complete</span>
              <strong>{total((r) => r.membersWithLevel)}</strong>
            </div>
            <div>
              <span className="stat-label">Certificates issued</span>
              <strong>{total((r) => r.certificatesIssued)}</strong>
            </div>
            <div>
              <span className="stat-label">Rolls taken</span>
              <strong>{total((r) => r.rollsTaken)}</strong>
            </div>
          </div>
          <DataTable<SummaryRow>
            rows={rows}
            columns={[
              {
                header: GROUP_LABEL[g],
                cell: (r) => (
                  <div>
                    {g === 'school' ? <Link to={`/schools/${r.id}`}>{r.name}</Link> : r.name}
                    {g !== 'district' ? (
                      <div className="muted small">{[r.schoolName, r.districtName].filter(Boolean).join(', ')}</div>
                    ) : null}
                  </div>
                ),
              },
              ...(g !== 'unit'
                ? [
                    {
                      header: g === 'school' ? 'Status' : 'Schools',
                      numeric: true,
                      cell: (r: SummaryRow) => (
                        <span>
                          {g === 'school' ? (
                            r.schoolsApproved ? 'Approved' : 'Pending'
                          ) : (
                            <>
                              {r.schoolsApproved}
                              {r.schoolsPending ? <span className="muted small"> +{r.schoolsPending} pending</span> : null}
                            </>
                          )}
                          <div className="muted small">
                            {r.units} unit{r.units === 1 ? '' : 's'}
                          </div>
                        </span>
                      ),
                    },
                  ]
                : []),
              {
                header: 'Members',
                numeric: true,
                cell: (r) => (
                  <span>
                    {r.membersActive}
                    <div className="muted small">
                      {r.scouts} S · {r.guides} G
                    </div>
                  </span>
                ),
              },
              { header: 'Level done', numeric: true, cell: (r) => r.membersWithLevel },
              {
                header: 'Badges / certs',
                numeric: true,
                cell: (r) => `${r.badgesIssued} / ${r.certificatesIssued}`,
              },
              {
                header: 'Attendance',
                numeric: true,
                cell: (r) => (
                  <span>
                    {pct(r.attendancePercentage)}
                    <div className="muted small">
                      {r.rollsTaken} roll{r.rollsTaken === 1 ? '' : 's'}
                    </div>
                  </span>
                ),
              },
            ]}
          />
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Member register
// ---------------------------------------------------------------------------

function MemberRegister({ from, to }: { from: string; to: string }) {
  const fetch = useCallback(() => reportService.memberRegister(from, to), [from, to]);
  const { data, loading, error, reload } = useServiceData(fetch, 'Unable to load the member register.');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive' | 'all'>('active');
  const exporter = useExport();

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter(
      (m) =>
        (status === 'all' || m.status === status) &&
        (!q ||
          m.fullName.toLowerCase().includes(q) ||
          m.memberCode.toLowerCase().includes(q) ||
          m.unitName.toLowerCase().includes(q) ||
          m.schoolName.toLowerCase().includes(q)),
    );
  }, [data, query, status]);

  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;

  const onExport = () =>
    void exporter.run(
      'members',
      { from, to, status, ...(query.trim() ? { search: query.trim() } : {}) },
      'member-register',
      [
        'Member ID', 'Name', 'Gender', 'Class', 'Section', 'Status', 'Joined', 'Valid until', 'District', 'School',
        'Unit', 'Wing', 'Levels completed', 'Highest level', 'Badges issued', 'Certificates issued',
        `Present ${from} to ${to}`, 'Absent', 'Leave', 'Attendance %',
      ],
      rows.map((m) => [
        m.memberCode, m.fullName, m.gender, m.className, m.section, m.status, m.joinedOn, m.validUntil,
        m.districtName, m.schoolName, m.unitName, m.wing, m.levelsCompleted, m.highestLevel, m.badgesIssued,
        m.certificatesIssued, m.present, m.absent, m.onLeave, m.attendancePercentage,
      ]),
    );

  return (
    <div className="card">
      <div className="card-body toolbar toolbar-wrap">
        <div className="field field-inline">
          <label htmlFor="register-search">Search</label>
          <input
            id="register-search"
            className="input"
            placeholder="Name, member ID, unit or school"
            style={{ minWidth: 260 }}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="field field-inline">
          <label htmlFor="register-status">Status</label>
          <select
            id="register-status"
            className="input"
            value={status}
            onChange={(e) => setStatus(e.target.value as 'active' | 'inactive' | 'all')}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="all">All</option>
          </select>
        </div>
      </div>
      <ExportBar count={rows.length} label={rows.length === 1 ? 'member' : 'members'} state={exporter} onExport={onExport} />
      {rows.length === 0 ? (
        <EmptyState title="No members" description="No members match these filters." />
      ) : (
        <DataTable<MemberRegisterRow>
          rows={rows}
          rowHref={(m) => `/members/${m.id}`}
          columns={[
            {
              header: 'Member',
              cell: (m) => (
                <div>
                  <Link to={`/members/${m.id}`}>{m.fullName}</Link>
                  <div className="muted small">
                    {m.memberCode}
                    {m.className ? ` · Class ${m.className}${m.section ? `-${m.section}` : ''}` : ''}
                  </div>
                </div>
              ),
            },
            {
              header: 'Unit',
              cell: (m) => (
                <div>
                  {m.unitName}
                  <div className="muted small">{m.schoolName}</div>
                </div>
              ),
            },
            {
              header: 'Training',
              cell: (m) => (
                <div>
                  {m.highestLevel ?? <span className="muted">No level yet</span>}
                  <div className="muted small">
                    {m.badgesIssued} badge{m.badgesIssued === 1 ? '' : 's'} · {m.certificatesIssued} certificate
                    {m.certificatesIssued === 1 ? '' : 's'}
                  </div>
                </div>
              ),
            },
            {
              header: 'Attendance',
              numeric: true,
              cell: (m) => (
                <div>
                  {pct(m.attendancePercentage)}
                  <div className="muted small">
                    {m.present}P · {m.absent}A · {m.onLeave}L
                  </div>
                </div>
              ),
            },
            {
              header: 'Status',
              cell: (m) =>
                m.status === 'active' ? (
                  <StatusBadge label="Active" tone="success" />
                ) : (
                  <StatusBadge label="Inactive" tone="neutral" />
                ),
            },
          ]}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Attendance
// ---------------------------------------------------------------------------

function AttendanceReport({ from, to }: { from: string; to: string }) {
  const fetch = useCallback(
    () => Promise.all([attendanceService.listSessions(from, to), reportService.memberRegister(from, to)]),
    [from, to],
  );
  const { data, loading, error, reload } = useServiceData(fetch, 'Unable to load attendance.');
  const rollsExport = useExport();
  const membersExport = useExport();
  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;
  const [sessions, members] = data;
  const withRecords = members.filter((m) => m.present + m.absent + m.onLeave > 0);

  return (
    <>
      <div className="card" style={{ marginBottom: 16 }}>
        <ExportBar
          count={sessions.length}
          label={sessions.length === 1 ? 'roll taken' : 'rolls taken'}
          state={rollsExport}
          onExport={() =>
            void rollsExport.run(
              'attendance_sessions',
              { from, to },
              'attendance-rolls',
              ['Date', 'Unit', 'School', 'Title', 'Taken by', 'Taken at', 'Location check', 'Distance (m)', 'Present', 'Absent', 'Leave', 'Corrected'],
              sessions.map((s) => [
                s.sessionDate, s.unitName, s.schoolName, s.title, s.submittedByName,
                new Date(s.submittedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
                s.geofenceResult, s.distanceM, s.present, s.absent, s.onLeave, s.corrected,
              ]),
            )
          }
        />
        {sessions.length === 0 ? (
          <EmptyState title="No rolls taken" description="No attendance was taken in these dates." />
        ) : (
          <DataTable<AttendanceSessionSummary>
            rows={sessions}
            rowHref={(s) => `/attendance/${s.id}`}
            columns={[
              { header: 'Date', cell: (s) => <span className="nowrap">{day(s.sessionDate)}</span> },
              {
                header: 'Unit',
                cell: (s) => (
                  <div>
                    {s.unitName}
                    <div className="muted small">{s.schoolName}</div>
                  </div>
                ),
              },
              { header: 'Taken by', cell: (s) => s.submittedByName },
              { header: 'Present', numeric: true, cell: (s) => s.present },
              { header: 'Absent', numeric: true, cell: (s) => s.absent },
              { header: 'Leave', numeric: true, cell: (s) => s.onLeave },
            ]}
          />
        )}
      </div>
      <div className="card">
        <ExportBar
          count={withRecords.length}
          label={`member${withRecords.length === 1 ? '' : 's'} with attendance records`}
          state={membersExport}
          onExport={() =>
            void membersExport.run(
              'attendance_members',
              { from, to },
              'attendance-by-member',
              ['Member ID', 'Name', 'Unit', 'School', 'Present', 'Absent', 'Leave', 'Attendance %'],
              withRecords.map((m) => [
                m.memberCode, m.fullName, m.unitName, m.schoolName, m.present, m.absent, m.onLeave, m.attendancePercentage,
              ]),
            )
          }
        />
        <p className="muted small card-body" style={{ paddingTop: 0 }}>
          Attendance % is present out of present plus absent; leave is not counted. The member register shows each
          member’s figures.
        </p>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Badges and certificates
// ---------------------------------------------------------------------------

const fetchBadges = () => reportService.badgeRegister();

function BadgeRegister() {
  const { data, loading, error, reload } = useServiceData(fetchBadges, 'Unable to load the badge register.');
  const exporter = useExport();
  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;
  return (
    <div className="card">
      <ExportBar
        count={data.length}
        label={`badge${data.length === 1 ? '' : 's'} issued`}
        state={exporter}
        onExport={() =>
          void exporter.run(
            'badges',
            {},
            'badge-register',
            ['Badge number', 'Badge', 'Member ID', 'Name', 'Unit', 'School', 'District', 'Issued on', 'Examiner'],
            data.map((b) => [
              b.badgeNumber, b.badgeName, b.memberCode, b.fullName, b.unitName, b.schoolName, b.districtName, b.issuedOn, b.examinerName,
            ]),
          )
        }
      />
      {data.length === 0 ? (
        <EmptyState title="No badges issued yet" description="Badges appear here once they are issued." />
      ) : (
        <DataTable<BadgeRegisterRow>
          rows={data}
          columns={[
            {
              header: 'Badge',
              cell: (b) => (
                <div>
                  {b.badgeName}
                  <div className="muted small">{b.badgeNumber}</div>
                </div>
              ),
            },
            {
              header: 'Member',
              cell: (b) => (
                <div>
                  <Link to={`/members/${b.memberId}`}>{b.fullName}</Link>
                  <div className="muted small">
                    {b.memberCode} · {b.unitName}
                  </div>
                </div>
              ),
            },
            { header: 'Issued', cell: (b) => day(b.issuedOn) },
            { header: 'Examiner', cell: (b) => b.examinerName ?? '—' },
          ]}
        />
      )}
    </div>
  );
}

const fetchCertificates = () => certificateService.list();
const CERT_STATUS: Record<Certificate['status'], string> = {
  recommended: 'Recommended',
  verified: 'Verified',
  issued: 'Issued',
  rework: 'Sent back',
  revoked: 'Revoked',
};

function CertificateRegister() {
  const { data, loading, error, reload } = useServiceData(fetchCertificates, 'Unable to load certificates.');
  const [status, setStatus] = useState<Certificate['status'] | 'all'>('issued');
  const exporter = useExport();
  const rows = useMemo(() => (data ?? []).filter((c) => status === 'all' || c.status === status), [data, status]);
  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;
  return (
    <div className="card">
      <ExportBar
        count={rows.length}
        label={`certificate${rows.length === 1 ? '' : 's'}`}
        state={exporter}
        onExport={() =>
          void exporter.run(
            'certificates',
            { status },
            'certificate-register',
            ['Certificate number', 'Status', 'Level', 'Member ID', 'Name', 'Unit', 'Level completed', 'Issued on', 'Recommended by', 'Verified by', 'Approved by', 'Revoked on'],
            rows.map((c) => [
              c.certificateNumber, CERT_STATUS[c.status], c.levelName, c.memberCode, c.memberName, c.unitName,
              c.completionDate, c.issuedOn, c.recommendedByName, c.verifiedByName, c.approvedByName, c.revokedAt?.slice(0, 10),
            ]),
          )
        }>
        <label className="sr-only" htmlFor="cert-report-status">
          Status
        </label>
        <select
          id="cert-report-status"
          className="input input-inline"
          value={status}
          onChange={(e) => setStatus(e.target.value as Certificate['status'] | 'all')}>
          <option value="all">All statuses</option>
          {Object.entries(CERT_STATUS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>{' '}
      </ExportBar>
      {rows.length === 0 ? (
        <EmptyState title="No certificates" description="None match this status." />
      ) : (
        <DataTable<Certificate>
          rows={rows}
          rowHref={(c) => `/certificates/${c.id}`}
          columns={[
            {
              header: 'Member',
              cell: (c) => (
                <div>
                  <Link to={`/certificates/${c.id}`}>{c.memberName}</Link>
                  <div className="muted small">
                    {c.memberCode} · {c.unitName}
                  </div>
                </div>
              ),
            },
            { header: 'Level', cell: (c) => c.levelName },
            { header: 'Status', cell: (c) => CERT_STATUS[c.status] },
            {
              header: 'Number',
              cell: (c) =>
                c.certificateNumber ? (
                  <div>
                    {c.certificateNumber}
                    <div className="muted small">Issued {day(c.issuedOn)}</div>
                  </div>
                ) : (
                  '—'
                ),
            },
          ]}
        />
      )}
    </div>
  );
}
