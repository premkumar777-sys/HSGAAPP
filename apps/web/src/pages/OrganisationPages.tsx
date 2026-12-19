import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';

import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { orgService } from '@/services/orgService';
import type { District, School, Unit } from '@/services/types';

interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  numeric?: boolean;
}

/** Searchable read-only table shared by the organisation pages. */
function ListPage<T extends { id: string }>({
  title,
  description,
  fetcher,
  columns,
  searchText,
  noun,
}: {
  title: string;
  description: string;
  fetcher: () => Promise<T[]>;
  columns: Column<T>[];
  searchText: (row: T) => string;
  noun: string;
}) {
  const { data, loading, error, reload } = useServiceData(fetcher, `Unable to load ${noun}.`);
  const [query, setQuery] = useState('');

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!data) return [];
    return q ? data.filter((row) => searchText(row).toLowerCase().includes(q)) : data;
  }, [data, query, searchText]);

  return (
    <>
      <PageHeader title={title} description={description} />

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
                  <tr key={row.id}>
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
const schoolSearch = (s: School) => `${s.name} ${s.code} ${s.districtName}`;
const unitSearch = (u: Unit) => `${u.name} ${u.code} ${u.schoolName}`;

export function DistrictsPage() {
  return (
    <ListPage<District>
      title="Districts"
      description="Districts in your scope. Telangana has 33 districts; sample data shows a few."
      noun="districts"
      fetcher={fetchDistricts}
      searchText={districtSearch}
      columns={[
        { header: 'Code', cell: (d) => d.code },
        { header: 'District', cell: (d) => d.name },
        { header: 'Schools', cell: (d) => d.schoolCount, numeric: true },
        { header: 'Units', cell: (d) => d.unitCount, numeric: true },
      ]}
    />
  );
}

export function SchoolsPage() {
  return (
    <ListPage<School>
      title="Schools"
      description="Affiliated schools in your scope."
      noun="schools"
      fetcher={fetchSchools}
      searchText={schoolSearch}
      columns={[
        { header: 'Code', cell: (s) => s.code },
        { header: 'School', cell: (s) => s.name },
        { header: 'District', cell: (s) => s.districtName },
        { header: 'Units', cell: (s) => s.unitCount, numeric: true },
        {
          header: 'Status',
          cell: (s) =>
            s.status === 'active' ? (
              <StatusBadge label="Active" tone="success" />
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
      description="Scout troops and Guide companies in your scope."
      noun="units"
      fetcher={fetchUnits}
      searchText={unitSearch}
      columns={[
        { header: 'Code', cell: (u) => u.code },
        { header: 'Unit', cell: (u) => u.name },
        { header: 'School', cell: (u) => u.schoolName },
        {
          header: 'Section',
          cell: (u) => <StatusBadge label={u.section === 'scouts' ? 'Scouts' : 'Guides'} tone="neutral" />,
        },
      ]}
    />
  );
}
