import { useEffect, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Link } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { DataTable, ErrorAlert } from '@/components/DataTable';
import { Button, PageHeader, StatusBadge } from '@/components/ui';
import { saveFile } from '@/lib/download';
import { planImport, SheetFormatError } from '@/lib/schoolSheet';
import type { ImportPlan } from '@/lib/schoolSheet';
import { readXlsx } from '@/lib/xlsxRead';
import { importService } from '@/services/importService';
import type { ImportResult } from '@/services/importService';

const TEMPLATE = '/HSGA-schools-and-leaders.xlsx';
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

type Stage =
  | { at: 'choose' }
  | { at: 'check'; file: string; plan: ImportPlan }
  | { at: 'adding'; done: number; total: number }
  | { at: 'done'; result: ImportResult; saved: boolean };

/** Schools, units and leader logins from the Excel sheet HSGA filled in. */
export function ImportSchoolsPage() {
  const { session } = useAuth();
  const organisationId = session?.user.organisationId ?? '';
  const [stage, setStage] = useState<Stage>({ at: 'choose' });
  const [reading, setReading] = useState(false);
  const [approve, setApprove] = useState(true);
  const [error, setError] = useState('');

  // Closing the page now would lose the passwords, which are shown only here.
  const leaving = stage.at === 'adding' || (stage.at === 'done' && stage.result.logins.length > 0 && !stage.saved);
  useEffect(() => {
    if (!leaving) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [leaving]);

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // So that the same file, once corrected, can be chosen again.
    event.target.value = '';
    if (!file) return;
    setError('');
    setReading(true);
    try {
      const sheets = await readXlsx(file);
      const existing = await importService.existing(organisationId);
      setStage({ at: 'check', file: file.name, plan: planImport(sheets, existing) });
    } catch (err) {
      setStage({ at: 'choose' });
      setError(err instanceof Error || err instanceof SheetFormatError ? err.message : 'Could not read the file.');
    } finally {
      setReading(false);
    }
  };

  const addAll = async (plan: ImportPlan) => {
    const total = importService.steps(plan);
    setStage({ at: 'adding', done: 0, total });
    const result = await importService.run(organisationId, plan, approve, () =>
      setStage((s) => (s.at === 'adding' ? { ...s, done: s.done + 1 } : s)),
    );
    setStage({ at: 'done', result, saved: false });
  };

  const picker = (label: string, primary: boolean) => (
    <label className={`btn ${primary ? 'btn-primary' : 'btn-outline'} file-button`} aria-busy={reading}>
      {reading ? <span className="spinner" aria-hidden="true" /> : null}
      {label}
      <input type="file" accept=".xlsx" className="sr-only" disabled={reading} onChange={(e) => void choose(e)} />
    </label>
  );

  return (
    <>
      <PageHeader
        title="Add schools from Excel"
        description="Upload the sheet HSGA filled in. You see any mistakes first; nothing is saved until you press Add all."
        actions={
          stage.at === 'adding' ? undefined : (
            <Link className="btn btn-outline" to="/schools">
              Back to schools
            </Link>
          )
        }
      />
      <ErrorAlert message={error} />

      {stage.at === 'choose' ? (
        <div className="card">
          <div className="card-body">
            <h2>Choose the filled sheet</h2>
            <p className="muted">
              Use the HSGA sheet without changing its headings. The same file can be uploaded again: what is already in the
              system is left as it is.
            </p>
            <div className="action-row">
              {picker('Choose the Excel file', true)}
              <a className="btn btn-outline" href={TEMPLATE} download>
                Get the empty sheet
              </a>
            </div>
          </div>
        </div>
      ) : stage.at === 'check' ? (
        <CheckPlan
          key={stage.file}
          file={stage.file}
          plan={stage.plan}
          approve={approve}
          onApprove={setApprove}
          onAdd={() => void addAll(stage.plan)}
          picker={picker}
        />
      ) : stage.at === 'adding' ? (
        <div className="card">
          <div className="card-body" role="status">
            <h2>
              Adding: {stage.done} of {stage.total}
            </h2>
            <progress className="import-progress" max={stage.total} value={stage.done} />
            <p className="muted">Please keep this page open until it finishes.</p>
          </div>
        </div>
      ) : (
        <Result result={stage.result} onSaved={() => setStage({ ...stage, saved: true })} onAgain={() => setStage({ at: 'choose' })} />
      )}
    </>
  );
}

