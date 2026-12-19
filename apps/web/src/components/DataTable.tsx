import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';

export interface DataColumn<T> {
  header: string;
  cell: (row: T) => ReactNode;
  numeric?: boolean;
}

export function ErrorAlert({ message }: { message: string }) {
  return message ? (
    <div className="alert alert-danger" role="alert">
      {message}
    </div>
  ) : null;
}

export function DataTable<T extends { id: string }>({
  rows,
  columns,
  rowHref,
  expanded,
}: {
  rows: T[];
  columns: DataColumn<T>[];
  rowHref?: (row: T) => string | undefined;
  /** Content for a full-width row under a row (for example its details), or null. */
  expanded?: (row: T) => ReactNode;
}) {
  const navigate = useNavigate();
  return (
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
          {rows.map((row) => {
            const href = rowHref?.(row);
            const extra = expanded?.(row);
            return (
              <Fragment key={row.id}>
                <tr
                  className={href ? 'row-link' : undefined}
                  onClick={href ? () => navigate(href) : undefined}>
                  {columns.map((c) => (
                    <td key={c.header} className={c.numeric ? 'num' : undefined}>
                      {c.cell(row)}
                    </td>
                  ))}
                </tr>
                {extra ? (
                  <tr className="row-expanded">
                    <td colSpan={columns.length}>{extra}</td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

