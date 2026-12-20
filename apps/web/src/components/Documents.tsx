import { type FormEvent, useCallback, useId, useState } from 'react';
import { Link } from 'react-router';

import { DataTable, ErrorAlert } from '@/components/DataTable';
import { Button, ErrorState, LoadingState, StatusBadge } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import {
  ALLOWED_TYPES,
  type DocumentDetails,
  type DocumentItem,
  type DocumentOwnerType,
  type DocumentType,
  documentService,
  MAX_BYTES,
} from '@/services/documentService';

// ---------------------------------------------------------------------------
// Display helpers
// ---------------------------------------------------------------------------

const todayIst = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

const day = (value: string | null) =>
  value
    ? new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

const size = (bytes: number | null) =>
  bytes === null
    ? ''
    : bytes < 1024 * 1024
      ? `${Math.max(1, Math.round(bytes / 1024))} KB`
      : `${(bytes / 1048576).toFixed(1)} MB`;

/** Days from today (IST) to the date; negative once past. */
function daysUntil(date: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${todayIst()}T00:00:00Z`)) / 86_400_000);
}

export function ExpiryBadge({ date }: { date: string | null }) {
  if (!date) return <span className="muted small">No expiry</span>;
  const left = daysUntil(date);
  if (left < 0) return <StatusBadge label={`Expired ${day(date)}`} tone="danger" />;
  if (left <= 30) return <StatusBadge label={`Expires ${day(date)}`} tone="warning" />;
  return <span className="small">Valid to {day(date)}</span>;
}

const OWNER_LINK: Record<DocumentOwnerType, (id: string) => string | null> = {
  school: (id) => `/schools/${id}`,
  member: (id) => `/members/${id}`,
  leader: () => null,
  event: (id) => `/events/${id}`,
};

// ---------------------------------------------------------------------------
// Add / replace / edit form
// ---------------------------------------------------------------------------

type FormMode =
  | { kind: 'add'; ownerType: DocumentOwnerType; ownerId: string }
  | { kind: 'replace'; document: DocumentItem }
  | { kind: 'edit'; document: DocumentItem };

export function DocumentForm({
  mode,
  types,
  onDone,
  onCancel,
}: {
  mode: FormMode;
  types: DocumentType[];
  onDone: (message: string) => void;
  onCancel: () => void;
}) {
  const id = useId();
  const existing = mode.kind === 'add' ? null : mode.document;
  const choices = mode.kind === 'add' ? types.filter((t) => t.appliesTo === mode.ownerType) : [];
  // Camp and event documents have no expiry date; the database refuses one.
  const forEvent = (mode.kind === 'add' ? mode.ownerType : mode.document.ownerType) === 'event';
  const [typeCode, setTypeCode] = useState(existing?.typeCode ?? choices[0]?.code ?? '');
  const type = types.find((t) => t.code === typeCode);
  const [details, setDetails] = useState<DocumentDetails>({
    title: existing?.title ?? '',
    issueDate: mode.kind === 'edit' ? (existing?.issueDate ?? '') : '',
    expiryDate: mode.kind === 'edit' ? (existing?.expiryDate ?? '') : '',
    sensitive: existing?.sensitive ?? false,
  });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (patch: Partial<DocumentDetails>) => setDetails((d) => ({ ...d, ...patch }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (mode.kind !== 'edit') {
      if (!file) return setError('Choose a file.');
      if (!ALLOWED_TYPES.includes(file.type)) return setError('Upload a PDF, JPEG, PNG or WebP file.');
      if (file.size > MAX_BYTES) return setError('Files can be up to 10 MB.');
    }
    if (type?.expiryRequired && !details.expiryDate) return setError('Enter the expiry date for this document.');
    setBusy(true);
    try {
      if (mode.kind === 'edit') {
        await documentService.updateDetails(mode.document.id, details);
        onDone('Details saved.');
      } else if (mode.kind === 'replace') {
        await documentService.upload({ ...details, documentId: mode.document.id, file: file! });
        onDone('New version uploaded. The earlier file is kept in its history.');
      } else {
        await documentService.upload({
          ...details,
          ownerType: mode.ownerType,
          ownerId: mode.ownerId,
          typeCode,
          file: file!,
        });
        onDone('Document uploaded.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the document.');
    } finally {
      setBusy(false);
    }
  };

  const heading =
    mode.kind === 'add'
      ? 'Add a document'
      : mode.kind === 'replace'
        ? `Upload a new version: ${existing?.typeName}`
        : `Edit details: ${existing?.typeName}`;

  return (
    <form className="card-body document-form" onSubmit={(e) => void submit(e)} noValidate>
      <h3>{heading}</h3>
      <div className="form-grid form-grid-top">
        {mode.kind === 'add' ? (
          <div className="field">
            <label htmlFor={`${id}-type`}>Type</label>
            <select id={`${id}-type`} className="input" value={typeCode} onChange={(e) => setTypeCode(e.target.value)}>
              {choices.map((t) => (
                <option key={t.code} value={t.code}>
                  {t.name}
                  {t.sensitive ? ' (restricted)' : ''}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="field">
          <label htmlFor={`${id}-title`}>
            Title {mode.kind === 'edit' ? '' : <span className="muted">(optional)</span>}
          </label>
          <input
            id={`${id}-title`}
            className="input"
            maxLength={120}
            placeholder={type?.name}
            value={details.title}
            onChange={(e) => set({ title: e.target.value })}
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-issued`}>{forEvent ? 'Date' : 'Issued on'}</label>
          <input
            id={`${id}-issued`}
            className="input"
            type="date"
            max={todayIst()}
            value={details.issueDate}
            onChange={(e) => set({ issueDate: e.target.value })}
          />
        </div>
        {forEvent ? null : (
          <div className="field">
            <label htmlFor={`${id}-expires`}>
              Expires on {type?.expiryRequired ? null : <span className="muted">(if any)</span>}
            </label>
            <input
              id={`${id}-expires`}
              className="input"
              type="date"
              min={details.issueDate || undefined}
              value={details.expiryDate}
              onChange={(e) => set({ expiryDate: e.target.value })}
            />
          </div>
        )}
        {mode.kind !== 'edit' ? (
          <div className="field">
            <label htmlFor={`${id}-file`}>File</label>
            <input
              id={`${id}-file`}
              className="input"
              type="file"
              accept={ALLOWED_TYPES.join(',')}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <span className="muted small">PDF, JPEG, PNG or WebP, up to 10 MB.</span>
          </div>
        ) : null}
      </div>
      {type?.sensitive ? (
        <p className="muted small">
          This type is always restricted: only district officials, school coordinators and the Super Admin can open it.
        </p>
      ) : (
        <label className="checkbox">
          <input type="checkbox" checked={details.sensitive} onChange={(e) => set({ sensitive: e.target.checked })} />
          <span>Restricted: only district officials, school coordinators and the Super Admin can open it.</span>
        </label>
      )}
      <p className="muted small">Do not upload Aadhaar cards or other identity numbers.</p>
      <ErrorAlert message={error} />
      <div className="form-actions">
        <Button type="submit" loading={busy}>
          {mode.kind === 'edit' ? 'Save details' : 'Upload'}
        </Button>{' '}
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Table with actions
// ---------------------------------------------------------------------------

