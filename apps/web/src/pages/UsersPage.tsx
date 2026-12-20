import { useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import type { FormEvent } from 'react';

import { useAuth } from '@/auth/AuthContext';
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { orgService } from '@/services/orgService';
import { securityService } from '@/services/securityService';
import type { CreateUserResult, District, Role, RoleCode, School, Unit, UserAssignmentRow } from '@/services/types';
import { userAdminService } from '@/services/userAdminService';

interface Hierarchy {
  roles: Role[];
  districts: District[];
  schools: School[];
  units: Unit[];
}

const fetchHierarchy = async (): Promise<Hierarchy> => {
  const [roles, districts, schools, units] = await Promise.all([
    userAdminService.listRoles(),
    orgService.getDistricts(),
    orgService.getSchools(),
    orgService.getUnits(),
  ]);
  // Member accounts are created with member records (Members module), not here.
  return {
    roles: roles.filter((r) => r.code !== 'member'),
    districts,
    schools,
    units,
  };
};

export function UsersPage() {
  const { session } = useAuth();
  const organisationId = session?.user.organisationId ?? '';
  const fetchUsers = useCallback(() => userAdminService.listUsers(organisationId), [organisationId]);

  const users = useServiceData(fetchUsers, 'Unable to load users.');
  const fetchTwoStep = useCallback(() => securityService.twoStepStatus(organisationId), [organisationId]);
  const twoStep = useServiceData(fetchTwoStep, 'Unable to load two-step sign-in status.');
  const [resettingId, setResettingId] = useState<string | null>(null);
  const hierarchy = useServiceData(fetchHierarchy, 'Unable to load roles and places.');
  // ?q= comes from the header search's leader results.
  const [params] = useSearchParams();
  const linked = params.get('q') ?? '';
  const [search, setSearch] = useState(linked);
  const [lastLinked, setLastLinked] = useState(linked);
  if (linked !== lastLinked) {
    setLastLinked(linked);
    setSearch(linked);
  }
  const [actionError, setActionError] = useState('');
  const [removingId, setRemovingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = users.data ?? [];
    if (!q) return rows;
    return rows.filter((r) =>
      `${r.displayName ?? ''} ${r.email} ${r.roleName} ${r.scopeLabel}`.toLowerCase().includes(q),
    );
  }, [users.data, search]);

  const handleRemove = async (row: UserAssignmentRow) => {
    const who = row.displayName ?? row.email;
    if (!window.confirm(`Remove the ${row.roleName} role from ${who}?`)) return;
    setActionError('');
    setRemovingId(row.assignmentId);
    try {
      await userAdminService.revokeRole(row.assignmentId);
      users.reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not remove the role.');
    } finally {
      setRemovingId(null);
    }
  };

  const handleResetTwoStep = async (row: UserAssignmentRow) => {
    const who = row.displayName ?? row.email;
    if (
      !window.confirm(
        `Reset two-step sign-in for ${who}? Their authenticator code stops working. ` +
          'If their role needs two-step sign-in, they set up a new code at their next sign-in.',
      )
    ) {
      return;
    }
    setActionError('');
    setResettingId(row.assignmentId);
    try {
      await securityService.resetTwoStep(row.userId);
      twoStep.reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not reset two-step sign-in.');
    } finally {
      setResettingId(null);
    }
  };

  return (
    <>
      <PageHeader
        title="Users & roles"
        description="Staff accounts and the roles they hold. Every change is recorded in the audit log."
      />

      {hierarchy.data ? (
        <CreateUserCard organisationId={organisationId} hierarchy={hierarchy.data} onCreated={users.reload} />
      ) : hierarchy.error ? (
        <ErrorState message={hierarchy.error} onRetry={hierarchy.reload} />
      ) : null}

      <div className="card">
        <div className="card-body">
          <div className="toolbar">
            <input
              className="input"
              type="search"
              placeholder="Search users"
              aria-label="Search users"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {actionError ? (
            <div className="alert alert-danger" role="alert">
              {actionError}
            </div>
          ) : null}
          {users.loading ? (
            <LoadingState />
          ) : users.error ? (
            <ErrorState message={users.error} onRetry={users.reload} />
          ) : filtered.length === 0 ? (
            <EmptyState title={search ? `No users match “${search}”` : 'No users yet.'} />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Where</th>
                    <th>Status</th>
                    <th>Two-step</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => (
                    <tr key={row.assignmentId}>
                      <td>{row.displayName ?? '—'}</td>
                      <td>{row.email}</td>
                      <td>{row.roleName}</td>
                      <td>{row.scopeLabel}</td>
                      <td>
                        {row.isActive ? (
                          <StatusBadge label="Active" tone="success" />
                        ) : (
                          <StatusBadge label="Disabled" tone="warning" />
                        )}
                      </td>
                      <td>
                        <TwoStepBadge status={twoStep.data?.get(row.userId)} />
                      </td>
                      <td className="row-actions">
                        {row.userId !== session?.user.id && twoStep.data?.get(row.userId)?.setUp ? (
                          <Button
                            variant="outline"
                            loading={resettingId === row.assignmentId}
                            onClick={() => void handleResetTwoStep(row)}>
                            Reset code
                          </Button>
                        ) : null}
                        {row.userId === session?.user.id ? null : (
                          <Button
                            variant="outline"
                            loading={removingId === row.assignmentId}
                            onClick={() => void handleRemove(row)}>
                            Remove role
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function CreateUserCard({
  organisationId,
  hierarchy,
  onCreated,
}: {
  organisationId: string;
  hierarchy: Hierarchy;
  onCreated: () => void;
}) {
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [roleCode, setRoleCode] = useState<RoleCode | ''>('');
  const [districtId, setDistrictId] = useState('');
  const [schoolId, setSchoolId] = useState('');
  const [unitId, setUnitId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState<(CreateUserResult & { email: string }) | null>(null);

  const role = hierarchy.roles.find((r) => r.code === roleCode);
  const level = role?.scopeLevel;
  const needsDistrict = level === 'district' || level === 'school' || level === 'unit';
  const needsSchool = level === 'school' || level === 'unit';
  const needsUnit = level === 'unit';
  const schools = hierarchy.schools.filter((s) => s.districtId === districtId);
  const units = hierarchy.units.filter((u) => u.schoolId === schoolId);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!email.trim() || displayName.trim().length < 2 || !role) {
      setError('Enter an email address, a name and a role.');
      return;
    }
    if ((needsDistrict && !districtId) || (needsSchool && !schoolId) || (needsUnit && !unitId)) {
      setError(`Choose the ${level} this role is for.`);
      return;
    }
    setSubmitting(true);
    try {
      const result = await userAdminService.createUser({
        email,
        displayName,
        roleCode: role.code,
        organisationId,
        districtId: needsDistrict ? districtId : undefined,
        schoolId: needsSchool ? schoolId : undefined,
        unitId: needsUnit ? unitId : undefined,
      });
      setCreated({ ...result, email: email.trim().toLowerCase() });
      setEmail('');
      setDisplayName('');
      setRoleCode('');
      setDistrictId('');
      setSchoolId('');
      setUnitId('');
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the user.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-body">
        <h2>Create a user</h2>

        {created ? (
          <div className="alert alert-info" role="status">
            Account created for <strong>{created.email}</strong>. Temporary password:{' '}
            <code style={{ userSelect: 'all' }}>{created.temporaryPassword}</code>
            <br />
            Give it to the user privately. It is shown only once, and they must change it when they first sign in.{' '}
            <button type="button" className="btn btn-outline" onClick={() => setCreated(null)}>
              Done
            </button>
          </div>
        ) : null}

        {error ? (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} noValidate className="form-grid">
          <div className="field">
            <label htmlFor="new-email">Email address</label>
            <input
              id="new-email"
              className="input"
              type="email"
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="new-name">Full name</label>
            <input
              id="new-name"
              className="input"
              autoComplete="off"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="new-role">Role</label>
            <select
              id="new-role"
              className="input"
              value={roleCode}
              onChange={(e) => {
                setRoleCode(e.target.value as RoleCode | '');
                setDistrictId('');
                setSchoolId('');
                setUnitId('');
              }}>
              <option value="">Choose a role</option>
              {hierarchy.roles.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          {needsDistrict ? (
            <div className="field">
              <label htmlFor="new-district">District</label>
              <select
                id="new-district"
                className="input"
                value={districtId}
                onChange={(e) => {
                  setDistrictId(e.target.value);
                  setSchoolId('');
                  setUnitId('');
                }}>
                <option value="">Choose a district</option>
                {hierarchy.districts.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {needsSchool ? (
            <div className="field">
              <label htmlFor="new-school">School</label>
              <select
                id="new-school"
                className="input"
                value={schoolId}
                disabled={!districtId}
                onChange={(e) => {
                  setSchoolId(e.target.value);
                  setUnitId('');
                }}>
                <option value="">Choose a school</option>
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} · {s.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          {needsUnit ? (
            <div className="field">
              <label htmlFor="new-unit">Unit</label>
              <select
                id="new-unit"
                className="input"
                value={unitId}
                disabled={!schoolId}
                onChange={(e) => setUnitId(e.target.value)}>
                <option value="">Choose a unit</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.code} · {u.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className="form-actions">
            <Button type="submit" loading={submitting}>
              Create user
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TwoStepBadge({ status }: { status: { setUp: boolean; required: boolean } | undefined }) {
  if (!status) return <>—</>;
  if (status.setUp) return <StatusBadge label="On" tone="success" />;
  if (status.required) return <StatusBadge label="Needed, not set up" tone="warning" />;
  return <StatusBadge label="Off" tone="neutral" />;
}
