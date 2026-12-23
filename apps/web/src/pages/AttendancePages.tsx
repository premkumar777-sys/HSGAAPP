import { useCallback, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { DataTable as Table, ErrorAlert } from '@/components/DataTable';
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { attendanceService } from '@/services/attendanceService';
import type {
  AttendanceExceptionRow,
  AttendancePercentageRow,
  AttendanceRecordRow,
  AttendanceSessionSummary,
  AttendanceSettings,
  AttendanceStatus,
  AttendanceTodayRow,
  GeofenceResult,
  LeaderAttendanceRow,
} from '@/services/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** YYYY-MM-DD in India Standard Time, the server's attendance calendar. */
function istDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
}

const dateLabel = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const timeLabel = (value: string) =>
  new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

const STATUS_LABEL: Record<AttendanceStatus, string> = { present: 'Present', absent: 'Absent', leave: 'On leave' };

function GeofenceBadge({ result, distance }: { result: GeofenceResult; distance: number | null }) {
  switch (result) {
    case 'inside':
      return <StatusBadge label="At school" tone="success" />;
    case 'outside':
      return (
        <StatusBadge label={distance === null ? 'Outside' : `Outside (${Math.round(distance)} m)`} tone="warning" />
      );
    case 'no_location':
      return <StatusBadge label="No location" tone="warning" />;
    default:
      return <StatusBadge label="Not checked" tone="neutral" />;
  }
}

/** Loads rows for a date range; keeps showing the old rows while reloading. */
function RangeTable<T extends { id: string }>({
  from,
  to,
  load,
  noun,
  emptyHint,
  search,
  columns,
  rowHref,
}: {
  from: string;
  to: string;
  load: (from: string, to: string) => Promise<T[]>;
  noun: string;
  emptyHint?: string;
  search: string;
  columns: { header: string; cell: (row: T) => ReactNode; numeric?: boolean }[];
  rowHref?: (row: T) => string | undefined;
}) {
  const fetcher = useCallback(() => load(from, to), [load, from, to]);
  const { data, loading, error, reload } = useServiceData(fetcher, `Unable to load ${noun}.`);
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!data) return [];
    if (!q) return data;
    return data.filter((row) =>
      Object.values(row).some((v) => typeof v === 'string' && v.toLowerCase().includes(q)),
    );
  }, [data, search]);

  if (loading && !data) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (rows.length === 0) {
    return (
      <EmptyState
        title={search ? `No ${noun} match “${search}”` : `No ${noun} in this period`}
        description={search ? 'Try a different search.' : emptyHint}
      />
    );
  }
  return <Table rows={rows} columns={columns} rowHref={rowHref} />;
}

// ---------------------------------------------------------------------------
// Attendance overview (register, percentages, exceptions, settings)
// ---------------------------------------------------------------------------

type Tab = 'today' | 'register' | 'percentages' | 'leaders' | 'exceptions' | 'settings';

const listSessions = (from: string, to: string) => attendanceService.listSessions(from, to);
const getPercentages = (from: string, to: string) => attendanceService.getPercentages(from, to);
const listExceptions = (from: string, to: string) => attendanceService.listExceptions(from, to);
const listLeadersWithRolls = (from: string, to: string) => attendanceService.listLeaders(from, to, false);
const listAllLeaders = (from: string, to: string) => attendanceService.listLeaders(from, to, true);

