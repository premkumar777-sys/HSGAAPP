import { saveFile } from './download';
import type { Cell } from './reportFile';

/**
 * CSV files for download. Values that a spreadsheet would run as a formula
 * (starting with = + - @, tab or carriage return) are prefixed with an
 * apostrophe, so an exported name or note can never execute in Excel.
 */
export function toCsv(headers: string[], rows: Cell[][]): string {
  const cell = (value: Cell) => {
    let text = value === null || value === undefined ? '' : String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  return [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
}

/** Save text as a file (with a byte-order mark so Excel reads UTF-8). */
export function downloadCsv(filename: string, csv: string): void {
  saveFile(filename, new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
}
