"use client";

import Link from "next/link";
import DataTable from "@/components/ui/DataTable";
import { formatCurrency, formatDate } from "@/lib/utils";
import styles from "./dashboard.module.css";

export interface RecentPayment {
  id: string;
  receiptNo: string;
  paymentDate: number;
  studentName: string | null;
  studentClass: string | null;
  amount: number;
}

/**
 * Client half of the dashboard's recent-payments panel: the shared table needs
 * render functions per column, which cannot cross the server boundary, so the
 * server component hands down plain rows and this renders them.
 */
export default function RecentPaymentsTable({ payments }: { payments: RecentPayment[] }) {
  return (
    <DataTable
      rows={payments}
      rowKey={(payment) => payment.id}
      emptyMessage="No recent payments found."
      columns={[
        {
          key: "receiptNo",
          header: "Receipt No",
          render: (payment) => (
            <Link href={`/dashboard/bills/${payment.id}`} className={styles.receiptLink}>
              {payment.receiptNo}
            </Link>
          ),
        },
        {
          key: "student",
          header: "Student",
          primary: true,
          render: (payment) => payment.studentName || "Unknown",
        },
        {
          key: "class",
          header: "Class",
          hideOnMobile: true,
          render: (payment) => payment.studentClass || "-",
        },
        {
          key: "date",
          header: "Date",
          render: (payment) => formatDate(payment.paymentDate),
        },
        {
          key: "amount",
          header: "Amount",
          align: "right",
          render: (payment) => (
            <strong className={styles.amountPositive}>+{formatCurrency(payment.amount)}</strong>
          ),
        },
      ]}
    />
  );
}
