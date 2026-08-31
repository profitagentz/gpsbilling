'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { ArrowLeft, Download, Printer } from 'lucide-react';
import styles from './receipt.module.css';
import Button from '@/components/ui/Button';
import LinkButton from '@/components/ui/LinkButton';
import ReceiptSheet from '@/components/receipt/ReceiptSheet';
import PaperSizePicker from '@/components/receipt/PaperSizePicker';
import ReceiptPageSize from '@/components/receipt/ReceiptPageSize';
import { useReceiptActions } from '@/hooks/useReceiptActions';
import { usePaperSize } from '@/hooks/usePaperSize';
import type { BillDetails } from '@/lib/bill';

export default function ReceiptPage() {
  const { id } = useParams<{ id: string }>();
  const { downloadReceipt, printReceipt } = useReceiptActions();
  // The sheet below is laid out for whatever is selected here, so what is on
  // screen is what comes out of the printer.
  const [paper, setPaper] = usePaperSize();

  const [bill, setBill] = useState<BillDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();

    const run = async () => {
      try {
        const res = await fetch(`/api/bills/${id}`, { signal: controller.signal });
        if (res.status === 404) {
          setError('This receipt could not be found.');
          return;
        }
        if (!res.ok) throw new Error('Failed to fetch bill details');
        setBill(await res.json());
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error(err);
        setError(err instanceof Error ? err.message : 'Failed to fetch bill details');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    run();
    return () => controller.abort();
  }, [id]);

  if (loading) {
    return (
      <div className={styles.pageContainer} aria-busy="true" aria-label="Loading receipt">
        <div className={styles.skeletonPaper} />
      </div>
    );
  }

  if (error || !bill) {
    return (
      <div className={styles.errorState}>
        <p>{error || 'This receipt could not be found.'}</p>
        <LinkButton href="/dashboard/bills" variant="primary" icon={<ArrowLeft size={16} />}>
          Back to payments
        </LinkButton>
      </div>
    );
  }

  return (
    <div className={styles.pageContainer}>
      {/* Ctrl+P straight from this page gets the same page box as the button. */}
      <ReceiptPageSize paper={paper} />

      <div className={styles.actionsBar}>
        <LinkButton
          href="/dashboard/bills"
          variant="ghost"
          size="sm"
          icon={<ArrowLeft size={15} />}
        >
          <span className={styles.backLabel}>All payments</span>
        </LinkButton>

        <div className={styles.actionsGroup}>
          <PaperSizePicker value={paper} onChange={setPaper} compact />
          <Button
            size="sm"
            icon={<Download size={15} />}
            onClick={() => downloadReceipt(id)}
            loadingText="Preparing…"
          >
            Download
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon={<Printer size={15} />}
            onClick={() => printReceipt(id, paper)}
            loadingText="Opening…"
          >
            Print
          </Button>
        </div>
      </div>

      <ReceiptSheet bill={bill} generatedAt={bill.generatedAt} paper={paper} />

      <div className={styles.bottomActions}>
        <LinkButton href="/dashboard/bills" variant="secondary" icon={<ArrowLeft size={16} />} block>
          Back
        </LinkButton>
        <Button
          icon={<Download size={16} />}
          onClick={() => downloadReceipt(id)}
          loadingText="Preparing…"
          block
        >
          Download PDF
        </Button>
        <Button
          variant="primary"
          icon={<Printer size={16} />}
          onClick={() => printReceipt(id, paper)}
          loadingText="Opening…"
          block
        >
          Print Receipt
        </Button>
      </div>
    </div>
  );
}
