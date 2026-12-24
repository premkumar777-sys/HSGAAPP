import { useCallback, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { useSearchParams } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { DataTable as Table, ErrorAlert } from '@/components/DataTable';
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { attendanceService } from '@/services/attendanceService';
import type { AttendanceSettings, CheckInRow, LeaderAttendanceRow } from '@/services/types';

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

const dateTimeLabel = (value: string) =>
  new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

const timeLabel = (value: string) =>
  new Date(value).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** Where the phone was, in words. */
function whereabouts(c: CheckInRow): string {
  switch (c.geofenceResult) {
    case 'inside':
    case 'outside':
      return `${Math.round(c.distanceM ?? 0)} m from the school (limit ${c.radiusM} m)`;
    case 'no_location':
      return 'No location sent';
    default:
      return 'The school’s location is not approved yet';
  }
}

function LeaderCell({ name, unit, school }: { name: string; unit: string; school: string }) {
  return (
    <div>
      {name}
      <div className="muted small">{[unit, school].filter(Boolean).join(' · ') || '—'}</div>
    </div>
  );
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
}: {
  from: string;
  to: string;
  load: (from: string, to: string) => Promise<T[]>;
  noun: string;
  emptyHint?: string;
  search: string;
  columns: { header: string; cell: (row: T) => ReactNode; numeric?: boolean }[];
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
  return <Table rows={rows} columns={columns} />;
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

type Tab = 'today' | 'leaders' | 'check-ins' | 'settings';

const listLeaders = (from: string, to: string) => attendanceService.listLeaders(from, to);
const listCheckIns = (from: string, to: string) => attendanceService.listCheckIns(from, to);
const listCheckInsToLookAt = async (from: string, to: string) =>
  (await attendanceService.listCheckIns(from, to)).filter((c) => !c.proven);

/** Leaders' own attendance: their check-ins at the school, from the mobile app. */
export function AttendancePage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const tabs: { id: Tab; label: string; show: boolean }[] = [
    { id: 'today', label: 'Today', show: true },
    { id: 'leaders', label: 'Leaders', show: true },
    { id: 'check-ins', label: 'Check-ins', show: true },
    { id: 'settings', label: 'Settings', show: can('attendance.configure') },
  ];
  const requested = params.get('tab') as Tab | null;
  const tab: Tab = tabs.find((t) => t.id === requested && t.show)?.id ?? 'today';
  const from = params.get('from') ?? istDate(-29);
  const to = params.get('to') ?? istDate(0);
  const onlyToLookAt = params.get('show') === 'to-look-at';
  const [search, setSearch] = useState('');

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Attendance"
        description="Scout Masters and Guide Captains check in from the mobile app when they reach their school. The phone’s location is compared with the school’s."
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
            {tab === 'check-ins' ? (
              <div className="field field-inline">
                <label htmlFor="att-show">Show</label>
                <select
                  id="att-show"
                  className="input"
                  value={onlyToLookAt ? 'to-look-at' : ''}
                  onChange={(e) => setParam('show', e.target.value)}>
                  <option value="">All check-ins</option>
                  <option value="to-look-at">Only those to look at</option>
                </select>
              </div>
            ) : null}
          </div>

          {tab === 'leaders' ? (
            <p className="muted" style={{ marginBottom: 16 }}>
              “At school” counts days with a check-in inside the school area. “To look at” counts days with only
              check-ins from outside, or without a location we can check.
            </p>
          ) : null}

          <div className="card">
            {tab === 'leaders' ? (
              <RangeTable<LeaderAttendanceRow>
                key="leaders"
                from={from}
                to={to}
                load={listLeaders}
                noun="leaders"
                emptyHint="Scout Masters and Guide Captains in your area are listed here."
                search={search}
                columns={[
                  {
                    header: 'Leader',
                    cell: (l) => <LeaderCell name={l.fullName} unit={l.unitName} school={l.schoolName} />,
                  },
                  { header: 'Days at school', cell: (l) => l.daysAtSchool, numeric: true },
                  { header: 'Days to look at', cell: (l) => l.daysToCheck || '—', numeric: true },
                  {
                    header: 'Last check-in',
                    cell: (l) =>
                      l.lastCheckInAt ? (
                        dateTimeLabel(l.lastCheckInAt)
                      ) : (
                        <StatusBadge label="None in these dates" tone="warning" />
                      ),
                  },
                  {
                    header: '',
                    cell: (l) =>
                      l.lastCheckInAt ? (
                        <Button
                          variant="outline"
                          aria-label={`Show the check-ins of ${l.fullName}`}
                          onClick={() => {
                            setSearch(l.fullName);
                            setParam('tab', 'check-ins');
                          }}>
                          Check-ins
                        </Button>
                      ) : null,
                  },
                ]}
              />
            ) : (
              <RangeTable<CheckInRow>
                key="check-ins"
                from={from}
                to={to}
                load={onlyToLookAt ? listCheckInsToLookAt : listCheckIns}
                noun="check-ins"
                emptyHint={
                  onlyToLookAt
                    ? 'Every check-in was at the school.'
                    : 'Check-ins appear here as leaders tap “Check in” in the app.'
                }
                search={search}
                columns={[
                  { header: 'When', cell: (c) => <span className="nowrap">{dateTimeLabel(c.checkedInAt)}</span> },
                  {
                    header: 'Leader',
                    cell: (c) => <LeaderCell name={c.fullName} unit={c.unitName} school={c.schoolName} />,
                  },
                  {
                    header: 'Location',
                    cell: (c) => (
                      <div>
                        {whereabouts(c)}
                        {c.accuracyM === null ? null : (
                          <div className="muted small">GPS accurate to about {Math.round(c.accuracyM)} m</div>
                        )}
                        {c.locationMocked ? <div className="small">The phone reported a test (fake) location</div> : null}
                      </div>
                    ),
                  },
                  {
                    header: 'Result',
                    cell: (c) =>
                      c.proven ? (
                        <StatusBadge label="At school" tone="success" />
                      ) : c.blocked ? (
                        <StatusBadge label="Refused" tone="warning" />
                      ) : (
                        <StatusBadge label="To look at" tone="warning" />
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
// Today: who is at school
// ---------------------------------------------------------------------------

const fetchToday = () => attendanceService.listLeaders(istDate(0), istDate(0));

/** Not checked in first, then those to look at, then those at school. */
const todayOrder = (l: LeaderAttendanceRow) => (l.daysAtSchool ? 2 : l.lastCheckInAt ? 1 : 0);

function TodayCard() {
  const { data, loading, error, reload } = useServiceData(fetchToday, 'Unable to load today’s attendance.');
  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;

  const atSchool = data.filter((l) => l.daysAtSchool > 0).length;
  const toLookAt = data.filter((l) => l.daysAtSchool === 0 && l.lastCheckInAt).length;
  return (
    <>
      <p className="muted" style={{ marginBottom: 12 }}>
        {dateLabel(istDate(0))}: {atSchool} of {data.length} leader{data.length === 1 ? '' : 's'} at school
        {toLookAt ? `; ${toLookAt} to look at` : ''}.{' '}
        <Button variant="outline" onClick={reload} loading={loading}>
          Refresh
        </Button>
      </p>
      <div className="card">
        {data.length === 0 ? (
          <EmptyState
            title="No leaders in your area"
            description="Give a Scout Master or Guide Captain their unit under Users & roles, and they appear here."
          />
        ) : (
          <Table<LeaderAttendanceRow>
            rows={[...data].sort((a, b) => todayOrder(a) - todayOrder(b) || a.fullName.localeCompare(b.fullName))}
            columns={[
              { header: 'Leader', cell: (l) => l.fullName },
              { header: 'Unit', cell: (l) => l.unitName || '—' },
              { header: 'School', cell: (l) => l.schoolName || '—' },
              {
                header: 'Today',
                cell: (l) =>
                  l.daysAtSchool ? (
                    <StatusBadge label="At school" tone="success" />
                  ) : l.lastCheckInAt ? (
                    <StatusBadge label="To look at" tone="warning" />
                  ) : (
                    <StatusBadge label="Not yet" tone="neutral" />
                  ),
              },
              { header: 'Last check-in', cell: (l) => (l.lastCheckInAt ? timeLabel(l.lastCheckInAt) : '—') },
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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    onChange();
    const r = Number(radius);
    if (!Number.isInteger(r) || r < 10 || r > 2000) return setError('The radius must be a whole number from 10 to 2000 metres.');
    setSaving(true);
    try {
      await attendanceService.updateSettings({ ...initial, geofenceMode: mode, defaultRadiusM: r });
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
              <label htmlFor="set-mode">Check-in from outside the school area</label>
              <select
                id="set-mode"
                className="input"
                value={mode}
                onChange={(e) => setMode(e.target.value as 'warn' | 'block')}>
                <option value="warn">Accept and mark it</option>
                <option value="block">Refuse it</option>
              </select>
              <p className="muted">
                Either way it does not count as a day at school, and it is listed under Check-ins. Camp rolls taken away
                from the camp site follow the same rule.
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