function VersionHistory({ documentId }: { documentId: string }) {
  const fetch = useCallback(() => documentService.versions(documentId), [documentId]);
  const { data, loading, error, reload } = useServiceData(fetch, 'Unable to load the versions.');
  const [downloadError, setDownloadError] = useState('');
  if (loading && !data) return <LoadingState />;
  if (error || !data) return <ErrorState message={error ?? 'Unable to load.'} onRetry={reload} />;
  return (
    <div className="document-history">
      <ErrorAlert message={downloadError} />
      <table className="audit-details">
        <thead>
          <tr>
            <th scope="col">Version</th>
            <th scope="col">File</th>
            <th scope="col">Dates</th>
            <th scope="col">Uploaded</th>
            <th scope="col" />
          </tr>
        </thead>
        <tbody>
          {data.map((v) => (
            <tr key={v.id}>
              <th scope="row">
                {v.versionNo}
                {v.isCurrent ? ' (current)' : ''}
              </th>
              <td>
                {v.fileName} <span className="muted small">{size(v.sizeBytes)}</span>
              </td>
              <td className="small">
                {[v.issueDate ? `Issued ${day(v.issueDate)}` : '', v.expiryDate ? `expires ${day(v.expiryDate)}` : '']
                  .filter(Boolean)
                  .join(', ') || '—'}
              </td>
              <td className="small">
                {v.uploadedByName},{' '}
                {new Date(v.uploadedAt).toLocaleString('en-IN', {
                  timeZone: 'Asia/Kolkata',
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </td>
              <td>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => {
                    setDownloadError('');
                    void documentService
                      .download(documentId, v.id)
                      .catch((err: Error) => setDownloadError(err.message));
                  }}>
                  Download
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DocumentsTable({
  rows,
  types,
  showOwner,
  onChanged,
}: {
  rows: DocumentItem[];
  types: DocumentType[];
  showOwner: boolean;
  onChanged: (message: string) => void;
}) {
  const [open, setOpen] = useState<{ id: string; panel: 'history' | 'replace' | 'edit' | 'archive' } | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const toggle = (id: string, panel: 'history' | 'replace' | 'edit' | 'archive') => {
    setError('');
    setReason('');
    setOpen((o) => (o?.id === id && o.panel === panel ? null : { id, panel }));
  };
  const download = (d: DocumentItem) => {
    setError('');
    void documentService.download(d.id).catch((err: Error) => setError(err.message));
  };
  const archive = async (event: FormEvent, d: DocumentItem) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await documentService.archive(d.id, reason);
      setOpen(null);
      onChanged('Document archived. It stays in the archived list with all its versions.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not archive the document.');
    } finally {
      setBusy(false);
    }
  };

  const panel = (d: DocumentItem) => {
    if (open?.id !== d.id) return null;
    if (open.panel === 'history') return <VersionHistory documentId={d.id} />;
    if (open.panel === 'archive') {
      return (
        <form className="toolbar toolbar-wrap" onSubmit={(e) => void archive(e, d)} noValidate>
          <div className="field field-inline" style={{ flex: 1 }}>
            <label htmlFor={`archive-${d.id}`}>Reason for archiving</label>
            <input
              id={`archive-${d.id}`}
              className="input"
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <Button type="submit" loading={busy}>
            Archive
          </Button>
          <Button type="button" variant="outline" onClick={() => setOpen(null)} disabled={busy}>
            Cancel
          </Button>
        </form>
      );
    }
    return (
      <DocumentForm
        mode={{ kind: open.panel, document: d }}
        types={types}
        onCancel={() => setOpen(null)}
        onDone={(message) => {
          setOpen(null);
          onChanged(message);
        }}
      />
    );
  };

  return (
    <>
      {error ? (
        <div className="card-body" style={{ paddingTop: 0 }}>
          <ErrorAlert message={error} />
        </div>
      ) : null}
      <DataTable<DocumentItem>
        rows={rows}
        expanded={panel}
        columns={[
          ...(showOwner
            ? [
                {
                  header: 'Record',
                  cell: (d: DocumentItem) => {
                    const href = OWNER_LINK[d.ownerType](d.ownerId);
                    return (
                      <div className="document-cell">
                        {href ? <Link to={href}>{d.ownerName}</Link> : d.ownerName}
                        <div className="muted small">
                          {d.ownerType === 'leader' ? `Leader · ${d.ownerDetail ?? ''}` : d.ownerDetail}
                        </div>
                      </div>
                    );
                  },
                },
              ]
            : []),
          {
            header: 'Document',
            cell: (d) => (
              <div className="document-cell">
                {d.canOpen ? (d.title ?? d.typeName) : 'Restricted document'}
                {d.sensitive ? <StatusBadge label="Restricted" tone="neutral" /> : null}
                <div className="muted small">
                  {[
                    d.canOpen && d.title !== d.typeName ? d.typeName : '',
                    d.issueDate ? `issued ${day(d.issueDate)}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
                <div className="muted small">
                  {d.canOpen ? `${d.fileName} · ` : ''}v{d.versionNo} · {size(d.sizeBytes)} · {d.uploadedByName}
                </div>
              </div>
            ),
          },
          {
            // Camp and event documents have no expiry date.
            header: rows.every((r) => r.ownerType === 'event') ? '' : 'Expiry',
            cell: (d) =>
              d.status === 'archived' ? (
                <span className="muted small">Archived: {d.archiveReason}</span>
              ) : d.ownerType === 'event' ? null : (
                <ExpiryBadge date={d.expiryDate} />
              ),
          },
          {
            header: '',
            cell: (d) => (
              <div className="document-actions">
                {d.canOpen ? (
                  <button type="button" className="link-button" onClick={() => download(d)}>
                    Download
                  </button>
                ) : null}
                {d.canOpen ? (
                  <button type="button" className="link-button" onClick={() => toggle(d.id, 'history')}>
                    History
                  </button>
                ) : null}
                {d.canManage && d.status === 'active' && (d.canOpen || !d.sensitive) ? (
                  <>
                    <button type="button" className="link-button" onClick={() => toggle(d.id, 'replace')}>
                      New version
                    </button>
                    {d.canOpen ? (
                      <button type="button" className="link-button" onClick={() => toggle(d.id, 'edit')}>
                        Edit
                      </button>
                    ) : null}
                  </>
                ) : null}
                {d.canManage && d.status === 'active' ? (
                  <button type="button" className="link-button" onClick={() => toggle(d.id, 'archive')}>
                    Archive
                  </button>
                ) : null}
              </div>
            ),
          },
        ]}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Card on a school, member (or leader) page
// ---------------------------------------------------------------------------

const fetchTypes = () => documentService.types();

export function DocumentsCard({
  ownerType,
  ownerId,
  canManage,
  title = 'Documents',
}: {
  ownerType: DocumentOwnerType;
  ownerId: string;
  canManage: boolean;
  title?: string;
}) {
  const [view, setView] = useState<'active' | 'archived'>('active');
  const fetch = useCallback(
    () => Promise.all([documentService.list(view, ownerType, ownerId), fetchTypes()]),
    [view, ownerType, ownerId],
  );
  const { data, loading, error, reload } = useServiceData(fetch, 'Unable to load documents.');
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState('');

  const done = (message: string) => {
    setAdding(false);
    setNotice(message);
    reload();
  };

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-body section-head">
        <h2>{title}</h2>
        <div>
          <select
            aria-label="Which documents"
            className="input input-inline"
            value={view}
            onChange={(e) => setView(e.target.value as 'active' | 'archived')}>
            <option value="active">Current</option>
            <option value="archived">Archived</option>
          </select>{' '}
          {canManage && view === 'active' && !adding ? (
            <Button variant="outline" onClick={() => setAdding(true)}>
              Add document
            </Button>
          ) : null}
        </div>
      </div>
      {notice ? (
        <div className="card-body" style={{ paddingTop: 0 }}>
          <div className="alert alert-info" role="status">
            {notice}
          </div>
        </div>
      ) : null}
      {adding && data ? (
        <DocumentForm
          mode={{ kind: 'add', ownerType, ownerId }}
          types={data[1]}
          onDone={done}
          onCancel={() => setAdding(false)}
        />
      ) : null}
      {loading && !data ? (
        <LoadingState />
      ) : error || !data ? (
        <ErrorState message={error ?? 'Unable to load.'} onRetry={reload} />
      ) : data[0].length === 0 ? (
        <p className="card-body muted" style={{ paddingTop: 0 }}>
          {view === 'active' ? 'No documents yet.' : 'No archived documents.'}
        </p>
      ) : (
        <DocumentsTable rows={data[0]} types={data[1]} showOwner={false} onChanged={done} />
      )}
    </div>
  );
}
