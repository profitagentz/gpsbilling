"use client";

import { Download, Eye, Printer } from "lucide-react";
import Button from "@/components/ui/Button";
import LinkButton from "@/components/ui/LinkButton";
import { useReceiptActions } from "@/hooks/useReceiptActions";
import styles from "./ReceiptActions.module.css";

/**
 * View, Download and Print for one receipt, shown on every row of the payments
 * list. Download and Print work in place — neither one navigates away from the
 * list you are working through.
 */
export default function ReceiptActions({ billId, receiptNo }: { billId: string; receiptNo: string }) {
  const { downloadReceipt, printReceipt } = useReceiptActions();

  return (
    <div className={styles.actions}>
      <LinkButton
        href={`/dashboard/bills/${billId}`}
        size="sm"
        icon={<Eye size={15} />}
        title={`View receipt ${receiptNo}`}
      >
        <span className={styles.label}>View</span>
      </LinkButton>

      <Button
        size="sm"
        icon={<Download size={15} />}
        onClick={() => downloadReceipt(billId)}
        title={`Download receipt ${receiptNo} as PDF`}
        aria-label={`Download receipt ${receiptNo} as PDF`}
      >
        <span className={styles.label}>Download</span>
      </Button>

      <Button
        size="sm"
        icon={<Printer size={15} />}
        onClick={() => printReceipt(billId)}
        title={`Print receipt ${receiptNo}`}
        aria-label={`Print receipt ${receiptNo}`}
      >
        <span className={styles.label}>Print</span>
      </Button>
    </div>
  );
}
