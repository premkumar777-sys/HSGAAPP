import { useCallback, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';

import emblem from '@/assets/hsga-emblem.png';
import { useAuth } from '@/auth/AuthContext';
import { ActionForm } from '@/components/ActionForm';
import { DataTable, ErrorAlert } from '@/components/DataTable';
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { billStatus, dayLabel, isOnline, METHOD_LABELS, methodName, timeLabel, uniformStep } from '@/lib/billLabels';
import { rupees, rupeeText, toPaise } from '@/lib/money';
import { financeService } from '@/services/financeService';
import { orgService } from '@/services/orgService';
import type { BillPayment, PaymentMethod, SchoolBill, SchoolBillDetail, UniformItem } from '@/services/types';

const fetchBills = () => financeService.listBills();
const fetchSchools = () => orgService.getSchools();

export function BillBadges({ bill }: { bill: Pick<SchoolBill, 'kind' | 'status' | 'method' | 'sentAt' | 'receivedAt'> }) {
  const status = billStatus(bill);
  const step = uniformStep(bill);
  return (
    <>
      <StatusBadge label={status.label} tone={status.tone} />
      {step ? <div className="muted small">{step}</div> : null}
    </>
  );
}

// ---------------------------------------------------------------------------
// A school's own slips
// ---------------------------------------------------------------------------

export function SchoolFeesPage() {
  const navigate = useNavigate();
  const { data, loading, error, reload } = useServiceData(fetchBills, 'Unable to load your slips.');
  const toPay = (data ?? []).filter((b) => b.status === 'unpaid');
  const due = toPay.reduce((sum, b) => sum + (b.totalPaise ?? 0), 0);

  return (
    <>
      <PageHeader
        title="Fees & uniforms"
        description="Ask HSGA for uniforms, see the fees your school has to pay, and enter how you paid."
        actions={<Button onClick={() => navigate('/fees/request')}>Ask for uniforms</Button>}
      />
      {toPay.length > 0 ? (
        <div className="alert alert-info" role="status">
          {toPay.length === 1 ? '1 slip is' : `${toPay.length} slips are`} waiting to be paid: {rupees(due)} in all.
        </div>
      ) : null}
      <div className="card">
        {loading && !data ? (
          <LoadingState />
        ) : error || !data ? (
          <ErrorState message={error ?? 'Unable to load.'} onRetry={reload} />
        ) : data.length === 0 ? (
          <EmptyState title="Nothing yet" description="Your uniform requests and the fees HSGA sends you appear here." />
        ) : (
          <DataTable
            rows={data}
            rowHref={(b) => `/fees/${b.id}`}
            columns={[
              {
                header: 'For',
                cell: (b) => (
                  <div>
                    <Link to={`/fees/${b.id}`}>{b.summary}</Link>
                    <div className="muted small">
                      {b.billNumber ?? 'No slip yet'} · {b.schoolName}
                    </div>
                  </div>
                ),
              },
              { header: 'Date', cell: (b) => <span className="nowrap">{dayLabel(b.issuedAt ?? b.createdAt)}</span> },
              { header: 'Amount', numeric: true, cell: (b) => (b.totalPaise === null ? '—' : rupees(b.totalPaise)) },
              { header: 'Status', cell: (b) => <BillBadges bill={b} /> },
            ]}
          />
        )}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Asking for uniforms
// ---------------------------------------------------------------------------

type ItemRow = { key: number; wing: UniformItem['wing']; size: string; quantity: string };

export function RequestUniformsPage() {
  const navigate = useNavigate();
  const schools = useServiceData(fetchSchools, 'Unable to load your school.');
  const [schoolId, setSchoolId] = useState('');
  const [rows, setRows] = useState<ItemRow[]>([{ key: 1, wing: 'scouts', size: '', quantity: '' }]);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (schools.loading && !schools.data) return <LoadingState />;
  if (schools.error || !schools.data) return <ErrorState message={schools.error ?? 'Unable to load.'} onRetry={schools.reload} />;
  const only = schools.data.length === 1 ? schools.data[0] : null;
  const chosen = only?.id ?? schoolId;
  const total = rows.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);

  const change = (key: number, patch: Partial<ItemRow>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!chosen) return setError('Choose the school.');
    if (rows.some((r) => !r.size.trim())) return setError('Enter the size on every line.');
    if (rows.some((r) => !/^[1-9]\d{0,3}$/.test(r.quantity.trim()))) return setError('Enter how many on every line.');
    setSaving(true);
    try {
      const id = await financeService.requestUniforms(
        chosen,
        rows.map((r) => ({ wing: r.wing, size: r.size.trim(), quantity: Number(r.quantity) })),
        note.trim(),
      );
      navigate(`/fees/${id}`, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the request.');
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Ask for uniforms"
        description="HSGA checks the request, then sends you the cost. You pay only after it is approved."
      />
      <form className="card" onSubmit={(e) => void submit(e)} noValidate>
        <div className="card-body">
          <ErrorAlert message={error} />
          {only ? (
            <p>
              School: <strong>{only.name}</strong>
            </p>
          ) : (
            <div className="field">
              <label htmlFor="uniform-school">School</label>
              <select id="uniform-school" className="input" value={schoolId} onChange={(e) => setSchoolId(e.target.value)}>
                <option value="">Choose</option>
                {schools.data.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          {rows.map((r, i) => (
            <div className="line-row" key={r.key}>
              <div className="field">
                <label htmlFor={`wing-${r.key}`}>For</label>
                <select
                  id={`wing-${r.key}`}
                  className="input"
                  value={r.wing}
                  onChange={(e) => change(r.key, { wing: e.target.value as ItemRow['wing'] })}>
                  <option value="scouts">Scouts</option>
                  <option value="guides">Guides</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor={`size-${r.key}`}>Size</label>
                <input
                  id={`size-${r.key}`}
                  className="input"
                  list="uniform-sizes"
                  maxLength={20}
                  placeholder="e.g. M or 32"
                  value={r.size}
                  onChange={(e) => change(r.key, { size: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor={`qty-${r.key}`}>How many</label>
                <input
                  id={`qty-${r.key}`}
                  className="input"
                  inputMode="numeric"
                  maxLength={4}
                  value={r.quantity}
                  onChange={(e) => change(r.key, { quantity: e.target.value })}
                />
              </div>
              {rows.length > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  aria-label={`Remove line ${i + 1}`}
                  onClick={() => setRows((prev) => prev.filter((x) => x.key !== r.key))}>
                  Remove
                </Button>
              ) : null}
            </div>
          ))}
          <datalist id="uniform-sizes">
            {['XS', 'S', 'M', 'L', 'XL', 'XXL'].map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
          {rows.length < 40 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setRows((prev) => [
                  ...prev,
                  { key: Math.max(...prev.map((r) => r.key)) + 1, wing: prev[prev.length - 1].wing, size: '', quantity: '' },
                ])
              }>
              Add another size
            </Button>
          ) : null}
          <div className="field" style={{ marginTop: 16 }}>
            <label htmlFor="uniform-note">Note for HSGA (optional)</label>
            <input id="uniform-note" className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <div className="action-row">
            <Button type="submit" loading={saving}>
              Send request{total ? ` for ${total} uniform${total === 1 ? '' : 's'}` : ''}
            </Button>
            <Link className="btn btn-outline" to="/fees">
              Cancel
            </Link>
          </div>
        </div>
      </form>
    </>
  );
}

// ---------------------------------------------------------------------------
// One bill: request, cost, payment and handover
// ---------------------------------------------------------------------------

function whatNext(b: SchoolBillDetail): string {
  const payment = b.payments.find((p) => p.status === 'waiting');
  switch (b.status) {
    case 'requested':
      return b.can.decide ? 'Enter the cost and approve it, or reject it with a reason.' : 'HSGA is checking the request. The cost comes when it is approved.';
    case 'rejected':
      return `HSGA rejected this request: ${b.decisionNote ?? ''}`;
    case 'unpaid':
      return 'Pay the full amount in one payment, then enter how it was paid.';
    case 'payment_sent':
      return payment?.collectorName
        ? `${payment.collectorName} is bringing the money. HSGA marks it completed when it arrives.`
        : 'The payment has been entered. HSGA marks it completed after checking its account.';
    case 'completed':
      return uniformStep(b) ?? 'The money has reached HSGA. Nothing more to do.';
    default:
      return `Cancelled: ${b.cancelReason ?? ''}`;
  }
}

export function BillPage() {
  const { billId = '' } = useParams();
  const { can } = useAuth();
  const fetcher = useCallback(() => financeService.bill(billId), [billId]);
  const { data: b, loading, error, reload } = useServiceData(fetcher, 'Slip not found, or it is not for your school.');
  const [notice, setNotice] = useState('');

  if (loading && !b) return <LoadingState />;
  if (error || !b) return <ErrorState message={error ?? 'Slip not found.'} onRetry={reload} />;

  const act = async (what: Promise<void>, done: string) => {
    await what;
    setNotice(done);
    reload();
  };
  const current = b.payments.find((p) => p.status === 'waiting' || p.status === 'confirmed') ?? null;
  // HSGA rejects a request instead.
  const canWithdraw = b.can.withdraw && !b.can.decide;
  const badge = billStatus({ status: b.status, method: current?.method ?? null });

  return (
    <>
      <PageHeader
        title={b.billNumber ?? 'Uniform request'}
        description={`${b.school.name}, ${b.school.district}`}
        actions={
          <div className="action-row">
            <Link className="btn btn-outline" to={can('finance.read') ? '/finance?tab=bills' : '/fees'}>
              Back
            </Link>
            {b.billNumber ? (
              <Link className={`btn ${b.receipt ? 'btn-outline' : 'btn-primary'}`} to={`/fees/${b.id}/slip`}>
                Slip
              </Link>
            ) : null}
            {b.receipt ? (
              <Link className="btn btn-primary" to={`/fees/${b.id}/receipt`}>
                Receipt
              </Link>
            ) : null}
          </div>
        }
      />
      {notice ? (
        <div className="alert alert-success" role="status">
          {notice}
        </div>
      ) : null}

      <div className="card" style={{ marginBottom: 16 }}>
        <div className="card-body">
          <StatusBadge label={badge.label} tone={badge.tone} />
          <p style={{ margin: '8px 0 0' }}>{whatNext(b)}</p>
          {b.note ? <p className="muted">Note: {b.note}</p> : null}
        </div>
        {b.can.decide ? null : <LinesTable bill={b} />}
      </div>

      {b.can.decide ? (
        <DecideRequest
          bill={b}
          onApprove={(prices) => act(financeService.approveRequest(b.id, prices, ''), 'Approved. The school has been told the cost.')}
          onReject={(reason) => act(financeService.rejectRequest(b.id, reason), 'Rejected. The school can see the reason.')}
        />
      ) : null}

      {b.can.pay ? (
        <EnterPayment
          key={b.payments.length}
          bill={b}
          onSaved={() => {
            setNotice('Saved. HSGA will check the money and mark it completed.');
            reload();
          }}
        />
      ) : null}

      {b.payments.map((p) => (
        <PaymentCard key={p.id} payment={p}>
          {p.status === 'waiting' && b.can.confirm ? (
            <div className="action-row">
              <ActionForm
                label="Money received: mark completed"
                noteLabel="Note"
                variant="primary"
                onConfirm={(note) => act(financeService.decidePayment(p.id, true, note), 'Completed. The receipt is ready.')}
              />
              <ActionForm
                label="Not received"
                noteLabel="Reason, shown to the school"
                required
                onConfirm={(note) => act(financeService.decidePayment(p.id, false, note), 'Sent back. The school has to enter the payment again.')}
              />
            </div>
          ) : null}
          {p.status === 'confirmed' && b.can.undo ? (
            <div className="action-row">
              <ActionForm
                label="Undo this payment"
                noteLabel="Reason, for example: the cheque bounced"
                required
                onConfirm={(note) => act(financeService.undoPayment(p.id, note), 'Undone. The slip is to be paid again.')}
              />
            </div>
          ) : null}
        </PaymentCard>
      ))}

      {b.can.send || b.can.receive || canWithdraw || b.can.cancel ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-body action-row">
            {b.can.send ? (
              <ActionForm
                label="Uniforms sent"
                noteLabel="Note, for example how they were sent"
                variant="primary"
                onConfirm={(note) => act(financeService.markUniforms(b.id, 'sent', note), 'Marked as sent.')}
              />
            ) : null}
            {b.can.receive ? (
              <ActionForm
                label="Uniforms received"
                noteLabel="Anything missing or wrong"
                variant="primary"
                onConfirm={(note) => act(financeService.markUniforms(b.id, 'received', note), 'Marked as received.')}
              />
            ) : null}
            {canWithdraw || b.can.cancel ? (
              <ActionForm
                label={canWithdraw ? 'Withdraw this request' : 'Cancel this slip'}
                noteLabel="Reason"
                required
                onConfirm={(note) => act(financeService.cancelBill(b.id, note), 'Cancelled.')}
              />
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="card">
        <div className="card-body">
          <h2>History</h2>
          <ul className="bill-history">
            {b.history.map((h, i) => (
              <li key={`${h.at}-${i}`}>
                <strong>{h.text}</strong>
                {h.note ? <span>: {h.note}</span> : null}
                <div className="muted small">
                  {h.by ? `${h.by}, ` : ''}
                  {timeLabel(h.at)}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}

function LinesTable({ bill }: { bill: SchoolBillDetail }) {
  return (
    <>
      <DataTable
        rows={bill.lines}
        columns={[
          {
            header: 'Item',
            cell: (l) => (
              <div>
                {l.label}
                {l.description ? <div className="muted small">{l.description}</div> : null}
              </div>
            ),
          },
          ...(bill.kind === 'uniform' ? [{ header: 'Size', cell: (l: SchoolBillDetail['lines'][number]) => l.size }] : []),
          { header: 'How many', numeric: true, cell: (l) => l.quantity },
          { header: 'Price', numeric: true, cell: (l) => (l.unitPaise === null ? '—' : rupees(l.unitPaise)) },
          { header: 'Amount', numeric: true, cell: (l) => (l.amountPaise === null ? '—' : rupees(l.amountPaise)) },
        ]}
      />
      {bill.totalPaise === null ? null : (
        <p className="bill-total">
          Total <strong>{rupees(bill.totalPaise)}</strong>
        </p>
      )}
    </>
  );
}

function DecideRequest({
  bill,
  onApprove,
  onReject,
}: {
  bill: SchoolBillDetail;
  onApprove: (prices: Record<string, number>) => Promise<void>;
  onReject: (reason: string) => Promise<void>;
}) {
  const [prices, setPrices] = useState<Record<string, string>>(() =>
    Object.fromEntries(bill.lines.map((l) => [l.id, rupeeText(l.setPaise)])),
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const amounts = bill.lines.map((l) => {
    const unit = toPaise(prices[l.id] ?? '');
    return unit === null ? null : unit * l.quantity;
  });
  const total = amounts.reduce<number>((sum, a) => sum + (a ?? 0), 0);

  const approve = async (event: FormEvent) => {
    event.preventDefault();
    if (amounts.includes(null)) return setError('Enter the price of one uniform on every line.');
    setError('');
    setBusy(true);
    try {
      await onApprove(Object.fromEntries(bill.lines.map((l) => [l.id, toPaise(prices[l.id]) ?? 0])));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not approve the request.');
      setBusy(false);
    }
  };

  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <form onSubmit={(e) => void approve(e)} noValidate>
        <div className="card-body">
          <h2>Cost</h2>
          <ErrorAlert message={error} />
        </div>
        <DataTable
          rows={bill.lines}
          columns={[
            { header: 'Item', cell: (l) => l.label },
            { header: 'Size', cell: (l) => l.size },
            { header: 'How many', numeric: true, cell: (l) => l.quantity },
            {
              header: 'Price of one (₹)',
              numeric: true,
              cell: (l) => (
                <input
                  className="input money-input"
                  inputMode="decimal"
                  aria-label={`Price of one ${l.label}, size ${l.size}`}
                  value={prices[l.id] ?? ''}
                  onChange={(e) => setPrices((prev) => ({ ...prev, [l.id]: e.target.value }))}
                />
              ),
            },
            {
              header: 'Amount',
              numeric: true,
              cell: (l) => {
                const amount = amounts[bill.lines.indexOf(l)];
                return amount === null ? '—' : rupees(amount);
              },
            },
          ]}
        />
        <p className="bill-total">
          Total <strong>{rupees(total)}</strong>
        </p>
        <div className="card-body">
          <Button type="submit" loading={busy}>
            Approve and send the cost
          </Button>
        </div>
      </form>
      <div className="card-body" style={{ paddingTop: 0 }}>
        <ActionForm label="Reject" noteLabel="Reason, shown to the school" required onConfirm={onReject} />
      </div>
    </div>
  );
}

const plain = (text: string) => text.replace(/\s/g, '').toLowerCase();
/** For a date-and-time box, in this computer's time. */
const nowLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
const todayIst = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

function EnterPayment({ bill, onSaved }: { bill: SchoolBillDetail; onSaved: () => void }) {
  const [method, setMethod] = useState<PaymentMethod>('upi');
  const [f, setF] = useState({
    referenceNumber: '',
    receiverName: '',
    receiverAccount: '',
    receiverIfsc: '',
    paidOn: todayIst(),
    collectorName: '',
    handoverAt: nowLocal(),
    chequeNumber: '',
    chequeBank: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const total = bill.totalPaise ?? 0;
  const payee = bill.payee;
  const online = isOnline(method);
  const expected = method === 'upi' ? payee?.upiId : payee?.accountNumber;
  const differs = online && Boolean(expected) && f.receiverAccount.trim() !== '' && plain(f.receiverAccount) !== plain(expected ?? '');

  const input = (id: keyof typeof f, label: string, props: Record<string, unknown> = {}, hint?: string) => (
    <div className="field">
      <label htmlFor={`pay-${id}`}>{label}</label>
      <input
        id={`pay-${id}`}
        className="input"
        value={f[id]}
        onChange={(e) => setF((prev) => ({ ...prev, [id]: e.target.value }))}
        {...props}
      />
      {hint ? <span className="muted small">{hint}</span> : null}
    </div>
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (online && f.referenceNumber.trim().length < 4) return setError('Enter the payment reference number.');
    if (online && (!f.receiverName.trim() || f.receiverAccount.trim().length < 4)) {
      return setError('Enter the receiver’s name and their UPI ID or account number.');
    }
    if (!online && f.collectorName.trim().length < 2) return setError('Enter who is collecting the money.');
    if (!online && !f.handoverAt) return setError('Enter the date and time the money is handed over.');
    if (method === 'cheque' && f.chequeNumber.trim().length < 4) return setError('Enter the cheque number.');
    setBusy(true);
    try {
      const handoverAt = online ? '' : new Date(f.handoverAt).toISOString();
      await financeService.enterPayment(bill.id, { method, amountPaise: total, ...f, handoverAt });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the payment.');
      setBusy(false);
    }
  };

  return (
    <form className="card" style={{ marginBottom: 16 }} onSubmit={(e) => void submit(e)} noValidate>
      <div className="card-body">
        <h2>Enter the payment</h2>
        <p>
          Amount: <strong>{rupees(total)}</strong> <span className="muted">(the full amount, in one payment)</span>
        </p>
        <ErrorAlert message={error} />
        <div className="field">
          <label htmlFor="pay-method">How is it paid?</label>
          <select id="pay-method" className="input" value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)}>
            {Object.entries(METHOD_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {online ? (
          <>
            {payee ? (
              <div className="pay-to">
                <strong>Pay only to HSGA’s account</strong>
                <PayeeLines payee={payee} />
              </div>
            ) : (
              <div className="alert alert-info">HSGA has not added its bank details yet. Ask HSGA before you pay.</div>
            )}
            <div className="form-grid form-grid-top">
              {input('referenceNumber', 'Payment reference number', { maxLength: 40 }, 'UTR or transaction number, from your payment app.')}
              {input('paidOn', 'Paid on', { type: 'date', max: todayIst() })}
              {input('receiverName', 'Receiver’s name', { maxLength: 120 }, 'As shown in your payment app.')}
              {input('receiverAccount', method === 'upi' ? 'Receiver’s UPI ID' : 'Receiver’s account number', { maxLength: 80 })}
              {method === 'bank' ? input('receiverIfsc', 'Receiver’s IFSC', { maxLength: 20 }) : null}
            </div>
            {differs ? (
              <div className="alert alert-danger" role="alert">
                This is not HSGA’s {method === 'upi' ? 'UPI ID' : 'account number'} on the slip. Check it before you save; HSGA
                will be told.
              </div>
            ) : null}
          </>
        ) : (
          <>
            <p className="muted">Enter this before you hand over the money.</p>
            <div className="form-grid form-grid-top">
              {input('collectorName', 'Who is collecting it', { maxLength: 120, placeholder: 'Name and role, e.g. Scout Master' })}
              {input('handoverAt', 'Date and time', { type: 'datetime-local' })}
              {method === 'cheque' ? input('chequeNumber', 'Cheque number', { maxLength: 20 }) : null}
              {method === 'cheque' ? input('chequeBank', 'Bank on the cheque (optional)', { maxLength: 120 }) : null}
            </div>
          </>
        )}
        <Button type="submit" loading={busy}>
          Save payment of {rupees(total)}
        </Button>
      </div>
    </form>
  );
}

function PayeeLines({ payee }: { payee: NonNullable<SchoolBillDetail['payee']> }) {
  const lines: [string, string][] = [
    ['Name', payee.payeeName],
    ['UPI ID', payee.upiId],
    ['Bank', payee.bankName],
    ['Account number', payee.accountNumber],
    ['IFSC', payee.ifsc],
  ];
  return (
    <dl className="pay-to-lines">
      {lines
        .filter(([, value]) => value)
        .map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
    </dl>
  );
}

const PAYMENT_STATUS: Record<BillPayment['status'], { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }> = {
  waiting: { label: 'To check', tone: 'warning' },
  confirmed: { label: 'Received by HSGA', tone: 'success' },
  returned: { label: 'Not received', tone: 'danger' },
  reversed: { label: 'Undone', tone: 'neutral' },
};

function paymentFacts(p: BillPayment): [string, string | null][] {
  return isOnline(p.method)
    ? [
        ['Reference number', p.referenceNumber],
        ['Paid on', dayLabel(p.paidOn)],
        ['Receiver', p.receiverName],
        [p.method === 'upi' ? 'Receiver’s UPI ID' : 'Receiver’s account', p.receiverAccount],
        ['IFSC', p.receiverIfsc],
      ]
    : [
        ['Collected by', p.collectorName],
        ['Handed over', timeLabel(p.handoverAt)],
        ['Cheque number', p.chequeNumber],
        ['Bank', p.chequeBank],
      ];
}

function PaymentCard({ payment: p, children }: { payment: BillPayment; children: ReactNode }) {
  const status = PAYMENT_STATUS[p.status];
  return (
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="card-body">
        <div className="section-head">
          <h2>
            {rupees(p.amountPaise)}, {methodName(p.method)}
          </h2>
          <StatusBadge label={status.label} tone={status.tone} />
        </div>
        {p.status === 'waiting' && p.receiverMatches === false ? (
          <div className="alert alert-danger" role="alert">
            The receiver is not HSGA’s account on the slip. Check your account before you mark it completed.
          </div>
        ) : null}
        {p.referenceUsed ? (
          <div className="alert alert-danger" role="alert">
            The same reference number was entered on another slip. Check that both amounts arrived.
          </div>
        ) : null}
        <dl className="profile-grid">
          {([
            ...paymentFacts(p),
            ['Entered by', `${p.enteredBy}, ${timeLabel(p.enteredAt)}`],
            ['Receipt', p.status === 'confirmed' ? p.receiptNumber : null],
          ] as [string, string | null][])
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
        </dl>
        {p.status === 'returned' ? <p className="muted">Reason: {p.decisionNote}</p> : null}
        {p.status === 'reversed' ? (
          <p className="muted">
            Undone: {p.reversalReason}
            {p.receiptNumber ? `. Receipt ${p.receiptNumber} is no longer valid.` : ''}
          </p>
        ) : null}
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// The slip, to print or save as PDF
// ---------------------------------------------------------------------------

export function SlipPage() {
  const { billId = '' } = useParams();
  const fetcher = useCallback(() => financeService.bill(billId), [billId]);
  const { data: b, loading, error, reload } = useServiceData(fetcher, 'Slip not found, or it is not for your school.');

  if (loading && !b) return <LoadingState />;
  if (error || !b) return <ErrorState message={error ?? 'Slip not found.'} onRetry={reload} />;
  if (!b.billNumber || b.totalPaise === null) {
    return <ErrorState message="The slip is made when HSGA approves the request." onRetry={reload} />;
  }
  const paid = b.status === 'completed' ? (b.payments.find((p) => p.status === 'confirmed') ?? null) : null;
  const stamp = b.status === 'completed' ? 'Paid' : b.status === 'cancelled' ? 'Cancelled' : 'To be paid';

  const print = () => {
    const title = document.title;
    document.title = `HSGA ${(b.billNumber ?? '').replaceAll('/', '-')} ${b.school.name}`;
    window.addEventListener('afterprint', () => { document.title = title; }, { once: true });
    window.print();
  };

  return (
    <div className="print-shell">
      <div className="print-toolbar slip-toolbar no-print">
        <Link className="btn btn-outline" to={`/fees/${b.id}`}>
          Back
        </Link>
        <Button onClick={print}>Print / save as PDF</Button>
        <span className="muted small">Choose A4, portrait. To send it, choose “Save as PDF”.</span>
      </div>
      <article className="slip" aria-label={`Slip ${b.billNumber}`}>
        <header className="slip-head">
          <img src={emblem} alt="" />
          <div>
            <div className="slip-org">Hindustan Scouts &amp; Guides Association</div>
            <div className="slip-branch">Telangana State Branch</div>
            {b.payee?.address ? <div className="slip-small">{b.payee.address}</div> : null}
          </div>
          <div className="slip-title">
            <h1>Invoice</h1>
            <div>{b.billNumber}</div>
            <div>{dayLabel(b.issuedAt)}</div>
          </div>
        </header>

        <div className="slip-to">
          <div>
            <div className="slip-label">For</div>
            <strong>{b.school.name}</strong>
            <div>{[b.school.address, b.school.district].filter(Boolean).join(', ')}</div>
            <div className="slip-small">{b.school.hsgauid ?? `School code ${b.school.code}`}</div>
          </div>
          <div className={`slip-stamp slip-stamp-${b.status === 'completed' ? 'paid' : 'open'}`}>{stamp}</div>
        </div>

        <table>
          <thead>
            <tr>
              <th>No.</th>
              <th>Item</th>
              <th className="num">How many</th>
              <th className="num">Price</th>
              <th className="num">Amount</th>
            </tr>
          </thead>
          <tbody>
            {b.lines.map((l, i) => (
              <tr key={l.id}>
                <td>{i + 1}</td>
                <td>{[l.label, l.size ? `size ${l.size}` : null, l.description].filter(Boolean).join(', ')}</td>
                <td className="num">{l.quantity}</td>
                <td className="num">{rupees(l.unitPaise ?? 0)}</td>
                <td className="num">{rupees(l.amountPaise ?? 0)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4}>Total</td>
              <td className="num">{rupees(b.totalPaise)}</td>
            </tr>
            {b.status === 'cancelled' ? null : (
              <>
                <tr className="slip-sub">
                  <td colSpan={4}>Paid</td>
                  <td className="num">{rupees(paid ? paid.amountPaise : 0)}</td>
                </tr>
                <tr className="slip-sub">
                  <td colSpan={4}>Balance</td>
                  <td className="num">{rupees(b.totalPaise - (paid?.amountPaise ?? 0))}</td>
                </tr>
              </>
            )}
          </tfoot>
        </table>

        {paid ? (
          <section className="slip-box">
            <div className="slip-label">Payment received</div>
            <dl className="pay-to-lines">
              {([['Paid by', methodName(paid.method)], ...paymentFacts(paid), ['Receipt', paid.receiptNumber], ['Received by HSGA', `${dayLabel(paid.decidedAt)}, ${paid.decidedBy ?? ''}`]] as [string, string | null][])
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
            </dl>
          </section>
        ) : b.status === 'cancelled' ? (
          <section className="slip-box">This slip was cancelled. Do not pay it.</section>
        ) : (
          <section className="slip-box">
            <div className="slip-label">Pay to</div>
            {b.payee ? <PayeeLines payee={b.payee} /> : <p>HSGA has not added its bank details yet. Ask HSGA before you pay.</p>}
            <p className="slip-small">
              Pay the full amount in one payment. For cash or a cheque, enter who is collecting it in the HSGA portal before you
              hand it over.
            </p>
          </section>
        )}
        <footer className="slip-small">Made by the HSGA Telangana portal. No signature is needed.</footer>
      </article>
    </div>
  );
}
