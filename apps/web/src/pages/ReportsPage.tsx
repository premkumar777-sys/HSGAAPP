import { useCallback, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { DataTable } from '@/components/DataTable';
import { ExportBar } from '@/components/ReportExport';
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useReportExport } from '@/hooks/useReportExport';
import { useServiceData } from '@/hooks/useServiceData';
import { KINDS, OPEN_TO, STATUS as EVENT_STATUS, where } from '@/lib/eventLabels';
import type { Cell, ExportFormat, ReportFile } from '@/lib/reportFile';
import { attendanceService } from '@/services/attendanceService';
import { certificateService } from '@/services/certificateService';
import { reportService } from '@/services/reportService';
import type {
  BadgeRegisterRow,
  CampReportRow,
  Certificate,
  CheckInRow,
  EventStatus,
  GeofenceResult,
  LeaderAttendanceRow,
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

const GEOFENCE_LABEL: Record<GeofenceResult, string> = {
  inside: 'Inside the area',
  outside: 'Outside',
  no_location: 'No location',
  no_geofence: 'Not checked',
};

/** Records the export in the audit log, then saves the file. */
function useExport() {
  const exporter = useReportExport();
  return {
    state: exporter,
    save: (format: ExportFormat, report: ReportName, filters: Record<string, string>, file: ReportFile) =>
      void exporter.run(format, async () => {
        await reportService.logExport(report, { ...filters, format }, file.rows.length);
        return file;
      }),
  };
}

const dates = (from: string, to: string): [string, string] => ['Dates', `${day(from)} to ${day(to)}`];

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

type Tab = 'summary' | 'members' | 'attendance' | 'badges' | 'certificates' | 'camps';
const TABS: { id: Tab; label: string }[] = [
  { id: 'summary', label: 'Summary' },
  { id: 'members', label: 'Member register' },
  { id: 'attendance', label: 'Leader attendance' },
  { id: 'badges', label: 'Badges' },
  { id: 'certificates', label: 'Certificates' },
  { id: 'camps', label: 'Camps & events' },
];

export function ReportsPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const tabs = TABS.filter(
    (t) => (t.id !== 'camps' || can('events.read')) && (t.id !== 'attendance' || can('attendance.read')),
  );
  const tab = tabs.find((t) => t.id === params.get('tab'))?.id ?? 'summary';
  const from = params.get('from') || daysAgo(29);
  const to = params.get('to') || today();
  // Camps have their own dates: they are planned ahead, and there are few of them.
  const campsFrom = params.get('camps_from') || daysAgo(364);
  const campsTo = params.get('camps_to') ?? '';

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
        description="Registers and totals for your area, as PDF, Excel or CSV. You see only the districts, schools and units you are responsible for. Date of birth and contact details are never exported."
      />
      <div className="tabs" role="tablist" aria-label="Reports">
        {tabs.map((t) => (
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
      {tab === 'attendance' ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-body toolbar toolbar-wrap">
            <div className="field field-inline">
              <label htmlFor="report-from">From</label>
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
          </div>
        </div>
      ) : null}
      {tab === 'camps' ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-body toolbar toolbar-wrap">
            <div className="field field-inline">
              <label htmlFor="camps-from">Camps from</label>
              <input
                id="camps-from"
                className="input"
                type="date"
                value={campsFrom}
                max={campsTo || undefined}
                onChange={(e) => e.target.value && set('camps_from', e.target.value)}
              />
            </div>
            <div className="field field-inline">
              <label htmlFor="camps-to">To</label>
              <input
                id="camps-to"
                className="input"
                type="date"
                value={campsTo}
                min={campsFrom}
                onChange={(e) => set('camps_to', e.target.value)}
              />
            </div>
            <span className="muted small">Leave “To” empty to include every camp planned ahead.</span>
          </div>
        </div>
      ) : null}
      {tab === 'summary' ? (
        <SummaryReport key={params.get('group')} group={params.get('group') as ReportGroup | null} onGroup={(g) => set('group', g)} />
      ) : tab === 'members' ? (
        <MemberRegister />
      ) : tab === 'attendance' ? (
        <AttendanceReport key={`${from}${to}`} from={from} to={to} />
      ) : tab === 'badges' ? (
        <BadgeRegister />
      ) : tab === 'certificates' ? (
        <CertificateRegister />
      ) : (
        <CampsReport key={`${campsFrom}${campsTo}`} from={campsFrom} to={campsTo} />
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Summary
// ---------------------------------------------------------------------------

function SummaryReport({
  group,
  onGroup,
}: {
  group: ReportGroup | null;
  onGroup: (group: ReportGroup) => void;
}) {
  const fetch = useCallback(
    async () => (group ? { group, rows: await reportService.summary(group) } : reportService.summaryAuto()),
    [group],
  );
  const { data, loading, error, reload } = useServiceData(fetch, 'Unable to load the summary.');
  const exporter = useExport();
  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;

  const g = data.group;
  const rows = data.rows;
  const total = (pick: (r: SummaryRow) => number | null) => rows.reduce((sum, r) => sum + (pick(r) ?? 0), 0);

  const onExport = (format: ExportFormat) => {
    const place = (r: SummaryRow): Cell[] => [
      r.name,
      ...(g !== 'district' ? [r.districtName] : []),
      ...(g === 'unit' ? [r.schoolName] : []),
    ];
    const placeHeaders = [
      GROUP_LABEL[g],
      ...(g !== 'district' ? ['District'] : []),
      ...(g === 'unit' ? ['School'] : []),
    ];
    const figures = (r: SummaryRow): Cell[] => [
      r.units,
      r.membersActive,
      r.scouts,
      r.guides,
      r.membersWithLevel,
      r.badgesIssued,
      r.certificatesIssued,
    ];
    exporter.save(format, 'summary', { group: g }, {
      title: `Summary by ${g}`,
      name: `summary-by-${g}`,
      details: [['Active members', String(total((r) => r.membersActive))]],
      headers: [
        ...placeHeaders,
        ...(g !== 'unit' ? ['Approved schools', 'Pending schools'] : []),
        'Units',
        'Active members',
        'Scouts',
        'Guides',
        'Members with a level complete',
        'Badges issued',
        'Certificates issued',
      ],
      rows: rows.map((r) => [...place(r), ...(g !== 'unit' ? [r.schoolsApproved, r.schoolsPending] : []), ...figures(r)]),
      print: {
        headers: [
          ...placeHeaders,
          ...(g === 'district' ? ['Approved schools', 'Pending schools'] : g === 'school' ? ['Status'] : []),
          'Units', 'Members', 'Scouts', 'Guides', 'Level done', 'Badges', 'Certificates',
        ],
        rows: rows.map((r) => [
          ...place(r),
          ...(g === 'district'
            ? [r.schoolsApproved, r.schoolsPending]
            : g === 'school'
              ? [r.schoolsApproved ? 'Approved' : 'Pending']
              : []),
          ...figures(r),
        ]),
      },
    });
  };

  return (
    <div className="card">
      <ExportBar count={rows.length} label={`${GROUP_LABEL[g].toLowerCase()}${rows.length === 1 ? '' : 's'}`} state={exporter.state} onExport={onExport}>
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

const fetchMembers = () => reportService.memberRegister();

function MemberRegister() {
  const { data, loading, error, reload } = useServiceData(fetchMembers, 'Unable to load the member register.');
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

  const onExport = (format: ExportFormat) =>
    exporter.save(format, 'members', { status, ...(query.trim() ? { search: query.trim() } : {}) }, {
      title: 'Member register',
      name: 'member-register',
      details: [
        ['Members', { active: 'Active', inactive: 'Inactive', all: 'Active and inactive' }[status]],
        ...(query.trim() ? ([['Search', query.trim()]] as [string, string][]) : []),
      ],
      headers: [
        'Member ID', 'Name', 'Gender', 'Class', 'Section', 'Status', 'Joined', 'Valid until', 'District', 'School',
        'Unit', 'Wing', 'Levels completed', 'Highest level', 'Badges issued', 'Certificates issued',
      ],
      rows: rows.map((m) => [
        m.memberCode, m.fullName, m.gender, m.className, m.section, m.status, m.joinedOn, m.validUntil,
        m.districtName, m.schoolName, m.unitName, m.wing, m.levelsCompleted, m.highestLevel, m.badgesIssued,
        m.certificatesIssued,
      ]),
      print: {
        headers: [
          'Member ID', 'Name', 'Class', 'Unit', 'School', 'Status', 'Highest level', 'Badges', 'Certificates',
          'Valid until',
        ],
        rows: rows.map((m) => [
          m.memberCode, m.fullName, [m.className, m.section].filter(Boolean).join('-'), m.unitName, m.schoolName,
          m.status === 'active' ? 'Active' : 'Inactive', m.highestLevel, m.badgesIssued,
          m.certificatesIssued, m.validUntil,
        ]),
      },
    });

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
      <ExportBar count={rows.length} label={rows.length === 1 ? 'member' : 'members'} state={exporter.state} onExport={onExport} />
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
// Leaders' attendance
// ---------------------------------------------------------------------------

const resultLabel = (c: CheckInRow) => (c.proven ? 'At school' : c.blocked ? 'Refused' : 'To look at');
const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });

function AttendanceReport({ from, to }: { from: string; to: string }) {
  const fetch = useCallback(
    () => Promise.all([attendanceService.listLeaders(from, to), attendanceService.listCheckIns(from, to)]),
    [from, to],
  );
  const { data, loading, error, reload } = useServiceData(fetch, 'Unable to load leaders’ attendance.');
  const leadersExport = useExport();
  const checkInsExport = useExport();
  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;
  const [leaders, checkIns] = data;

  return (
    <>
      <div className="card" style={{ marginBottom: 16 }}>
        <ExportBar
          count={leaders.length}
          label={leaders.length === 1 ? 'leader' : 'leaders'}
          state={leadersExport.state}
          onExport={(format) =>
            leadersExport.save(format, 'leader_attendance', { from, to }, {
              title: 'Leader attendance',
              name: 'leader-attendance',
              details: [
                dates(from, to),
                ['Days at school', 'days with a check-in inside the school area'],
                ['Days to look at', 'days with only check-ins from outside, or without a location we can check'],
              ],
              headers: ['Leader', 'Unit', 'School', 'Days at school', 'Days to look at', 'Last check-in'],
              rows: leaders.map((l) => [
                l.fullName, l.unitName, l.schoolName, l.daysAtSchool, l.daysToCheck,
                l.lastCheckInAt ? istDate(new Date(l.lastCheckInAt)) : 'None',
              ]),
            })
          }
        />
        {leaders.length === 0 ? (
          <EmptyState title="No leaders in your area" description="Scout Masters and Guide Captains are listed here." />
        ) : (
          <DataTable<LeaderAttendanceRow>
            rows={leaders}
            columns={[
              {
                header: 'Leader',
                cell: (l) => (
                  <div>
                    {l.fullName}
                    <div className="muted small">{[l.unitName, l.schoolName].filter(Boolean).join(' · ')}</div>
                  </div>
                ),
              },
              { header: 'Days at school', numeric: true, cell: (l) => l.daysAtSchool },
              { header: 'Days to look at', numeric: true, cell: (l) => l.daysToCheck || '—' },
              {
                header: 'Last check-in',
                cell: (l) => (l.lastCheckInAt ? day(istDate(new Date(l.lastCheckInAt))) : <span className="muted">None</span>),
              },
            ]}
          />
        )}
      </div>
      <div className="card">
        <ExportBar
          count={checkIns.length}
          label={checkIns.length === 1 ? 'check-in' : 'check-ins'}
          state={checkInsExport.state}
          onExport={(format) =>
            checkInsExport.save(format, 'leader_attendance', { from, to, view: 'check-ins' }, {
              title: 'Leader check-ins',
              name: 'leader-check-ins',
              details: [dates(from, to)],
              headers: [
                'Date', 'Time', 'Leader', 'Unit', 'School', 'Location check', 'Distance (m)', 'Limit (m)',
                'GPS accuracy (m)', 'Test location', 'Result',
              ],
              rows: checkIns.map((c) => [
                c.date, clock(c.checkedInAt), c.fullName, c.unitName, c.schoolName, GEOFENCE_LABEL[c.geofenceResult],
                c.distanceM, c.radiusM, c.accuracyM, c.locationMocked ? 'Yes' : null, resultLabel(c),
              ]),
            })
          }
        />
        <p className="muted small card-body" style={{ paddingTop: 0 }}>
          Every check-in in these dates, with the time and the distance from the school. See them on screen under{' '}
          <Link to={`/attendance?tab=check-ins&from=${from}&to=${to}`}>Attendance, Check-ins</Link>.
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
        state={exporter.state}
        onExport={(format) =>
          exporter.save(format, 'badges', {}, {
            title: 'Badge register',
            name: 'badge-register',
            details: [],
            headers: ['Badge number', 'Badge', 'Member ID', 'Name', 'Unit', 'School', 'District', 'Issued on', 'Examiner'],
            rows: data.map((b) => [
              b.badgeNumber, b.badgeName, b.memberCode, b.fullName, b.unitName, b.schoolName, b.districtName, b.issuedOn, b.examinerName,
            ]),
          })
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
        state={exporter.state}
        onExport={(format) =>
          exporter.save(format, 'certificates', { status }, {
            title: 'Certificate register',
            name: 'certificate-register',
            details: [['Status', status === 'all' ? 'All' : CERT_STATUS[status]]],
            headers: ['Certificate number', 'Status', 'Level', 'Member ID', 'Name', 'Unit', 'Level completed', 'Issued on', 'Recommended by', 'Verified by', 'Approved by', 'Revoked on'],
            rows: rows.map((c) => [
              c.certificateNumber, CERT_STATUS[c.status], c.levelName, c.memberCode, c.memberName, c.unitName,
              c.completionDate, c.issuedOn, c.recommendedByName, c.verifiedByName, c.approvedByName, c.revokedAt?.slice(0, 10),
            ]),
          })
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

// ---------------------------------------------------------------------------
// Camps and events
// ---------------------------------------------------------------------------

type CampFilter = 'held' | 'waiting' | 'cancelled' | 'all';
const CAMP_FILTERS: Record<CampFilter, { label: string; statuses: EventStatus[] }> = {
  held: { label: 'Approved and completed', statuses: ['approved', 'completed'] },
  waiting: { label: 'Not yet approved', statuses: ['draft', 'submitted', 'rejected'] },
  cancelled: { label: 'Cancelled', statuses: ['cancelled'] },
  all: { label: 'All', statuses: ['draft', 'submitted', 'rejected', 'approved', 'completed', 'cancelled'] },
};

const campAttendance = (rows: CampReportRow[]) => {
  const present = rows.reduce((sum, c) => sum + (c.roll?.present ?? 0), 0);
  const marked = present + rows.reduce((sum, c) => sum + (c.roll?.absent ?? 0), 0);
  return marked ? Math.round((present / marked) * 1000) / 10 : null;
};

const finalReport = (c: CampReportRow) =>
  c.reportSubmittedOn ?? (c.status === 'approved' && c.endsOn < today() ? 'Not submitted' : null);

const campDates = (c: CampReportRow) =>
  c.startsOn === c.endsOn ? day(c.startsOn) : `${day(c.startsOn)} to ${day(c.endsOn)}`;

function CampsReport({ from, to }: { from: string; to: string }) {
  const fetch = useCallback(() => reportService.camps(from, to), [from, to]);
  const { data, loading, error, reload } = useServiceData(fetch, 'Unable to load camps and events.');
  const [filter, setFilter] = useState<CampFilter>('held');
  const exporter = useExport();
  const rows = useMemo(() => (data ?? []).filter((c) => CAMP_FILTERS[filter].statuses.includes(c.status)), [data, filter]);
  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;

  const registered = rows.reduce((sum, c) => sum + c.registered, 0);
  const missing = rows.filter((c) => finalReport(c) === 'Not submitted').length;
  const hidden = rows.some((c) => !c.roll);

  const onExport = (format: ExportFormat) =>
    exporter.save(format, 'camps', { status: filter, from, ...(to ? { to } : {}) }, {
      title: 'Camps and events',
      name: 'camps-and-events',
      details: [
        ['Dates', to ? `${day(from)} to ${day(to)}` : `${day(from)} onwards`],
        ['Status', CAMP_FILTERS[filter].label],
        ['Registrations', String(registered)],
        ['Attendance %', 'present out of all marks in the camp rolls'],
        ...(hidden ? ([['Blank rolls', 'camps run by others']] as [string, string][]) : []),
      ],
      headers: [
        'Event ID', 'Name', 'Type', 'Level', 'District', 'School', 'Open to', 'Venue', 'Starts', 'Ends', 'Days',
        'Status', 'Camp head', 'Staff', 'Registered', 'Places', 'Roll days so far', 'Rolls taken', 'Rolls to check',
        'Present marks', 'Absent marks', 'Attendance %', 'Final report',
      ],
      rows: rows.map((c) => [
        c.code, c.title, KINDS[c.kind], { state: 'State', district: 'District', school: 'School' }[c.level],
        c.districtName, c.schoolName, OPEN_TO[c.openTo], c.venue, c.startsOn, c.endsOn, c.days,
        EVENT_STATUS[c.status].label, c.headName, c.staff, c.registered, c.capacity, c.roll?.daysSoFar,
        c.roll?.daysTaken, c.roll?.daysToCheck, c.roll?.present, c.roll?.absent, campAttendance([c]), finalReport(c),
      ]),
      print: {
        headers: [
          'Event ID', 'Name', 'Type', 'Held by', 'Venue', 'Starts', 'Ends', 'Status', 'Camp head', 'Registered',
          'Attendance %', 'Final report',
        ],
        rows: rows.map((c) => [
          c.code, c.title, KINDS[c.kind], where(c), c.venue, c.startsOn, c.endsOn, EVENT_STATUS[c.status].label,
          c.headName, c.registered, campAttendance([c]), finalReport(c),
        ]),
      },
    });

  return (
    <div className="card">
      <ExportBar
        count={rows.length}
        label={rows.length === 1 ? 'camp or event' : 'camps and events'}
        state={exporter.state}
        onExport={onExport}>
        <label className="sr-only" htmlFor="camps-status">
          Status
        </label>
        <select
          id="camps-status"
          className="input input-inline"
          value={filter}
          onChange={(e) => setFilter(e.target.value as CampFilter)}>
          {Object.entries(CAMP_FILTERS).map(([value, { label }]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>{' '}
      </ExportBar>
      {rows.length === 0 ? (
        <EmptyState title="No camps or events" description="None match these dates and this status." />
      ) : (
        <>
          <div className="report-totals">
            <div>
              <span className="stat-label">Registrations</span>
              <strong>{registered}</strong>
            </div>
            <div>
              <span className="stat-label">Attendance</span>
              <strong>{pct(campAttendance(rows))}</strong>
            </div>
            <div>
              <span className="stat-label">Final reports missing</span>
              <strong>{missing}</strong>
            </div>
          </div>
          <DataTable<CampReportRow>
            rows={rows}
            rowHref={(c) => `/events/${c.id}`}
            columns={[
              {
                header: 'Camp or event',
                cell: (c) => (
                  <div>
                    <Link to={`/events/${c.id}`}>{c.title}</Link>
                    <div className="muted small">
                      {c.code} · {KINDS[c.kind]}
                    </div>
                    <div className="muted small">{where(c)}</div>
                  </div>
                ),
              },
              {
                header: 'Dates',
                cell: (c) => (
                  <div>
                    {campDates(c)}
                    <div className="muted small">{c.venue}</div>
                  </div>
                ),
              },
              {
                header: 'Status',
                cell: (c) => (
                  <div>
                    <StatusBadge label={EVENT_STATUS[c.status].label} tone={EVENT_STATUS[c.status].tone} />
                    {finalReport(c) ? (
                      <div className="muted small">
                        Report {c.reportSubmittedOn ? day(c.reportSubmittedOn) : 'not submitted'}
                      </div>
                    ) : null}
                  </div>
                ),
              },
              {
                header: 'Registered',
                numeric: true,
                cell: (c) => (
                  <span>
                    {c.registered}
                    {c.capacity ? <div className="muted small">of {c.capacity}</div> : null}
                  </span>
                ),
              },
              {
                header: 'Attendance',
                numeric: true,
                cell: (c) => (
                  <span>
                    {pct(campAttendance([c]))}
                    {c.roll && c.roll.daysSoFar > 0 ? (
                      <div className="muted small">
                        {c.roll.daysTaken} of {c.roll.daysSoFar} roll{c.roll.daysSoFar === 1 ? '' : 's'}
                      </div>
                    ) : null}
                  </span>
                ),
              },
            ]}
          />
          <p className="muted small card-body">
            Attendance % is present out of all marks in the camp rolls.
            {hidden ? ' Rolls are shown only for camps you run.' : ''} The full final report is on each camp’s page.
          </p>
        </>
      )}
    </div>
  );
}
