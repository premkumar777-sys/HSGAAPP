import { useState } from 'react';

import { useAuth } from '@/auth/AuthContext';
import { downloadCsv, toCsv } from '@/lib/csv';
import { saveFile } from '@/lib/download';
import type { ExportFormat, MadeBy, ReportFile } from '@/lib/reportFile';

/** hsga-<report>-<today in India>, without the extension. */
export const exportFileName = (file: ReportFile) =>
  `hsga-${file.name}-${new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })}`;

/**
 * Saves a report as PDF, Excel or CSV. `make` must record the export in the
 * audit log before it returns the report: if that fails, nothing is saved.
 * A PDF is printed by <ExportResult> while `printing` is set.
 */
export function useReportExport() {
  const { session } = useAuth();
  const [busy, setBusy] = useState<ExportFormat | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [printing, setPrinting] = useState<{ file: ReportFile; by: MadeBy } | null>(null);

  const run = async (format: ExportFormat, make: () => Promise<ReportFile>) => {
    setBusy(format);
    setError('');
    setNotice('');
    try {
      const file = await make();
      const by: MadeBy = {
        name: session ? `${session.user.displayName} (${session.user.roleName})` : '',
        area: session?.user.scopeLabel ?? '',
        at: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }),
      };
      const count = `${file.rows.length} ${file.rows.length === 1 ? 'row' : 'rows'}`;
      if (format === 'pdf') {
        setPrinting({ file, by });
        setNotice(`${count} ready. In the print window, choose “Save as PDF”. This is recorded in the audit log.`);
        return;
      }
      if (format === 'excel') {
        const { buildXlsx } = await import('@/lib/xlsx');
        saveFile(`${exportFileName(file)}.xlsx`, await buildXlsx(file, by));
      } else {
        downloadCsv(`${exportFileName(file)}.csv`, toCsv(file.headers, file.rows));
      }
      setNotice(`Exported ${count}. The export is recorded in the audit log.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not export.');
    } finally {
      setBusy(null);
    }
  };

  return { busy, error, notice, run, printing, donePrinting: () => setPrinting(null) };
}

export type ReportExport = ReturnType<typeof useReportExport>;