export function AttendancePage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const tabs: { id: Tab; label: string; show: boolean }[] = [
    { id: 'today', label: 'Today', show: true },
    { id: 'register', label: 'Register', show: true },
    { id: 'percentages', label: 'Percentages', show: true },
    { id: 'leaders', label: 'Leaders', show: true },
    { id: 'exceptions', label: 'Location exceptions', show: can('attendance.correct') || can('attendance.take') },
    { id: 'settings', label: 'Settings', show: can('attendance.configure') },
  ];
  const requested = params.get('tab') as Tab | null;
  const tab: Tab = tabs.find((t) => t.id === requested && t.show)?.id ?? 'today';
  const from = params.get('from') ?? istDate(-29);
  const to = params.get('to') ?? istDate(0);
  const [search, setSearch] = useState('');

  const canListLeaders = can('documents.manage');

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Attendance"
        description="Rolls are taken in the mobile app at the school. Review them here, correct mistakes with a reason, and see each member’s attendance."
      />

      <div className="tabs" role="tablist" aria-label="Attendance views">
        {tabs
          .filter((t) => t.show)
          .map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`tab${tab === t.id ? ' tab-active' : ''}`}
              onClick={() => setParam('tab', t.id)}>
              {t.label}
            </button>
          ))}
      </div>

      {tab === 'settings' ? (
        <SettingsCard />
      ) : tab === 'today' ? (
        <TodayCard />
      ) : (
        <>
          <div className="toolbar toolbar-wrap">
            <div className="field field-inline">
              <label htmlFor="att-from">From</label>
              <input
                id="att-from"
                className="input"
                type="date"
                value={from}
                max={to}
                onChange={(e) => e.target.value && setParam('from', e.target.value)}
              />
            </div>
            <div className="field field-inline">
              <label htmlFor="att-to">To</label>
              <input
                id="att-to"
                className="input"
                type="date"
                value={to}
                min={from}
                onChange={(e) => e.target.value && setParam('to', e.target.value)}
              />
            </div>
            <div className="field field-inline">
              <label htmlFor="att-search">Search</label>
              <input
                id="att-search"
                className="input"
                type="search"
                placeholder="Name, unit or school…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {tab === 'leaders' ? (
            <p className="muted" style={{ marginBottom: 16 }}>
              A leader’s attendance comes from the rolls they take. “At school” means the roll was sent from inside the
              school area on that day. “To check” means it was sent from outside, late, or without a location we can
              check.{canListLeaders ? '' : ' Leaders who took no roll in these dates are not listed.'}
            </p>
          ) : null}

          <div className="card">
            {tab === 'register' ? (
              <RangeTable<AttendanceSessionSummary>
                key="register"
                from={from}
                to={to}
                load={listSessions}
                noun="rolls"
                emptyHint="Rolls appear here once a Scout Master or Guide Captain submits one from the app."
                search={search}
                rowHref={(s) => `/attendance/${s.id}`}
                columns={[
                  { header: 'Date', cell: (s) => dateLabel(s.sessionDate) },
                  {
                    header: 'Unit',
                    cell: (s) => (
                      <div>
                        <Link to={`/attendance/${s.id}`}>{s.unitName}</Link>
                        <div className="muted small">{s.schoolName}</div>
                      </div>
                    ),
                  },
                  { header: 'Taken by', cell: (s) => s.submittedByName || '—' },
                  { header: 'Location', cell: (s) => <GeofenceBadge result={s.geofenceResult} distance={s.distanceM} /> },
                  { header: 'Title', cell: (s) => s.title },
                  { header: 'Present / absent / leave', cell: (s) => `${s.present} / ${s.absent} / ${s.onLeave}` },
                  { header: 'Corrected', cell: (s) => (s.corrected ? s.corrected : '—'), numeric: true },
                ]}
              />
            ) : tab === 'percentages' ? (
              <RangeTable<AttendancePercentageRow>
                key="percentages"
                from={from}
                to={to}
                load={getPercentages}
                noun="members"
                emptyHint="Percentages appear once rolls are taken in this period."
                search={search}
                rowHref={(m) => `/members/${m.id}`}
                columns={[
                  { header: 'Member ID', cell: (m) => m.memberCode },
                  { header: 'Name', cell: (m) => <Link to={`/members/${m.id}`}>{m.fullName}</Link> },
                  { header: 'Unit', cell: (m) => m.unitName },
                  { header: 'Present', cell: (m) => m.present, numeric: true },
                  { header: 'Absent', cell: (m) => m.absent, numeric: true },
                  { header: 'Leave', cell: (m) => m.onLeave, numeric: true },
                  {
                    header: 'Attendance',
                    cell: (m) => (m.percentage === null ? '—' : `${m.percentage.toFixed(1)} %`),
                    numeric: true,
                  },
                ]}
              />
            ) : tab === 'leaders' ? (
              <RangeTable<LeaderAttendanceRow>
                key="leaders"
                from={from}
                to={to}
                load={canListLeaders ? listAllLeaders : listLeadersWithRolls}
                noun="leaders"
                emptyHint="Leaders appear here once they take a roll in the app."
                search={search}
                columns={[
                  {
                    header: 'Leader',
                    cell: (l) =>
                      l.lastRollDate ? (
                        <Link
                          to={{ search: new URLSearchParams({ tab: 'register', from, to }).toString() }}
                          onClick={() => setSearch(l.fullName)}
                          title="Show each roll they took">
                          {l.fullName}
                        </Link>
                      ) : (
                        l.fullName
                      ),
                  },
                  {
                    header: 'Unit',
                    cell: (l) => (
                      <div>
                        {l.unitName || '—'}
                        <div className="muted small">{l.schoolName}</div>
                      </div>
                    ),
                  },
                  { header: 'Days at school', cell: (l) => l.daysAtSchool, numeric: true },
                  { header: 'Days to check', cell: (l) => l.daysToCheck || '—', numeric: true },
                  {
                    header: 'Last roll',
                    cell: (l) =>
                      l.lastRollDate ? dateLabel(l.lastRollDate) : <StatusBadge label="No roll taken" tone="warning" />,
                  },
                ]}
              />
            ) : (
              <RangeTable<AttendanceExceptionRow>
                key="exceptions"
                from={from}
                to={to}
                load={listExceptions}
                noun="exceptions"
                emptyHint="Rolls taken outside the school area, or without a location, are listed here."
                search={search}
                rowHref={(x) => (x.sessionId ? `/attendance/${x.sessionId}` : undefined)}
                columns={[
                  { header: 'When', cell: (x) => timeLabel(x.attemptedAt) },
                  { header: 'Roll date', cell: (x) => dateLabel(x.sessionDate) },
                  { header: 'Unit', cell: (x) => x.unitName },
                  { header: 'School', cell: (x) => x.schoolName },
                  { header: 'Taken by', cell: (x) => x.attemptedByName || '—' },
                  {
                    header: 'Problem',
                    cell: (x) =>
                      x.reason === 'no_location'
                        ? 'No location'
                        : `${Math.round(x.distanceM ?? 0)} m away (limit ${x.radiusM ?? '—'} m)`,
                  },
                  { header: 'Test location', cell: (x) => (x.locationMocked ? 'Yes' : '—') },
                  {
                    header: 'Result',
                    cell: (x) =>
                      x.blocked ? (
                        <StatusBadge label="Refused" tone="warning" />
                      ) : (
                        <StatusBadge label="Accepted, flagged" tone="neutral" />
                      ),
                  },
                ]}
              />
            )}
          </div>
        </>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Today: which units have taken the roll
