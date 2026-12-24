/**
 * A small Excel (.xlsx) reader: every sheet as rows of text. An .xlsx file is
 * a zip of XML parts. Nothing in the file is ever run: formulas give the value
 * Excel saved with them.
 */

export type SheetRows = string[][];

const MAX_FILE = 10 * 1024 * 1024;
/** Unpacked; a filled sheet is far smaller. Stops a file made to fill the memory. */
const MAX_UNPACKED = 60 * 1024 * 1024;
const MAX_ROWS = 5000;
const MAX_COLUMNS = 100;

const NOT_EXCEL = 'This is not an Excel (.xlsx) file. In Excel, choose “Save as” and then “Excel Workbook (.xlsx)”.';

async function inflate(data: Uint8Array<ArrayBuffer>, size: number): Promise<Uint8Array> {
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const out = new Uint8Array(size);
  let at = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (at + value.length > size) throw new Error(NOT_EXCEL);
    out.set(value, at);
    at += value.length;
  }
  return out.subarray(0, at);
}

/** The parts of the zip, unpacked one at a time when asked for. */
function openZip(bytes: Uint8Array<ArrayBuffer>): (path: string) => Promise<string | null> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1;
  if (end < 0) throw new Error(NOT_EXCEL);
  const entries = new Map<string, { method: number; packed: number; size: number; at: number }>();
  let at = view.getUint32(end + 16, true);
  for (let i = view.getUint16(end + 10, true); i > 0; i -= 1) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error(NOT_EXCEL);
    const nameLength = view.getUint16(at + 28, true);
    entries.set(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength)), {
      method: view.getUint16(at + 10, true),
      packed: view.getUint32(at + 20, true),
      size: view.getUint32(at + 24, true),
      at: view.getUint32(at + 42, true),
    });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  let unpacked = 0;
  return async (path) => {
    const e = entries.get(path);
    if (!e) return null;
    unpacked += e.size;
    if (unpacked > MAX_UNPACKED) throw new Error('This file is too large.');
    const start = e.at + 30 + view.getUint16(e.at + 26, true) + view.getUint16(e.at + 28, true);
    const data = bytes.subarray(start, start + e.packed);
    if (e.method !== 0 && e.method !== 8) throw new Error(NOT_EXCEL);
    return new TextDecoder().decode(e.method === 0 ? data : await inflate(data, e.size));
  };
}

function parseXml(text: string): Document {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error(NOT_EXCEL);
  return doc;
}

const all = (node: Document | Element, name: string) => [...node.getElementsByTagNameNS('*', name)];

/** The text of a cell or shared string, leaving out reading aids (rPh). */
const textOf = (node: Element) =>
  all(node, 't')
    .filter((t) => (t.parentNode as Element).localName !== 'rPh')
    .map((t) => t.textContent ?? '')
    .join('');

/** "C12" → 2 */
function columnOf(reference: string): number {
  let n = 0;
  for (const letter of reference.replace(/\d+$/, '')) n = n * 26 + letter.charCodeAt(0) - 64;
  return n - 1;
}

/** Excel keeps 17.385 as 17.385000000000002; show what was typed. */
const plainNumber = (value: string) => {
  const n = Number(value);
  return value.trim() !== '' && Number.isFinite(n) ? String(Number(n.toPrecision(15))) : value;
};

function readSheet(doc: Document, shared: string[]): SheetRows {
  const rows: SheetRows = [];
  for (const row of all(doc, 'row')) {
    const r = Number(row.getAttribute('r') ?? rows.length + 1) - 1;
    if (r >= MAX_ROWS) break;
    const cells: string[] = [];
    for (const c of all(row, 'c')) {
      const col = c.hasAttribute('r') ? columnOf(c.getAttribute('r') ?? '') : cells.length;
      if (col >= MAX_COLUMNS) continue;
      const type = c.getAttribute('t');
      const v = all(c, 'v')[0]?.textContent ?? '';
      cells[col] =
        type === 's' ? (shared[Number(v)] ?? '') : type === 'inlineStr' ? textOf(c) : type === 'str' ? v : type === 'e' ? '' : plainNumber(v);
    }
    rows[r] = Array.from(cells, (x) => (x ?? '').trim());
  }
  return Array.from(rows, (r) => r ?? []);
}

/** Every sheet by name. Row 1 of a sheet is index 0. */
export async function readXlsx(file: File): Promise<Map<string, SheetRows>> {
  if (file.size > MAX_FILE) throw new Error('This file is too large. The filled sheet should be under 10 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) {
    throw new Error('This file has a password, or is in the old .xls format. Open it in Excel and save it as .xlsx without a password.');
  }
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) throw new Error(NOT_EXCEL);
  const part = openZip(bytes);
  const [workbook, links, strings] = [await part('xl/workbook.xml'), await part('xl/_rels/workbook.xml.rels'), await part('xl/sharedStrings.xml')];
  if (!workbook || !links) throw new Error(NOT_EXCEL);
  const shared = strings ? all(parseXml(strings), 'si').map(textOf) : [];
  const target = new Map(all(parseXml(links), 'Relationship').map((r) => [r.getAttribute('Id'), r.getAttribute('Target') ?? '']));
  const sheets = new Map<string, SheetRows>();
  for (const s of all(parseXml(workbook), 'sheet')) {
    const id = s.getAttribute('r:id') ?? s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    const path = target.get(id) ?? '';
    const xml = await part(path.startsWith('/') ? path.slice(1) : `xl/${path}`);
    if (xml) sheets.set(s.getAttribute('name') ?? '', readSheet(parseXml(xml), shared));
  }
  return sheets;
}
