import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

import emblem from '@/assets/hsga-emblem.png';
import { ErrorAlert } from '@/components/DataTable';
import { Button } from '@/components/ui';
import { exportFileName } from '@/hooks/useReportExport';
import type { ReportExport } from '@/hooks/useReportExport';
import { PRIVACY_NOTE } from '@/lib/reportFile';
import type { Cell, ExportFormat, MadeBy, ReportFile } from '@/lib/reportFile';

const FORMATS: { id: ExportFormat; label: string }[] = [
  { id: 'pdf', label: 'PDF' },
  { id: 'excel', label: 'Excel' },
  { id: 'csv', label: 'CSV' },
];

export function ExportButtons({
  state,
  disabled,
  onExport,
}: {
  state: ReportExport;
  disabled: boolean;
  onExport: (format: ExportFormat) => void;
}) {
  return (
    <div className="export-buttons" role="group" aria-label="Export">
      {FORMATS.map((f) => (
        <Button
          key={f.id}
          variant="outline"
          aria-label={`Export as ${f.label}`}
          loading={state.busy === f.id}
          disabled={disabled || state.busy !== null}
          onClick={() => onExport(f.id)}>
          {f.label}
        </Button>
      ))}
    </div>
  );
}

/** The outcome of an export, and the hidden page that is printed for a PDF. */
export function ExportResult({ state }: { state: ReportExport }) {
  return (
    <>
      {state.notice || state.error ? (
        <div className="card-body" style={{ paddingTop: 0 }}>
          {state.notice ? (
            <div className="alert alert-info" role="status">
              {state.notice}
            </div>
          ) : null}
          <ErrorAlert message={state.error} />
        </div>
      ) : null}
      {state.printing ? <ReportPrint {...state.printing} onDone={state.donePrinting} /> : null}
    </>
  );
}

export function ExportBar({
  count,
  label,
  state,
  onExport,
  children,
}: {
  count: number;
  label: string;
  state: ReportExport;
  onExport: (format: ExportFormat) => void;
  children?: ReactNode;
}) {
  return (
    <>
      <div className="card-body section-head">
        <span className="muted small">
          {count} {label}
        </span>
        <div className="export-tools">
          {children}
          <ExportButtons state={state} disabled={count === 0} onExport={onExport} />
        </div>
      </div>
      <ExportResult state={state} />
    </>
  );
}

// ---------------------------------------------------------------------------
// PDF: an A4 page that exists only while the browser's print window is open
// ---------------------------------------------------------------------------

const PRINTING = 'printing-report';

/** YYYY-MM-DD as "1 Jun 2026"; other text unchanged. */
const readable = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : value;

/** Numbers line up on the right; a Member ID or date stays on one line. */
const cellClass = (numeric: boolean, value?: Cell) =>
  numeric ? 'num' : typeof value === 'string' && /^[A-Z0-9]+(-[A-Z0-9]+)+$/.test(value) ? 'code' : undefined;

function ReportPrint({ file, by, onDone }: { file: ReportFile; by: MadeBy; onDone: () => void }) {
  const table = file.print ?? file;
  const numeric = table.headers.map((_, i) => table.rows.some((r) => typeof r[i] === 'number'));

  useEffect(() => {
    let cancelled = false;
    // Browsers suggest the page title as the PDF's file name.
    const pageTitle = document.title;
    const logo = document.querySelector<HTMLImageElement>('.report-print img');
    const ready = logo ? logo.decode().catch(() => undefined) : Promise.resolve();
    void ready.then(() => {
      if (cancelled) return;
      document.title = exportFileName(file);
      document.body.classList.add(PRINTING);
      window.addEventListener('afterprint', onDone, { once: true });
      window.print();
    });
    return () => {
      cancelled = true;
      window.removeEventListener('afterprint', onDone);
      document.body.classList.remove(PRINTING);
      document.title = pageTitle;
    };
    // Prints once, when the page is added.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return createPortal(
    <article className="report-print">
      <header className="report-print-head">
        <img src={emblem} alt="" />
        <div>
          <div className="report-print-org">Hindustan Scouts &amp; Guides Association</div>
          <div className="report-print-branch">Telangana State Branch</div>
        </div>
        <div className="report-print-made">
          <div>{by.at}</div>
          <div>{by.name}</div>
        </div>
      </header>
      <h1>{file.title}</h1>
      <p className="report-print-details">
        {[['Area', by.area], ...file.details, ['Rows', String(file.rows.length)]].map(([label, value]) => (
          <span key={label}>
            {label}: <strong>{value}</strong>
          </span>
        ))}
      </p>
      <table>
        <thead>
          <tr>
            {table.headers.map((h, i) => (
              <th key={h} className={cellClass(numeric[i])}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => (
            // Rows have no id of their own and never change while printing.
            <tr key={r}>
              {row.map((value, i) => (
                <td key={i} className={cellClass(numeric[i], value)}>
                  {typeof value === 'string' ? readable(value) : value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="report-print-note">{PRIVACY_NOTE}</p>
    </article>,
    document.body,
  );
}