// ---------------------------------------------------------------------------

const fetchToday = () => attendanceService.getToday();

function TodayCard() {
  const { data, loading, error, reload } = useServiceData(fetchToday, 'Unable to load today’s attendance.');
  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;

  const withMembers = data.filter((u) => u.activeMembers > 0);
  const taken = withMembers.filter((u) => u.sessionId).length;
  const flagged = data.filter((u) => u.geofenceResult === 'outside' || u.geofenceResult === 'no_location').length;
  return (
    <>
      <p className="muted" style={{ marginBottom: 12 }}>
        {dateLabel(istDate(0))}: {taken} of {withMembers.length} units with members have taken the
        roll{flagged ? `; ${flagged} flagged` : ''}.{' '}
        <Button variant="outline" onClick={reload} loading={loading}>
          Refresh
        </Button>
      </p>
      <div className="card">
        {data.length === 0 ? (
          <EmptyState title="No units in your area" />
        ) : (
          <Table<AttendanceTodayRow>
            rows={data}
            rowHref={(u) => (u.sessionId ? `/attendance/${u.sessionId}` : undefined)}
            columns={[
              { header: 'Unit', cell: (u) => u.unitName },
              { header: 'School', cell: (u) => u.schoolName },
              { header: 'Members', cell: (u) => u.activeMembers, numeric: true },
              {
                header: 'Roll',
                cell: (u) =>
                  u.sessionId && u.submittedAt ? (
                    <Link to={`/attendance/${u.sessionId}`}>
                      Taken{' '}
                      {new Date(u.submittedAt).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        timeZone: 'Asia/Kolkata',
                      })}
                    </Link>
                  ) : u.activeMembers === 0 ? (
                    <span className="muted">No members</span>
                  ) : (
                    <StatusBadge label="Not yet" tone="neutral" />
                  ),
              },
              {
                header: 'Location',
                cell: (u) => (u.geofenceResult ? <GeofenceBadge result={u.geofenceResult} distance={null} /> : '—'),
              },
            ]}
          />
        )}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Settings (Super Administrator)
