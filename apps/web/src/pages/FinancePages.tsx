import { useCallback, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';

import { useAuth } from '@/auth/AuthContext';
import { ActionForm } from '@/components/ActionForm';
import { DataTable, ErrorAlert } from '@/components/DataTable';
import { ExportBar } from '@/components/ReportExport';
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from '@/components/ui';
import { useReportExport } from '@/hooks/useReportExport';
import { useServiceData } from '@/hooks/useServiceData';
import {
  billStatus,
  dayLabel,
  EXPENSE_CATEGORIES,
  EXPENSE_STATUS,
  FEE_LABELS,
  methodName,
  uniformStep,
} from '@/lib/billLabels';
import { STATE_OFFICE } from '@/lib/letterhead';
import { feePaise, rupeeNumber, rupees, rupeeText, toPaise } from '@/lib/money';
import type { ExportFormat, ReportFile } from '@/lib/reportFile';
import { BillBadges } from '@/pages/SchoolFeesPages';
import { financeService } from '@/services/financeService';
import { orgService } from '@/services/orgService';
import { reportService } from '@/services/reportService';
import type { BillStatus, ExpenseCategory, FeeType, FinanceSetup, Payee, ReportName, SchoolBill } from '@/services/types';

const istDate = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const today = () => istDate(new Date());
/** 1 April of the running financial year. */
const yearStart = () => {
  const [y, m] = today().split('-').map(Number);
  return `${m >= 4 ? y : y - 1}-04-01`;
};
const FEE_TYPES = Object.keys(FEE_LABELS) as FeeType[];

function useOrganisation(): string {
  return useAuth().session?.user.organisationId ?? '';
}

/** Records the export in the audit log, then saves the file. */
function useLoggedExport() {
  const state = useReportExport();
  return {
    state,
    save: (format: ExportFormat, report: ReportName, filters: Record<string, string>, file: ReportFile) =>
      void state.run(format, async () => {
        await reportService.logExport(report, { ...filters, format }, file.rows.length);
        return file;
      }),
  };
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

type Tab = 'overview' | 'bills' | 'expenses' | 'fees';
const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'bills', label: 'Slips and requests' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'fees', label: 'Fees and bank details' },
];

export function FinancePage() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'overview';
  return (
    <>
      <PageHeader
        title="Finance"
        description="Fees and uniforms for each school, the money received, and HSGA’s expenses. Only the Secretary, Treasurer and Super Admin see this."
        actions={can('finance.fees') ? <Button onClick={() => navigate('/finance/bill')}>Send fees to schools</Button> : undefined}
      />
      <div className="tabs" role="tablist" aria-label="Finance views">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`tab${tab === t.id ? ' tab-active' : ''}`}
            onClick={() => setParams({ tab: t.id }, { replace: true })}>
            {t.label}
          </button>
        ))}
      </div>
      {tab === 'overview' ? <Overview /> : tab === 'bills' ? <Bills /> : tab === 'expenses' ? <Expenses /> : <FeesAndBank />}
    </>
  );
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

function Money({ label, paise, hint }: { label: string; paise: number; hint?: string }) {
  return (
    <div className="card">
      <div className="card-body">
        <div className="stat-label">{label}</div>
        <div className="stat-value">{rupees(paise)}</div>
        {hint ? <div className="stat-hint">{hint}</div> : null}
      </div>
    </div>
  );
}

function Waiting({ label, count, to }: { label: string; count: number; to: string }) {
  return (
    <Link to={to} className="card" style={{ textDecoration: 'none' }}>
      <div className="card-body">
        <div className="stat-label">{label}</div>
        <div className="stat-value">{count}</div>
      </div>
    </Link>
  );
}

