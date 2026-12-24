/** Money is whole paise everywhere; rupees only on screen and in files. */

const format = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });

/** 580200 → "₹5,802"; 580250 → "₹5,802.50". */
export const rupees = (paise: number): string => format.format(paise / 100).replace(/\.00$/, '');

/** For Excel and CSV: a plain number of rupees. */
export const rupeeNumber = (paise: number | null): number | null => (paise === null ? null : paise / 100);

/** "5,802.50" → 580250. Null when it is not an amount above zero. */
export function toPaise(text: string): number | null {
  const plain = text.replace(/[₹,\s]/g, '');
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(plain)) return null;
  const [whole, part = ''] = plain.split('.');
  const paise = Number(whole) * 100 + Number(part.padEnd(2, '0'));
  return paise > 0 ? paise : null;
}

/** For a text box: 60000 → "600", 55050 → "550.50". */
export const rupeeText = (paise: number | null | undefined): string =>
  paise === null || paise === undefined ? '' : paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
