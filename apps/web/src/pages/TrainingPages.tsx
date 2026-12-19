import { useCallback, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { DataTable, ErrorAlert } from '@/components/DataTable';
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { trainingService } from '@/services/trainingService';
import type { BadgeInput, LevelInput, RequirementInput } from '@/services/trainingService';
import { REQUIREMENT_CATEGORIES } from '@/services/types';
import type {
  Badge,
  MemberBadgeStatus,
  ProgressStatus,
  RequirementCategory,
  RequirementProgress,
  TrainingLevel,
  TrainingQueueItem,
  TrainingRequirement,
} from '@/services/types';

// ---------------------------------------------------------------------------
// Labels
// ---------------------------------------------------------------------------

const date = (value: string | null) =>
  value ? new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

/** Whether a requirement is complete: verified, or approved where approval is needed. */
function isComplete(requirement: TrainingRequirement, progress: RequirementProgress | undefined): boolean {
  if (!progress) return false;
  return requirement.requiresApproval ? progress.status === 'approved' : progress.status === 'verified' || progress.status === 'approved';
}

function ProgressBadge({
  requirement,
  progress,
}: {
  requirement: TrainingRequirement;
  progress: RequirementProgress | undefined;
}) {
  const status: ProgressStatus | 'not_started' = progress?.status ?? 'not_started';
  if (isComplete(requirement, progress)) {
    return <StatusBadge label={status === 'approved' ? 'Approved' : 'Verified'} tone="success" />;
  }
  switch (status) {
    case 'verified':
      return <StatusBadge label="Verified, awaiting approval" tone="warning" />;
    case 'submitted':
      return <StatusBadge label="Submitted" tone="warning" />;
    case 'rework':
      return <StatusBadge label="Rework needed" tone="warning" />;
    case 'in_training':
      return <StatusBadge label="In training" tone="neutral" />;
    default:
      return <span className="muted">Not started</span>;
  }
}

const BADGE_STATUS: Record<MemberBadgeStatus, { label: string; tone: 'success' | 'warning' | 'neutral' }> = {
  issued: { label: 'Issued', tone: 'success' },
  verified: { label: 'Verified, awaiting approval', tone: 'warning' },
  submitted: { label: 'Submitted', tone: 'warning' },
  rework: { label: 'Rework needed', tone: 'warning' },
  not_passed: { label: 'Not passed', tone: 'neutral' },
};

// ---------------------------------------------------------------------------
// Training page
// ---------------------------------------------------------------------------

type Tab = 'queue' | 'syllabus' | 'badges';

export function TrainingPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const decides = can('training.verify') || can('training.approve');
  const tabs: { id: Tab; label: string; show: boolean }[] = [
    { id: 'queue', label: 'Waiting for you', show: decides },
    { id: 'syllabus', label: 'Syllabus', show: true },
    { id: 'badges', label: 'Badges', show: true },
  ];
  const requested = params.get('tab') as Tab | null;
  const tab: Tab = tabs.find((t) => t.id === requested && t.show)?.id ?? (decides ? 'queue' : 'syllabus');

  return (
    <>
      <PageHeader
        title="Training"
        description="Unit leaders record each member’s progress and badge assessments in the mobile app. District officials verify them here; state officials approve where the syllabus requires it."
      />
      <div className="tabs" role="tablist" aria-label="Training views">
        {tabs
          .filter((t) => t.show)
          .map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`tab${tab === t.id ? ' tab-active' : ''}`}
              onClick={() => setParams({ tab: t.id }, { replace: true })}>
              {t.label}
            </button>
          ))}
      </div>
      {tab === 'queue' ? <QueueTab /> : tab === 'syllabus' ? <SyllabusTab /> : <BadgesTab />}
    </>
  );
}

// ---------------------------------------------------------------------------
// Verification and approval queue
// ---------------------------------------------------------------------------

const fetchQueue = () => trainingService.getQueue();

function acceptAction(item: TrainingQueueItem): { decision: string; label: string; done: string } {
  if (item.step === 'approve') {
    return item.kind === 'badge'
      ? { decision: 'issued', label: 'Approve and issue', done: 'Approved and issued' }
      : { decision: 'approved', label: 'Approve', done: 'Approved' };
  }
  if (item.kind === 'badge' && !item.requiresApproval) {
    return { decision: 'issued', label: 'Verify and issue', done: 'Verified and issued' };
  }
  return { decision: 'verified', label: 'Verify', done: 'Verified' };
}

