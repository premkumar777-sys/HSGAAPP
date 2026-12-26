import { useCallback } from 'react';
import { useParams } from 'react-router';

import emblem from '@/assets/hsga-emblem.png';
import { PrintPage } from '@/components/PrintPage';
import { ErrorState, LoadingState } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { dateDigits, isOnline, RECEIPT_METHOD, yearOf } from '@/lib/billLabels';
import { MOTTO, NAME_TELUGU, NATIONAL_OFFICE, RECOGNITION, STATE_OFFICE } from '@/lib/letterhead';
import { rupeesExact, rupeesInWords } from '@/lib/money';
import { financeService } from '@/services/financeService';
import { orgService } from '@/services/orgService';
import type { BillStatus, Receipt, SchoolBillDetail } from '@/services/types';

const STATUS: Partial<Record<BillStatus, string>> = {
  unpaid: 'TO BE PAID',
  payment_sent: 'PAYMENT BEING CHECKED',
  completed: 'PAID',
  cancelled: 'CANCELLED',
};

async function load(billId: string): Promise<{ bill: SchoolBillDetail; school: Receipt['school'] }> {
  const bill = await financeService.bill(billId);
  // Once paid, the school as it is on the receipt, so the two papers agree.
  if (bill.receipt) return { bill, school: bill.receipt.school };
  const { profile: p, districtName, hsgauid } = await orgService.getSchool(bill.schoolId);
  return {
    bill,
    school: {
      name: p.name, number: hsgauid ?? p.code, district: districtName, address: p.address, pin_code: p.pin_code,
      mandal: p.mandal, principal: p.principal_name, contact_person: p.coordinator_name, phone: p.contact_phone,
      email: p.contact_email,
    },
  };
}

