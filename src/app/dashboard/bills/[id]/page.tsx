'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/utils';
import styles from './receipt.module.css';

interface ExtraCharge {
  id: string;
  description: string;
  amount: number;
  studentName?: string;
}

interface FamilyMember {
  id: string;
  name: string;
  admissionNo: string;
  studentClass?: string | null;
  section?: string | null;
  totalFee: number;
}

interface BillDetails {
  id: string;
  receiptNo: string;
  amount: number;
  paymentDate: number;
  paymentMode: string;
  notes: string;
  student: {
    name: string;
    admissionNo: string;
    studentClass: string;
    section: string;
    guardianName: string;
    totalFee: number;
  };
  family: {
    memberCount: number;
    members: FamilyMember[];
    currentBalance: number;
  };
  baseFeeTotal: number;
  extraChargesDetails: ExtraCharge[];
  totalOwedBeforePayment: number;
  totalPreviousPayments: number;
  balanceBeforePayment: number;
  balanceRemaining: number;
  schoolSettings: {
    name: string;
    address: string;
    email: string;
    phone: string;
    logoUrl?: string;
  };
}

export default function ReceiptPage() {
  const { id } = useParams();
  const router = useRouter();
  const [bill, setBill] = useState<BillDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchBill = async () => {
      try {
        const res = await fetch(`/api/bills/${id}`);
        if (!res.ok) {
          throw new Error('Failed to fetch bill details');
        }
        const data = await res.json();
        setBill(data);
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    if (id) {
      fetchBill();
    }
  }, [id]);

  if (loading) {
    return <div className={styles.loading}>Loading receipt...</div>;
  }

  if (error || !bill) {
    return (
      <div className={styles.error}>
        <p>{error || 'Bill not found'}</p>
        <button onClick={() => router.push('/dashboard/bills')} className={styles.backBtn}>
          Back to Bills
        </button>
      </div>
    );
  }

  const isPooled = (bill.family?.memberCount || 1) > 1;

  return (
    <div className={styles.pageContainer}>
      <div className={styles.receiptPaper}>
        <div className={styles.receiptHeader}>
          <div className={styles.schoolInfo}>
            {bill.schoolSettings.logoUrl && (
              <img src={bill.schoolSettings.logoUrl} alt="Logo" className={styles.schoolLogo} />
            )}
            <div>
              <h1 className={styles.schoolName}>{bill.schoolSettings.name || 'GPS School'}</h1>
              <p className={styles.schoolAddress}>{bill.schoolSettings.address}</p>
              <p className={styles.schoolContact}>
                {bill.schoolSettings.phone && `Phone: ${bill.schoolSettings.phone} `}
                {bill.schoolSettings.email && `| Email: ${bill.schoolSettings.email}`}
              </p>
            </div>
          </div>
          <div className={styles.receiptTitle}>
            <h2>FEE RECEIPT</h2>
            <div className={styles.receiptMeta}>
              <p><span>Receipt No:</span> <strong>{bill.receiptNo}</strong></p>
              <p><span>Date:</span> <strong>{formatDate(bill.paymentDate)}</strong></p>
            </div>
          </div>
        </div>

        <div className={styles.studentDetails}>
          <div className={styles.detailRow}>
            <span>Student Name:</span>
            <strong>{bill.student.name}</strong>
          </div>
          <div className={styles.detailRow}>
            <span>Admission No:</span>
            <strong>{bill.student.admissionNo}</strong>
          </div>
          <div className={styles.detailRow}>
            <span>Class & Section:</span>
            <strong>{bill.student.studentClass} - {bill.student.section}</strong>
          </div>
          <div className={styles.detailRow}>
            <span>Guardian Name:</span>
            <strong>{bill.student.guardianName}</strong>
          </div>
          {isPooled && (
            <div className={`${styles.detailRow} ${styles.detailRowWide}`}>
              <span>Family Account:</span>
              <strong>
                {bill.family.members
                  .map((m) => `${m.name} (${m.admissionNo})`)
                  .join(', ')}
              </strong>
            </div>
          )}
        </div>

        {isPooled && (
          <p className={styles.poolNote}>
            Fees for these {bill.family.memberCount} siblings are billed as a single pooled
            account. This payment settles the pooled amount, regardless of which
            sibling it was collected under.
          </p>
        )}

        <table className={styles.paymentTable}>
          <thead>
            <tr>
              <th>Description</th>
              <th className={styles.amountCol}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {isPooled ? (
              bill.family.members.map((member) => (
                <tr key={member.id}>
                  <td>Base Fee ({member.name})</td>
                  <td className={styles.amountCol}>{formatCurrency(member.totalFee)}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td>Base Fee</td>
                <td className={styles.amountCol}>{formatCurrency(bill.baseFeeTotal)}</td>
              </tr>
            )}
            {bill.extraChargesDetails.map((charge) => (
              <tr key={charge.id}>
                <td>
                  Extra: {charge.description}
                  {isPooled && charge.studentName ? ` (${charge.studentName})` : ''}
                </td>
                <td className={styles.amountCol}>{formatCurrency(charge.amount)}</td>
              </tr>
            ))}
            <tr className={styles.summaryRow}>
              <td>Total Owed{isPooled ? ' (family pool)' : ''}</td>
              <td className={styles.amountCol}>{formatCurrency(bill.totalOwedBeforePayment)}</td>
            </tr>
            <tr className={styles.summaryRow}>
              <td>Previous Payments</td>
              <td className={styles.amountCol}>- {formatCurrency(bill.totalPreviousPayments)}</td>
            </tr>
            <tr className={styles.balanceRow}>
              <td>Balance Before Payment</td>
              <td className={styles.amountCol}>{formatCurrency(bill.balanceBeforePayment)}</td>
            </tr>
            <tr className={styles.thisPaymentRow}>
              <td><strong>This Payment</strong></td>
              <td className={styles.amountCol}><strong>- {formatCurrency(bill.amount)}</strong></td>
            </tr>
            <tr className={styles.finalBalanceRow}>
              <td>Balance Remaining</td>
              <td className={styles.amountCol}>{formatCurrency(bill.balanceRemaining)}</td>
            </tr>
          </tbody>
        </table>

        <div className={styles.paymentInfo}>
          <p><strong>Payment Mode:</strong> <span style={{textTransform: 'capitalize'}}>{bill.paymentMode}</span></p>
          {bill.notes && <p><strong>Notes:</strong> {bill.notes}</p>}
        </div>

        <div className={styles.receiptFooter}>
          <div className={styles.timestamp}>
            Generated on: {formatDateTime(Math.floor(Date.now() / 1000))}
          </div>
          <div className={styles.signatureBox}>
            <div className={styles.signatureLine}></div>
            <p>Authorized Signature</p>
          </div>
        </div>
      </div>
      
      <div className={styles.bottomActions}>
        <button onClick={() => router.push('/dashboard/bills')} className={styles.bottomBackBtn}>
          ← Back
        </button>
        <button onClick={() => window.print()} className={styles.bottomPrintBtn}>
          Print Receipt
        </button>
      </div>
    </div>
  );
}