function QueueTab() {
  const { data, loading, error, reload } = useServiceData(fetchQueue, 'Unable to load the verification queue.');
  const [notice, setNotice] = useState('');

  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;

  return (
    <>
      {notice ? (
        <div className="alert alert-info" role="status">
          {notice}
        </div>
      ) : null}
      {data.length === 0 ? (
        <div className="card">
          <EmptyState
            title="Nothing waiting for you"
            description="Progress and badges submitted by unit leaders in your area appear here. You never see your own submissions."
          />
        </div>
      ) : (
        <div className="queue">
          {data.map((item) => (
            <QueueCard
              key={`${item.kind}-${item.id}`}
              item={item}
              onDone={(message) => {
                setNotice(message);
                reload();
              }}
            />
          ))}
        </div>
      )}
    </>
  );
}

function QueueCard({ item, onDone }: { item: TrainingQueueItem; onDone: (message: string) => void }) {
  const [sendingBack, setSendingBack] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const accept = acceptAction(item);

  const decide = async (decision: string) => {
    setError('');
    if (decision === 'rework' && note.trim().length < 5) {
      return setError('Say what needs to be redone (at least 5 characters).');
    }
    setBusy(true);
    try {
      await trainingService.decide(item, decision, decision === 'rework' ? note.trim() : '');
      const what = `${item.kind === 'badge' ? `${item.itemName} badge` : item.itemName} for ${item.fullName}`;
      onDone(decision === 'rework' ? `Sent back to the unit leader: ${what}.` : `${accept.done}: ${what}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the decision.');
      setBusy(false);
    }
  };

  const onSendBack = (event: FormEvent) => {
    event.preventDefault();
    void decide('rework');
  };

  return (
    <div className="card queue-card">
      <div className="card-body">
        <div className="section-head">
          <div>
            <h2 className="queue-title">
              {item.kind === 'badge' ? `${item.itemName} badge` : item.itemName}
            </h2>
            <p className="muted small">
              {item.kind === 'requirement'
                ? `${item.levelName ?? ''} · ${item.category ? REQUIREMENT_CATEGORIES[item.category] : ''}`
                : 'Proficiency badge'}
            </p>
          </div>
          <StatusBadge label={item.step === 'verify' ? 'To verify' : 'To approve'} tone="warning" />
        </div>
        <dl className="profile-grid" style={{ marginTop: 8 }}>
          <div>
            <dt>Member</dt>
            <dd>
              <Link to={`/members/${item.memberId}`}>{item.fullName}</Link> · {item.memberCode}
            </dd>
          </div>
          <div>
            <dt>Unit</dt>
            <dd>{item.unitName || '—'}</dd>
          </div>
          <div>
            <dt>{item.kind === 'badge' ? 'Assessed on' : 'Completed on'}</dt>
            <dd>{date(item.doneOn) || '—'}</dd>
          </div>
          <div>
            <dt>{item.kind === 'badge' ? 'Examiner' : 'Assessor'}</dt>
            <dd>{item.assessorName || '—'}</dd>
          </div>
          {item.score !== null ? (
            <div>
              <dt>Score</dt>
              <dd>{item.score}</dd>
            </div>
          ) : null}
          <div>
            <dt>Submitted by</dt>
            <dd>{item.submittedByName || '—'}</dd>
          </div>
          {item.step === 'approve' ? (
            <div>
              <dt>Verified by</dt>
              <dd>{item.verifiedByName || '—'}</dd>
            </div>
          ) : null}
          {item.notes ? (
            <div className="span-all">
              <dt>{item.kind === 'badge' ? 'Evidence' : 'Notes'}</dt>
              <dd>{item.notes}</dd>
            </div>
          ) : null}
        </dl>
        <ErrorAlert message={error} />
        {sendingBack ? (
          <form className="correction-form" onSubmit={onSendBack} noValidate>
            <label className="sr-only" htmlFor={`note-${item.id}`}>
              What needs to be redone
            </label>
            <input
              id={`note-${item.id}`}
              className="input"
              placeholder="What needs to be redone, e.g. demonstrate the reef knot again"
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              autoFocus
            />
            <Button type="submit" loading={busy}>
              Send back
            </Button>
            <Button type="button" variant="outline" onClick={() => setSendingBack(false)}>
              Cancel
            </Button>
          </form>
        ) : (
          <div className="form-actions" style={{ paddingBottom: 0 }}>
            <Button loading={busy} onClick={() => void decide(accept.decision)}>
              {accept.label}
            </Button>{' '}
            <Button variant="outline" onClick={() => setSendingBack(true)}>
              Send back for rework
            </Button>
            {item.step === 'verify' && item.requiresApproval ? (
              <p className="muted small" style={{ marginTop: 8 }}>
                After verification this goes to a state official for approval.
              </p>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Syllabus
// ---------------------------------------------------------------------------

const fetchSyllabus = () => trainingService.getSyllabus();

const EMPTY_REQUIREMENT: RequirementInput = {
  category: 'scouting_knowledge',
  title: '',
  description: '',
  mandatory: true,
  requiresApproval: false,
  sequence: 1,
  active: true,
};

function SyllabusTab() {
  const { can } = useAuth();
  const canEdit = can('training.configure');
  const { data, loading, error, reload } = useServiceData(fetchSyllabus, 'Unable to load the syllabus.');
  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;

  return (
    <>
      <p className="muted" style={{ marginBottom: 16 }}>
        Each level’s requirements are stored as separate competencies. A member completes a level when every mandatory,
        in-use requirement is verified (and approved where marked).
      </p>
      {data.map((level) => (
        <LevelCard key={level.id} level={level} canEdit={canEdit} onChanged={reload} />
      ))}
    </>
  );
}

function LevelCard({ level, canEdit, onChanged }: { level: TrainingLevel; canEdit: boolean; onChanged: () => void }) {
  const [editingLevel, setEditingLevel] = useState(false);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const nextSequence = Math.max(0, ...level.requirements.map((r) => r.sequence)) + 1;
  const editingRequirement = level.requirements.find((r) => r.id === editing);

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-body">
        <div className="section-head">
          <div>
            <h2>
              {level.sequence}. {level.name}{' '}
              {!level.active ? <StatusBadge label="Not in use" tone="neutral" /> : null}
            </h2>
            <p className="muted small">
              {level.durationMonths ? `${level.durationMonths} months` : 'Duration not set'}
              {level.description ? ` · ${level.description}` : ''}
            </p>
          </div>
          {canEdit && !editingLevel ? (
            <Button variant="outline" onClick={() => setEditingLevel(true)}>
              Edit level
            </Button>
          ) : null}
        </div>
        {editingLevel ? (
          <LevelForm
            level={level}
            onCancel={() => setEditingLevel(false)}
            onSaved={() => {
              setEditingLevel(false);
              onChanged();
            }}
          />
        ) : null}
      </div>
      {level.requirements.length === 0 ? (
        <EmptyState
          title="No requirements yet"
          description={canEdit ? 'Add the requirements HSGA has set for this level.' : 'HSGA has not entered this level’s requirements yet.'}
        />
      ) : (
        <DataTable<TrainingRequirement>
          rows={level.requirements}
          columns={[
            { header: '#', cell: (r) => r.sequence, numeric: true },
            {
              header: 'Requirement',
              cell: (r) => (
                <div className="wrap">
                  <strong>{r.title}</strong>
                  {r.description ? <div className="muted small">{r.description}</div> : null}
                </div>
              ),
            },
            { header: 'Category', cell: (r) => REQUIREMENT_CATEGORIES[r.category] },
            { header: 'Rules', cell: (r) => <Rules mandatory={r.mandatory} approval={r.requiresApproval} active={r.active} /> },
            ...(canEdit
              ? [
                  {
                    header: '',
                    cell: (r: TrainingRequirement) => (
                      <Button variant="outline" disabled={editing === r.id} onClick={() => setEditing(r.id)}>
                        Edit
                      </Button>
                    ),
                  },
                ]
              : []),
          ]}
        />
      )}
      {canEdit ? (
        <div className="card-body">
          {editing ? (
            <>
              <h3>{editingRequirement ? `Edit: ${editingRequirement.title}` : 'New requirement'}</h3>
              <RequirementForm
                key={editing}
                levelId={level.id}
                requirement={editingRequirement ?? null}
                nextSequence={nextSequence}
                onCancel={() => setEditing(null)}
                onSaved={() => {
                  setEditing(null);
                  onChanged();
                }}
              />
            </>
          ) : (
            <Button variant="outline" onClick={() => setEditing('new')}>
              Add requirement
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** Compact summary of a requirement's or badge's settings. */
function Rules({ mandatory, approval, active }: { mandatory?: boolean; approval: boolean; active: boolean }) {
  const check = approval ? 'Verified, then state approval' : 'District verification only';
  const parts = mandatory === undefined ? [check] : [mandatory ? 'Mandatory' : 'Optional', check];
  return (
    <div className="wrap small">
      {parts.join(' · ')}
      {!active ? (
        <div>
          <StatusBadge label="Not in use" tone="neutral" />
        </div>
      ) : null}
    </div>
  );
}

function LevelForm({ level, onCancel, onSaved }: { level: TrainingLevel; onCancel: () => void; onSaved: () => void }) {
  const [input, setInput] = useState<LevelInput>({
    code: level.code,
    name: level.name,
    sequence: level.sequence,
    durationMonths: level.durationMonths,
    description: level.description,
    active: level.active,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      await trainingService.saveLevel(level.id, level.organisationId, input);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the level.');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate style={{ marginTop: 12 }}>
      <ErrorAlert message={error} />
      <div className="form-grid">
        <Field id={`lv-name-${level.id}`} label="Name" value={input.name} onChange={(v) => setInput({ ...input, name: v })} />
        <Field
          id={`lv-dur-${level.id}`}
          label="Duration (months)"
          type="number"
          value={input.durationMonths === null ? '' : String(input.durationMonths)}
          onChange={(v) => setInput({ ...input, durationMonths: v === '' ? null : Number(v) })}
        />
        <Field
          id={`lv-seq-${level.id}`}
          label="Order"
          type="number"
          value={String(input.sequence)}
          onChange={(v) => setInput({ ...input, sequence: Number(v) })}
        />
        <Field
          id={`lv-desc-${level.id}`}
          label="Description"
          value={input.description}
          onChange={(v) => setInput({ ...input, description: v })}
        />
      </div>
      <label className="checkbox">
        <input type="checkbox" checked={input.active} onChange={(e) => setInput({ ...input, active: e.target.checked })} /> In
        use
      </label>
      <div className="form-actions">
        <Button type="submit" loading={saving}>
          Save level
        </Button>{' '}
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function RequirementForm({
  levelId,
  requirement,
  nextSequence = 1,
  onCancel,
  onSaved,
}: {
  levelId: string;
  requirement: TrainingRequirement | null;
  nextSequence?: number;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [input, setInput] = useState<RequirementInput>(
    requirement
      ? {
          category: requirement.category,
          title: requirement.title,
          description: requirement.description,
          mandatory: requirement.mandatory,
          requiresApproval: requirement.requiresApproval,
          sequence: requirement.sequence,
          active: requirement.active,
        }
      : { ...EMPTY_REQUIREMENT, sequence: nextSequence },
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const key = requirement?.id ?? `new-${levelId}`;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (input.title.trim().length < 3) return setError('Enter a title (at least 3 characters).');
    setSaving(true);
    try {
      await trainingService.saveRequirement(requirement?.id ?? null, levelId, input);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the requirement.');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className="requirement-form">
      <ErrorAlert message={error} />
      <div className="form-grid form-grid-top">
        <Field id={`rq-title-${key}`} label="Title" value={input.title} onChange={(v) => setInput({ ...input, title: v })} />
        <div className="field">
          <label htmlFor={`rq-cat-${key}`}>Category</label>
          <select
            id={`rq-cat-${key}`}
            className="input"
            value={input.category}
            onChange={(e) => setInput({ ...input, category: e.target.value as RequirementCategory })}>
            {Object.entries(REQUIREMENT_CATEGORIES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <Field
          id={`rq-seq-${key}`}
          label="Order"
          type="number"
          value={String(input.sequence)}
          onChange={(v) => setInput({ ...input, sequence: Number(v) })}
        />
      </div>
      <div className="field">
        <label htmlFor={`rq-desc-${key}`}>Instructions for leaders (optional)</label>
        <textarea
          id={`rq-desc-${key}`}
          className="input"
          rows={2}
          maxLength={1000}
          value={input.description}
          onChange={(e) => setInput({ ...input, description: e.target.value })}
        />
      </div>
      <div className="checkbox-row">
        <label className="checkbox">
          <input
            type="checkbox"
            checked={input.mandatory}
            onChange={(e) => setInput({ ...input, mandatory: e.target.checked })}
          />{' '}
          Mandatory
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={input.requiresApproval}
            onChange={(e) => setInput({ ...input, requiresApproval: e.target.checked })}
          />{' '}
          Needs state approval after verification
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={input.active} onChange={(e) => setInput({ ...input, active: e.target.checked })} />{' '}
          In use
        </label>
      </div>
      <div className="form-actions">
        <Button type="submit" loading={saving}>
          {requirement ? 'Save requirement' : 'Add requirement'}
        </Button>{' '}
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  type = 'text',
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} className="input" type={type} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------

const fetchBadges = () => trainingService.getBadges();
const EMPTY_BADGE: BadgeInput = { code: '', name: '', description: '', requiresApproval: true, active: true };

function BadgesTab() {
  const { can, session } = useAuth();
  const canEdit = can('training.configure');
  const { data, loading, error, reload } = useServiceData(fetchBadges, 'Unable to load badges.');
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;
  const organisationId = data[0]?.organisationId ?? session?.user.organisationId ?? '';
  const editingBadge = data.find((b) => b.id === editing);

  return (
    <div className="card">
      {canEdit ? (
        <div className="card-body">
          {editing ? (
            <>
              <h3>{editingBadge ? `Edit: ${editingBadge.name}` : 'New badge'}</h3>
              <BadgeForm
                key={editing}
                organisationId={organisationId}
                badge={editingBadge ?? null}
                onCancel={() => setEditing(null)}
                onSaved={() => {
                  setEditing(null);
                  reload();
                }}
              />
            </>
          ) : (
            <Button variant="outline" onClick={() => setEditing('new')}>
              Add badge
            </Button>
          )}
        </div>
      ) : null}
      <DataTable<Badge>
        rows={data}
        columns={[
          {
            header: 'Badge',
            cell: (b) => (
              <div className="wrap">
                <strong>{b.name}</strong>
                {b.description ? <div className="muted small">{b.description}</div> : null}
              </div>
            ),
          },
          { header: 'Code', cell: (b) => b.code },
          { header: 'Rules', cell: (b) => <Rules approval={b.requiresApproval} active={b.active} /> },
          ...(canEdit
            ? [
                {
                  header: '',
                  cell: (b: Badge) => (
                    <Button
                      variant="outline"
                      disabled={editing === b.id}
                      onClick={() => {
                        setEditing(b.id);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}>
                      Edit
                    </Button>
                  ),
                },
              ]
            : []),
        ]}
      />
    </div>
  );
}

function BadgeForm({
  organisationId,
  badge,
  onCancel,
  onSaved,
}: {
  organisationId: string;
  badge: Badge | null;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [input, setInput] = useState<BadgeInput>(
    badge
      ? {
          code: badge.code,
          name: badge.name,
          description: badge.description,
          requiresApproval: badge.requiresApproval,
          active: badge.active,
        }
      : EMPTY_BADGE,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const key = badge?.id ?? 'new';

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (input.name.trim().length < 2 || !input.code.trim()) return setError('Enter the name and code.');
    setSaving(true);
    try {
      await trainingService.saveBadge(badge?.id ?? null, organisationId, input);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the badge.');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate className="requirement-form">
      <ErrorAlert message={error} />
      <div className="form-grid form-grid-top">
        <Field id={`bd-name-${key}`} label="Name" value={input.name} onChange={(v) => setInput({ ...input, name: v })} />
        <Field
          id={`bd-code-${key}`}
          label="Code"
          value={input.code}
          onChange={(v) => setInput({ ...input, code: v.toUpperCase().replace(/[^A-Z0-9_]/g, '_') })}
        />
        <Field
          id={`bd-desc-${key}`}
          label="Description (optional)"
          value={input.description}
          onChange={(v) => setInput({ ...input, description: v })}
        />
      </div>
      <div className="checkbox-row">
        <label className="checkbox">
          <input
            type="checkbox"
            checked={input.requiresApproval}
            onChange={(e) => setInput({ ...input, requiresApproval: e.target.checked })}
          />{' '}
          Needs state approval after verification
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={input.active} onChange={(e) => setInput({ ...input, active: e.target.checked })} />{' '}
          In use
        </label>
      </div>
      <div className="form-actions">
        <Button type="submit" loading={saving}>
          {badge ? 'Save badge' : 'Add badge'}
        </Button>{' '}
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// A member's training (member page)
// ---------------------------------------------------------------------------

export function MemberTrainingCard({ memberId }: { memberId: string }) {
  const fetchTraining = useCallback(() => trainingService.getMemberTraining(memberId), [memberId]);
  const { data, loading, error, reload } = useServiceData(fetchTraining, 'Unable to load training records.');
  const [openLevel, setOpenLevel] = useState<string | null>(null);

  if (loading && !data) return <div className="card" style={{ marginBottom: 16 }}><LoadingState /></div>;
  if (error || !data) {
    return (
      <div className="card" style={{ marginBottom: 16 }}>
        <ErrorState message={error ?? 'Unable to load.'} onRetry={reload} />
      </div>
    );
  }
  const progressOf = new Map(data.progress.map((p) => [p.requirementId, p]));
  const levels = data.levels.filter((l) => l.active);

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-body">
        <h2>Training</h2>
        <p className="muted small">Recorded by the unit leader in the mobile app; verified by the district.</p>
      </div>
      <ul className="level-list">
        {levels.map((level) => {
          const requirements = level.requirements.filter((r) => r.active);
          const mandatory = requirements.filter((r) => r.mandatory);
          const done = mandatory.filter((r) => isComplete(r, progressOf.get(r.id))).length;
          const complete = mandatory.length > 0 && done === mandatory.length;
          const open = openLevel === level.id;
          return (
            <li key={level.id}>
              <button
                type="button"
                className="level-row"
                aria-expanded={open}
                onClick={() => setOpenLevel(open ? null : level.id)}>
                <strong>{level.name}</strong>
                <span className="muted small">
                  {mandatory.length === 0 ? 'Requirements not set up' : `${done} of ${mandatory.length} mandatory complete`}
                </span>
                {complete ? <StatusBadge label="Complete" tone="success" /> : null}
                <span aria-hidden="true" className="level-chevron">{open ? '▾' : '▸'}</span>
              </button>
              {open ? (
                requirements.length === 0 ? (
                  <p className="muted small level-empty">No requirements yet.</p>
                ) : (
                  <DataTable<TrainingRequirement>
                    rows={requirements}
                    columns={[
                      {
                        header: 'Requirement',
                        cell: (r) => (
                          <div className="wrap">
                            {r.title}
                            {!r.mandatory ? <span className="muted small"> (optional)</span> : null}
                            {progressOf.get(r.id)?.decisionNote ? (
                              <div className="muted small">Note: {progressOf.get(r.id)?.decisionNote}</div>
                            ) : null}
                          </div>
                        ),
                      },
                      { header: 'Status', cell: (r) => <ProgressBadge requirement={r} progress={progressOf.get(r.id)} /> },
                      { header: 'Completed', cell: (r) => date(progressOf.get(r.id)?.completedOn ?? null) || '—' },
                      {
                        header: 'Verified by',
                        cell: (r) => progressOf.get(r.id)?.verifiedByName ?? '—',
                      },
                    ]}
                  />
                )
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className="card-body">
        <h3>Badges</h3>
        {data.badges.length === 0 ? (
          <p className="muted">No badge assessments yet.</p>
        ) : (
          <DataTable
            rows={data.badges}
            columns={[
              { header: 'Badge', cell: (b) => b.badgeName },
              {
                header: 'Status',
                cell: (b) => <StatusBadge label={BADGE_STATUS[b.status].label} tone={BADGE_STATUS[b.status].tone} />,
              },
              { header: 'Assessed', cell: (b) => `${date(b.assessedOn)} · ${b.examinerName}` },
              {
                header: 'Badge number',
                cell: (b) =>
                  b.badgeNumber ? (
                    <div>
                      {b.badgeNumber}
                      <div className="muted small">Issued {date(b.issuedOn)}</div>
                    </div>
                  ) : (
                    '—'
                  ),
              },
            ]}
          />
        )}
      </div>
    </div>
  );
}
