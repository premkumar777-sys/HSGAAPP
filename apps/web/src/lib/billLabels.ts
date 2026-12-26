import type { BillStatus, ExpenseCategory, ExpenseStatus, FeeType, PaymentMethod, SchoolBill } from '@/services/types';

export const FEE_LABELS: Record<FeeType, string> = {
  registration: 'Registration fee',
  renewal: 'Renewal fee',
  exam: 'Exam fee',
  camp: 'Camp fee',
  uniform_scouts: 'Scout uniform',
  uniform_guides: 'Guide uniform',
  scarf_badge: 'Scarf and badge',
};

export const METHOD_LABELS: Record<PaymentMethod, string> = {
  upi: 'UPI (PhonePe, Google Pay…)',
  bank: 'Bank transfer',
  cash: 'Cash',
  cheque: 'Cheque',
};
/** For the slip and lists, where the examples would only take space. */
export const methodName = (method: PaymentMethod) => (method === 'upi' ? 'UPI' : METHOD_LABELS[method]);
/** As HSGA words it on the receipt. */
export const RECEIPT_METHOD: Record<PaymentMethod, string> = {
  upi: 'UPI',
  bank: 'NEFT / Bank Transfer',
  cash: 'Cash',
  cheque: 'Cheque',
};
export const isOnline = (method: PaymentMethod) => method === 'upi' || method === 'bank';

type Tone = 'success' | 'warning' | 'neutral' | 'danger';

const STATUS: Record<BillStatus, { label: string; tone: Tone }> = {
  requested: { label: 'Requested', tone: 'warning' },
  rejected: { label: 'Rejected', tone: 'danger' },
  unpaid: { label: 'To be paid', tone: 'warning' },
  payment_sent: { label: 'Payment to check', tone: 'warning' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

export function billStatus(b: { status: BillStatus; method: PaymentMethod | null }): { label: string; tone: Tone } {
  if (b.status === 'payment_sent' && b.method && !isOnline(b.method)) return { label: 'With the collector', tone: 'warning' };
  return STATUS[b.status];
}

/** Where the uniforms are, once they are paid for. */
export function uniformStep(b: Pick<SchoolBill, 'kind' | 'status' | 'sentAt' | 'receivedAt'>): string | null {
  if (b.kind !== 'uniform') return null;
  if (b.receivedAt) return 'Uniforms received';
  if (b.sentAt) return 'Uniforms sent';
  return b.status === 'completed' ? 'Uniforms to be sent' : null;
}

export const EXPENSE_CATEGORIES: Record<ExpenseCategory, string> = {
  camp: 'Camps and events',
  training: 'Training',
  uniforms: 'Uniforms',
  travel: 'Travel',
  printing: 'Printing',
  office: 'Office',
  other: 'Other',
};

export const EXPENSE_STATUS: Record<ExpenseStatus, { label: string; tone: Tone }> = {
  submitted: { label: 'To approve', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  reversed: { label: 'Undone', tone: 'neutral' },
};

export const dayLabel = (value: string | null) =>
  value
    ? new Date(value.length === 10 ? `${value}T00:00:00+05:30` : value).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'Asia/Kolkata',
      })
    : '';

/** "15-05-2026", as on HSGA's receipt. */
export const dateDigits = (value: string | null) =>
  value
    ? new Date(value.length === 10 ? `${value}T00:00:00+05:30` : value)
        .toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Kolkata' })
        .replaceAll('/', '-')
    : '';

/** Indian school and money years both read April to March here: May 2026 is 2026-2027. */
export function yearOf(issuedAt: string | null): string | null {
  if (!issuedAt) return null;
  const [year, month] = new Date(issuedAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).split('-').map(Number);
  const start = month >= 4 ? year : year - 1;
  return `${start}-${start + 1}`;
}

export const timeLabel = (value: string | null) =>
  value
    ? new Date(value).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      })
    : '';
