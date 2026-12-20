import { useCallback, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import emblem from '@/assets/hsga-emblem.png';
import { useAuth } from '@/auth/AuthContext';
import { DataTable, ErrorAlert } from '@/components/DataTable';
import { QrCode } from '@/components/QrCode';
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { isLevelComplete } from '@/lib/training';
import { certificateService, verificationUrl } from '@/services/certificateService';
import type { TemplateInput } from '@/services/certificateService';
import { trainingService } from '@/services/trainingService';
import type { Certificate, CertificateQueueItem, CertificateStatus, CertificateTemplate } from '@/services/types';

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

const STATUS: Record<CertificateStatus, { label: string; tone: 'success' | 'warning' | 'neutral' }> = {
  recommended: { label: 'Recommended', tone: 'warning' },
  verified: { label: 'Verified, awaiting approval', tone: 'warning' },
  issued: { label: 'Issued', tone: 'success' },
  rework: { label: 'Sent back', tone: 'warning' },
  revoked: { label: 'Revoked', tone: 'neutral' },
};

function CertificateStatusBadge({ status }: { status: CertificateStatus }) {
  return <StatusBadge label={STATUS[status].label} tone={STATUS[status].tone} />;
}

// ---------------------------------------------------------------------------
// Certificates page
// ---------------------------------------------------------------------------

type Tab = 'queue' | 'register' | 'templates';

export function CertificatesPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const decides = can('certificates.verify') || can('certificates.approve');
  const tabs: { id: Tab; label: string; show: boolean }[] = [
    { id: 'queue', label: 'Waiting for you', show: decides },
    { id: 'register', label: 'Register', show: true },
    { id: 'templates', label: 'Templates', show: can('certificates.configure') },
  ];
  const requested = params.get('tab') as Tab | null;
  const tab: Tab = tabs.find((t) => t.id === requested && t.show)?.id ?? (decides ? 'queue' : 'register');

  return (
    <>
      <PageHeader
        title="Certificates"
        description="A unit leader recommends a member once every mandatory requirement of a level is complete. The district verifies, the state approves where required, and the certificate is issued with a number and a QR code anyone can check."
      />
      <div className="tabs" role="tablist" aria-label="Certificate views">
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
      {tab === 'queue' ? <QueueTab /> : tab === 'register' ? <RegisterTab /> : <TemplatesTab />}
    </>
  );
}

// ---------------------------------------------------------------------------
// Queue
// ---------------------------------------------------------------------------

const fetchQueue = () => certificateService.getQueue();

function acceptAction(item: CertificateQueueItem) {
  if (item.step === 'approve') return { decision: 'issued', label: 'Approve and issue', done: 'Issued' };
  if (!item.requiresApproval) return { decision: 'issued', label: 'Verify and issue', done: 'Issued' };
  return { decision: 'verified', label: 'Verify', done: 'Verified' };
}

