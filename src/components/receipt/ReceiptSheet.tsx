import { formatCurrency, formatDate, formatDateTime, formatPaymentMode } from "@/lib/utils";
import type { BillDetails } from "@/lib/bill";
import { DEFAULT_PAPER_SIZE, isRoll, type PaperSize } from "@/lib/receipt-paper";
import styles from "./ReceiptSheet.module.css";

/**
 * The receipt itself — identical on screen, on paper and in the standalone
 * print document. Nothing interactive lives in here, so the page that shows it
 * owns the buttons and this stays a pure rendering of the bill.
 *
 * The same markup serves an A4 sheet and a thermal roll; only `paper` differs,
 * and the stylesheet takes it from there. That keeps the two formats from ever
 * drifting apart on what a receipt actually says.
 */
export default function ReceiptSheet({
  bill,
  generatedAt,
  paper = DEFAULT_PAPER_SIZE,
}: {
  bill: BillDetails;
  /** Unix seconds. Passed in so nothing reads the clock during render. */
  generatedAt: number;
  /** Which printer this sheet is laid out for. */
  paper?: PaperSize;
}) {
  const isPooled = (bill.family?.memberCount || 1) > 1;
  const school = bill.schoolSettings;
  // `data-paper` is how ReceiptPageSize finds the sheet to measure.
  const paperClass = [
    styles.paper,
    isRoll(paper) ? styles.roll : "",
    paper === "58mm" ? styles.roll58 : "",
  ]
    .filter(Boolean)
    .join(" ");

  const lines: { label: string; value: number; sign?: "minus"; variant?: string }[] = [
    {
      label: isPooled ? "Total Owed (family pool)" : "Total Owed",
      value: bill.totalOwedBeforePayment,
    },
    { label: "Previous Payments", value: bill.totalPreviousPayments, sign: "minus" },
    { label: "Balance Before Payment", value: bill.balanceBeforePayment, variant: "subtotal" },
    { label: "This Payment", value: bill.amount, sign: "minus", variant: "payment" },
    { label: "Balance Remaining", value: bill.balanceRemaining, variant: "final" },
  ];

  return (
    <article className={paperClass} data-paper={paper}>
      <header className={styles.header}>
        <div className={styles.schoolInfo}>
          {school.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={school.logoUrl} alt="" className={styles.logo} />
          )}
          <div className={styles.schoolText}>
            <h1 className={styles.schoolName}>{school.name || "School"}</h1>
            {school.address && <p className={styles.schoolLine}>{school.address}</p>}
            {(school.phone || school.email) && (
              <p className={styles.schoolLine}>
                {school.phone && `Phone: ${school.phone}`}
                {school.phone && school.email && " · "}
                {school.email && `Email: ${school.email}`}
              </p>
            )}
          </div>
        </div>

        <div className={styles.title}>
          <h2>FEE RECEIPT</h2>
          <dl className={styles.titleMeta}>
            <div>
              <dt>Receipt No</dt>
              <dd>{bill.receiptNo}</dd>
            </div>
            <div>
              <dt>Date</dt>
              <dd>{formatDate(bill.paymentDate)}</dd>
            </div>
          </dl>
        </div>
      </header>

      <section className={styles.studentDetails}>
        <Detail label="Student Name" value={bill.student.name} />
        <Detail label="Admission No" value={bill.student.admissionNo} />
        <Detail
          label="Class & Section"
          value={[bill.student.studentClass, bill.student.section].filter(Boolean).join(" - ") || "-"}
        />
        <Detail label="Guardian Name" value={bill.student.guardianName || "-"} />
        {isPooled && (
          <Detail
            wide
            label="Family Account"
            value={bill.family.members.map((m) => `${m.name} (${m.admissionNo})`).join(", ")}
          />
        )}
      </section>

      {isPooled && (
        <p className={styles.poolNote}>
          Fees for these {bill.family.memberCount} siblings are billed as a single pooled
          account. This payment settles the pooled amount, regardless of which sibling it
          was collected under.
        </p>
      )}

      <table className={styles.amounts}>
        <thead>
          <tr>
            <th>Description</th>
            <th className={styles.amountCol}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr
              key={line.label}
              className={line.variant ? styles[line.variant] : undefined}
            >
              <td>{line.label}</td>
              <td className={styles.amountCol}>
                {line.sign === "minus" ? "- " : ""}
                {formatCurrency(line.value)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <section className={styles.paymentInfo}>
        <p>
          <strong>Payment Mode:</strong> <span>{formatPaymentMode(bill.paymentMode)}</span>
        </p>
        {bill.notes && (
          <p>
            <strong>Notes:</strong> <span>{bill.notes}</span>
          </p>
        )}
      </section>

      <footer className={styles.footer}>
        <div className={styles.timestamp}>Generated on: {formatDateTime(generatedAt)}</div>
        <div className={styles.signature}>
          <div className={styles.signatureLine} />
          <p>Authorized Signature</p>
        </div>
      </footer>
    </article>
  );
}

function Detail({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={`${styles.detailRow} ${wide ? styles.detailWide : ""}`}>
      <span>{label}:</span>
      <strong>{value}</strong>
    </div>
  );
}

