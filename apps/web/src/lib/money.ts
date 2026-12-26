/** Money is whole paise everywhere; rupees only on screen and in files. */
import type { FeeType } from '@/services/types';

const format = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 });

/** 580200 → "₹5,802"; 580250 → "₹5,802.50". */
export const rupees = (paise: number): string => format.format(paise / 100).replace(/\.00$/, '');

/** For the receipt: always with paise, "₹5,000.00". */
export const rupeesExact = (paise: number): string => format.format(paise / 100);

const SMALL = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen',
  'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const SCALES: [number, string][] = [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']];

function words(n: number): string {
  for (const [size, name] of SCALES) {
    if (n >= size) return `${words(Math.floor(n / size))} ${name} ${words(n % size)}`.trim();
  }
  return n < 20 ? SMALL[n] : [TENS[Math.floor(n / 10)], SMALL[n % 10]].filter(Boolean).join('-');
}

/** 2300000 → "Rupees Twenty-Three Thousand Only". */
export function rupeesInWords(paise: number): string {
  const part = paise % 100;
  return `Rupees ${words(Math.floor(paise / 100)) || 'Zero'}${part ? ` and ${words(part)} Paise` : ''} Only`;
}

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

/** The price of one fee. Scarves and badges may be 0: included with the other fees. */
export const feePaise = (type: FeeType, text: string): number | null =>
  type === 'scarf_badge' && /^₹?\s*0+(\.0{1,2})?$/.test(text.trim()) ? 0 : toPaise(text);

/** For a text box: 60000 → "600", 55050 → "550.50". */
export const rupeeText = (paise: number | null | undefined): string =>
  paise === null || paise === undefined ? '' : paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);
