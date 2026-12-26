import { friendlyDbError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

import type {
  BillLine,
  BillPayment,
  BillStatus,
  Expense,
  ExpenseInput,
  FeeLineInput,
  FeeType,
  FinanceOverview,
  FinanceSetup,
  Payee,
  PaymentInput,
  PaymentMethod,
  Receipt,
  SchoolBill,
  SchoolBillDetail,
  UniformItem,
} from './types';

type DbError = { code?: string; message?: string } | null;

function check(error: DbError, fallback: string): void {
  if (error) throw new Error(friendlyDbError(error, fallback));
}

interface PayeeRow {
  payee_name: string;
  bank_name: string | null;
  account_number: string | null;
  ifsc: string | null;
  upi_id: string | null;
  address: string | null;
  office_phone?: string | null;
  office_email?: string | null;
  website?: string | null;
}

const toPayee = (r: PayeeRow | null): Payee | null =>
  r && {
    payeeName: r.payee_name,
    bankName: r.bank_name ?? '',
    accountNumber: r.account_number ?? '',
    ifsc: r.ifsc ?? '',
    upiId: r.upi_id ?? '',
    address: r.address ?? '',
    officePhone: r.office_phone ?? '',
    officeEmail: r.office_email ?? '',
    website: r.website ?? '',
  };

/** The answer of school_bill_detail (jsonb), as written in the migration. */
interface DetailRow {
  id: string;
  school_id: string;
  bill_number: string | null;
  kind: 'uniform' | 'fees';
  status: BillStatus;
  total_paise: number | null;
  note: string | null;
  created_by_name: string;
  created_at: string;
  decided_by_name: string | null;
  decided_at: string | null;
  decision_note: string | null;
  issued_at: string | null;
  completed_at: string | null;
  cancelled_by_name: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  sent_at: string | null;
  sent_by_name: string | null;
  sent_note: string | null;
  received_at: string | null;
  received_by_name: string | null;
  received_note: string | null;
  school: SchoolBillDetail['school'];
  lines: {
    id: string;
    fee_type: FeeType;
    label: string;
    description: string | null;
    size: string | null;
    quantity: number;
    unit_paise: number | null;
    amount_paise: number | null;
    set_paise: number | null;
  }[];
  payments: {
    id: string;
    method: PaymentMethod;
    amount_paise: number;
    status: BillPayment['status'];
    reference_number: string | null;
    receiver_name: string | null;
    receiver_account: string | null;
    receiver_ifsc: string | null;
    paid_on: string | null;
    receiver_matches: boolean | null;
    reference_used: boolean;
    collector_name: string | null;
    handover_at: string | null;
    cheque_number: string | null;
    cheque_bank: string | null;
    declared_by_name: string;
    declared_at: string;
    decided_by_name: string | null;
    decided_at: string | null;
    decision_note: string | null;
    reversed_by_name: string | null;
    reversed_at: string | null;
    reversal_reason: string | null;
    receipt_number: string | null;
  }[];
  receipt: { number: string; issued_at: string; school: Receipt['school']; hsga: Receipt['hsga'] } | null;
  payee: PayeeRow | null;
  can: SchoolBillDetail['can'];
}

const toLine = (l: DetailRow['lines'][number]): BillLine => ({
  id: l.id,
  feeType: l.fee_type,
  label: l.label,
  description: l.description,
  size: l.size,
  quantity: l.quantity,
  unitPaise: l.unit_paise,
  amountPaise: l.amount_paise,
  setPaise: l.set_paise,
});

const toPayment = (p: DetailRow['payments'][number]): BillPayment => ({
  id: p.id,
  method: p.method,
  amountPaise: p.amount_paise,
  status: p.status,
  referenceNumber: p.reference_number,
  receiverName: p.receiver_name,
  receiverAccount: p.receiver_account,
  receiverIfsc: p.receiver_ifsc,
  paidOn: p.paid_on,
  receiverMatches: p.receiver_matches,
  referenceUsed: p.reference_used,
  collectorName: p.collector_name,
  handoverAt: p.handover_at,
  chequeNumber: p.cheque_number,
  chequeBank: p.cheque_bank,
  enteredBy: p.declared_by_name,
  enteredAt: p.declared_at,
  decidedBy: p.decided_by_name,
  decidedAt: p.decided_at,
  decisionNote: p.decision_note,
  reversedBy: p.reversed_by_name,
  reversedAt: p.reversed_at,
  reversalReason: p.reversal_reason,
  receiptNumber: p.receipt_number,
});

function history(r: DetailRow): SchoolBillDetail['history'] {
  const steps: { at: string | null; text: string; by: string | null; note?: string | null }[] = [
    { at: r.created_at, text: r.kind === 'uniform' ? 'Uniforms requested' : 'Sent to the school', by: r.created_by_name },
    {
      at: r.decided_at,
      text: r.status === 'rejected' ? 'Request rejected' : 'Request approved with the cost',
      by: r.decided_by_name,
      note: r.decision_note,
    },
    ...r.payments.flatMap((p) => [
      {
        at: p.declared_at,
        text: p.collector_name ? `Money to be collected by ${p.collector_name}` : 'Online payment entered',
        by: p.declared_by_name,
      },
      {
        at: p.decided_at,
        text: p.status === 'returned' ? 'HSGA did not receive the money' : 'HSGA received the money',
        by: p.decided_by_name,
        note: p.decision_note,
      },
      { at: p.reversed_at, text: 'Payment undone', by: p.reversed_by_name, note: p.reversal_reason },
    ]),
    { at: r.sent_at, text: 'Uniforms sent', by: r.sent_by_name, note: r.sent_note },
    { at: r.received_at, text: 'Uniforms received', by: r.received_by_name, note: r.received_note },
    { at: r.cancelled_at, text: 'Cancelled', by: r.cancelled_by_name, note: r.cancel_reason },
  ];
  return steps
    .filter((s): s is typeof s & { at: string } => s.at !== null)
    .map((s) => ({ ...s, by: s.by ?? '' }))
    .sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * Finance (PRD §15). Every rule is in the database: who may see or do what,
 * the full amount in one payment, and that confirmed money is never changed.
 */
export const financeService = {
  async setup(organisationId: string): Promise<FinanceSetup> {
    const { data, error } = await supabase.rpc('finance_setup', { p_organisation_id: organisationId });
    check(error, 'Unable to load the fees.');
    const r = data as unknown as { rates: FinanceSetup['rates']; payee: PayeeRow | null };
    return { rates: r.rates, payee: toPayee(r.payee) };
  },

  async setRates(organisationId: string, rates: FinanceSetup['rates']): Promise<void> {
    const { error } = await supabase.rpc('set_fee_rates', { p_organisation_id: organisationId, p_rates: rates });
    check(error, 'Could not save the fees.');
  },

  async setPayee(organisationId: string, p: Payee): Promise<void> {
    const { error } = await supabase.rpc('set_finance_payee', {
      p_organisation_id: organisationId,
      p_payee: {
        payee_name: p.payeeName,
        bank_name: p.bankName,
        account_number: p.accountNumber,
        ifsc: p.ifsc,
        upi_id: p.upiId,
        address: p.address,
        office_phone: p.officePhone,
        office_email: p.officeEmail,
        website: p.website,
      },
    });
    check(error, 'Could not save the bank details.');
  },

  /** The HSGA office gets every school's bills, a school its own. Newest first. */
  async listBills(): Promise<SchoolBill[]> {
    const { data, error } = await supabase.rpc('list_school_bills');
    if (error || !data) throw new Error('Unable to load the slips.');
    return data.map((r) => ({
      id: r.id,
      billNumber: r.bill_number ?? null,
      kind: r.kind as SchoolBill['kind'],
      status: r.status as BillStatus,
      schoolId: r.school_id,
      schoolName: r.school_name,
      districtName: r.district_name,
      summary: r.summary ?? '',
      totalPaise: r.total_paise ?? null,
      createdAt: r.created_at,
      issuedAt: r.issued_at ?? null,
      completedAt: r.completed_at ?? null,
      method: (r.payment_method as PaymentMethod | null) ?? null,
      collectorName: r.collector_name ?? null,
      handoverAt: r.handover_at ?? null,
      paymentEnteredAt: r.declared_at ?? null,
      receiverMatches: r.receiver_matches ?? null,
      sentAt: r.sent_at ?? null,
      receivedAt: r.received_at ?? null,
    }));
  },

  async bill(id: string): Promise<SchoolBillDetail> {
    const { data, error } = await supabase.rpc('school_bill_detail', { p_bill_id: id });
    if (error || !data) throw new Error('Slip not found.');
    const r = data as unknown as DetailRow;
    return {
      id: r.id,
      schoolId: r.school_id,
      billNumber: r.bill_number,
      kind: r.kind,
      status: r.status,
      totalPaise: r.total_paise,
      note: r.note,
      school: r.school,
      lines: r.lines.map(toLine),
      payments: r.payments.map(toPayment),
      receipt: r.receipt && { number: r.receipt.number, issuedAt: r.receipt.issued_at, school: r.receipt.school, hsga: r.receipt.hsga },
      payee: toPayee(r.payee),
      issuedAt: r.issued_at,
      completedAt: r.completed_at,
      sentAt: r.sent_at,
      receivedAt: r.received_at,
      decisionNote: r.decision_note,
      cancelReason: r.cancel_reason,
      history: history(r),
      can: r.can,
    };
  },

  async requestUniforms(schoolId: string, items: UniformItem[], note: string): Promise<string> {
    const { data, error } = await supabase.rpc('request_uniforms', {
      p_school_id: schoolId,
      p_items: items.map((i) => ({ ...i })),
      p_note: note,
    });
    check(error, 'Could not send the request.');
    return data as string;
  },

  /** `prices`: line id → paise for one uniform. */
  async approveRequest(id: string, prices: Record<string, number>, note: string): Promise<void> {
    const { error } = await supabase.rpc('decide_uniform_request', { p_bill_id: id, p_approve: true, p_prices: prices, p_note: note });
    check(error, 'Could not approve the request.');
  },

  async rejectRequest(id: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc('decide_uniform_request', { p_bill_id: id, p_approve: false, p_prices: {}, p_note: reason });
    check(error, 'Could not reject the request.');
  },

  /** One bill for each school. Returns how many were made. */
  async billSchools(schoolIds: string[], lines: FeeLineInput[], note: string): Promise<number> {
    const { data, error } = await supabase.rpc('bill_schools', {
      p_school_ids: schoolIds,
      p_lines: lines.map((l) => ({
        fee_type: l.feeType,
        description: l.description,
        quantity: l.quantity,
        unit_paise: l.unitPaise,
      })),
      p_note: note,
    });
    check(error, 'Could not send the fees.');
    return data ?? 0;
  },

  async cancelBill(id: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc('cancel_school_bill', { p_bill_id: id, p_reason: reason });
    check(error, 'Could not cancel it.');
  },

  async enterPayment(id: string, p: PaymentInput): Promise<void> {
    const { error } = await supabase.rpc('enter_school_payment', {
      p_bill_id: id,
      p_payment:
        p.method === 'upi' || p.method === 'bank'
          ? {
              method: p.method,
              amount_paise: p.amountPaise,
              reference_number: p.referenceNumber,
              receiver_name: p.receiverName,
              receiver_account: p.receiverAccount,
              receiver_ifsc: p.receiverIfsc,
              paid_on: p.paidOn,
            }
          : {
              method: p.method,
              amount_paise: p.amountPaise,
              collector_name: p.collectorName,
              handover_at: p.handoverAt,
              cheque_number: p.chequeNumber,
              cheque_bank: p.chequeBank,
            },
    });
    check(error, 'Could not save the payment.');
  },

  /** `received` false needs the reason in `note`. */
  async decidePayment(paymentId: string, received: boolean, note: string): Promise<void> {
    const { error } = await supabase.rpc('decide_school_payment', { p_payment_id: paymentId, p_received: received, p_note: note });
    check(error, 'Could not save it.');
  },

  async undoPayment(paymentId: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc('undo_school_payment', { p_payment_id: paymentId, p_reason: reason });
    check(error, 'Could not undo the payment.');
  },

  async markUniforms(id: string, step: 'sent' | 'received', note: string): Promise<void> {
    const { error } = await supabase.rpc('mark_uniforms', { p_bill_id: id, p_step: step, p_note: note });
    check(error, 'Could not save it.');
  },

  async listExpenses(organisationId: string): Promise<Expense[]> {
    const { data, error } = await supabase.rpc('list_expenses', { p_organisation_id: organisationId });
    if (error || !data) throw new Error('Unable to load the expenses.');
    return data.map((r) => ({
      id: r.id,
      expenseNumber: r.expense_number,
      category: r.category as Expense['category'],
      description: r.description,
      paidTo: r.paid_to,
      amountPaise: r.amount_paise,
      spentOn: r.spent_on,
      billReference: r.bill_reference ?? null,
      status: r.status as Expense['status'],
      enteredBy: r.created_by_name,
      enteredAt: r.created_at,
      decidedBy: r.decided_by_name ?? null,
      decidedAt: r.decided_at ?? null,
      decisionNote: r.decision_note ?? null,
      reversalReason: r.reversal_reason ?? null,
      mine: r.mine,
    }));
  },

  async addExpense(organisationId: string, e: ExpenseInput): Promise<void> {
    const { error } = await supabase.rpc('add_expense', {
      p_organisation_id: organisationId,
      p_expense: {
        category: e.category,
        description: e.description,
        paid_to: e.paidTo,
        amount_paise: e.amountPaise,
        spent_on: e.spentOn,
        bill_reference: e.billReference,
      },
    });
    check(error, 'Could not save the expense.');
  },

  async decideExpense(id: string, approve: boolean, note: string): Promise<void> {
    const { error } = await supabase.rpc('decide_expense', { p_expense_id: id, p_approve: approve, p_note: note });
    check(error, 'Could not save the decision.');
  },

  async undoExpense(id: string, reason: string): Promise<void> {
    const { error } = await supabase.rpc('undo_expense', { p_expense_id: id, p_reason: reason });
    check(error, 'Could not undo the expense.');
  },

  /** Collected and spent in the dates; everything else as of now. */
  async overview(organisationId: string, from: string, to: string): Promise<FinanceOverview> {
    const { data, error } = await supabase.rpc('finance_overview', { p_organisation_id: organisationId, p_from: from, p_to: to });
    check(error, 'Unable to load the totals.');
    const r = data as unknown as Record<string, number>;
    return {
      collectedPaise: r.collected_paise,
      spentPaise: r.spent_paise,
      balancePaise: r.balance_paise,
      toBePaidPaise: r.to_be_paid_paise,
      onTheWayPaise: r.on_the_way_paise,
      requests: r.requests,
      unpaid: r.unpaid,
      paymentsToCheck: r.payments_to_check,
      uniformsToSend: r.uniforms_to_send,
      expensesToApprove: r.expenses_to_approve,
    };
  },
};