/** Boxes of label and value, two across on paper and one on a phone. */
function Grid({ rows }: { rows: [label: string, value: string | null | undefined, className?: string][] }) {
  return (
    <dl className="invoice-grid">
      {rows.map(([label, value, className]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className={className}>{value || '-'}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The invoice a school pays, laid out like the sample HSGA sent on 26 Dec 2026. */
export function InvoicePage() {
  const { billId = '' } = useParams();
  const fetcher = useCallback(() => load(billId), [billId]);
  const { data, loading, error, reload } = useServiceData(fetcher, 'Invoice not found, or it is not for your school.');

  if (loading && !data) return <LoadingState />;
  if (error || !data) return <ErrorState message={error ?? 'Invoice not found.'} onRetry={reload} />;
  const { bill: b, school } = data;
  if (!b.billNumber || b.totalPaise === null) {
    return <ErrorState message="The invoice is made when HSGA approves the request." onRetry={reload} />;
  }
  const paid = b.payments.find((p) => p.status === 'confirmed');

  return (
    <PrintPage back={`/fees/${b.id}`} fileName={`${b.billNumber} ${school.name}`}>
      <article className="receipt invoice" aria-label={`Invoice ${b.billNumber}`}>
        <header className="receipt-head">
          <div className="invoice-motto">{MOTTO}</div>
          <img src={emblem} alt="" />
          <div className="invoice-telugu" lang="te">{NAME_TELUGU}</div>
          <div className="receipt-org">Hindustan Scouts and Guides Association Telangana</div>
          <div className="invoice-recognised">{RECOGNITION}</div>
          <div className="receipt-contact">
            <div>
              NHQ: {NATIONAL_OFFICE.address} | <span>Email: {NATIONAL_OFFICE.email}</span>
            </div>
            <div>
              SHQ: {b.payee?.address || STATE_OFFICE.address} |{' '}
              <span>Phone: {b.payee?.officePhone || STATE_OFFICE.phone}</span> |{' '}
              <span>Email: {b.payee?.officeEmail || STATE_OFFICE.email}</span>
            </div>
          </div>
        </header>
        <div className="receipt-band">
          <h1>Invoice</h1>
        </div>

        <h2>School information</h2>
        <Grid
          rows={[
            ['School Name', school.name, 'invoice-strong'],
            ['Invoice No.', b.billNumber, 'invoice-strong'],
            ['School Code / HSGA ID', school.number],
            ['Invoice Date', dateDigits(b.issuedAt)],
            ['Address', [school.address, school.pin_code].filter(Boolean).join(' - ')],
            ['District / Mandal', [school.district, school.mandal].filter(Boolean).join(' / ')],
            ['Principal / Headmaster', school.principal],
            ['Contact Person', school.contact_person],
            ['Contact No.', school.phone],
            ['Email Address', school.email],
            ['Academic Year', yearOf(b.issuedAt)],
            ['Payment Status', STATUS[b.status], paid ? 'invoice-strong receipt-paid' : 'invoice-strong'],
          ]}
        />

        <table>
          <thead>
            <tr>
              <th className="mid">S.No.</th>
              <th>Particulars</th>
              <th className="mid">Quantity</th>
              <th className="num">Rate (₹)</th>
              <th className="num">Amount (₹)</th>
            </tr>
          </thead>
          <tbody>
            {b.lines.map((l, i) => (
              <tr key={l.id}>
                <td className="mid">{i + 1}</td>
                <td>
                  {[l.label, l.size ? `size ${l.size}` : null].filter(Boolean).join(', ')}
                  {l.description ? ` (${l.description})` : ''}
                </td>
                <td className="mid">{l.quantity}</td>
                <td className="num">{rupeesExact(l.unitPaise ?? 0)}</td>
                <td className="num">
                  {rupeesExact(l.amountPaise ?? 0)}
                  {l.amountPaise === 0 ? ' (Included)' : ''}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4}>{b.status === 'unpaid' ? 'Total amount payable' : 'Total amount'}</td>
              <td>{rupeesExact(b.totalPaise)}</td>
            </tr>
          </tfoot>
        </table>
        <dl className="invoice-grid invoice-words">
          <div>
            <dt>Amount (in words)</dt>
            <dd>{rupeesInWords(b.totalPaise)}</dd>
          </div>
        </dl>

        {paid ? (
          <section>
            <h2>Payment received</h2>
            <Grid
              rows={[
                ['Payment Mode', RECEIPT_METHOD[paid.method]],
                ['Payment Date', dateDigits(isOnline(paid.method) ? paid.paidOn : paid.handoverAt)],
                isOnline(paid.method)
                  ? ['Transaction / Ref. No.', paid.referenceNumber]
                  : ['Collected By', paid.collectorName],
                ['Receipt No.', paid.receiptNumber],
              ]}
            />
          </section>
        ) : b.status === 'cancelled' ? (
          <p className="invoice-note">This invoice was cancelled. Do not pay it.</p>
        ) : b.status === 'payment_sent' ? (
          <p className="invoice-note">The school has entered its payment and HSGA is checking it. Do not pay again.</p>
        ) : (
          <section>
            <h2>Pay to</h2>
            {b.payee ? (
              <Grid
                rows={[
                  ['Account Name', b.payee.payeeName],
                  ['UPI ID', b.payee.upiId],
                  ['Bank and Branch', b.payee.bankName],
                  ['Account No.', b.payee.accountNumber],
                  ['IFSC', b.payee.ifsc],
                  ['Payment Mode', 'UPI, bank transfer, cash or cheque'],
                ]}
              />
            ) : (
              <p className="invoice-note">HSGA has not added its bank details yet. Ask HSGA before you pay.</p>
            )}
            <p className="invoice-note">
              Pay the full amount in one payment, then enter it in the HSGA portal. For cash or a cheque, enter who is
              collecting it before you hand it over.
            </p>
          </section>
        )}

        <div className="invoice-sign">
          <strong>Authorised Signatory</strong>
          <div>(Hindustan Scouts &amp; Guides Association Telangana)</div>
        </div>
        <footer>This is a system-generated invoice issued by Hindustan Scouts &amp; Guides Association Telangana.</footer>
      </article>
    </PrintPage>
  );
}