function CheckPlan({
  file,
  plan,
  approve,
  onApprove,
  onAdd,
  picker,
}: {
  file: string;
  plan: ImportPlan;
  approve: boolean;
  onApprove: (on: boolean) => void;
  onAdd: () => void;
  picker: (label: string, primary: boolean) => React.ReactNode;
}) {
  const errors = plan.problems.filter((p) => p.level === 'error');
  const newSchools = plan.schools.filter((s) => !s.id);
  const newUnits = plan.units.filter((u) => !u.id).length;
  const newDistricts = plan.districts.filter((d) => !d.id).length;
  const newLogins = plan.people.filter((p) => !p.userId && p.jobs.some((j) => !j.done)).length;
  const newRoles = plan.people.filter((p) => p.userId).reduce((sum, p) => sum + p.jobs.filter((j) => !j.done).length, 0);
  const nothing = importService.steps(plan) === 0;
  const jobsAt = (key: string) => plan.people.flatMap((p) => p.jobs.filter((j) => j.school === key).map((j) => ({ p, j })));

  return (
    <>
      {errors.length > 0 ? (
        <div className="alert alert-danger" role="alert">
          <strong>{count(errors.length, 'mistake')} to put right.</strong> Correct {errors.length === 1 ? 'it' : 'them'} in the Excel
          file, save it, and choose it again. Nothing has been saved.
        </div>
      ) : nothing ? (
        <div className="alert alert-info" role="status">
          Everything in this file is already in the system.
        </div>
      ) : (
        <div className="alert alert-success" role="status">
          No mistakes found. Look through the list, then press Add all.
        </div>
      )}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body">
          <h2>{file}</h2>
          <div className="report-totals" style={{ padding: 0 }}>
            {(
              [
                ['New districts', newDistricts],
                ['New schools', newSchools.length],
                ['New units', newUnits],
                ['New logins', newLogins],
                ['More roles for existing logins', newRoles],
              ] as [string, number][]
            )
              .filter(([label, n]) => n > 0 || label === 'New schools' || label === 'New logins')
              .map(([label, n]) => (
                <div key={label}>
                  <span className="stat-label">{label}</span>
                  <strong>{n}</strong>
                </div>
              ))}
          </div>
          {newSchools.length > 0 && errors.length === 0 ? (
            <label className="checkbox" style={{ margin: '16px 0 0' }}>
              <input type="checkbox" checked={approve} onChange={(e) => onApprove(e.target.checked)} />
              <span>Approve the new schools too. Each gets its permanent HSGA number, such as HSGA-TG-S-000001.</span>
            </label>
          ) : null}
          <div className="action-row" style={{ marginTop: 16 }}>
            {errors.length === 0 && !nothing ? <Button onClick={onAdd}>Add all</Button> : null}
            {picker(errors.length > 0 ? 'Choose the corrected file' : 'Choose another file', errors.length > 0)}
          </div>
        </div>
      </div>

      {plan.problems.length > 0 ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <DataTable
            rows={plan.problems.map((p, i) => ({ ...p, id: String(i) }))}
            columns={[
              { header: 'Where', cell: (p) => <span className="nowrap">{`${p.sheet}, row ${p.row}`}</span> },
              {
                header: '',
                cell: (p) => (p.level === 'error' ? <StatusBadge label="Mistake" tone="danger" /> : <StatusBadge label="Please check" tone="warning" />),
              },
              { header: 'What to look at', cell: (p) => <div className="wrap">{p.text}</div> },
            ]}
          />
        </div>
      ) : null}

      {plan.schools.length > 0 ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <DataTable
            rows={plan.schools.map((s) => ({ ...s, schoolId: s.id, id: s.key }))}
            columns={[
              {
                header: 'School',
                cell: (s) => (
                  <div>
                    {s.name}
                    <div className="muted small">
                      {s.code} · {plan.districts.find((d) => d.key === s.district)?.name}
                    </div>
                    {s.schoolId ? <div className="muted small">Already in the system; its details stay as they are</div> : null}
                  </div>
                ),
              },
              {
                header: 'Units',
                cell: (s) => plan.units.filter((u) => u.school === s.key).map((u) => <div key={u.key}>{u.name}</div>),
              },
              {
                header: 'People',
                cell: (s) =>
                  jobsAt(s.key).map(({ p, j }) => (
                    <div key={`${p.email}${j.label}`}>
                      {p.name} <span className="muted small">{j.label.split(',')[0]}, {p.email}{j.done ? ', already set' : ''}</span>
                    </div>
                  )),
              },
            ]}
          />
        </div>
      ) : null}

      {plan.people.some((p) => p.jobs.some((j) => !j.school)) ? (
        <div className="card">
          <DataTable
            rows={plan.people.flatMap((p) => p.jobs.filter((j) => !j.school).map((j) => ({ id: `${p.email}${j.label}`, p, j })))}
            columns={[
              { header: 'Official', cell: ({ p }) => p.name },
              { header: 'Role', cell: ({ j }) => `${j.label}${j.done ? ' (already set)' : ''}` },
              { header: 'Email', cell: ({ p }) => p.email },
            ]}
          />
        </div>
      ) : null}
    </>
  );
}

