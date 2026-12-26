import { MemberHistoryCard } from '@/components/MemberHistory';
import { DocumentsCard } from '@/components/Documents';
import { useCallback, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { Button, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { MemberCertificatesCard } from '@/pages/CertificatePages';
import { MemberTrainingCard } from '@/pages/TrainingPages';
import { useServiceData } from '@/hooks/useServiceData';
import { MEMBER_LOGIN_ENABLED } from '@/lib/features';
import { EMPTY_MEMBER_CONTACTS, EMPTY_MEMBER_DETAILS, memberService } from '@/services/memberService';
import { orgService } from '@/services/orgService';
import type {
  MemberContacts,
  MemberDetail,
  MemberDetails,
  MemberStatus,
  MemberSummary,
  Unit,
} from '@/services/types';

import { ListPage } from './OrganisationPages';

const fetchMembers = () => memberService.listMembers();
const fetchUnits = () => orgService.getUnits();
const memberSearch = (m: MemberSummary) => `${m.fullName} ${m.memberCode} ${m.unitName} ${m.schoolName}`;

const GENDER_LABEL: Record<string, string> = { male: 'Male', female: 'Female', other: 'Other' };

function isUnder18(dateOfBirth: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) return true;
  const eighteenth = new Date(dateOfBirth);
  eighteenth.setFullYear(eighteenth.getFullYear() + 18);
  return eighteenth > new Date();
}

function statusBadge(status: MemberStatus) {
  return status === 'active' ? (
    <StatusBadge label="Active" tone="success" />
  ) : (
    <StatusBadge label="Inactive" tone="neutral" />
  );
}

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

export function MembersPage() {
  const { can } = useAuth();
  return (
    <ListPage<MemberSummary>
      title="Members"
      description="Registered Scouts and Guides in your scope. Open a member to see or edit their record."
      noun="members"
      fetcher={fetchMembers}
      searchText={memberSearch}
      rowHref={(m) => `/members/${m.id}`}
      actions={
        can('members.manage') ? (
          <Link className="btn btn-primary" to="/members/new">
            Register member
          </Link>
        ) : null
      }
      columns={[
        { header: 'Member ID', cell: (m) => m.memberCode },
        { header: 'Name', title: true, cell: (m) => <Link to={`/members/${m.id}`}>{m.fullName}</Link> },
        { header: 'Unit', cell: (m) => m.unitName },
        { header: 'School', cell: (m) => m.schoolName },
        { header: 'Status', cell: (m) => statusBadge(m.status) },
        ...(MEMBER_LOGIN_ENABLED
          ? [{ header: 'App sign-in', cell: (m: MemberSummary) => (m.hasLogin ? 'Yes' : '—') }]
          : []),
      ]}
    />
  );
}

// ---------------------------------------------------------------------------
// Shared form pieces
// ---------------------------------------------------------------------------

function TextField({
  id,
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className="input"
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function DetailsFields({
  details,
  onChange,
}: {
  details: MemberDetails;
  onChange: (details: MemberDetails) => void;
}) {
  const set = (key: keyof MemberDetails) => (value: string) => onChange({ ...details, [key]: value });
  return (
    <>
      <fieldset className="profile-section">
        <legend>Identity</legend>
        <div className="form-grid">
          <TextField id="m-full_name" label="Full name" value={details.full_name} onChange={set('full_name')} />
          <div className="field">
            <label htmlFor="m-gender">Gender</label>
            <select
              id="m-gender"
              className="input"
              value={details.gender}
              onChange={(e) => set('gender')(e.target.value)}>
              <option value="">Choose</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
            </select>
          </div>
          <TextField
            id="m-date_of_birth"
            label="Date of birth"
            type="date"
            value={details.date_of_birth}
            onChange={set('date_of_birth')}
          />
        </div>
      </fieldset>
      <fieldset className="profile-section">
        <legend>Education and membership</legend>
        <div className="form-grid">
          <TextField id="m-class_name" label="Class" value={details.class_name} onChange={set('class_name')} />
          <TextField id="m-section" label="Section" value={details.section} onChange={set('section')} />
          <TextField
            id="m-academic_year"
            label="Academic year"
            placeholder="e.g. 2026-27"
            value={details.academic_year}
            onChange={set('academic_year')}
          />
          <TextField
            id="m-joined_on"
            label="Joined on"
            type="date"
            value={details.joined_on}
            onChange={set('joined_on')}
          />
          <TextField
            id="m-valid_until"
            label="Membership valid until"
            type="date"
            value={details.valid_until}
            onChange={set('valid_until')}
          />
        </div>
      </fieldset>
    </>
  );
}

function ContactFields({
  contacts,
  onChange,
}: {
  contacts: MemberContacts;
  onChange: (contacts: MemberContacts) => void;
}) {
  const set = (key: keyof MemberContacts) => (value: string) => onChange({ ...contacts, [key]: value });
  return (
    <div className="form-grid">
      <TextField id="c-guardian_name" label="Parent / guardian name" value={contacts.guardian_name} onChange={set('guardian_name')} />
      <TextField
        id="c-guardian_relationship"
        label="Relationship"
        placeholder="e.g. Mother"
        value={contacts.guardian_relationship}
        onChange={set('guardian_relationship')}
      />
      <TextField id="c-guardian_phone" label="Guardian phone" type="tel" value={contacts.guardian_phone} onChange={set('guardian_phone')} />
      <TextField
        id="c-emergency_contact_name"
        label="Emergency contact name"
        value={contacts.emergency_contact_name}
        onChange={set('emergency_contact_name')}
      />
      <TextField
        id="c-emergency_contact_phone"
        label="Emergency contact phone"
        type="tel"
        value={contacts.emergency_contact_phone}
        onChange={set('emergency_contact_phone')}
      />
      <TextField id="c-address" label="Address" value={contacts.address} onChange={set('address')} />
    </div>
  );
}

function ErrorAlert({ message }: { message: string }) {
  return message ? (
    <div className="alert alert-danger" role="alert">
      {message}
    </div>
  ) : null;
}

function UnitSelect({
  units,
  value,
  onChange,
  label = 'Unit',
}: {
  units: Unit[];
  value: string;
  onChange: (value: string) => void;
  label?: string;
}) {
  return (
    <div className="field">
      <label htmlFor="m-unit">{label}</label>
      <select id="m-unit" className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose a unit</option>
        {units.map((u) => (
          <option key={u.id} value={u.id}>
            {u.name} ({u.code}) · {u.schoolName}
          </option>
        ))}
      </select>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Register
// ---------------------------------------------------------------------------

export function NewMemberPage() {
  const navigate = useNavigate();
  const units = useServiceData(fetchUnits, 'Unable to load units.');
  const [unitId, setUnitId] = useState('');
  const [details, setDetails] = useState<MemberDetails>(EMPTY_MEMBER_DETAILS);
  const [contacts, setContacts] = useState<MemberContacts>(EMPTY_MEMBER_CONTACTS);
  const [consent, setConsent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const minor = isUnder18(details.date_of_birth);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!unitId) return setError('Choose the unit.');
    if (!details.full_name.trim() || !details.gender || !details.date_of_birth) {
      return setError('Enter the full name, gender and date of birth.');
    }
    if (minor && (!contacts.guardian_name.trim() || !contacts.guardian_phone.trim())) {
      return setError('Enter the parent or guardian name and phone for a member under 18.');
    }
    if (!consent) return setError('Confirm that consent has been recorded.');
    setSaving(true);
    try {
      const id = await memberService.createMember(unitId, details, contacts, consent);
      navigate(`/members/${id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not register the member.');
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Register a member"
        description="The member receives a permanent HSGA Member ID when registered."
        actions={
          <Link className="btn btn-outline" to="/members">
            Back to members
          </Link>
        }
      />
      {units.loading ? (
        <LoadingState />
      ) : units.error ? (
        <ErrorState message={units.error} onRetry={units.reload} />
      ) : (
        <div className="card">
          <div className="card-body">
            <ErrorAlert message={error} />
            <form onSubmit={handleSubmit} noValidate>
              <div className="form-grid">
                <UnitSelect units={units.data ?? []} value={unitId} onChange={setUnitId} />
              </div>
              <DetailsFields details={details} onChange={setDetails} />
              <fieldset className="profile-section">
                <legend>Parent / guardian and emergency contact (restricted)</legend>
                <ContactFields contacts={contacts} onChange={setContacts} />
              </fieldset>
              <fieldset className="profile-section">
                <legend>Consent</legend>
                <label className="checkbox">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />{' '}
                  {minor
                    ? 'The parent or guardian has given consent for HSGA to keep this child’s details.'
                    : 'The member has given consent for HSGA to keep their details.'}
                </label>
              </fieldset>
              <div className="form-actions">
                <Button type="submit" loading={saving}>
                  Register member
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Member record
// ---------------------------------------------------------------------------

export function MemberPage() {
  const { memberId = '' } = useParams();
  const { can } = useAuth();
  const fetchMember = useCallback(() => memberService.getMember(memberId), [memberId]);
  const member = useServiceData(fetchMember, 'Unable to load the member.');
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState('');

  // Only on first load: a reload keeps the page (and one-time messages) on screen.
  if (member.loading && !member.data) return <LoadingState />;
  if (member.error || !member.data) {
    return <ErrorState message={member.error ?? 'Member not found.'} onRetry={member.reload} />;
  }
  const m: MemberDetail = member.data;
  const canManage = can('members.manage');

  return (
    <>
      <PageHeader
        title={m.fullName}
        description={`${m.memberCode} · ${m.unitName} · ${m.schoolName}`}
        actions={
          <>
            {can('audit.read') ? (
              <Link className="btn btn-outline" to={`/audit?record=${m.id}`}>
                Audit history
              </Link>
            ) : null}{' '}
            <Link className="btn btn-outline" to="/members">
              Back to members
            </Link>
          </>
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
            {statusBadge(m.status)}
          </div>
          <div>
            <div className="stat-label">HSGA Member ID</div>
            <strong>{m.memberCode}</strong>
          </div>
          <div>
            <div className="stat-label">Consent</div>
            {m.consentGivenBy === 'guardian' ? 'Guardian' : 'Member'} ·{' '}
            {new Date(m.consentRecordedAt).toLocaleDateString('en-IN')}
          </div>
          <div>
            <div className="stat-label">District</div>
            {m.districtName}
          </div>
        </div>
      </div>

      {editing ? (
        <EditMemberForm
          member={m}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            setNotice('Changes saved.');
            member.reload();
          }}
        />
      ) : (
        <MemberDetailsView member={m} onEdit={canManage ? () => setEditing(true) : undefined} />
      )}

      <MemberHistoryCard memberId={m.id} />
      {can('training.read') ? <MemberTrainingCard memberId={m.id} /> : null}
      {can('certificates.read') ? <MemberCertificatesCard memberId={m.id} memberActive={m.status === 'active'} /> : null}
      {can('documents.read') ? (
        <DocumentsCard ownerType="member" ownerId={m.id} canManage={can('documents.manage')} />
      ) : null}
      {can('members.contacts.read') ? <ContactsCard memberId={m.id} canEdit={canManage} /> : null}
      {canManage && MEMBER_LOGIN_ENABLED ? <AppLoginCard member={m} onCreated={member.reload} /> : null}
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

function MemberDetailsView({ member, onEdit }: { member: MemberDetail; onEdit?: () => void }) {
  const d = member.details;
  const date = (value: string) => (value ? new Date(value).toLocaleDateString('en-IN') : '');
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-body">
        <div className="section-head">
          <h2>Member record</h2>
          {onEdit ? (
            <Button variant="outline" onClick={onEdit}>
              Edit
            </Button>
          ) : null}
        </div>
        <dl className="profile-grid" style={{ marginTop: 12 }}>
          <Row label="Full name">{d.full_name}</Row>
          <Row label="Gender">{GENDER_LABEL[d.gender] ?? ''}</Row>
          <Row label="Date of birth">{date(d.date_of_birth)}</Row>
          <Row label="Class">{d.class_name}</Row>
          <Row label="Section">{d.section}</Row>
          <Row label="Academic year">{d.academic_year}</Row>
          <Row label="Joined on">{date(d.joined_on)}</Row>
          <Row label="Valid until">{date(d.valid_until)}</Row>
          <Row label="Unit">{member.unitName}</Row>
        </dl>
      </div>
    </div>
  );
}

function EditMemberForm({
  member,
  onCancel,
  onSaved,
}: {
  member: MemberDetail;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const units = useServiceData(fetchUnits, 'Unable to load units.');
  const [details, setDetails] = useState<MemberDetails>(member.details);
  const [status, setStatus] = useState<MemberStatus>(member.status);
  const [unitId, setUnitId] = useState(member.unitId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!details.full_name.trim() || !details.gender || !details.date_of_birth) {
      return setError('Enter the full name, gender and date of birth.');
    }
    if (unitId !== member.unitId && !window.confirm('Transfer this member to the chosen unit?')) return;
    setSaving(true);
    try {
      await memberService.updateMember(member.id, details, status, unitId);
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the member.');
      setSaving(false);
    }
  };

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-body">
        <h2>Edit member</h2>
        <ErrorAlert message={error} />
        <form onSubmit={handleSubmit} noValidate>
          <DetailsFields details={details} onChange={setDetails} />
          <fieldset className="profile-section">
            <legend>Unit and status</legend>
            <div className="form-grid">
              <UnitSelect
                units={units.data ?? []}
                value={unitId}
                onChange={setUnitId}
                label="Unit (change to transfer)"
              />
              <div className="field">
                <label htmlFor="m-status">Status</label>
                <select
                  id="m-status"
                  className="input"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as MemberStatus)}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive (left HSGA)</option>
                </select>
              </div>
            </div>
          </fieldset>
          <div className="form-actions">
            <Button type="submit" loading={saving}>
              Save changes
            </Button>{' '}
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ContactsCard({ memberId, canEdit }: { memberId: string; canEdit: boolean }) {
  const [contacts, setContacts] = useState<MemberContacts | null>(null);
  const [draft, setDraft] = useState<MemberContacts | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const reveal = async () => {
    setBusy(true);
    setError('');
    try {
      setContacts(await memberService.getContacts(memberId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load contact details.');
    } finally {
      setBusy(false);
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft) return;
    setBusy(true);
    setError('');
    try {
      await memberService.updateContacts(memberId, draft);
      setContacts(draft);
      setDraft(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save contact details.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-body">
        <div className="section-head">
          <h2>Parent / guardian and emergency contact</h2>
          {contacts && !draft && canEdit ? (
            <Button variant="outline" onClick={() => setDraft(contacts)}>
              Edit
            </Button>
          ) : null}
        </div>
        <ErrorAlert message={error} />
        {!contacts ? (
          <>
            <p className="muted">These details are restricted. Each time they are shown, it is recorded in the audit log.</p>
            <Button variant="outline" loading={busy} onClick={() => void reveal()}>
              Show contact details
            </Button>
          </>
        ) : draft ? (
          <form onSubmit={save} noValidate>
            <ContactFields contacts={draft} onChange={setDraft} />
            <div className="form-actions">
              <Button type="submit" loading={busy}>
                Save contact details
              </Button>{' '}
              <Button type="button" variant="outline" onClick={() => setDraft(null)}>
                Cancel
              </Button>
            </div>
          </form>
        ) : (
          <dl className="profile-grid" style={{ marginTop: 12 }}>
            <Row label="Parent / guardian">{contacts.guardian_name}</Row>
            <Row label="Relationship">{contacts.guardian_relationship}</Row>
            <Row label="Guardian phone">{contacts.guardian_phone}</Row>
            <Row label="Emergency contact">{contacts.emergency_contact_name}</Row>
            <Row label="Emergency phone">{contacts.emergency_contact_phone}</Row>
            <Row label="Address">{contacts.address}</Row>
          </dl>
        )}
      </div>
    </div>
  );
}

function AppLoginCard({ member, onCreated }: { member: MemberDetail; onCreated: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [wasReset, setWasReset] = useState(false);

  const reset = async () => {
    if (
      !window.confirm(
        `Give ${member.fullName} a new temporary password? They are signed out on every phone and must choose a new password at their next sign-in.`,
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      const result = await memberService.resetLoginPassword(member.id);
      setWasReset(true);
      setPassword(result.temporaryPassword);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset the password.');
    } finally {
      setBusy(false);
    }
  };

  const create = async () => {
    if (!window.confirm(`Create an app sign-in for ${member.fullName}?`)) return;
    setBusy(true);
    setError('');
    try {
      const result = await memberService.createLogin(member.id);
      setPassword(result.temporaryPassword);
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the sign-in.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <div className="card-body">
        <h2>Mobile app sign-in</h2>
        <ErrorAlert message={error} />
        {password ? (
          <div className="alert alert-info" role="status">
            {wasReset ? 'Password reset.' : 'Sign-in created.'} The member signs in with Member ID{' '}
            <code>{member.memberCode}</code> and this temporary password: <code>{password}</code>
            <br />
            It is shown only once. They must choose a new password the first time they sign in.
          </div>
        ) : member.hasLogin ? (
          <>
            <p className="muted">
              This member can sign in to the app with their Member ID. If they forget their password, give them a new
              temporary one.
            </p>
            <Button variant="outline" loading={busy} onClick={() => void reset()}>
              Reset password
            </Button>
          </>
        ) : (
          <>
            <p className="muted">The member will sign in with their Member ID and a temporary password.</p>
            <Button loading={busy} onClick={() => void create()}>
              Create app sign-in
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
