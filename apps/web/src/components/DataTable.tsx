import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';

export interface DataColumn<T> {
  header: string;
  cell: (row: T) => ReactNode;
  numeric?: boolean;
  /** On a phone this cell heads the row's card; otherwise the first one does. */
  title?: boolean;
}

export function ErrorAlert({ message }: { message: string }) {
  return message ? (
    <div className="alert alert-danger" role="alert">
      {message}
    </div>
  ) : null;
}

/** On a phone each row is shown as a card, with the headings beside the values (see global.css). */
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
  const titleIndex = Math.max(0, columns.findIndex((c) => c.title));
  const cellClass = (c: DataColumn<T>, i: number) =>
    [c.numeric ? 'num' : '', i === titleIndex ? 'row-title' : ''].filter(Boolean).join(' ') || undefined;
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
                  {columns.map((c, i) => (
                    <td key={c.header} data-label={c.header} className={cellClass(c, i)}>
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

