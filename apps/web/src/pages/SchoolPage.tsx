import { DocumentsCard } from '@/components/Documents';
import { useCallback, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { Button, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { wingLabel } from '@/lib/format';
import { EMPTY_SCHOOL_PROFILE, orgService } from '@/services/orgService';
import type { District, SchoolDetail, SchoolProfile, Unit, UnitWing } from '@/services/types';

const fetchDistricts = () => orgService.getDistricts();

/** /schools/new: add a school (it starts as pending approval). */
export function NewSchoolPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const districts = useServiceData(fetchDistricts, 'Unable to load districts.');
  const [districtId, setDistrictId] = useState('');
  const [error, setError] = useState('');

  const handleSave = async (profile: SchoolProfile) => {
    if (!districtId) {
      setError('Choose the district.');
      return;
    }
    setError('');
    const id = await orgService.createSchool(session?.user.organisationId ?? '', districtId, profile);
    navigate(`/schools/${id}`, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="Add a school"
        description="The school starts as pending. It receives its permanent HSGAUID when it is approved."
        actions={
          <Link className="btn btn-outline" to="/schools">
            Back to schools
          </Link>
        }
      />
      {districts.loading ? (
        <LoadingState />
      ) : districts.error ? (
        <ErrorState message={districts.error} onRetry={districts.reload} />
      ) : (
        <SchoolForm
          initial={EMPTY_SCHOOL_PROFILE}
          submitLabel="Add school"
          extraError={error}
          onSave={handleSave}
          districtPicker={
            <div className="field">
              <label htmlFor="school-district">District</label>
              <select
                id="school-district"
                className="input"
                value={districtId}
                onChange={(e) => setDistrictId(e.target.value)}>
                <option value="">Choose a district</option>
                {(districts.data ?? []).map((d: District) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          }
        />
      )}
    </>
  );
}

/** /schools/:schoolId: profile, approval and units. */
export function SchoolPage() {
  const { schoolId = '' } = useParams();
  const { can } = useAuth();
  const fetchSchool = useCallback(() => orgService.getSchool(schoolId), [schoolId]);
  const school = useServiceData(fetchSchool, 'Unable to load the school.');
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');
  const [approving, setApproving] = useState(false);
  const [approveError, setApproveError] = useState('');

  // Only on first load: a reload keeps the page (and one-time messages) on screen.
  if (school.loading && !school.data) return <LoadingState />;
  if (school.error || !school.data) {
    return <ErrorState message={school.error ?? 'School not found.'} onRetry={school.reload} />;
  }
  const s: SchoolDetail = school.data;
  const canEdit = can('schools.manage');

  const handleApprove = async () => {
    if (!window.confirm(`Approve ${s.profile.name}? It will receive a permanent HSGAUID.`)) return;
    setApproving(true);
    setApproveError('');
    try {
      const hsgauid = await orgService.approveSchool(s.id);
      setNotice(`Approved. HSGAUID ${hsgauid} issued.`);
      school.reload();
    } catch (err) {
      setApproveError(err instanceof Error ? err.message : 'Could not approve the school.');
    } finally {
      setApproving(false);
    }
  };

  return (
    <>
      <PageHeader
        title={s.profile.name}
        description={`${s.profile.code} · ${s.districtName} district`}
        actions={
          <Link className="btn btn-outline" to="/schools">
            Back to schools
          </Link>
        }
      />

      {notice ? (
        <div className="alert alert-info" role="status">
          {notice}
        </div>
      ) : null}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body school-status">
          <div>
            <div className="stat-label">Status</div>
            {s.status === 'approved' ? (
              <StatusBadge label="Approved" tone="success" />
            ) : (
              <StatusBadge label="Pending approval" tone="warning" />
            )}
          </div>
          <div>
            <div className="stat-label">HSGAUID</div>
            <strong>{s.hsgauid ?? 'Issued on approval'}</strong>
          </div>
          <div>
            <div className="stat-label">Last updated</div>
            {new Date(s.updatedAt).toLocaleString('en-IN')}
          </div>
          {s.status === 'pending' && can('schools.approve') ? (
            <div>
              <Button loading={approving} onClick={() => void handleApprove()}>
                Approve school
              </Button>
              {approveError ? <div className="field-error">{approveError}</div> : null}
            </div>
          ) : null}
        </div>
      </div>

      {editing ? (
        <SchoolForm
          initial={s.profile}
          submitLabel="Save changes"
          onCancel={() => setEditing(false)}
          onSave={async (profile) => {
            await orgService.updateSchool(s.id, profile);
            setEditing(false);
            setNotice('Changes saved.');
            school.reload();
          }}
        />
      ) : (
        <SchoolProfileView profile={s.profile} onEdit={canEdit ? () => setEditing(true) : undefined} />
      )}

      <UnitsSection school={s} canManage={can('units.manage')} onChanged={school.reload} />
      {can('documents.read') ? (
        <DocumentsCard ownerType="school" ownerId={s.id} canManage={can('documents.manage')} />
      ) : null}
    </>
  );
}

// ---------------------------------------------------------------------------
// Profile view and form
// ---------------------------------------------------------------------------

type FieldDef = { key: keyof SchoolProfile; label: string; type?: string; hint?: string };

const SECTIONS: { title: string; fields: FieldDef[] }[] = [
  {
    title: 'Identity',
    fields: [
      { key: 'name', label: 'School name' },
      { key: 'code', label: 'School code' },
      { key: 'udise_code', label: 'UDISE code', hint: '11 digits, if the school has one' },
      { key: 'board', label: 'Board / affiliation' },
    ],
  },
  {
    title: 'Location',
    fields: [
      { key: 'address', label: 'Full address' },
      { key: 'mandal', label: 'Mandal / locality' },
      { key: 'pin_code', label: 'PIN code' },
      { key: 'latitude', label: 'Latitude', hint: 'e.g. 17.385044' },
      { key: 'longitude', label: 'Longitude', hint: 'e.g. 78.486671' },
      { key: 'attendance_radius_m', label: 'Check-in area (metres)', hint: 'Leaders check in within this distance; 10 to 2000' },
    ],
  },
  {
    title: 'Administration',
    fields: [
      { key: 'principal_name', label: 'Principal' },
      { key: 'coordinator_name', label: 'School coordinator' },
      { key: 'contact_phone', label: 'Contact phone', type: 'tel' },
      { key: 'contact_email', label: 'Contact email', type: 'email' },
    ],
  },
  {
    title: 'HSGA relationship',
    fields: [
      { key: 'mou_number', label: 'MOU number' },
      { key: 'mou_date', label: 'MOU date', type: 'date' },
    ],
  },
];

function SchoolProfileView({ profile, onEdit }: { profile: SchoolProfile; onEdit?: () => void }) {
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-body">
        <div className="section-head">
          <h2>School profile</h2>
          {onEdit ? (
            <Button variant="outline" onClick={onEdit}>
              Edit profile
            </Button>
          ) : null}
        </div>
        {SECTIONS.map((section) => (
          <div key={section.title} className="profile-section">
            <h3>{section.title}</h3>
            <dl className="profile-grid">
              {section.fields.map((f) => (
                <div key={f.key}>
                  <dt>{f.label}</dt>
                  <dd>{profile[f.key] || '—'}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}

function SchoolForm({
  initial,
  submitLabel,
  onSave,
  onCancel,
  districtPicker,
  extraError,
}: {
  initial: SchoolProfile;
  submitLabel: string;
  onSave: (profile: SchoolProfile) => Promise<void>;
  onCancel?: () => void;
  districtPicker?: React.ReactNode;
  extraError?: string;
}) {
  const [profile, setProfile] = useState<SchoolProfile>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const set = (key: keyof SchoolProfile) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setProfile((p) => ({ ...p, [key]: e.target.value }));

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!profile.name.trim() || !profile.code.trim()) {
      setError('School name and code are required.');
      return;
    }
    setSaving(true);
    try {
      await onSave(profile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the school.');
    } finally {
      setSaving(false);
    }
  };

  const shownError = error || extraError;

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-body">
        {shownError ? (
          <div className="alert alert-danger" role="alert">
            {shownError}
          </div>
        ) : null}
        <form onSubmit={handleSubmit} noValidate>
          {districtPicker ? <div className="form-grid">{districtPicker}</div> : null}
          {SECTIONS.map((section) => (
            <fieldset key={section.title} className="profile-section">
              <legend>{section.title}</legend>
              <div className="form-grid">
                {section.fields.map((f) => (
                  <div className="field" key={f.key}>
                    <label htmlFor={`school-${f.key}`}>{f.label}</label>
                    <input
                      id={`school-${f.key}`}
                      className="input"
                      type={f.type ?? 'text'}
                      inputMode={
                        ['latitude', 'longitude', 'attendance_radius_m', 'pin_code', 'udise_code'].includes(f.key)
                          ? 'decimal'
                          : undefined
                      }
                      placeholder={f.hint}
                      value={profile[f.key]}
                      onChange={set(f.key)}
                    />
                  </div>
                ))}
              </div>
            </fieldset>
          ))}
          <div className="form-actions">
            <Button type="submit" loading={saving}>
              {submitLabel}
            </Button>{' '}
            {onCancel ? (
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Units of this school
// ---------------------------------------------------------------------------

function UnitsSection({
  school,
  canManage,
  onChanged,
}: {
  school: SchoolDetail;
  canManage: boolean;
  onChanged: () => void;
}) {
  const [editing, setEditing] = useState<Unit | null>(null);

  return (
    <div className="card">
      <div className="card-body">
        <h2>Units</h2>
        {school.units.length === 0 ? (
          <p className="muted">No units yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Unit</th>
                  <th>Wing</th>
                  {canManage ? <th aria-label="Actions" /> : null}
                </tr>
              </thead>
              <tbody>
                {school.units.map((u) => (
                  <tr key={u.id}>
                    <td>{u.code}</td>
                    <td>{u.name}</td>
                    <td>{wingLabel(u.wing)}</td>
                    {canManage ? (
                      <td>
                        <Button variant="outline" onClick={() => setEditing(u)}>
                          Edit
                        </Button>
                      </td>
                    ) : null}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {canManage ? (
          <UnitForm
            key={editing?.id ?? 'new'}
            schoolId={school.id}
            unit={editing}
            onDone={() => {
              setEditing(null);
              onChanged();
            }}
            onCancel={() => setEditing(null)}
          />
        ) : null}
      </div>
    </div>
  );
}

function UnitForm({
  schoolId,
  unit,
  onDone,
  onCancel,
}: {
  schoolId: string;
  unit: Unit | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(unit?.name ?? '');
  const [code, setCode] = useState(unit?.code ?? '');
  const [wing, setWing] = useState<UnitWing | ''>(unit?.wing ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!name.trim() || !code.trim() || !wing) {
      setError('Enter the unit name and code, and choose Scouts or Guides.');
      return;
    }
    setSaving(true);
    try {
      if (unit) await orgService.updateUnit(unit.id, name, code, wing);
      else await orgService.createUnit(schoolId, name, code, wing);
      setName('');
      setCode('');
      setWing('');
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the unit.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="unit-form">
      <h3>{unit ? `Edit ${unit.name}` : 'Add a unit'}</h3>
      {error ? (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      ) : null}
      <div className="form-grid">
        <div className="field">
          <label htmlFor="unit-name">Unit name</label>
          <input id="unit-name" className="input" placeholder="e.g. Scout Troop 2" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="unit-code">Unit code</label>
          <input id="unit-code" className="input" value={code} onChange={(e) => setCode(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="unit-wing">Wing</label>
          <select id="unit-wing" className="input" value={wing} onChange={(e) => setWing(e.target.value as UnitWing | '')}>
            <option value="">Choose</option>
            <option value="scouts">Scouts</option>
            <option value="guides">Guides</option>
          </select>
        </div>
        <div className="form-actions">
          <Button type="submit" loading={saving}>
            {unit ? 'Save unit' : 'Add unit'}
          </Button>{' '}
          {unit ? (
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          ) : null}
        </div>
      </div>
    </form>
  );
}