function Result({ result: r, onSaved, onAgain }: { result: ImportResult; onSaved: () => void; onAgain: () => void }) {
  const { session } = useAuth();
  const [saving, setSaving] = useState(false);
  const added = [
    r.districts ? count(r.districts, 'district') : '',
    r.schools ? count(r.schools, 'school') : '',
    r.units ? count(r.units, 'unit') : '',
    r.logins.length ? count(r.logins.length, 'login') : '',
    r.roles ? count(r.roles, 'more role') : '',
  ].filter(Boolean);

  const save = async () => {
    setSaving(true);
    const { buildXlsx } = await import('@/lib/xlsx');
    const now = new Date();
    saveFile(
      `hsga-new-logins-${now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })}.xlsx`,
      await buildXlsx(
        {
          title: 'New logins',
          name: 'new-logins',
          details: [
            ['How to use', 'send each person only their own line, then delete this file'],
            ['Sign in at', `${window.location.origin}, or in the HSGA phone app`],
            ['Password', 'temporary; they choose their own at the first sign-in'],
          ],
          headers: ['Name', 'Job', 'Email', 'Temporary password'],
          rows: r.logins.map((l) => [l.name, l.jobs, l.email, l.temporaryPassword]),
        },
        {
          name: session?.user.displayName ?? '',
          area: session?.user.scopeLabel ?? '',
          at: now.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }),
        },
      ),
    );
    setSaving(false);
    onSaved();
  };

  return (
    <>
      <div className={`alert ${r.failures.length ? 'alert-info' : 'alert-success'}`} role="status">
        {added.length ? `Added ${added.join(', ')}.` : 'Nothing was added.'}
      </div>
      {r.failures.length > 0 ? (
        <div className="alert alert-danger" role="alert">
          <strong>{count(r.failures.length, 'line')} could not be added.</strong> Upload the same file again to add only what is missing.
          <ul>
            {r.failures.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {r.logins.length > 0 ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-body">
            <h2>Temporary passwords</h2>
            <p>
              <strong>They are shown only now.</strong> Save the list, and send each person only their own password. They choose a
              new one when they first sign in. Anyone who loses it can use “Forgot password?” on the sign-in page.
            </p>
            <Button loading={saving} onClick={() => void save()}>
              Save the list (Excel)
            </Button>
          </div>
          <DataTable
            rows={r.logins.map((l) => ({ ...l, id: l.email }))}
            columns={[
              {
                header: 'Name',
                cell: (l) => (
                  <div>
                    {l.name}
                    <div className="muted small wrap">{l.jobs}</div>
                  </div>
                ),
              },
              { header: 'Email', cell: (l) => l.email },
              { header: 'Temporary password', cell: (l) => <code style={{ userSelect: 'all' }}>{l.temporaryPassword}</code> },
            ]}
          />
        </div>
      ) : null}
      <Button variant="outline" onClick={onAgain}>
        Upload another file
      </Button>
    </>
  );
}
