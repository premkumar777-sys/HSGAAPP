import { useCallback } from 'react';
import type { ReactNode } from 'react';
import { Link, useParams } from 'react-router';

import emblem from '@/assets/hsga-emblem.png';
import { Button, ErrorState, LoadingState } from '@/components/ui';
import { useServiceData } from '@/hooks/useServiceData';
import { dateDigits, isOnline, RECEIPT_METHOD } from '@/lib/billLabels';
import { rupeesExact, rupeesInWords } from '@/lib/money';
import { financeService } from '@/services/financeService';

/** "Label: value" on one line, left out when there is no value. */
function Fact({ label, children }: { label: string; children: ReactNode }) {
  if (children === null || children === undefined || children === '') return null;
  return (
    <div>
      <dt>{label}:</dt> <dd>{children}</dd>
    </div>
  );
}

/** Indian school and money years both read April to March here: May 2026 is 2026-2027. */
function yearOf(issuedAt: string | null): string | null {
  if (!issuedAt) return null;
  const [year, month] = new Date(issuedAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }).split('-').map(Number);
  const start = month >= 4 ? year : year - 1;
  return `${start}-${start + 1}`;
}

/**
 * The payment receipt, laid out like the sample HSGA sent on 26 Dec 2026.
 * Waiting for HSGA's answers: seal, signature and the QR code.
 */
export function ReceiptPage() {
  const { billId = '' } = useParams();
  const fetcher = useCallback(() => financeService.bill(billId), [billId]);
  const { data: b, loading, error, reload } = useServiceData(fetcher, 'Receipt not found, or it is not for your school.');

  if (loading && !b) return <LoadingState />;
  if (error || !b) return <ErrorState message={error ?? 'Receipt not found.'} onRetry={reload} />;
  const payment = b.payments.find((p) => p.status === 'confirmed');
  const receipt = b.receipt;
  if (!receipt || !payment) {
    return <ErrorState message="The receipt is made when HSGA marks the payment completed." onRetry={reload} />;
  }

  const { school, hsga } = receipt;
  const online = isOnline(payment.method);
  const paidOn = dateDigits(online ? payment.paidOn : payment.handoverAt);
  // HSGA's bank only when the money went to the account on the slip.
  const bank = payment.method === 'bank' && payment.receiverMatches ? hsga.bank_name : payment.chequeBank;

  const print = () => {
    const title = document.title;
    document.title = `${receipt.number.replaceAll('/', '-')} ${school.name}`;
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

      <article className="receipt" aria-label={`Receipt ${receipt.number}`}>
        <header className="receipt-head">
          <img src={emblem} alt="" />
          <div className="receipt-org">Hindustan Scouts and Guides Association</div>
          <div className="receipt-branch">Telangana State</div>
          <dl className="receipt-contact">
            <Fact label="State Headquarters">{hsga.address}</Fact>
            <div className="receipt-inline">
              <Fact label="Contact">{hsga.phone}</Fact>
              <Fact label="Email">{hsga.email}</Fact>
              <Fact label="Website">{hsga.website}</Fact>
            </div>
            {hsga.account_number ? (
              <div className="receipt-inline">
                <Fact label="Bank details">{hsga.bank_name}</Fact>
                <Fact label="A/C No">{hsga.account_number}</Fact>
                <Fact label="IFSC">{hsga.ifsc}</Fact>
              </div>
            ) : null}
          </dl>
        </header>

        <div className="receipt-band">
          <h1>Official Digital Payment Receipt</h1>
          <div>Digitally generated receipt • Valid without physical seal</div>
        </div>

        <div className="receipt-body">
          <dl className="receipt-box receipt-split">
            <div>
              <Fact label="Receipt Number">{receipt.number}</Fact>
              <Fact label="Payment Date">{paidOn}</Fact>
              <Fact label="Invoice Reference">{b.billNumber}</Fact>
              <Fact label="Invoice Date">{dateDigits(b.issuedAt)}</Fact>
            </div>
            <div>
              <Fact label="School Code / HSGA ID">{school.number}</Fact>
              <Fact label="Academic Year">{yearOf(b.issuedAt)}</Fact>
              <Fact label="Payment Status">
                <strong className="receipt-paid">✓ PAID • VERIFIED</strong>
              </Fact>
              {online ? <Fact label="Transaction ID / UTR">{payment.referenceNumber}</Fact> : null}
              <Fact label="Cheque Number">{payment.chequeNumber}</Fact>
              <Fact label="Collected By">{payment.collectorName}</Fact>
            </div>
          </dl>

          <section className="receipt-box receipt-school">
            <h2>Affiliated school details</h2>
            <dl>
              <Fact label="School Name">{school.name}</Fact>
              <Fact label="School Address">{[school.address, school.pin_code].filter(Boolean).join(' - ')}</Fact>
              <div className="receipt-inline">
                <Fact label="District">{school.district}</Fact>
                <Fact label="Mandal">{school.mandal}</Fact>
              </div>
              <Fact label="Principal / Headmaster">{school.principal}</Fact>
              <Fact label="Contact Person">{school.contact_person}</Fact>
              <div className="receipt-inline">
                <Fact label="Mobile Number">{school.phone}</Fact>
                <Fact label="Email Address">{school.email}</Fact>
              </div>
            </dl>
          </section>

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
                <td colSpan={4}>Total amount received:</td>
                <td>{rupeesExact(payment.amountPaise)}</td>
              </tr>
            </tfoot>
          </table>

          <dl className="receipt-box">
            <Fact label="Amount in Words">{rupeesInWords(payment.amountPaise)}</Fact>
            <div className="receipt-inline">
              <Fact label="Payment Mode">{RECEIPT_METHOD[payment.method]}</Fact>
              <Fact label="Bank Name">{bank}</Fact>
              <Fact label="Payment Date">{paidOn}</Fact>
            </div>
            <div className="receipt-inline">
              <Fact label="Amount Received">{rupeesExact(payment.amountPaise)}</Fact>
              <Fact label="Balance on this invoice">{rupeesExact((b.totalPaise ?? 0) - payment.amountPaise)}</Fact>
            </div>
          </dl>

          <div className="receipt-sign">
            <p>
              This is a digitally generated official payment receipt of Hindustan Scouts and Guides Association, Telangana State.
            </p>
            <div>
              <div>Payment confirmed by</div>
              <strong>{payment.decidedBy}</strong>
              <div>
                for Hindustan Scouts and Guides Association, Telangana State, on {dateDigits(receipt.issuedAt)}
              </div>
            </div>
          </div>

          <footer>
            <div>Thank you for your contribution to the Hindustan Scouts and Guides Association, Telangana State.</div>
            <div>
              Your support helps us promote discipline, leadership, character development, community service and responsible
              citizenship among students.
            </div>
          </footer>
        </div>
      </article>
    </div>
  );
}
