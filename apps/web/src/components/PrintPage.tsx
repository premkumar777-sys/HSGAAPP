import type { ReactNode } from 'react';
import { Link } from 'react-router';

import { Button } from '@/components/ui';

/** One A4 sheet with its Back and Print buttons. `fileName` is offered when saving as PDF. */
export function PrintPage({ back, fileName, children }: { back: string; fileName: string; children: ReactNode }) {
  const print = () => {
    const title = document.title;
    // Numbers such as HSGA/TS/2026-27/INV/0001 cannot be file names as they are.
    document.title = fileName.replaceAll('/', '-');
    window.addEventListener('afterprint', () => { document.title = title; }, { once: true });
    window.print();
  };
  return (
    <div className="print-shell">
      <div className="print-toolbar slip-toolbar no-print">
        <Link className="btn btn-outline" to={back}>
          Back
        </Link>
        <Button onClick={print}>Print / save as PDF</Button>
        <span className="muted small">Choose A4, portrait. To send it, choose “Save as PDF”.</span>
      </div>
      {children}
    </div>
  );
}
