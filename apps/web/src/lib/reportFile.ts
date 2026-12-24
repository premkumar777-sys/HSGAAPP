export type Cell = string | number | null | undefined;

export interface ReportTable {
  headers: string[];
  rows: Cell[][];
}

/** One report, ready to save as Excel, CSV or PDF. */
export interface ReportFile extends ReportTable {
  title: string;
  /** Used in the file name: hsga-<name>-<date>. */
  name: string;
  /** What the figures cover (dates, filters, totals), shown on the PDF and in the Excel file's About sheet. */
  details: [label: string, value: string][];
  /** Fewer, shorter columns for the PDF, when the full table is too wide for a page. */
  print?: ReportTable;
}

export type ExportFormat = 'pdf' | 'excel' | 'csv';

/** Who made the file and when, printed on it. */
export interface MadeBy {
  name: string;
  area: string;
  at: string;
}

export const PRIVACY_NOTE =
  'For HSGA use only. Lists of members contain children’s personal details: share them only with people who need them.';
