import { PRIVACY_NOTE } from './reportFile';
import type { Cell, MadeBy, ReportFile } from './reportFile';

/**
 * A small Excel (.xlsx) writer: one sheet with the report and one saying what
 * it covers. An .xlsx file is a zip of XML parts. Text is always stored as
 * text, so a name that starts with "=" can never run as a formula.
 */

// ---------------------------------------------------------------------------
// Zip
// ---------------------------------------------------------------------------

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const b of bytes) crc = CRC_TABLE[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

async function deflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer> | null> {
  // Older browsers: the file is stored uncompressed, which Excel also opens.
  if (typeof CompressionStream === 'undefined') return null;
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function zip(parts: [path: string, text: string][]): Promise<Uint8Array<ArrayBuffer>[]> {
  const encoder = new TextEncoder();
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  const files: Uint8Array<ArrayBuffer>[] = [];
  const directory: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  let directorySize = 0;

  for (const [path, text] of parts) {
    const name = encoder.encode(path);
    const raw = encoder.encode(text);
    const packed = await deflate(raw);
    const data = packed ?? raw;
    // The 26 bytes that the file's own header and the directory entry share.
    const shared = new DataView(new ArrayBuffer(26));
    shared.setUint16(0, 20, true);
    shared.setUint16(4, packed ? 8 : 0, true);
    shared.setUint16(6, dosTime, true);
    shared.setUint16(8, dosDate, true);
    shared.setUint32(10, crc32(raw), true);
    shared.setUint32(14, data.length, true);
    shared.setUint32(18, raw.length, true);
    shared.setUint16(22, name.length, true);
    const sharedBytes = new Uint8Array(shared.buffer);

    const local = new Uint8Array(30 + name.length);
    local.set([0x50, 0x4b, 3, 4]);
    local.set(sharedBytes, 4);
    local.set(name, 30);

    const entry = new Uint8Array(46 + name.length);
    entry.set([0x50, 0x4b, 1, 2, 20, 0]);
    entry.set(sharedBytes, 6);
    new DataView(entry.buffer).setUint32(42, offset, true);
    entry.set(name, 46);

    files.push(local, data);
    directory.push(entry);
    offset += local.length + data.length;
    directorySize += entry.length;
  }

  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, parts.length, true);
  end.setUint16(10, parts.length, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, offset, true);
  return [...files, ...directory, new Uint8Array(end.buffer)];
}

// ---------------------------------------------------------------------------
// Sheets
// ---------------------------------------------------------------------------

const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG = 'http://schemas.openxmlformats.org/package/2006';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

/** Styles, by their position in cellXfs below. */
const STYLE = { plain: 0, header: 1, date: 2, label: 3, wrap: 4 };

function escapeXml(text: string): string {
  return (
    text
      // Characters that XML does not allow would make Excel refuse the file.
      // oxlint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  );
}

function columnName(index: number): string {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

/** Excel's day number for a YYYY-MM-DD date, or null when the text is not a real date. */
function dateSerial(text: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const time = Date.parse(`${text}T00:00:00Z`);
  if (Number.isNaN(time) || new Date(time).toISOString().slice(0, 10) !== text) return null;
  return time / 86_400_000 + 25_569;
}

function cellXml(value: Cell, ref: string, style = STYLE.plain): string {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'number') return Number.isFinite(value) ? `<c r="${ref}" s="${style}"><v>${value}</v></c>` : '';
  const serial = style === STYLE.plain ? dateSerial(value) : null;
  if (serial !== null) return `<c r="${ref}" s="${STYLE.date}"><v>${serial}</v></c>`;
  // 32,767 characters is Excel's limit for one cell.
  const text = escapeXml(value.slice(0, 32_767));
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${text}</t></is></c>`;
}

const rowXml = (cells: Cell[], row: number, style?: number) =>
  `<row r="${row}">${cells.map((c, i) => cellXml(c, `${columnName(i)}${row}`, style)).join('')}</row>`;

function columnWidths(headers: string[], rows: Cell[][]): number[] {
  return headers.map((header, i) => {
    let longest = Math.min(header.length, 16);
    for (const row of rows.slice(0, 1000)) longest = Math.max(longest, String(row[i] ?? '').length);
    return Math.min(Math.max(longest + 3, 9), 48);
  });
}

function reportSheet({ headers, rows }: Pick<ReportFile, 'headers' | 'rows'>): string {
  const last = `${columnName(headers.length - 1)}${rows.length + 1}`;
  const cols = columnWidths(headers, rows)
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('');
  return (
    `${XML}<worksheet xmlns="${NS}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${last}"/>` +
    '<sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    `<cols>${cols}</cols><sheetData>${rowXml(headers, 1, STYLE.header)}${rows.map((r, i) => rowXml(r, i + 2)).join('')}</sheetData>` +
    `<autoFilter ref="A1:${last}"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`
  );
}

function aboutSheet(file: ReportFile, by: MadeBy): string {
  const lines: [string, string][] = [
    ['Report', file.title],
    ['Area', by.area],
    ...file.details,
    ['Rows', String(file.rows.length)],
    ['Made by', by.name],
    ['Made on', by.at],
    ['Privacy', PRIVACY_NOTE],
  ];
  const rows = lines
    .map(
      ([label, value], i) =>
        `<row r="${i + 1}">${cellXml(label, `A${i + 1}`, STYLE.label)}${cellXml(value, `B${i + 1}`, STYLE.wrap)}</row>`,
    )
    .join('');
  return `${XML}<worksheet xmlns="${NS}"><cols><col min="1" max="1" width="22" customWidth="1"/><col min="2" max="2" width="60" customWidth="1"/></cols><sheetData>${rows}</sheetData></worksheet>`;
}

const STYLES =
  `${XML}<styleSheet xmlns="${NS}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\ mmm\\ yyyy"/></numFmts>` +
  '<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
  '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F2537"/><bgColor indexed="64"/></patternFill></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
  '<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf>' +
  '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment vertical="top"/></xf>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';

/** Sheet names: at most 31 characters, without the characters Excel forbids. */
const sheetName = (title: string) => title.replace(/[[\]:*?/\\']/g, ' ').trim().slice(0, 31) || 'Report';

export async function buildXlsx(file: ReportFile, by: MadeBy): Promise<Blob> {
  const name = escapeXml(sheetName(file.title));
  const parts: [string, string][] = [
    [
      '[Content_Types].xml',
      `${XML}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    ],
    [
      '_rels/.rels',
      `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ],
    [
      'xl/workbook.xml',
      `${XML}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/><sheet name="About" sheetId="2" r:id="rId2"/></sheets>` +
        `<definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'${name}'!$1:$1</definedName></definedNames></workbook>`,
    ],
    [
      'xl/_rels/workbook.xml.rels',
      `${XML}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/>` +
        `<Relationship Id="rId2" Type="${REL}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    ],
    ['xl/styles.xml', STYLES],
    ['xl/worksheets/sheet1.xml', reportSheet(file)],
    ['xl/worksheets/sheet2.xml', aboutSheet(file, by)],
  ];
  return new Blob(await zip(parts), {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