// ---------------------------------------------------------------------------

function SettingsCard() {
  const { session } = useAuth();
  const organisationId = session?.user.organisationId ?? '';
  const fetcher = useCallback(() => attendanceService.getSettings(organisationId), [organisationId]);
  const { data, loading, error, reload } = useServiceData(fetcher, 'Unable to load attendance settings.');
  const [notice, setNotice] = useState('');

  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;
  return (
    <SettingsForm
      key={JSON.stringify(data)}
      initial={data}
      notice={notice}
      onChange={() => setNotice('')}
      onSaved={() => {
        setNotice('Settings saved.');
        reload();
      }}
    />
  );
}

function SettingsForm({
  initial,
  notice,
  onChange,
  onSaved,
}: {
  initial: AttendanceSettings;
  notice: string;
  onChange: () => void;
  onSaved: () => void;
}) {
  const [mode, setMode] = useState(initial.geofenceMode);
  const [radius, setRadius] = useState(String(initial.defaultRadiusM));
  const [lateDays, setLateDays] = useState(String(initial.lateSubmissionDays));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    onChange();
    const r = Number(radius);
    const d = Number(lateDays);
    if (!Number.isInteger(r) || r < 10 || r > 2000) return setError('The radius must be a whole number from 10 to 2000 metres.');
    if (!Number.isInteger(d) || d < 0 || d > 7) return setError('Late submission must be from 0 to 7 days.');
    setSaving(true);
    try {
      await attendanceService.updateSettings({ ...initial, geofenceMode: mode, defaultRadiusM: r, lateSubmissionDays: d });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card">
      <div className="card-body">
        <h2>Attendance rules</h2>
        <p className="muted">These apply to every school. Each change is recorded in the audit log.</p>
        <ErrorAlert message={error} />
        {notice ? (
          <div className="alert alert-info" role="status">
            {notice}
          </div>
        ) : null}
        <form onSubmit={save} noValidate>
          <div className="form-grid form-grid-top">
            <div className="field">
              <label htmlFor="set-mode">Roll taken outside the school area</label>
              <select
                id="set-mode"
                className="input"
                value={mode}
                onChange={(e) => setMode(e.target.value as 'warn' | 'block')}>
                <option value="warn">Accept it and flag it for review</option>
                <option value="block">Refuse it</option>
              </select>
              <p className="muted">
                When refusing, the app does not let a leader submit from outside. Refused attempts are listed under
                Location exceptions.
              </p>
            </div>
            <div className="field">
              <label htmlFor="set-radius">Default school area radius (metres)</label>
              <input
                id="set-radius"
                className="input"
                type="number"
                min={10}
                max={2000}
                value={radius}
                onChange={(e) => setRadius(e.target.value)}
              />
              <p className="muted">Used when a school has no radius of its own.</p>
            </div>
            <div className="field">
              <label htmlFor="set-late">Late submission allowed (days)</label>
              <input
                id="set-late"
                className="input"
                type="number"
                min={0}
                max={7}
                value={lateDays}
                onChange={(e) => setLateDays(e.target.value)}
              />
              <p className="muted">0 means a roll can be submitted only on the day.</p>
            </div>
          </div>
          <div className="form-actions">
            <Button type="submit" loading={saving}>
              Save settings
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// One roll, with corrections
// ---------------------------------------------------------------------------

export function AttendanceSessionPage() {
  const { sessionId = '' } = useParams();
  const { can, session: auth } = useAuth();
  const fetcher = useCallback(() => attendanceService.getSession(sessionId), [sessionId]);
  const roll = useServiceData(fetcher, 'Roll not found, or outside your area.');
  const [editing, setEditing] = useState<string | null>(null);
  const [notice, setNotice] = useState('');

  if (roll.loading && !roll.data) return <LoadingState />;
  if (roll.error || !roll.data) {
    return (
      <>
        <PageHeader title="Roll" />
        <div className="card">
          <ErrorState message={roll.error ?? 'Roll not found.'} onRetry={roll.reload} />
        </div>
      </>
    );
  }
  const s = roll.data;
  const ownRoll = s.submittedBy !== null && s.submittedBy === auth?.user.id;
  const canCorrect = can('attendance.correct') && !ownRoll;

  return (
    <>
      <PageHeader
        title={`${s.unitName}: ${dateLabel(s.sessionDate)}`}
        description={`${s.title} · ${s.schoolName}`}
        actions={
          <Link className="btn btn-outline" to="/attendance?tab=register">
            Back to register
          </Link>
        }
      />
      {notice ? (
        <div className="alert alert-info" role="status">
          {notice}
        </div>
      ) : null}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body">
          <dl className="profile-grid">
            <Row label="Submitted">{`${timeLabel(s.submittedAt)}${s.submittedByName ? ` by ${s.submittedByName}` : ''}`}</Row>
            <Row label="Present / absent / leave">{`${s.present} / ${s.absent} / ${s.onLeave}`}</Row>
            <Row label="Location">
              <GeofenceBadge result={s.geofenceResult} distance={s.distanceM} />
            </Row>
            <Row label="Distance from school">
              {s.distanceM === null ? '' : `${Math.round(s.distanceM)} m (limit ${s.radiusM ?? '—'} m)`}
            </Row>
            <Row label="GPS accuracy">{s.accuracyM === null ? '' : `±${Math.round(s.accuracyM)} m`}</Row>
            <Row label="Test location">{s.locationMocked ? 'Yes: the phone reported a mocked location' : ''}</Row>
          </dl>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <div className="section-head">
            <h2>Roll</h2>
          </div>
          {can('attendance.correct') && ownRoll ? (
            <p className="muted">You took this roll, so someone else must make any corrections.</p>
          ) : canCorrect ? (
            <p className="muted">To correct a mark, choose Correct and give a reason. Corrections are recorded in the audit log.</p>
          ) : null}
        </div>
        <Table<AttendanceRecordRow>
          rows={s.records}
          columns={[
            { header: 'Member ID', cell: (r) => r.memberCode },
            { header: 'Name', cell: (r) => <Link to={`/members/${r.memberId}`}>{r.fullName}</Link> },
            {
              header: 'Mark',
              cell: (r) =>
                editing === r.id ? (
                  <CorrectionForm
                    record={r}
                    onCancel={() => setEditing(null)}
                    onSaved={() => {
                      setEditing(null);
                      setNotice(`Correction saved for ${r.fullName}.`);
                      roll.reload();
                    }}
                  />
                ) : (
                  <>
                    {STATUS_LABEL[r.status]}
                    {r.correctedAt ? (
                      <div className="muted small wrap">
                        Corrected {timeLabel(r.correctedAt)}: {r.correctionReason}
                      </div>
                    ) : null}
                  </>
                ),
            },
            {
              header: '',
              cell: (r) =>
                canCorrect && editing !== r.id ? (
                  <Button variant="outline" onClick={() => { setNotice(''); setEditing(r.id); }}>
                    Correct
                  </Button>
                ) : null,
            },
          ]}
        />
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children || '—'}</dd>
    </div>
  );
}

function CorrectionForm({
  record,
  onCancel,
  onSaved,
}: {
  record: AttendanceRecordRow;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [status, setStatus] = useState<AttendanceStatus>(record.status === 'present' ? 'absent' : 'present');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (status === record.status) return setError('Choose a different mark.');
    if (reason.trim().length < 5) return setError('Give a reason (at least 5 characters).');
    setSaving(true);
    try {
      await attendanceService.correctRecord(record.id, status, reason.trim());
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the correction.');
      setSaving(false);
    }
  };

  return (
    <form className="correction-form" onSubmit={save} noValidate>
      <ErrorAlert message={error} />
      <label className="sr-only" htmlFor={`corr-status-${record.id}`}>
        New mark for {record.fullName}
      </label>
      <select
        id={`corr-status-${record.id}`}
        className="input"
        value={status}
        onChange={(e) => setStatus(e.target.value as AttendanceStatus)}>
        {(['present', 'absent', 'leave'] as const).map((s) => (
          <option key={s} value={s} disabled={s === record.status}>
            {STATUS_LABEL[s]}
          </option>
        ))}
      </select>
      <label className="sr-only" htmlFor={`corr-reason-${record.id}`}>
        Reason
      </label>
      <input
        id={`corr-reason-${record.id}`}
        className="input"
        placeholder="Reason, e.g. arrived late, marked by mistake"
        maxLength={200}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <Button type="submit" loading={saving}>
        Save
      </Button>
      <Button type="button" variant="outline" onClick={onCancel}>
        Cancel
      </Button>
    </form>
  );
}
