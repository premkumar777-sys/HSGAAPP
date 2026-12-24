import { useMemo, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { wingLabel } from '@/lib/format';
import { orgService } from '@/services/orgService';
import type { District, School, Unit } from '@/services/types';

interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  numeric?: boolean;
}

/** Searchable read-only table shared by the organisation pages. */
export function ListPage<T extends { id: string }>({
  title,
  description,
  fetcher,
  columns,
  searchText,
  noun,
  actions,
  above,
  rowHref,
}: {
  title: string;
  description: string;
  fetcher: () => Promise<T[]>;
  columns: Column<T>[];
  searchText: (row: T) => string;
  noun: string;
  /** Buttons shown in the page header. */
  actions?: ReactNode;
  /** Content between the header and the table (e.g. an add form). */
  above?: (reload: () => void) => ReactNode;
  /** Makes each row open this address when clicked. */
  rowHref?: (row: T) => string;
}) {
  const { data, loading, error, reload } = useServiceData(fetcher, `Unable to load ${noun}.`);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!data) return [];
    return q ? data.filter((row) => searchText(row).toLowerCase().includes(q)) : data;
  }, [data, query, searchText]);

  return (
    <>
      <PageHeader title={title} description={description} actions={actions} />
      {above ? above(reload) : null}

      <div className="toolbar">
        <label className="sr-only" htmlFor="search">
          Search {noun}
        </label>
        <input
          id="search"
          className="input"
          type="search"
          placeholder={`Search ${noun}…`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="card">
        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : rows.length === 0 ? (
          <EmptyState
            title={query ? `No ${noun} match “${query}”` : `No ${noun} yet`}
            description={query ? 'Try a different search.' : undefined}
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {columns.map((c) => (
                    <th key={c.header} className={c.numeric ? 'num' : undefined}>
                      {c.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className={rowHref ? 'row-link' : undefined}
                    onClick={rowHref ? () => navigate(rowHref(row)) : undefined}>
                    {columns.map((c) => (
                      <td key={c.header} className={c.numeric ? 'num' : undefined}>
                        {c.cell(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}

// Stable fetchers and search functions (defined outside components).
const fetchDistricts = () => orgService.getDistricts();
const fetchSchools = () => orgService.getSchools();
const fetchUnits = () => orgService.getUnits();
const districtSearch = (d: District) => `${d.name} ${d.code}`;
const schoolSearch = (s: School) => `${s.name} ${s.code} ${s.districtName} ${s.hsgauid ?? ''}`;
const unitSearch = (u: Unit) => `${u.name} ${u.code} ${u.schoolName} ${u.districtName}`;

export function DistrictsPage() {
  const { can } = useAuth();
  const canManage = can('districts.manage');
  const [editing, setEditing] = useState<District | null>(null);

  return (
    <ListPage<District>
      title="Districts"
      description="Districts in your scope."
      noun="districts"
      fetcher={fetchDistricts}
      searchText={districtSearch}
      above={
        canManage
          ? (reload) => (
              <DistrictForm
                key={editing?.id ?? 'new'}
                district={editing}
                onDone={() => {
                  setEditing(null);
                  reload();
                }}
                onCancel={() => setEditing(null)}
              />
            )
          : undefined
      }
      columns={[
        { header: 'Code', cell: (d) => d.code },
        { header: 'District', cell: (d) => d.name },
        { header: 'Schools', cell: (d) => d.schoolCount, numeric: true },
        { header: 'Units', cell: (d) => d.unitCount, numeric: true },
        ...(canManage
          ? [
              {
                header: '',
                cell: (d: District) => (
                  <Button variant="outline" onClick={() => setEditing(d)}>
                    Edit
                  </Button>
                ),
              },
            ]
          : []),
      ]}
    />
  );
}

function DistrictForm({
  district,
  onDone,
  onCancel,
}: {
  district: District | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { session } = useAuth();
  const [name, setName] = useState(district?.name ?? '');
  const [code, setCode] = useState(district?.code ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!name.trim() || !code.trim()) {
      setError('Enter the district name and code.');
      return;
    }
    setSaving(true);
    try {
      if (district) await orgService.updateDistrict(district.id, name, code);
      else await orgService.createDistrict(session?.user.organisationId ?? '', name, code);
      setName('');
      setCode('');
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the district.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-body">
        <h2>{district ? `Edit ${district.name}` : 'Add a district'}</h2>
        {error ? (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        ) : null}
        <form onSubmit={handleSubmit} noValidate className="form-grid">
          <div className="field">
            <label htmlFor="district-name">District name</label>
            <input id="district-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="district-code">Code</label>
            <input id="district-code" className="input" value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
          <div className="form-actions">
            <Button type="submit" loading={saving}>
              {district ? 'Save' : 'Add district'}
            </Button>{' '}
            {district ? (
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

export function SchoolsPage() {
  const { can } = useAuth();
  return (
    <ListPage<School>
      title="Schools"
      description="Affiliated schools in your scope. Open a school to see or edit its profile and units."
      noun="schools"
      fetcher={fetchSchools}
      searchText={schoolSearch}
      rowHref={(s) => `/schools/${s.id}`}
      actions={
        can('schools.manage') ? (
          <div className="action-row">
            {can('users.manage') ? (
              <Link className="btn btn-outline" to="/schools/upload">
                Add from Excel
              </Link>
            ) : null}
            <Link className="btn btn-primary" to="/schools/new">
              Add school
            </Link>
          </div>
        ) : null
      }
      columns={[
        { header: 'Code', cell: (s) => s.code },
        { header: 'School', cell: (s) => <Link to={`/schools/${s.id}`}>{s.name}</Link> },
        { header: 'District', cell: (s) => s.districtName },
        { header: 'HSGAUID', cell: (s) => s.hsgauid ?? '—' },
        { header: 'Units', cell: (s) => s.unitCount, numeric: true },
        {
          header: 'Status',
          cell: (s) =>
            s.status === 'approved' ? (
              <StatusBadge label="Approved" tone="success" />
            ) : (
              <StatusBadge label="Pending approval" tone="warning" />
            ),
        },
      ]}
    />
  );
}

export function UnitsPage() {
  return (
    <ListPage<Unit>
      title="Units"
      description="Scout troops and Guide companies in your scope. Add or edit units from their school's page."
      noun="units"
      fetcher={fetchUnits}
      searchText={unitSearch}
      rowHref={(u) => `/schools/${u.schoolId}`}
      columns={[
        { header: 'Code', cell: (u) => u.code },
        { header: 'Unit', cell: (u) => u.name },
        { header: 'Wing', cell: (u) => wingLabel(u.wing) },
        { header: 'School', cell: (u) => u.schoolName },
        { header: 'District', cell: (u) => u.districtName },
      ]}
    />
  );
}
