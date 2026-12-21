import { useCallback, useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { DataTable, ErrorAlert } from '@/components/DataTable';
import { DocumentsCard } from '@/components/Documents';
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { eventService } from '@/services/eventService';
import { orgService } from '@/services/orgService';
import type {
  EventDetail,
  EventInput,
  EventKind,
  EventLevel,
  EventOpenTo,
  EventStatus,
  EventSummary,
} from '@/services/types';

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

const day = (value: string | null) =>
  value
    ? new Date(value.length === 10 ? `${value}T00:00:00` : value).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '';

const dateRange = (from: string, to: string) => (from === to ? day(from) : `${day(from)} – ${day(to)}`);

const KINDS: Record<EventKind, string> = {
  camp: 'Camp',
  rally: 'Rally',
  jamboree: 'Jamboree',
  hike: 'Hike',
  training_camp: 'Training camp',
  competition: 'Competition',
  service: 'Service project',
  other: 'Other',
};

const OPEN_TO: Record<EventOpenTo, string> = { all: 'Scouts and Guides', scouts: 'Scouts only', guides: 'Guides only' };

const STATUS: Record<EventStatus, { label: string; tone: 'success' | 'warning' | 'neutral' | 'danger' }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  submitted: { label: 'Waiting for approval', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Returned for changes', tone: 'warning' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  completed: { label: 'Completed', tone: 'success' },
};

function EventStatusBadge({ status }: { status: EventStatus }) {
  return <StatusBadge label={STATUS[status].label} tone={STATUS[status].tone} />;
}

function where(e: { level: EventLevel; districtName: string | null; schoolName: string | null }) {
  if (e.level === 'state') return 'State level';
  if (e.level === 'district') return `${e.districtName ?? 'District'} district`;
  return e.schoolName ?? 'School';
}

// ---------------------------------------------------------------------------
// Events list
// ---------------------------------------------------------------------------

type When = 'upcoming' | 'past';

export function EventsPage() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const when: When = params.get('when') === 'past' ? 'past' : 'upcoming';
  const fetcher = useCallback(() => eventService.list(when), [when]);
  const { data, loading, error, reload } = useServiceData(fetcher, 'Unable to load camps and events.');

  const waiting = (data ?? []).filter((e) => e.needsMyApproval);

  const columns = [
    {
      header: 'Event',
      cell: (e: EventSummary) => (
        <>
          <strong>{e.title}</strong>
          <div className="muted small">
            {e.code} · {KINDS[e.kind]}
          </div>
        </>
      ),
    },
    { header: 'Dates', cell: (e: EventSummary) => dateRange(e.startsOn, e.endsOn) },
    {
      header: 'Where',
      cell: (e: EventSummary) => (
        <>
          {e.venue}
          <div className="muted small">{where(e)}</div>
        </>
      ),
    },
    {
      header: 'Registered',
      numeric: true,
      cell: (e: EventSummary) => (e.capacity ? `${e.registered} / ${e.capacity}` : String(e.registered)),
    },
    {
      header: 'Status',
      cell: (e: EventSummary) => (
        <>
          <EventStatusBadge status={e.status} />
          {e.registrationOpen ? <div className="muted small">Registration open</div> : null}
        </>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Camps & events"
        description="Plan a camp, rally or other event, send it for approval, register members and take the daily camp roll. A school's events are approved by its district, district and state events at state level."
        actions={
          can('events.manage') ? <Button onClick={() => navigate('/events/new')}>Plan an event</Button> : undefined
        }
      />
      <div className="tabs" role="tablist" aria-label="Event views">
        {(['upcoming', 'past'] as When[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={when === t}
            className={`tab${when === t ? ' tab-active' : ''}`}
            onClick={() => setParams(t === 'upcoming' ? {} : { when: t }, { replace: true })}>
            {t === 'upcoming' ? 'Upcoming and running' : 'Past'}
          </button>
        ))}
      </div>
      {waiting.length > 0 ? (
        <div className="alert alert-info" role="status">
          {waiting.length === 1 ? '1 event is' : `${waiting.length} events are`} waiting for your approval:{' '}
          {waiting.map((e, i) => (
            <span key={e.id}>
              {i > 0 ? ', ' : ''}
              <Link to={`/events/${e.id}`}>{e.title}</Link>
            </span>
          ))}
          .
        </div>
      ) : null}
      <div className="card">
        {loading && !data ? (
          <LoadingState />
        ) : error || !data ? (
          <ErrorState message={error ?? 'Unable to load.'} onRetry={reload} />
        ) : data.length === 0 ? (
          <EmptyState
            title={when === 'upcoming' ? 'No upcoming events' : 'No past events'}
            description={
              when === 'upcoming'
                ? 'Approved camps and events in your area appear here, with drafts you are planning.'
                : 'Events that have ended appear here.'
            }
          />
        ) : (
          <DataTable rows={data} columns={columns} rowHref={(e) => `/events/${e.id}`} />
        )}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Plan / edit form
// ---------------------------------------------------------------------------

const EMPTY_INPUT: EventInput = {
  title: '',
  kind: 'camp',
  level: 'district',
  districtId: '',
  schoolId: '',
  openTo: 'all',
  description: '',
  venue: '',
  latitude: '',
  longitude: '',
  radiusM: '300',
  startsOn: '',
  endsOn: '',
  startTime: '',
  endTime: '',
  registrationClosesOn: '',
  capacity: '',
  requirements: '',
  emergencyContacts: '',
  headUserId: '',
};

const fetchPlaces = () => Promise.all([orgService.getDistricts(), orgService.getSchools()]);

function EventForm({
  initial,
  eventId,
  onSaved,
  onCancel,
}: {
  initial: EventInput;
  eventId: string | null;
  onSaved: (id: string) => void;
  onCancel: () => void;
}) {
  const { session } = useAuth();
  const organisationId = session?.user.organisationId ?? '';
  const places = useServiceData(fetchPlaces, 'Unable to load districts and schools.');
  const [input, setInput] = useState<EventInput>(initial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [districts, schools] = places.data ?? [[], []];
  const districtId =
    input.level === 'school' ? schools.find((s) => s.id === input.schoolId)?.districtId : input.districtId;
  const scopeKey = `${input.level}|${input.level === 'state' ? '' : (districtId ?? '')}|${input.level === 'school' ? input.schoolId : ''}`;
  const fetchPeople = useCallback(() => {
    const [level, d, s] = scopeKey.split('|');
    if (level !== 'state' && !d) return Promise.resolve([]);
    return eventService.people(organisationId, d || null, s || null);
  }, [organisationId, scopeKey]);
  const people = useServiceData(fetchPeople, 'Unable to load people.');

  const set =
    <K extends keyof EventInput>(key: K) =>
    (event: { target: { value: string } }) =>
      setInput((prev) => ({ ...prev, [key]: event.target.value as EventInput[K] }));

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (input.title.trim().length < 3) return setError('Enter the event name.');
    if (input.venue.trim().length < 2) return setError('Enter the venue.');
    if (!input.startsOn) return setError('Enter the start date.');
    if (input.endsOn && input.endsOn < input.startsOn) return setError('The end date is before the start date.');
    if (input.level === 'district' && !input.districtId) return setError('Choose the district.');
    if (input.level === 'school' && !input.schoolId) return setError('Choose the school.');
    if (!!input.latitude.trim() !== !!input.longitude.trim()) {
      return setError('Enter both latitude and longitude of the site, or neither.');
    }
    setSaving(true);
    try {
      onSaved(await eventService.save(eventId, organisationId, input));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the event.');
      setSaving(false);
    }
  };

  if (places.loading && !places.data) return <LoadingState />;
  if (places.error) return <ErrorState message={places.error} onRetry={places.reload} />;

  const field = (id: keyof EventInput, label: string, control: ReactNode, hint?: string) => (
    <div className="field">
      <label htmlFor={`event-${id}`}>{label}</label>
      {control}
      {hint ? <span className="muted small">{hint}</span> : null}
    </div>
  );
  const textInput = (id: keyof EventInput, props: Record<string, unknown> = {}) => (
    <input id={`event-${id}`} className="input" value={input[id]} onChange={set(id)} {...props} />
  );

  return (
    <form onSubmit={onSubmit} noValidate>
      <ErrorAlert message={error} />
      <fieldset className="profile-section">
        <legend>The event</legend>
        <div className="form-grid form-grid-top">
          {field('title', 'Name', textInput('title', { maxLength: 150, placeholder: 'e.g. District Winter Camp' }))}
          {field(
            'kind',
            'Kind',
            <select id="event-kind" className="input" value={input.kind} onChange={set('kind')}>
              {Object.entries(KINDS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>,
          )}
          {field(
            'level',
            'Level',
            <select id="event-level" className="input" value={input.level} onChange={set('level')}>
              <option value="state">State</option>
              <option value="district">District</option>
              <option value="school">School</option>
            </select>,
            'Who it is for, and who approves it.',
          )}
          {input.level === 'district'
            ? field(
                'districtId',
                'District',
                <select id="event-districtId" className="input" value={input.districtId} onChange={set('districtId')}>
                  <option value="">Choose</option>
                  {districts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>,
              )
            : null}
          {input.level === 'school'
            ? field(
                'schoolId',
                'School',
                <select id="event-schoolId" className="input" value={input.schoolId} onChange={set('schoolId')}>
                  <option value="">Choose</option>
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.districtName})
                    </option>
                  ))}
                </select>,
              )
            : null}
          {field(
            'openTo',
            'Open to',
            <select id="event-openTo" className="input" value={input.openTo} onChange={set('openTo')}>
              {Object.entries(OPEN_TO).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>,
          )}
        </div>
        {field(
          'description',
          'About the event (optional)',
          <textarea
            id="event-description"
            className="input textarea"
            rows={3}
            maxLength={4000}
            value={input.description}
            onChange={set('description')}
          />,
        )}
      </fieldset>

      <fieldset className="profile-section">
        <legend>When</legend>
        <div className="form-grid form-grid-top">
          {field('startsOn', 'Starts', textInput('startsOn', { type: 'date' }))}
          {field('endsOn', 'Ends', textInput('endsOn', { type: 'date' }), 'Leave empty for a one-day event.')}
          {field('startTime', 'Reporting time (optional)', textInput('startTime', { type: 'time' }))}
          {field('endTime', 'Closing time (optional)', textInput('endTime', { type: 'time' }))}
          {field(
            'registrationClosesOn',
            'Registration closes (optional)',
            textInput('registrationClosesOn', { type: 'date' }),
            'Otherwise on the start date.',
          )}
          {field(
            'capacity',
            'Places (optional)',
            textInput('capacity', { inputMode: 'numeric', placeholder: 'No limit' }),
          )}
        </div>
      </fieldset>

      <fieldset className="profile-section">
        <legend>Where</legend>
        <div className="form-grid form-grid-top">
          {field('venue', 'Venue', textInput('venue', { maxLength: 200 }))}
          {field(
            'latitude',
            'Site latitude',
            textInput('latitude', { inputMode: 'decimal', placeholder: '17.385044' }),
          )}
          {field(
            'longitude',
            'Site longitude',
            textInput('longitude', { inputMode: 'decimal', placeholder: '78.486671' }),
          )}
          {field(
            'radiusM',
            'Camp roll radius (metres)',
            textInput('radiusM', { inputMode: 'numeric' }),
            'The camp roll is checked against this distance from the site.',
          )}
        </div>
      </fieldset>

      <fieldset className="profile-section">
        <legend>People and arrangements</legend>
        <div className="form-grid form-grid-top">
          {field(
            'headUserId',
            'Camp head (optional)',
            <select id="event-headUserId" className="input" value={input.headUserId} onChange={set('headUserId')}>
              <option value="">Not yet chosen</option>
              {(people.data ?? []).map((p) => (
                <option key={p.userId} value={p.userId}>
                  {p.name} · {p.roleName}
                </option>
              ))}
            </select>,
            'The head takes the camp roll and writes the final report.',
          )}
        </div>
        {field(
          'requirements',
          'Uniform and equipment to bring (optional)',
          <textarea
            id="event-requirements"
            className="input textarea"
            rows={2}
            maxLength={2000}
            value={input.requirements}
            onChange={set('requirements')}
          />,
        )}
        {field(
          'emergencyContacts',
          'Medical and emergency contacts at the event (optional)',
          <textarea
            id="event-emergencyContacts"
            className="input textarea"
            rows={2}
            maxLength={1000}
            placeholder="e.g. Camp doctor, nearest hospital, police station"
            value={input.emergencyContacts}
            onChange={set('emergencyContacts')}
          />,
          'Shown to everyone who can see the event. Do not enter members’ medical details here.',
        )}
      </fieldset>

      <div className="form-actions">
        <Button type="submit" loading={saving}>
          {eventId ? 'Save changes' : 'Save as draft'}
        </Button>{' '}
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function NewEventPage() {
  const navigate = useNavigate();
  return (
    <>
      <PageHeader
        title="Plan an event"
        description="It is saved as a draft. Add the programme and staff, then send it for approval."
      />
      <div className="card">
        <div className="card-body">
          <EventForm
            initial={EMPTY_INPUT}
            eventId={null}
            onSaved={(id) => navigate(`/events/${id}`, { replace: true })}
            onCancel={() => navigate('/events')}
          />
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Event page
// ---------------------------------------------------------------------------

export function EventPage() {
  const { eventId = '' } = useParams();
  const fetcher = useCallback(() => eventService.get(eventId), [eventId]);
  const { data, loading, error, reload } = useServiceData(fetcher, 'Unable to load this event.');
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  // Bumped after every change, so the cards that load their own lists reload too.
  const [version, setVersion] = useState(0);

  if (loading && !data) return <LoadingState />;
  if (error || !data) {
    return (
      <div className="card">
        <ErrorState message={error ?? 'Unable to load.'} onRetry={reload} />
      </div>
    );
  }
  const done = (message: string) => {
    setNotice(message);
    setVersion((v) => v + 1);
    reload();
  };

  return (
    <>
      <p className="muted small">
        <Link to="/events">Camps & events</Link> / {data.code}
      </p>
      <PageHeader title={data.title} description={`${KINDS[data.kind]} · ${where(data)} · ${OPEN_TO[data.openTo]}`} />
      {notice ? (
        <div className="alert alert-success" role="status">
          {notice}
        </div>
      ) : null}

      {editing ? (
        <div className="card">
          <div className="card-body">
            <EventForm
              initial={data}
              eventId={data.id}
              onSaved={() => {
                setEditing(false);
                done('Changes saved.');
              }}
              onCancel={() => setEditing(false)}
            />
          </div>
        </div>
      ) : (
        <div className="stack">
          <StatusCard event={data} onEdit={() => setEditing(true)} onDone={done} />
          <OverviewCard event={data} />
          <ProgrammeCard event={data} onDone={done} />
          <StaffCard event={data} onDone={done} />
          {data.can.register ? <RegisterCard key={version} event={data} onDone={done} /> : null}
          {data.status !== 'draft' && data.status !== 'submitted' && data.status !== 'rejected' ? (
            <ParticipantsCard key={version} event={data} onDone={done} />
          ) : null}
          {data.can.seeParticipants && data.days.length > 0 && ['approved', 'completed'].includes(data.status) ? (
            <AttendanceCard event={data} />
          ) : null}
          {data.can.seeDocuments ? (
            <DocumentsCard
              ownerType="event"
              ownerId={data.id}
              canManage={data.can.addDocuments}
              title="Photos and documents"
            />
          ) : null}
          {data.can.report || data.reportSummary ? <ReportCard event={data} onDone={done} /> : null}
        </div>
      )}
    </>
  );
}

type Done = (message: string) => void;

function StatusCard({ event, onEdit, onDone }: { event: EventDetail; onEdit: () => void; onDone: Done }) {
  const [mode, setMode] = useState<'none' | 'return' | 'cancel'>('none');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (action: () => Promise<void>, message: string) => {
    setError('');
    setBusy(true);
    try {
      await action();
      setMode('none');
      setNote('');
      onDone(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  };

  const onNoteSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (note.trim().length < 3) return setError(mode === 'return' ? 'Say what needs to change.' : 'Give the reason.');
    if (mode === 'return')
      void run(() => eventService.decide(event.id, false, note.trim()), 'Returned to the planner.');
    else void run(() => eventService.cancel(event.id, note.trim()), 'The event is cancelled.');
  };

  const explain: Record<EventStatus, string> = {
    draft: 'Only planners can see this draft. Send it for approval when the details are ready.',
    submitted:
      event.level === 'school'
        ? 'Waiting for the district to approve it.'
        : 'Waiting for a state-level approver. The planner cannot approve their own event.',
    approved: event.registrationOpen ? 'Leaders in its area can register their members.' : 'Registration is closed.',
    rejected: 'Returned for changes. Edit it and send it again.',
    cancelled: `Cancelled: ${event.cancelReason ?? ''}`,
    completed: 'The final report is in.',
  };

  return (
    <div className="card">
      <div className="card-body">
        <div className="section-head">
          <div>
            <EventStatusBadge status={event.status} />
            <p className="muted small" style={{ marginTop: 6 }}>
              {explain[event.status]}
            </p>
            {event.decisionNote ? (
              <p className="small">
                <strong>{event.status === 'rejected' ? 'What to change' : 'Approver’s note'}:</strong>{' '}
                {event.decisionNote}
              </p>
            ) : null}
            {event.decidedByName && event.status !== 'submitted' ? (
              <p className="muted small">
                {event.status === 'rejected' ? 'Returned' : 'Approved'} by {event.decidedByName}, {day(event.decidedAt)}
              </p>
            ) : null}
          </div>
          <div className="row-actions">
            {event.can.edit ? (
              <Button variant="outline" onClick={onEdit}>
                Edit
              </Button>
            ) : null}
            {event.can.submit ? (
              <Button
                loading={busy}
                onClick={() => void run(() => eventService.submit(event.id), 'Sent for approval.')}>
                Send for approval
              </Button>
            ) : null}
            {event.can.decide ? (
              <>
                <Button
                  loading={busy}
                  onClick={() => void run(() => eventService.decide(event.id, true, ''), 'Approved.')}>
                  Approve
                </Button>
                <Button variant="outline" onClick={() => setMode('return')}>
                  Return for changes
                </Button>
              </>
            ) : null}
            {event.can.cancel ? (
              <Button variant="outline" onClick={() => setMode('cancel')}>
                Cancel event
              </Button>
            ) : null}
          </div>
        </div>
        <ErrorAlert message={error} />
        {mode !== 'none' ? (
          <form className="correction-form" onSubmit={onNoteSubmit} noValidate>
            <label className="sr-only" htmlFor="event-note">
              {mode === 'return' ? 'What needs to change' : 'Reason for cancelling'}
            </label>
            <input
              id="event-note"
              className="input"
              maxLength={mode === 'return' ? 1000 : 500}
              placeholder={
                mode === 'return' ? 'What needs to change' : 'Why it is cancelled (sent to registered units)'
              }
              value={note}
              onChange={(e) => setNote(e.target.value)}
              autoFocus
            />
            <Button type="submit" loading={busy}>
              {mode === 'return' ? 'Return' : 'Cancel event'}
            </Button>
            <Button type="button" variant="outline" onClick={() => setMode('none')}>
              Keep
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  );
}

function OverviewCard({ event }: { event: EventDetail }) {
  const times = [event.startTime && `reporting ${event.startTime}`, event.endTime && `closing ${event.endTime}`]
    .filter(Boolean)
    .join(', ');
  return (
    <div className="card">
      <div className="card-body">
        <h2 className="card-title">Details</h2>
        <dl className="profile-grid">
          <div>
            <dt>Dates</dt>
            <dd>
              {dateRange(event.startsOn, event.endsOn)}
              {times ? <div className="muted small">{times}</div> : null}
            </dd>
          </div>
          <div>
            <dt>Venue</dt>
            <dd>
              {event.venue}
              <div className="muted small">
                {event.latitude
                  ? `Site set · camp roll within ${event.radiusM} m`
                  : 'No site location: the camp roll is not checked'}
              </div>
            </dd>
          </div>
          <div>
            <dt>Registered</dt>
            <dd>
              {event.registered}
              {event.capacity ? ` of ${event.capacity} places` : ''}
              {event.registrationClosesOn ? (
                <div className="muted small">Registration closes {day(event.registrationClosesOn)}</div>
              ) : null}
            </dd>
          </div>
          <div>
            <dt>Camp head</dt>
            <dd>{event.headName ?? 'Not yet chosen'}</dd>
          </div>
          <div>
            <dt>Planned by</dt>
            <dd>{event.createdByName ?? '—'}</dd>
          </div>
          {event.description ? (
            <div className="span-all">
              <dt>About</dt>
              <dd className="pre-line">{event.description}</dd>
            </div>
          ) : null}
          {event.requirements ? (
            <div className="span-all">
              <dt>Bring</dt>
              <dd className="pre-line">{event.requirements}</dd>
            </div>
          ) : null}
          {event.emergencyContacts ? (
            <div className="span-all">
              <dt>Medical and emergency contacts</dt>
              <dd className="pre-line">{event.emergencyContacts}</dd>
            </div>
          ) : null}
        </dl>
      </div>
    </div>
  );
}

function ProgrammeCard({ event, onDone }: { event: EventDetail; onDone: Done }) {
  const [adding, setAdding] = useState(false);
  const [item, setItem] = useState({ day: event.startsOn, startsAt: '', endsAt: '', title: '', details: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const days = useMemo(() => {
    const out: string[] = [];
    for (let d = new Date(`${event.startsOn}T00:00:00Z`); d <= new Date(`${event.endsOn}T00:00:00Z`);) {
      out.push(d.toISOString().slice(0, 10));
      d = new Date(d.getTime() + 86_400_000);
    }
    return out;
  }, [event.startsOn, event.endsOn]);

  if (!event.can.editProgramme && event.schedule.length === 0) return null;

  const onAdd = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (item.title.trim().length < 2) return setError('Enter what happens.');
    setBusy(true);
    try {
      await eventService.saveScheduleItem(event.id, null, item);
      setItem({ ...item, startsAt: item.endsAt, endsAt: '', title: '', details: '' });
      onDone('Added to the programme.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add it.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await eventService.deleteScheduleItem(id);
      onDone('Removed from the programme.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove it.');
    }
  };

  return (
    <div className="card">
      <div className="card-body">
        <div className="section-head">
          <h2 className="card-title">Programme</h2>
          {event.can.editProgramme && !adding ? (
            <Button variant="outline" onClick={() => setAdding(true)}>
              Add an item
            </Button>
          ) : null}
        </div>
        {event.schedule.length === 0 ? <p className="muted">No programme yet.</p> : null}
        {days
          .filter((d) => event.schedule.some((i) => i.day === d))
          .map((d, index) => (
            <div key={d} className="programme-day">
              <h3>
                Day {days.indexOf(d) + 1} · {day(d)}
              </h3>
              <ul className="programme-list">
                {event.schedule
                  .filter((i) => i.day === d)
                  .map((i) => (
                    <li key={i.id}>
                      <span className="programme-time">
                        {i.startsAt ?? ''}
                        {i.endsAt ? `–${i.endsAt}` : ''}
                      </span>
                      <span>
                        <strong>{i.title}</strong>
                        {i.details ? <div className="muted small">{i.details}</div> : null}
                      </span>
                      {event.can.editProgramme ? (
                        <button
                          type="button"
                          className="link-button"
                          aria-label={`Remove ${i.title} on day ${index + 1}`}
                          onClick={() => void remove(i.id)}>
                          Remove
                        </button>
                      ) : null}
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        <ErrorAlert message={error} />
        {adding ? (
          <form onSubmit={onAdd} noValidate className="unit-form">
            <div className="form-grid form-grid-top">
              <div className="field">
                <label htmlFor="prog-day">Day</label>
                <select
                  id="prog-day"
                  className="input"
                  value={item.day}
                  onChange={(e) => setItem({ ...item, day: e.target.value })}>
                  {days.map((d, i) => (
                    <option key={d} value={d}>
                      Day {i + 1} · {day(d)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="prog-from">From (optional)</label>
                <input
                  id="prog-from"
                  type="time"
                  className="input"
                  value={item.startsAt}
                  onChange={(e) => setItem({ ...item, startsAt: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="prog-to">To (optional)</label>
                <input
                  id="prog-to"
                  type="time"
                  className="input"
                  value={item.endsAt}
                  onChange={(e) => setItem({ ...item, endsAt: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="prog-title">What happens</label>
                <input
                  id="prog-title"
                  className="input"
                  maxLength={150}
                  placeholder="e.g. Flag ceremony"
                  value={item.title}
                  onChange={(e) => setItem({ ...item, title: e.target.value })}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="prog-details">Details (optional)</label>
              <input
                id="prog-details"
                className="input"
                maxLength={1000}
                value={item.details}
                onChange={(e) => setItem({ ...item, details: e.target.value })}
              />
            </div>
            <Button type="submit" loading={busy}>
              Add
            </Button>{' '}
            <Button type="button" variant="outline" onClick={() => setAdding(false)}>
              Done
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  );
}

function StaffCard({ event, onDone }: { event: EventDetail; onDone: Done }) {
  const fetchPeople = useCallback(
    () =>
      event.can.manageStaff
        ? eventService.people(event.organisationId, event.districtId || null, event.schoolId || null)
        : Promise.resolve([]),
    [event.can.manageStaff, event.organisationId, event.districtId, event.schoolId],
  );
  const people = useServiceData(fetchPeople, 'Unable to load people.');
  const [userId, setUserId] = useState('');
  const [duty, setDuty] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!event.can.manageStaff && event.staff.length === 0) return null;
  const choices = (people.data ?? []).filter((p) => !event.staff.some((s) => s.userId === p.userId));

  const change = async (id: string, dutyText: string, remove: boolean, message: string) => {
    setError('');
    setBusy(true);
    try {
      await eventService.setStaff(event.id, id, dutyText, remove);
      setUserId('');
      setDuty('');
      onDone(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the staff.');
    } finally {
      setBusy(false);
    }
  };

  const onAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!userId) return setError('Choose a person.');
    void change(userId, duty.trim(), false, 'Added to the staff. They have been told.');
  };

  return (
    <div className="card">
      <div className="card-body">
        <h2 className="card-title">Staff</h2>
        <p className="muted small">Staff can update the programme, take the camp roll and write the final report.</p>
        {event.staff.length === 0 ? <p className="muted">No staff yet.</p> : null}
        <ul className="check-list staff-list">
          {event.staff.map((s) => (
            <li key={s.userId}>
              <span>
                <strong>{s.name}</strong>
                {s.duty ? <span className="muted"> · {s.duty}</span> : null}
              </span>
              {event.can.manageStaff ? (
                <button
                  type="button"
                  className="link-button"
                  aria-label={`Remove ${s.name} from the staff`}
                  onClick={() => void change(s.userId, '', true, `${s.name} removed from the staff.`)}>
                  Remove
                </button>
              ) : null}
            </li>
          ))}
        </ul>
        <ErrorAlert message={error} />
        {event.can.manageStaff ? (
          <form className="correction-form" onSubmit={onAdd} noValidate>
            <label className="sr-only" htmlFor="staff-user">
              Person
            </label>
            <select id="staff-user" className="input" value={userId} onChange={(e) => setUserId(e.target.value)}>
              <option value="">Add a person</option>
              {choices.map((p) => (
                <option key={p.userId} value={p.userId}>
                  {p.name} · {p.roleName}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="staff-duty">
              Duty
            </label>
            <input
              id="staff-duty"
              className="input"
              maxLength={80}
              placeholder="Duty, e.g. First aid"
              value={duty}
              onChange={(e) => setDuty(e.target.value)}
            />
            <Button type="submit" loading={busy}>
              Add
            </Button>
          </form>
        ) : null}
      </div>
    </div>
  );
}

function RegisterCard({ event, onDone }: { event: EventDetail; onDone: Done }) {
  const fetcher = useCallback(() => eventService.candidates(event.id), [event.id]);
  const { data, loading, error, reload } = useServiceData(fetcher, 'Unable to load your members.');
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState('');

  const open = (data ?? []).filter((c) => !c.registered);
  const toggle = (id: string) =>
    setChosen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const onRegister = async () => {
    setSaveError('');
    setBusy(true);
    try {
      const count = await eventService.register(event.id, [...chosen]);
      setChosen(new Set());
      onDone(`${count} member${count === 1 ? '' : 's'} registered.`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not register.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <div className="card-body">
        <h2 className="card-title">Register your members</h2>
        <p className="muted small">
          Active members of your units who can take part ({OPEN_TO[event.openTo].toLowerCase()}). Registration closes{' '}
          {day(event.registrationClosesOn || event.startsOn)}.
        </p>
        {loading && !data ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : open.length === 0 ? (
          <p className="muted">
            {(data ?? []).length === 0
              ? 'None of your members can take part in this event.'
              : 'All of your eligible members are registered.'}
          </p>
        ) : (
          <>
            <p className="small">
              <button
                type="button"
                className="link-button"
                onClick={() => setChosen(chosen.size === open.length ? new Set() : new Set(open.map((c) => c.id)))}>
                {chosen.size === open.length ? 'Clear all' : `Choose all ${open.length}`}
              </button>
            </p>
            <ul className="check-list register-list">
              {open.map((c) => (
                <li key={c.id}>
                  <label>
                    <input type="checkbox" checked={chosen.has(c.id)} onChange={() => toggle(c.id)} />
                    <span>
                      <strong>{c.fullName}</strong> <span className="muted">· {c.memberCode}</span>
                      <span className="muted small register-unit">
                        {c.unitName}, {c.schoolName}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
            <ErrorAlert message={saveError} />
            <Button loading={busy} disabled={chosen.size === 0} onClick={() => void onRegister()}>
              Register {chosen.size || ''} {chosen.size === 1 ? 'member' : 'members'}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

function ParticipantsCard({ event, onDone }: { event: EventDetail; onDone: Done }) {
  const fetcher = useCallback(() => eventService.participants(event.id), [event.id]);
  const { data, loading, error, reload } = useServiceData(fetcher, 'Unable to load participants.');
  const [actionError, setActionError] = useState('');
  const canWithdraw = event.status === 'approved' && event.today <= event.endsOn;

  const withdraw = async (memberId: string, name: string) => {
    if (!window.confirm(`Withdraw ${name} from ${event.title}?`)) return;
    setActionError('');
    try {
      await eventService.withdraw(event.id, memberId);
      onDone(`${name} withdrawn.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not withdraw.');
    }
  };

  const columns = [
    {
      header: 'Member',
      cell: (p: (typeof rows)[number]) => (
        <>
          <Link to={`/members/${p.id}`} onClick={(e) => e.stopPropagation()}>
            {p.fullName}
          </Link>
          <div className="muted small">{p.memberCode}</div>
        </>
      ),
    },
    {
      header: 'Unit',
      cell: (p: (typeof rows)[number]) => (
        <>
          {p.unitName}
          <div className="muted small">
            {p.schoolName}, {p.districtName}
          </div>
        </>
      ),
    },
    ...(event.days.length > 0
      ? [{ header: 'Days present', numeric: true, cell: (p: (typeof rows)[number]) => String(p.daysPresent) }]
      : []),
    ...(canWithdraw
      ? [
          {
            header: '',
            cell: (p: (typeof rows)[number]) => (
              <button
                type="button"
                className="link-button"
                aria-label={`Withdraw ${p.fullName}`}
                onClick={() => void withdraw(p.id, p.fullName)}>
                Withdraw
              </button>
            ),
          },
        ]
      : []),
  ];
  const rows = data ?? [];

  return (
    <div className="card">
      <div className="card-body">
        <h2 className="card-title">Participants</h2>
        {!event.can.seeParticipants ? <p className="muted small">You see the members of your own units.</p> : null}
        <ErrorAlert message={actionError} />
        {loading && !data ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : rows.length === 0 ? (
          <p className="muted">No one registered yet.</p>
        ) : (
          <DataTable rows={rows} columns={columns} />
        )}
      </div>
    </div>
  );
}

function AttendanceCard({ event }: { event: EventDetail }) {
  return (
    <div className="card">
      <div className="card-body">
        <h2 className="card-title">Camp roll</h2>
        <p className="muted small">
          Staff take the roll each day in the mobile app, at the site. A roll taken away from the site, without a
          location, or with a location the phone reports as simulated, is flagged. Without signal the app saves the roll
          on the phone and sends it later, with the location read at the site.
        </p>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Day</th>
                <th className="num">Present</th>
                <th className="num">Absent</th>
                <th>Location check</th>
              </tr>
            </thead>
            <tbody>
              {event.days.map((d, i) => (
                <tr key={d.date}>
                  <td>
                    Day {i + 1} · {day(d.date)}
                  </td>
                  <td className="num">{d.present}</td>
                  <td className="num">{d.absent}</td>
                  <td>
                    {d.present + d.absent === 0 ? (
                      <span className="muted">No roll yet</span>
                    ) : d.flagged > 0 ? (
                      <StatusBadge label="Flagged" tone="warning" />
                    ) : (
                      <StatusBadge label="At the site" tone="success" />
                    )}
                    {d.sent_later > 0 ? (
                      <span className="muted small">
                        {' '}
                        · {d.sent_later === 1 ? 'one roll' : `${d.sent_later} rolls`} sent later (no signal)
                      </span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function ReportCard({ event, onDone }: { event: EventDetail; onDone: Done }) {
  const [summary, setSummary] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (summary.trim().length < 20) return setError('Write at least a few sentences (20 characters or more).');
    if (
      !window.confirm('Submit the final report? The event will be marked completed and the report cannot be changed.')
    ) {
      return;
    }
    setBusy(true);
    try {
      await eventService.submitReport(event.id, summary.trim());
      onDone('Final report saved. The event is completed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the report.');
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <div className="card-body">
        <h2 className="card-title">Final report</h2>
        {event.reportSummary ? (
          <>
            <p className="muted small">Submitted {day(event.reportSubmittedAt)}</p>
            <p className="pre-line">{event.reportSummary}</p>
          </>
        ) : (
          <form onSubmit={onSubmit} noValidate>
            <div className="field">
              <label htmlFor="event-report">What happened, who took part, any incidents, and what to improve</label>
              <textarea
                id="event-report"
                className="input textarea"
                rows={6}
                maxLength={8000}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
              />
            </div>
            <ErrorAlert message={error} />
            <Button type="submit" loading={busy}>
              Submit final report
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