function QueueTab() {
  const { data, loading, error, reload } = useServiceData(fetchQueue, 'Unable to load the certificate queue.');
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
            description="Recommendations from unit leaders in your area appear here. You never see your own."
          />
        </div>
      ) : (
        <div className="queue">
          {data.map((item) => (
            <QueueCard
              key={item.id}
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

function QueueCard({ item, onDone }: { item: CertificateQueueItem; onDone: (message: string) => void }) {
  const [sendingBack, setSendingBack] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const accept = acceptAction(item);

  const decide = async (decision: string) => {
    setError('');
    if (decision === 'rework' && note.trim().length < 5) {
      return setError('Say what needs to be done (at least 5 characters).');
    }
    setBusy(true);
    try {
      await certificateService.decide(item.id, decision, decision === 'rework' ? note.trim() : '');
      const what = `${item.levelName} certificate for ${item.fullName}`;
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
            <h2 className="queue-title">{item.levelName} certificate</h2>
            <p className="muted small">
              Level completed {day(item.completionDate)} · recommended {day(item.recommendedAt)}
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
            <dt>Recommended by</dt>
            <dd>{item.recommendedByName || '—'}</dd>
          </div>
          {item.step === 'approve' ? (
            <div>
              <dt>Verified by</dt>
              <dd>{item.verifiedByName || '—'}</dd>
            </div>
          ) : null}
          {item.recommendationNote ? (
            <div className="span-all">
              <dt>Leader’s note</dt>
              <dd>{item.recommendationNote}</dd>
            </div>
          ) : null}
        </dl>
        <p className="muted small" style={{ marginTop: 8 }}>
          The member’s record shows each requirement and who verified it.{' '}
          <Link to={`/members/${item.memberId}`}>Open the record</Link>
        </p>
        <ErrorAlert message={error} />
        {sendingBack ? (
          <form className="correction-form" onSubmit={onSendBack} noValidate>
            <label className="sr-only" htmlFor={`cnote-${item.id}`}>
              What needs to be done
            </label>
            <input
              id={`cnote-${item.id}`}
              className="input"
              placeholder="What needs to be done before it can be issued"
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
              Send back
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
// Register
// ---------------------------------------------------------------------------

const fetchCertificates = () => certificateService.list();

function RegisterTab() {
  const { data, loading, error, reload } = useServiceData(fetchCertificates, 'Unable to load certificates.');
  const [status, setStatus] = useState<CertificateStatus | 'all'>('all');
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter(
      (c) =>
        (status === 'all' || c.status === status) &&
        (!q ||
          c.memberName.toLowerCase().includes(q) ||
          c.memberCode.toLowerCase().includes(q) ||
          (c.certificateNumber ?? '').toLowerCase().includes(q)),
    );
  }, [data, status, query]);

  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;

  return (
    <div className="card">
      <div className="card-body toolbar toolbar-wrap">
        <div className="field field-inline">
          <label htmlFor="cert-search">Search</label>
          <input
            id="cert-search"
            className="input"
            placeholder="Name, member ID or certificate number"
            style={{ minWidth: 280 }}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="field field-inline">
          <label htmlFor="cert-status">Status</label>
          <select
            id="cert-status"
            className="input"
            value={status}
            onChange={(e) => setStatus(e.target.value as CertificateStatus | 'all')}>
            <option value="all">All</option>
            {Object.entries(STATUS).map(([value, s]) => (
              <option key={value} value={value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      {rows.length === 0 ? (
        <EmptyState
          title={data.length === 0 ? 'No certificates yet' : 'No matches'}
          description={
            data.length === 0
              ? 'Leaders recommend members from the mobile app or the member record once a level is complete.'
              : 'Try a different search or status.'
          }
        />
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
            { header: 'Status', cell: (c) => <CertificateStatusBadge status={c.status} /> },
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
// Templates
// ---------------------------------------------------------------------------

const fetchTemplates = () => certificateService.getTemplates();
const PLACEHOLDERS = [
  '{member_name}',
  '{member_code}',
  '{level_name}',
  '{unit_name}',
  '{school_name}',
  '{district_name}',
  '{completion_date}',
  '{issued_on}',
];

function TemplatesTab() {
  const { data, loading, error, reload } = useServiceData(fetchTemplates, 'Unable to load certificate templates.');
  const [editing, setEditing] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;

  return (
    <>
      <p className="muted" style={{ marginBottom: 16 }}>
        One template per syllabus level. Changes apply to certificates issued afterwards; issued certificates keep their
        wording. Placeholders: {PLACEHOLDERS.join(' ')}
      </p>
      {notice ? (
        <div className="alert alert-info" role="status">
          {notice}
        </div>
      ) : null}
      {data.map((t) => (
        <div key={t.id} className="card" style={{ marginBottom: 16 }}>
          <div className="card-body">
            <div className="section-head">
              <div>
                <h2>{t.levelName}</h2>
                <p className="muted small">
                  {t.requiresApproval ? 'District verifies, then state approves' : 'Issued when the district verifies'}
                  {t.active ? '' : ' · not in use'}
                </p>
              </div>
              {editing !== t.id ? (
                <Button
                  variant="outline"
                  onClick={() => {
                    setNotice('');
                    setEditing(t.id);
                  }}>
                  Edit
                </Button>
              ) : null}
            </div>
            {editing === t.id ? (
              <TemplateForm
                template={t}
                onCancel={() => setEditing(null)}
                onSaved={() => {
                  setEditing(null);
                  setNotice(`Saved the ${t.levelName} template.`);
                  reload();
                }}
              />
            ) : (
              <div className="template-preview">
                <strong>{t.title}</strong>
                <p>{t.body}</p>
                <p className="muted small">
                  Signed: {t.signatoryName || 'not set'}
                  {t.signatoryDesignation ? `, ${t.signatoryDesignation}` : ''}
                </p>
              </div>
            )}
          </div>
        </div>
      ))}
    </>
  );
}

function TemplateForm({
  template,
  onCancel,
  onSaved,
}: {
  template: CertificateTemplate;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [input, setInput] = useState<TemplateInput>({
    title: template.title,
    body: template.body,
    signatoryName: template.signatoryName,
    signatoryDesignation: template.signatoryDesignation,
    requiresApproval: template.requiresApproval,
    active: template.active,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!input.body.includes('{member_name}')) return setError('The wording must include {member_name}.');
    setSaving(true);
    try {
      await certificateService.saveTemplate(template.id, input);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the template.');
      setSaving(false);
    }
  };

  const id = (name: string) => `tpl-${name}-${template.id}`;
  return (
    <form onSubmit={save} noValidate style={{ marginTop: 12 }}>
      <ErrorAlert message={error} />
      <div className="field">
        <label htmlFor={id('title')}>Title</label>
        <input
          id={id('title')}
          className="input"
          maxLength={120}
          value={input.title}
          onChange={(e) => setInput({ ...input, title: e.target.value })}
        />
      </div>
      <div className="field">
        <label htmlFor={id('body')}>Wording</label>
        <textarea
          id={id('body')}
          className="input"
          rows={3}
          maxLength={1000}
          value={input.body}
          onChange={(e) => setInput({ ...input, body: e.target.value })}
        />
      </div>
      <div className="form-grid form-grid-top">
        <div className="field">
          <label htmlFor={id('sig')}>Signatory name</label>
          <input
            id={id('sig')}
            className="input"
            maxLength={100}
            value={input.signatoryName}
            onChange={(e) => setInput({ ...input, signatoryName: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor={id('des')}>Signatory designation</label>
          <input
            id={id('des')}
            className="input"
            maxLength={100}
            value={input.signatoryDesignation}
            onChange={(e) => setInput({ ...input, signatoryDesignation: e.target.value })}
          />
        </div>
      </div>
      <div className="checkbox-row">
        <label className="checkbox">
          <input
            type="checkbox"
            checked={input.requiresApproval}
            onChange={(e) => setInput({ ...input, requiresApproval: e.target.checked })}
          />{' '}
          Needs state approval after district verification
        </label>
        <label className="checkbox">
          <input type="checkbox" checked={input.active} onChange={(e) => setInput({ ...input, active: e.target.checked })} />{' '}
          In use
        </label>
      </div>
      <div className="form-actions">
        <Button type="submit" loading={saving}>
          Save template
        </Button>{' '}
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// One certificate
// ---------------------------------------------------------------------------

export function CertificatePage() {
  const { certificateId = '' } = useParams();
  const { can } = useAuth();
  const navigate = useNavigate();
  const fetch = useCallback(() => certificateService.get(certificateId), [certificateId]);
  const { data, loading, error, reload } = useServiceData(fetch, 'Unable to load the certificate.');
  const [action, setAction] = useState<'revoke' | 'reissue' | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  if (loading && !data) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <ErrorState message="Certificate not found." onRetry={reload} />;
  const c = data;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    if (reason.trim().length < 5) return setFormError('Give the reason (at least 5 characters).');
    setBusy(true);
    try {
      if (action === 'revoke') {
        await certificateService.revoke(c.id, reason.trim());
        setNotice('Certificate revoked. Its QR code now shows it as revoked.');
        setAction(null);
        setReason('');
        reload();
      } else {
        const newId = await certificateService.reissue(c.id, reason.trim());
        navigate(`/certificates/${newId}`);
        setAction(null);
        setReason('');
        setNotice('Reissued with a new number. The original is kept as revoked.');
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title={`${c.levelName} certificate`}
        description={`${c.memberName} · ${c.memberCode} · ${c.unitName}`}
        actions={
          <>
            {can('audit.read') ? (
              <Link className="btn btn-outline" to={`/audit?record=${c.id}`}>
                Audit history
              </Link>
            ) : null}{' '}
            <Link className="btn btn-outline" to="/certificates?tab=register">
              Back to register
            </Link>
          </>
        }
      />
      {notice ? (
        <div className="alert alert-info" role="status">
          {notice}
        </div>
      ) : null}
      {c.replacedById ? (
        <div className="alert alert-info" role="status">
          This certificate was replaced. <Link to={`/certificates/${c.replacedById}`}>Open the new certificate</Link>
        </div>
      ) : null}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body school-status">
          <div>
            <div className="stat-label">Status</div>
            <CertificateStatusBadge status={c.status} />
          </div>
          <div>
            <div className="stat-label">Certificate number</div>
            <strong>{c.certificateNumber ?? 'Given when issued'}</strong>
          </div>
          <div>
            <div className="stat-label">Level completed</div>
            {day(c.completionDate)}
          </div>
          {c.issuedOn ? (
            <div>
              <div className="stat-label">Issued</div>
              {day(c.issuedOn)}
            </div>
          ) : null}
          {c.status === 'issued' || c.status === 'revoked' ? (
            <Link className="btn btn-primary" to={`/certificates/${c.id}/print`} style={{ marginLeft: 'auto' }}>
              {c.status === 'issued' ? 'Print / save as PDF' : 'View'}
            </Link>
          ) : null}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body">
          <h2>History</h2>
          <ol className="timeline">
            {c.replacesId ? (
              <li>
                Reissue of an earlier certificate. <Link to={`/certificates/${c.replacesId}`}>Open the original</Link>
              </li>
            ) : null}
            <li>
              Recommended by {c.recommendedByName ?? 'unknown'} on {day(c.recommendedAt)}
              {c.recommendationNote ? <span className="muted"> · “{c.recommendationNote}”</span> : null}
            </li>
            {c.verifiedAt ? (
              <li>
                Verified by {c.verifiedByName} on {day(c.verifiedAt)}
              </li>
            ) : null}
            {c.status === 'rework' && c.decisionNote ? <li>Sent back: “{c.decisionNote}”</li> : null}
            {c.approvedAt ? (
              <li>
                Approved and issued by {c.approvedByName} on {day(c.approvedAt)}
              </li>
            ) : null}
            {c.revokedAt ? (
              <li>
                Revoked by {c.revokedByName} on {day(c.revokedAt)}: “{c.revocationReason}”
              </li>
            ) : null}
          </ol>
          <p className="muted small">
            <Link to={`/members/${c.memberId}`}>Open the member record</Link> for the verified requirements.
          </p>
        </div>
      </div>

      {c.status === 'issued' && can('certificates.approve') ? (
        <div className="card">
          <div className="card-body">
            <h2>Correct or withdraw</h2>
            <p className="muted small">
              Reissue to correct details (for example a misspelt name, after fixing the member record): the original is
              revoked and a new certificate with a new number is issued. Revoke to withdraw it. Both are kept in the audit
              history.
            </p>
            {action ? (
              <form onSubmit={submit} noValidate className="correction-form" style={{ marginTop: 12 }}>
                <label className="sr-only" htmlFor="cert-reason">
                  Reason
                </label>
                <input
                  id="cert-reason"
                  className="input"
                  placeholder={action === 'revoke' ? 'Why it is being revoked' : 'What was corrected'}
                  maxLength={480}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  autoFocus
                />
                <Button type="submit" loading={busy}>
                  {action === 'revoke' ? 'Revoke' : 'Reissue'}
                </Button>
                <Button type="button" variant="outline" onClick={() => setAction(null)}>
                  Cancel
                </Button>
              </form>
            ) : (
              <div className="form-actions" style={{ paddingBottom: 0 }}>
                <Button variant="outline" onClick={() => setAction('reissue')}>
                  Reissue
                </Button>{' '}
                <Button variant="outline" onClick={() => setAction('revoke')}>
                  Revoke
                </Button>
              </div>
            )}
            <ErrorAlert message={formError} />
          </div>
        </div>
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------
// Printable certificate (A4 landscape)
// ---------------------------------------------------------------------------

export function CertificatePrintPage() {
  const { certificateId = '' } = useParams();
  const fetch = useCallback(() => certificateService.get(certificateId), [certificateId]);
  const { data, loading, error, reload } = useServiceData(fetch, 'Unable to load the certificate.');

  if (loading && !data) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data?.snapshot || !data.verificationToken) return <ErrorState message="This certificate has not been issued." onRetry={reload} />;
  const s = data.snapshot;
  const url = verificationUrl(data.verificationToken);

  return (
    <div className="print-shell">
      <div className="print-toolbar no-print">
        <Link className="btn btn-outline" to={`/certificates/${data.id}`}>
          Back
        </Link>
        {data.status === 'issued' ? (
          <Button onClick={() => window.print()}>Print / save as PDF</Button>
        ) : (
          <strong>Revoked: not valid for printing.</strong>
        )}
        <span className="muted small">Choose A4, landscape, no margins, and turn off headers and footers.</span>
      </div>
      <article className="cert-sheet" aria-label={`${s.title} for ${s.member_name}`}>
        {data.status === 'revoked' ? (
          <div className="cert-void" aria-hidden="true">
            REVOKED
          </div>
        ) : null}
        <div className="cert-inner">
          <header className="cert-head">
            <img src={emblem} alt="" />
            <div>
              <div className="cert-org">Hindustan Scouts &amp; Guides Association</div>
              <div className="cert-branch">Telangana State Branch</div>
            </div>
          </header>
          <h1 className="cert-title">{s.title}</h1>
          <p className="cert-name">{s.member_name}</p>
          <p className="cert-body">{s.body}</p>
          <footer className="cert-foot">
            <div className="cert-meta">
              <div>
                Certificate No. <strong>{s.certificate_number}</strong>
              </div>
              <div>Member ID {s.member_code}</div>
              <div>Issued on {s.issued_on}</div>
            </div>
            <div className="cert-sign">
              <div className="cert-sign-line" />
              <div>{s.signatory_name || 'Authorised signatory'}</div>
              {s.signatory_designation ? <div className="cert-small">{s.signatory_designation}</div> : null}
            </div>
            <div className="cert-qr">
              <QrCode value={url} size={104} label={`QR code to verify certificate ${s.certificate_number}`} />
              <div className="cert-small">Scan to verify</div>
            </div>
          </footer>
        </div>
      </article>
    </div>
  );
}

// ---------------------------------------------------------------------------
// A member's certificates (member record)
// ---------------------------------------------------------------------------

export function MemberCertificatesCard({ memberId, memberActive }: { memberId: string; memberActive: boolean }) {
  const { can } = useAuth();
  const canRecommend = can('certificates.recommend') && memberActive;
  const fetch = useCallback(
    () => Promise.all([certificateService.list(memberId), trainingService.getMemberTraining(memberId)]),
    [memberId],
  );
  const { data, loading, error, reload } = useServiceData(fetch, 'Unable to load certificates.');
  const [recommending, setRecommending] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  if (loading && !data) return <div className="card" style={{ marginBottom: 16 }}><LoadingState /></div>;
  if (error || !data) {
    return (
      <div className="card" style={{ marginBottom: 16 }}>
        <ErrorState message={error ?? 'Unable to load.'} onRetry={reload} />
      </div>
    );
  }
  const [certificates, training] = data;
  const progressOf = new Map(training.progress.map((p) => [p.requirementId, p]));
  const live = new Map(certificates.filter((c) => c.status !== 'revoked').map((c) => [c.levelId, c]));
  const completeLevels = training.levels.filter((l) => l.active && isLevelComplete(l, progressOf));
  const revoked = certificates.filter((c) => c.status === 'revoked');

  const recommend = async (event: FormEvent, levelId: string, levelName: string) => {
    event.preventDefault();
    setFormError('');
    setBusy(true);
    try {
      await certificateService.recommend(memberId, levelId, note.trim());
      setRecommending(null);
      setNote('');
      setNotice(`Recommended for the ${levelName} certificate. It goes to the district to verify.`);
      reload();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save the recommendation.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-body">
        <h2>Certificates</h2>
        {notice ? (
          <div className="alert alert-info" role="status">
            {notice}
          </div>
        ) : null}
        {completeLevels.length === 0 && certificates.length === 0 ? (
          <p className="muted">No level completed yet. A certificate can be recommended once every mandatory requirement of a level is verified.</p>
        ) : (
          <ul className="cert-levels">
            {completeLevels.map((level) => {
              const c = live.get(level.id);
              return (
                <li key={level.id}>
                  <div className="cert-level-row">
                    <strong>{level.name}</strong>
                    {c ? (
                      <>
                        <CertificateStatusBadge status={c.status} />
                        <Link to={`/certificates/${c.id}`}>{c.certificateNumber ?? 'Open'}</Link>
                        {c.status === 'rework' && c.decisionNote ? (
                          <span className="muted small">Sent back: {c.decisionNote}</span>
                        ) : null}
                      </>
                    ) : (
                      <span className="muted small">Level complete</span>
                    )}
                    {canRecommend && (!c || c.status === 'rework') && recommending !== level.id ? (
                      <Button
                        variant="outline"
                        onClick={() => {
                          setNotice('');
                          setFormError('');
                          setRecommending(level.id);
                        }}>
                        {c ? 'Recommend again' : 'Recommend for certificate'}
                      </Button>
                    ) : null}
                  </div>
                  {recommending === level.id ? (
                    <form
                      className="correction-form"
                      onSubmit={(e) => void recommend(e, level.id, level.name)}
                      noValidate>
                      <label className="sr-only" htmlFor={`rec-${level.id}`}>
                        Note for the district (optional)
                      </label>
                      <input
                        id={`rec-${level.id}`}
                        className="input"
                        placeholder="Note for the district (optional)"
                        maxLength={500}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        autoFocus
                      />
                      <Button type="submit" loading={busy}>
                        Recommend
                      </Button>
                      <Button type="button" variant="outline" onClick={() => setRecommending(null)}>
                        Cancel
                      </Button>
                    </form>
                  ) : null}
                </li>
              );
            })}
            {revoked.map((c) => (
              <li key={c.id}>
                <div className="cert-level-row">
                  <strong>{c.levelName}</strong>
                  <CertificateStatusBadge status="revoked" />
                  <Link to={`/certificates/${c.id}`}>{c.certificateNumber}</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
        <ErrorAlert message={formError} />
      </div>
    </div>
  );
}