function Overview() {
  const organisationId = useOrganisation();
  const [from, setFrom] = useState(yearStart());
  const [to, setTo] = useState(today());
  const fetcher = useCallback(
    () => Promise.all([financeService.overview(organisationId, from, to), financeService.listBills()]),
    [organisationId, from, to],
  );
  const { data, loading, error, reload } = useServiceData(fetcher, 'Unable to load the totals.');
  const owing = useMemo(() => {
    const schools = new Map<string, { id: string; name: string; district: string; count: number; paise: number; since: string }>();
    for (const b of data?.[1] ?? []) {
      if (b.status !== 'unpaid' || b.totalPaise === null || !b.issuedAt) continue;
      const s = schools.get(b.schoolId) ?? { id: b.schoolId, name: b.schoolName, district: b.districtName, count: 0, paise: 0, since: b.issuedAt };
      s.count += 1;
      s.paise += b.totalPaise;
      if (b.issuedAt < s.since) s.since = b.issuedAt;
      schools.set(b.schoolId, s);
    }
    return [...schools.values()].sort((a, b) => a.since.localeCompare(b.since));
  }, [data]);

  if (loading && !data) return <LoadingState />;
  if (error || !data) return <ErrorState message={error ?? 'Unable to load.'} onRetry={reload} />;
  const [o] = data;

  return (
    <>
      <h2 className="dashboard-heading">Waiting for HSGA</h2>
      <div className="stats">
        <Waiting label="Uniform requests to approve" count={o.requests} to="/finance?tab=bills&status=requested" />
        <Waiting label="Payments to check" count={o.paymentsToCheck} to="/finance?tab=bills&status=payment_sent" />
        <Waiting label="Uniforms to send" count={o.uniformsToSend} to="/finance?tab=bills&status=to_send" />
        <Waiting label="Expenses to approve" count={o.expensesToApprove} to="/finance?tab=expenses" />
      </div>

      <h2 className="dashboard-heading">Money</h2>
      <div className="toolbar toolbar-wrap">
        <div className="field field-inline">
          <label htmlFor="fin-from">From</label>
          <input id="fin-from" className="input" type="date" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} />
        </div>
        <div className="field field-inline">
          <label htmlFor="fin-to">To</label>
          <input id="fin-to" className="input" type="date" value={to} min={from} max={today()} onChange={(e) => e.target.value && setTo(e.target.value)} />
        </div>
      </div>
      <div className="stats">
        <Money label="Received" paise={o.collectedPaise} hint="Confirmed by HSGA, in these dates" />
        <Money label="Spent" paise={o.spentPaise} hint="Approved expenses, in these dates" />
        <Money label="Balance" paise={o.balancePaise} hint="All money received less all spent" />
        <Money
          label="Still to come from schools"
          paise={o.toBePaidPaise}
          hint={o.onTheWayPaise ? `${rupees(o.onTheWayPaise)} of it is being checked` : undefined}
        />
      </div>

      <h2 className="dashboard-heading">Schools that have not paid</h2>
      <div className="card">
        {owing.length === 0 ? (
          <EmptyState title="Every slip has been paid or is being checked" />
        ) : (
          <DataTable
            rows={owing}
            columns={[
              {
                header: 'School',
                cell: (s) => (
                  <div>
                    <Link to={`/finance?tab=bills&status=unpaid&search=${encodeURIComponent(s.name)}`}>{s.name}</Link>
                    <div className="muted small">{s.district}</div>
                  </div>
                ),
              },
              { header: 'Slips', numeric: true, cell: (s) => s.count },
              { header: 'To pay', numeric: true, cell: (s) => rupees(s.paise) },
              { header: 'Since', cell: (s) => dayLabel(s.since) },
            ]}
          />
        )}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Slips and requests
// ---------------------------------------------------------------------------

type BillFilter = BillStatus | 'to_send' | 'all';
const FILTERS: Record<BillFilter, string> = {
  all: 'All',
  requested: 'Requests to approve',
  unpaid: 'To be paid',
  payment_sent: 'Payments to check',
  completed: 'Completed',
  to_send: 'Uniforms to be sent',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
};
const fits = (b: SchoolBill, f: BillFilter) =>
  f === 'all' || (f === 'to_send' ? b.kind === 'uniform' && b.status === 'completed' && !b.sentAt : b.status === f);

const fetchBills = () => financeService.listBills();

function Bills() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const filter: BillFilter = (params.get('status') as BillFilter | null) ?? 'all';
  const search = params.get('search') ?? '';
  const { data, loading, error, reload } = useServiceData(fetchBills, 'Unable to load the slips.');
  const exporter = useLoggedExport();
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data ?? []).filter(
      (b) =>
        fits(b, filter) &&
        (!q || [b.schoolName, b.districtName, b.billNumber ?? '', b.summary, b.collectorName ?? ''].some((t) => t.toLowerCase().includes(q))),
    );
  }, [data, filter, search]);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;
  const total = rows.reduce((sum, b) => sum + (b.totalPaise ?? 0), 0);

  const onExport = (format: ExportFormat) =>
    exporter.save(format, 'school_fees', { status: filter, ...(search.trim() ? { search: search.trim() } : {}) }, {
      title: 'School fees and uniforms',
      name: 'school-fees',
      details: [
        ['Status', FILTERS[filter]],
        ...(search.trim() ? ([['Search', search.trim()]] as [string, string][]) : []),
        ['Total', rupees(total)],
      ],
      headers: ['Slip', 'School', 'District', 'For', 'Amount (₹)', 'Status', 'Uniforms', 'Date', 'Paid by', 'Collected by', 'Completed on'],
      rows: rows.map((b) => [
        b.billNumber, b.schoolName, b.districtName, b.summary, rupeeNumber(b.totalPaise), billStatus(b).label, uniformStep(b),
        istDate(new Date(b.issuedAt ?? b.createdAt)), b.method ? methodName(b.method) : null, b.collectorName,
        b.completedAt ? istDate(new Date(b.completedAt)) : null,
      ]),
    });

  return (
    <>
      <div className="toolbar toolbar-wrap">
        <div className="field field-inline">
          <label htmlFor="bills-status">Show</label>
          <select id="bills-status" className="input" value={filter} onChange={(e) => set('status', e.target.value)}>
            {Object.entries(FILTERS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="field field-inline">
          <label htmlFor="bills-search">Search</label>
          <input
            id="bills-search"
            className="input"
            type="search"
            placeholder="School, slip number or collector"
            value={search}
            onChange={(e) => set('search', e.target.value)}
          />
        </div>
        {can('finance.school') ? (
          <Link className="btn btn-outline" to="/fees/request">
            Enter a uniform request
          </Link>
        ) : null}
      </div>
      <div className="card">
        <ExportBar count={rows.length} label={`${rows.length === 1 ? 'line' : 'lines'}, ${rupees(total)}`} state={exporter.state} onExport={onExport} />
        {rows.length === 0 ? (
          <EmptyState title="Nothing here" description="Uniform requests from schools and the fees you send them are listed here." />
        ) : (
          <DataTable
            rows={rows}
            rowHref={(b) => `/fees/${b.id}`}
            columns={[
              {
                header: 'School',
                cell: (b) => (
                  <div>
                    <Link to={`/fees/${b.id}`}>{b.schoolName}</Link>
                    <div className="muted small">{b.districtName}</div>
                  </div>
                ),
              },
              {
                header: 'For',
                cell: (b) => (
                  <div>
                    {b.summary}
                    <div className="muted small">
                      {b.billNumber ? `${b.billNumber} · ` : ''}
                      {dayLabel(b.issuedAt ?? b.createdAt)}
                    </div>
                  </div>
                ),
              },
              { header: 'Amount', numeric: true, cell: (b) => (b.totalPaise === null ? '—' : rupees(b.totalPaise)) },
              {
                header: 'Status',
                cell: (b) => (
                  <>
                    <BillBadges bill={b} />
                    {b.status === 'payment_sent' && b.collectorName ? (
                      <div className="muted small">
                        {b.collectorName}, {dayLabel(b.handoverAt)}
                      </div>
                    ) : null}
                    {b.status === 'payment_sent' && b.receiverMatches === false ? (
                      <div className="field-error">Not HSGA’s account</div>
                    ) : null}
                  </>
                ),
              },
            ]}
          />
        )}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Sending fees to schools
// ---------------------------------------------------------------------------

type FeeRow = { key: number; feeType: FeeType; description: string; quantity: string; price: string };

export function BillSchoolsPage() {
  const organisationId = useOrganisation();
  const fetcher = useCallback(
    () => Promise.all([orgService.getSchools(), financeService.setup(organisationId)]),
    [organisationId],
  );
  const { data, loading, error, reload } = useServiceData(fetcher, 'Unable to load the schools and fees.');
  if (loading && !data) return <LoadingState />;
  if (error || !data) return <ErrorState message={error ?? 'Unable to load.'} onRetry={reload} />;
  return <BillSchoolsForm schools={data[0]} setup={data[1]} />;
}

function BillSchoolsForm({ schools, setup }: { schools: Awaited<ReturnType<typeof orgService.getSchools>>; setup: FinanceSetup }) {
  const navigate = useNavigate();
  const [rows, setRows] = useState<FeeRow[]>([
    { key: 1, feeType: 'registration', description: '', quantity: '1', price: rupeeText(setup.rates.registration) },
  ]);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const q = search.trim().toLowerCase();
  const shown = schools.filter((s) => !q || s.name.toLowerCase().includes(q) || s.districtName.toLowerCase().includes(q));
  const allShown = shown.length > 0 && shown.every((s) => chosen.has(s.id));
  const amount = (r: FeeRow) => {
    const unit = feePaise(r.feeType, r.price);
    return unit !== null && /^[1-9]\d{0,3}$/.test(r.quantity.trim()) ? unit * Number(r.quantity) : null;
  };
  const each = rows.reduce((sum, r) => sum + (amount(r) ?? 0), 0);
  const change = (key: number, patch: Partial<FeeRow>) => setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const toggle = (ids: string[], on: boolean) =>
    setChosen((prev) => {
      const next = new Set(prev);
      for (const id of ids) if (on) next.add(id); else next.delete(id);
      return next;
    });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (rows.some((r) => amount(r) === null)) return setError('Enter how many and the price on every line.');
    if (each === 0) return setError('The total must be more than ₹0.');
    if (chosen.size === 0) return setError('Choose at least one school.');
    if (!window.confirm(`Send a slip of ${rupees(each)} to ${chosen.size} school${chosen.size === 1 ? '' : 's'}?`)) return;
    setBusy(true);
    try {
      await financeService.billSchools(
        [...chosen],
        rows.map((r) => ({ feeType: r.feeType, description: r.description.trim(), quantity: Number(r.quantity), unitPaise: feePaise(r.feeType, r.price) ?? 0 })),
        note.trim(),
      );
      navigate('/finance?tab=bills&status=unpaid', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the fees.');
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Send fees to schools" description="Each school you choose gets its own slip for the full amount." />
      <form onSubmit={(e) => void submit(e)} noValidate>
        <ErrorAlert message={error} />
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-body">
            <h2>Fees</h2>
            {rows.map((r, i) => (
              <div className="line-row fee-row" key={r.key}>
                <div className="field">
                  <label htmlFor={`fee-${r.key}`}>Fee</label>
                  <select
                    id={`fee-${r.key}`}
                    className="input"
                    value={r.feeType}
                    onChange={(e) => {
                      const feeType = e.target.value as FeeType;
                      change(r.key, { feeType, price: rupeeText(setup.rates[feeType]) });
                    }}>
                    {FEE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {FEE_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor={`fee-text-${r.key}`}>Details (optional)</label>
                  <input
                    id={`fee-text-${r.key}`}
                    className="input"
                    maxLength={150}
                    placeholder="e.g. Winter camp, 2026-27"
                    value={r.description}
                    onChange={(e) => change(r.key, { description: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`fee-qty-${r.key}`}>How many</label>
                  <input
                    id={`fee-qty-${r.key}`}
                    className="input"
                    inputMode="numeric"
                    maxLength={4}
                    value={r.quantity}
                    onChange={(e) => change(r.key, { quantity: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label htmlFor={`fee-price-${r.key}`}>Price of one (₹)</label>
                  <input
                    id={`fee-price-${r.key}`}
                    className="input"
                    inputMode="decimal"
                    value={r.price}
                    onChange={(e) => change(r.key, { price: e.target.value })}
                  />
                </div>
                {rows.length > 1 ? (
                  <Button type="button" variant="outline" aria-label={`Remove fee ${i + 1}`} onClick={() => setRows((prev) => prev.filter((x) => x.key !== r.key))}>
                    Remove
                  </Button>
                ) : null}
              </div>
            ))}
            {rows.length < 20 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setRows((prev) => [
                    ...prev,
                    { key: Math.max(...prev.map((r) => r.key)) + 1, feeType: 'exam', description: '', quantity: '1', price: rupeeText(setup.rates.exam) },
                  ])
                }>
                Add another fee
              </Button>
            ) : null}
          </div>
          <p className="bill-total">
            Each school pays <strong>{rupees(each)}</strong>
          </p>
        </div>

        <div className="card">
          <div className="card-body">
            <h2>Schools</h2>
            <div className="field">
              <label htmlFor="bill-school-search">Search</label>
              <input id="bill-school-search" className="input" type="search" placeholder="School or district" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <div className="school-picker">
              {shown.length > 0 ? (
                <label>
                  <input type="checkbox" checked={allShown} onChange={(e) => toggle(shown.map((s) => s.id), e.target.checked)} />
                  <strong>All {shown.length} shown</strong>
                </label>
              ) : null}
              {shown.map((s) => (
                <label key={s.id}>
                  <input type="checkbox" checked={chosen.has(s.id)} onChange={(e) => toggle([s.id], e.target.checked)} />
                  <span>
                    {s.name} <span className="muted small">{s.districtName}</span>
                  </span>
                </label>
              ))}
            </div>
            <div className="field">
              <label htmlFor="bill-note">Note for the schools (optional)</label>
              <input id="bill-note" className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <div className="action-row">
              <Button type="submit" loading={busy}>
                Send to {chosen.size} school{chosen.size === 1 ? '' : 's'}
              </Button>
              <Link className="btn btn-outline" to="/finance?tab=bills">
                Cancel
              </Link>
            </div>
          </div>
        </div>
      </form>
    </>
  );
}

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------

const EMPTY_EXPENSE = { category: 'camp' as ExpenseCategory, description: '', paidTo: '', amount: '', spentOn: '', billReference: '' };

function Expenses() {
  const organisationId = useOrganisation();
  const { can } = useAuth();
  const fetcher = useCallback(() => financeService.listExpenses(organisationId), [organisationId]);
  const { data, loading, error, reload } = useServiceData(fetcher, 'Unable to load the expenses.');
  const exporter = useLoggedExport();
  const [notice, setNotice] = useState('');
  const [adding, setAdding] = useState(false);

  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;

  const act = async (what: Promise<void>, done: string) => {
    await what;
    setNotice(done);
    reload();
  };

  const onExport = (format: ExportFormat) =>
    exporter.save(format, 'expenses', {}, {
      title: 'Expenses',
      name: 'expenses',
      details: [['Approved', rupees(data.filter((e) => e.status === 'approved').reduce((sum, e) => sum + e.amountPaise, 0))]],
      headers: ['Number', 'Spent on', 'Kind', 'For', 'Paid to', 'Bill number', 'Amount (₹)', 'Status', 'Entered by', 'Decided by'],
      rows: data.map((e) => [
        e.expenseNumber, e.spentOn, EXPENSE_CATEGORIES[e.category], e.description, e.paidTo, e.billReference,
        rupeeNumber(e.amountPaise), EXPENSE_STATUS[e.status].label, e.enteredBy, e.decidedBy,
      ]),
    });

  return (
    <>
      {notice ? (
        <div className="alert alert-success" role="status">
          {notice}
        </div>
      ) : null}
      {can('finance.record') ? (
        adding ? (
          <ExpenseForm
            organisationId={organisationId}
            onCancel={() => setAdding(false)}
            onSaved={() => {
              setAdding(false);
              setNotice('Saved. It counts after the Super Admin approves it.');
              reload();
            }}
          />
        ) : (
          <div className="toolbar">
            <Button onClick={() => setAdding(true)}>Add an expense</Button>
          </div>
        )
      ) : null}
      <div className="card">
        <ExportBar count={data.length} label={data.length === 1 ? 'expense' : 'expenses'} state={exporter.state} onExport={onExport} />
        {data.length === 0 ? (
          <EmptyState title="No expenses yet" description="Money HSGA spends is entered here and approved by the Super Admin." />
        ) : (
          <DataTable
            rows={data}
            columns={[
              {
                header: 'For',
                cell: (e) => (
                  <div>
                    {e.description}
                    <div className="muted small">
                      {e.expenseNumber} · {EXPENSE_CATEGORIES[e.category]} · {dayLabel(e.spentOn)}
                    </div>
                  </div>
                ),
              },
              {
                header: 'Paid to',
                cell: (e) => (
                  <div>
                    {e.paidTo}
                    {e.billReference ? <div className="muted small">Bill {e.billReference}</div> : null}
                  </div>
                ),
              },
              { header: 'Amount', numeric: true, cell: (e) => rupees(e.amountPaise) },
              {
                header: 'Status',
                cell: (e) => (
                  <>
                    <StatusBadge label={EXPENSE_STATUS[e.status].label} tone={EXPENSE_STATUS[e.status].tone} />
                    <div className="muted small wrap">
                      {e.status === 'submitted' ? `Entered by ${e.enteredBy}` : `${e.decidedBy ?? ''}, ${dayLabel(e.decidedAt)}`}
                      {e.reversalReason ?? e.decisionNote ? `: ${e.reversalReason ?? e.decisionNote}` : ''}
                    </div>
                  </>
                ),
              },
            ]}
            expanded={(e) =>
              can('finance.admin') && e.status === 'submitted' ? (
                e.mine ? (
                  <span className="muted">You entered this, so another Super Admin must approve it.</span>
                ) : (
                  <div className="action-row">
                    <ActionForm
                      label="Approve"
                      noteLabel="Note"
                      variant="primary"
                      onConfirm={(note) => act(financeService.decideExpense(e.id, true, note), `${e.expenseNumber} approved.`)}
                    />
                    <ActionForm
                      label="Reject"
                      noteLabel="Reason"
                      required
                      onConfirm={(note) => act(financeService.decideExpense(e.id, false, note), `${e.expenseNumber} rejected.`)}
                    />
                  </div>
                )
              ) : can('finance.admin') && e.status === 'approved' ? (
                <div className="action-row">
                  <ActionForm
                    label="Undo"
                    noteLabel="Reason"
                    required
                    onConfirm={(note) => act(financeService.undoExpense(e.id, note), `${e.expenseNumber} undone.`)}
                  />
                </div>
              ) : null
            }
          />
        )}
      </div>
    </>
  );
}

function ExpenseForm({ organisationId, onSaved, onCancel }: { organisationId: string; onSaved: () => void; onCancel: () => void }) {
  const [f, setF] = useState({ ...EMPTY_EXPENSE, spentOn: today() });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof f) => (e: { target: { value: string } }) => setF((prev) => ({ ...prev, [key]: e.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const amountPaise = toPaise(f.amount);
    if (f.description.trim().length < 3) return setError('Enter what the money was spent on.');
    if (f.paidTo.trim().length < 2) return setError('Enter who was paid.');
    if (amountPaise === null) return setError('Enter the amount in rupees.');
    setError('');
    setBusy(true);
    try {
      await financeService.addExpense(organisationId, {
        category: f.category,
        description: f.description.trim(),
        paidTo: f.paidTo.trim(),
        amountPaise,
        spentOn: f.spentOn,
        billReference: f.billReference.trim(),
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the expense.');
      setBusy(false);
    }
  };

  return (
    <form className="card" style={{ marginBottom: 16 }} onSubmit={(e) => void submit(e)} noValidate>
      <div className="card-body">
        <h2>Add an expense</h2>
        <ErrorAlert message={error} />
        <div className="form-grid form-grid-top">
          <div className="field">
            <label htmlFor="exp-category">Kind</label>
            <select id="exp-category" className="input" value={f.category} onChange={(e) => setF((prev) => ({ ...prev, category: e.target.value as ExpenseCategory }))}>
              {Object.entries(EXPENSE_CATEGORIES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="exp-for">What it was for</label>
            <input id="exp-for" className="input" maxLength={300} value={f.description} onChange={set('description')} />
          </div>
          <div className="field">
            <label htmlFor="exp-to">Paid to</label>
            <input id="exp-to" className="input" maxLength={120} value={f.paidTo} onChange={set('paidTo')} />
          </div>
          <div className="field">
            <label htmlFor="exp-amount">Amount (₹)</label>
            <input id="exp-amount" className="input" inputMode="decimal" value={f.amount} onChange={set('amount')} />
          </div>
          <div className="field">
            <label htmlFor="exp-on">Spent on</label>
            <input id="exp-on" className="input" type="date" max={today()} value={f.spentOn} onChange={set('spentOn')} />
          </div>
          <div className="field">
            <label htmlFor="exp-bill">Bill number (optional)</label>
            <input id="exp-bill" className="input" maxLength={60} value={f.billReference} onChange={set('billReference')} />
          </div>
        </div>
        <div className="action-row">
          <Button type="submit" loading={busy}>
            Save expense
          </Button>
          <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Fees and bank details
// ---------------------------------------------------------------------------

function FeesAndBank() {
  const organisationId = useOrganisation();
  const { can } = useAuth();
  const fetcher = useCallback(() => financeService.setup(organisationId), [organisationId]);
  const { data, loading, error, reload } = useServiceData(fetcher, 'Unable to load the fees.');
  if (loading && !data) return <div className="card"><LoadingState /></div>;
  if (error || !data) return <div className="card"><ErrorState message={error ?? 'Unable to load.'} onRetry={reload} /></div>;
  return (
    <>
      <RatesForm organisationId={organisationId} rates={data.rates} canEdit={can('finance.fees')} />
      <PayeeForm organisationId={organisationId} payee={data.payee} canEdit={can('finance.admin')} />
    </>
  );
}

function RatesForm({ organisationId, rates, canEdit }: { organisationId: string; rates: FinanceSetup['rates']; canEdit: boolean }) {
  const [values, setValues] = useState(() => Object.fromEntries(FEE_TYPES.map((t) => [t, rupeeText(rates[t])])) as Record<FeeType, string>);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setNotice('');
    const filled = FEE_TYPES.filter((t) => values[t].trim());
    if (filled.some((t) => feePaise(t, values[t]) === null)) return setError('Enter each fee in rupees, for example 500.');
    if (filled.length === 0) return setError('Enter at least one fee.');
    setError('');
    setBusy(true);
    try {
      await financeService.setRates(organisationId, Object.fromEntries(filled.map((t) => [t, feePaise(t, values[t]) ?? 0])));
      setNotice('Fees saved. Slips already sent keep their old price.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the fees.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" style={{ marginBottom: 16 }} onSubmit={(e) => void save(e)} noValidate>
      <div className="card-body">
        <h2>Fees</h2>
        <p className="muted">These are filled in for you when you approve uniforms or send fees; you can still change the price on one slip. Enter 0 for scarf and badge if it is included with the other fees.</p>
        <ErrorAlert message={error} />
        {notice ? (
          <div className="alert alert-success" role="status">
            {notice}
          </div>
        ) : null}
        <div className="form-grid form-grid-top">
          {FEE_TYPES.map((t) => (
            <div className="field" key={t}>
              <label htmlFor={`rate-${t}`}>{FEE_LABELS[t]} (₹)</label>
              <input
                id={`rate-${t}`}
                className="input"
                inputMode="decimal"
                placeholder="Not set"
                disabled={!canEdit}
                value={values[t]}
                onChange={(e) => setValues((prev) => ({ ...prev, [t]: e.target.value }))}
              />
            </div>
          ))}
        </div>
        {canEdit ? (
          <Button type="submit" loading={busy}>
            Save fees
          </Button>
        ) : (
          <p className="muted">The Super Admin or Secretary sets the fees.</p>
        )}
      </div>
    </form>
  );
}

const NO_PAYEE: Payee = { payeeName: '', bankName: '', accountNumber: '', ifsc: '', upiId: '', address: '', officePhone: '', officeEmail: '', website: '' };

function PayeeForm({ organisationId, payee, canEdit }: { organisationId: string; payee: Payee | null; canEdit: boolean }) {
  // Empty office details start with those on HSGA's letterhead; they count once saved.
  const saved = payee ?? NO_PAYEE;
  const [f, setF] = useState<Payee>({
    ...saved,
    address: saved.address || STATE_OFFICE.address,
    officePhone: saved.officePhone || STATE_OFFICE.phone,
    officeEmail: saved.officeEmail || STATE_OFFICE.email,
  });
  const toSave = !saved.address || !saved.officePhone || !saved.officeEmail;
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const input = (id: keyof Payee, label: string, maxLength = 120) => (
    <div className="field">
      <label htmlFor={`payee-${id}`}>{label}</label>
      <input
        id={`payee-${id}`}
        className="input"
        maxLength={maxLength}
        disabled={!canEdit}
        autoComplete="off"
        value={f[id]}
        onChange={(e) => setF((prev) => ({ ...prev, [id]: e.target.value }))}
      />
    </div>
  );

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setNotice('');
    if (f.payeeName.trim().length < 2) return setError('Enter the account holder’s name.');
    if (!f.accountNumber.trim() && !f.upiId.trim()) return setError('Enter a bank account or a UPI ID.');
    setError('');
    setBusy(true);
    try {
      await financeService.setPayee(organisationId, f);
      setNotice('Saved. Every unpaid slip now shows these details.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the bank details.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card" onSubmit={(e) => void save(e)} noValidate>
      <div className="card-body">
        <h2>HSGA’s bank and contact details</h2>
        <p className="muted">Printed on every slip, so schools pay the right account. Check every digit before you save.</p>
        {!payee && !notice ? <div className="alert alert-info">Not added yet: slips cannot tell schools where to pay.</div> : null}
        <ErrorAlert message={error} />
        {notice ? (
          <div className="alert alert-success" role="status">
            {notice}
          </div>
        ) : null}
        <div className="form-grid form-grid-top">
          {input('payeeName', 'Account holder’s name')}
          {input('upiId', 'UPI ID', 100)}
          {input('bankName', 'Bank and branch')}
          {input('accountNumber', 'Account number', 24)}
          {input('ifsc', 'IFSC', 14)}
        </div>
        <h3>Printed at the top of invoices and receipts</h3>
        <p className="muted">
          Save these before you mark the first payment completed: a receipt always keeps the details of the day it was made.
        </p>
        {canEdit && toSave && !notice ? (
          <div className="alert alert-info">
            Filled in from HSGA’s letterhead but not saved yet. Check them, add the bank details above, then press Save details.
          </div>
        ) : null}
        <div className="form-grid form-grid-top">
          {input('address', 'HSGA office address', 300)}
          {input('officePhone', 'Phone', 80)}
          {input('officeEmail', 'Email')}
          {input('website', 'Website (receipts only)')}
        </div>
        {canEdit ? (
          <Button type="submit" loading={busy}>
            Save details
          </Button>
        ) : (
          <p className="muted">Only the Super Admin can change these.</p>
        )}
      </div>
    </form>
  );
}
