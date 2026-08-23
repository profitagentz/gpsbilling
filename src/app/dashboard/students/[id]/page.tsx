"use client";

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import styles from './student-detail.module.css';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import Link from 'next/link';

type Totals = {
  fee: number;
  charges: number;
  billed: number;
  paid: number;
  balance: number;
};

type FamilyMember = {
  id: string;
  name: string;
  admissionNo: string;
  studentClass?: string | null;
  section?: string | null;
  photoUrl?: string | null;
  totals: Totals;
};

export default function StudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [student, setStudent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showChargeModal, setShowChargeModal] = useState(false);

  const fetchStudent = useCallback(async () => {
    try {
      const res = await fetch(`/api/students/${id}`);
      if (res.ok) {
        setStudent(await res.json());
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (id) fetchStudent();
  }, [id, fetchStudent]);

  const handlePayment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());

    try {
      await fetch(`/api/students/${id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      setShowPaymentModal(false);
      await fetchStudent();
    } finally {
      setSaving(false);
    }
  };

  const handleCharge = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true);
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());

    try {
      await fetch(`/api/students/${id}/charges`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      setShowChargeModal(false);
      await fetchStudent();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const hasSiblings = (student?.siblings?.length || 0) > 0;
    const warning = hasSiblings
      ? "Are you sure you want to delete this student? Their fees, charges and the payments recorded under their name will be removed from the family's pooled account as well."
      : "Are you sure you want to delete this student? All related records (payments, siblings, etc.) will also be permanently deleted.";

    if (window.confirm(warning)) {
      setLoading(true);
      try {
        const res = await fetch(`/api/students/${id}`, { method: 'DELETE' });
        if (res.ok) {
          router.push('/dashboard/students');
        } else {
          setLoading(false);
          alert("Failed to delete student.");
        }
      } catch (error) {
        console.error(error);
        setLoading(false);
      }
    }
  };

  if (loading) return <div className={styles.loading}>Loading...</div>;
  if (!student) return <div className={styles.loading}>Student not found</div>;

  const members: FamilyMember[] = student.family?.members || [];
  const familyTotals: Totals = student.family?.totals || {
    fee: 0, charges: 0, billed: 0, paid: 0, balance: 0
  };
  const own: Totals = student.own || { fee: 0, charges: 0, billed: 0, paid: 0, balance: 0 };
  const isPooled = members.length > 1;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <button onClick={() => router.push('/dashboard/students')} className={styles.backBtn}>
          &larr; Back
        </button>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: '12px' }}>
          <button onClick={handleDelete} className={styles.dangerBtn}>
            Delete Student
          </button>
          <Link href={`/dashboard/students/${id}/edit`} className={styles.actionBtn}>
            Edit Student
          </Link>
        </div>
      </div>

      {isPooled && (
        <div className={styles.familySwitcher}>
          <span className={styles.switcherLabel}>Family accounts</span>
          <div className={styles.switcherTabs}>
            {members.map((member) => (
              <Link
                key={member.id}
                href={`/dashboard/students/${member.id}`}
                className={`${styles.switcherTab} ${member.id === id ? styles.switcherTabActive : ''}`}
              >
                {member.name}
                <span className={styles.switcherMeta}>
                  {member.studentClass ? `Class ${member.studentClass}` : member.admissionNo}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className={styles.content}>
        <div className={styles.leftCol}>
          <div className={styles.card}>
            <div className={styles.profileHeader}>
              {student.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={student.photoUrl} alt={student.name} className={styles.photoLarge} />
              ) : (
                <div className={styles.avatarLarge}>{(student.name || '?')[0].toUpperCase()}</div>
              )}
              <h2>{student.name}</h2>
              <p>Class {student.studentClass} {student.section}</p>
            </div>

            <div className={styles.detailsList}>
              <div className={styles.detailItem}><span>Admission No</span><span>{student.admissionNo}</span></div>
              <div className={styles.detailItem}><span>Roll No</span><span>{student.rollNo || '-'}</span></div>
              <div className={styles.detailItem}><span>PEN No</span><span>{student.penNo || '-'}</span></div>
              <div className={styles.detailItem}><span>Email</span><span>{student.email || '-'}</span></div>
              <div className={styles.detailItem}><span>Guardian</span><span>{student.guardianName || '-'}</span></div>
              <div className={styles.detailItem}><span>Phone</span><span>{student.guardianPhone || '-'}</span></div>
            </div>
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeaderFlex}>
              <h3>Siblings</h3>
              {isPooled && <span className={styles.pill}>Fees pooled</span>}
            </div>
            {student.siblings?.length > 0 ? (
              <div className={styles.siblingList}>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {student.siblings.map((sib: any) => {
                  const totals: Totals | undefined = members.find(m => m.id === sib.id)?.totals;
                  return (
                    <Link key={sib.id} href={`/dashboard/students/${sib.id}`} className={styles.siblingItem}>
                      <span className={styles.siblingName}>{sib.name}</span>
                      <span className={styles.siblingMeta}>
                        Class {sib.studentClass || '-'} • Adm {sib.admissionNo}
                      </span>
                      {totals && (
                        <span className={styles.siblingMeta}>
                          Billed under them: {formatCurrency(totals.billed)} • Collected: {formatCurrency(totals.paid)}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className={styles.emptyText}>No siblings linked.</p>
            )}
          </div>
        </div>

        <div className={styles.rightCol}>
          <div className={`${styles.card} ${styles.poolCard}`}>
            <div className={styles.cardHeaderFlex}>
              <h3>{isPooled ? 'Family Fee Pool' : 'Fee Overview'}</h3>
              {isPooled && (
                <span className={styles.pill}>{members.length} students pooled</span>
              )}
            </div>

            <div className={styles.outstandingBox}>
              <span>Total Outstanding {isPooled ? '(this student + siblings)' : ''}</span>
              <strong className={familyTotals.balance > 0 ? styles.textDanger : styles.textSuccess}>
                {formatCurrency(familyTotals.balance)}
              </strong>
              {isPooled && (
                <p className={styles.poolNote}>
                  Charges are recorded against each sibling, but every payment,
                  taken from any sibling&apos;s profile, settles this single pooled amount.
                </p>
              )}
            </div>

            <div className={styles.feeGrid}>
              <div className={styles.feeBox}>
                <span>{isPooled ? 'Pooled Base Fees' : 'Total Fee'}</span>
                <strong>{formatCurrency(familyTotals.fee)}</strong>
              </div>
              <div className={styles.feeBox}>
                <span>{isPooled ? 'Pooled Extra Charges' : 'Extra Charges'}</span>
                <strong>{formatCurrency(familyTotals.charges)}</strong>
              </div>
              <div className={styles.feeBox}>
                <span>{isPooled ? 'Pooled Payable' : 'Total Payable'}</span>
                <strong>{formatCurrency(familyTotals.billed)}</strong>
              </div>
              <div className={styles.feeBox}>
                <span>{isPooled ? 'Pooled Paid' : 'Total Paid'}</span>
                <strong className={styles.textSuccess}>{formatCurrency(familyTotals.paid)}</strong>
              </div>
            </div>

            {isPooled && (
              <div className={styles.breakdown}>
                <h4>Breakdown by student</h4>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Base Fee</th>
                      <th>Charges</th>
                      <th>Billed</th>
                      <th>Collected under</th>
                    </tr>
                  </thead>
                  <tbody>
                    {members.map((member) => (
                      <tr key={member.id} className={member.id === id ? styles.rowHighlight : ''}>
                        <td>
                          <Link href={`/dashboard/students/${member.id}`} className={styles.inlineLink}>
                            {member.name}
                          </Link>
                        </td>
                        <td>{formatCurrency(member.totals.fee)}</td>
                        <td>{formatCurrency(member.totals.charges)}</td>
                        <td>{formatCurrency(member.totals.billed)}</td>
                        <td>{formatCurrency(member.totals.paid)}</td>
                      </tr>
                    ))}
                    <tr className={styles.rowTotal}>
                      <td>Pool total</td>
                      <td>{formatCurrency(familyTotals.fee)}</td>
                      <td>{formatCurrency(familyTotals.charges)}</td>
                      <td>{formatCurrency(familyTotals.billed)}</td>
                      <td>{formatCurrency(familyTotals.paid)}</td>
                    </tr>
                  </tbody>
                </table>
                <p className={styles.poolNote}>
                  Per-student figures are only a record of what each charge was for and
                  who it belongs to. Money owed and money paid are settled as one pool.
                </p>
              </div>
            )}

            {!isPooled && (
              <div className={styles.breakdown}>
                <p className={styles.poolNote}>
                  Billed to this student: {formatCurrency(own.billed)} • Collected: {formatCurrency(own.paid)}
                </p>
              </div>
            )}
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeaderFlex}>
              <h3>Payment History {isPooled && <span className={styles.subTitle}>(whole family)</span>}</h3>
              <button onClick={() => setShowPaymentModal(true)} className={styles.actionBtn}>Record Payment</button>
            </div>

            {student.payments?.length > 0 ? (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Receipt No</th>
                    {isPooled && <th>Recorded under</th>}
                    <th>Mode</th>
                    <th>Notes</th>
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {student.payments.map((p: any) => (
                    <tr key={p.id} className={p.studentId === id ? styles.rowHighlight : ''}>
                      <td>{formatDateTime(p.paymentDate)}</td>
                      <td>
                        <Link href={`/dashboard/bills/${p.id}`} className={styles.inlineLink}>{p.receiptNo}</Link>
                      </td>
                      {isPooled && (
                        <td>
                          <Link href={`/dashboard/students/${p.studentId}`} className={styles.inlineLink}>
                            {p.studentName}
                          </Link>
                        </td>
                      )}
                      <td>{p.paymentMode}</td>
                      <td>{p.notes || '-'}</td>
                      <td>{formatCurrency(p.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className={styles.emptyText}>No payments recorded.</p>
            )}
          </div>

          <div className={styles.card}>
            <div className={styles.cardHeaderFlex}>
              <h3>Extra Charges {isPooled && <span className={styles.subTitle}>(whole family)</span>}</h3>
              <button onClick={() => setShowChargeModal(true)} className={styles.actionBtn}>Add Charge</button>
            </div>

            {student.extraCharges?.length > 0 ? (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Purpose</th>
                    {isPooled && <th>Charged to</th>}
                    <th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  {student.extraCharges.map((c: any) => (
                    <tr key={c.id} className={c.studentId === id ? styles.rowHighlight : ''}>
                      <td>{formatDateTime(c.dateAdded)}</td>
                      <td>{c.description}</td>
                      {isPooled && (
                        <td>
                          <Link href={`/dashboard/students/${c.studentId}`} className={styles.inlineLink}>
                            {c.studentName}
                          </Link>
                        </td>
                      )}
                      <td>{formatCurrency(c.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className={styles.emptyText}>No extra charges.</p>
            )}
          </div>
        </div>
      </div>

      {showPaymentModal && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <h3>Record Payment</h3>
            <p className={styles.modalNote}>
              {isPooled
                ? `This payment reduces the pooled outstanding of ${members.length} siblings (currently ${formatCurrency(familyTotals.balance)}).`
                : `Current outstanding: ${formatCurrency(familyTotals.balance)}.`}
            </p>
            <form onSubmit={handlePayment}>
              <div className={styles.field}>
                <label>Amount</label>
                <input type="number" name="amount" step="0.01" min="0.01" required autoFocus />
              </div>
              {isPooled && (
                <div className={styles.field}>
                  <label>Recorded under</label>
                  <select name="recordedUnderId" defaultValue={id}>
                    {members.map((member) => (
                      <option key={member.id} value={member.id}>{member.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className={styles.field}>
                <label>Payment Mode</label>
                <select name="paymentMode" required>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="upi">UPI</option>
                  <option value="card">Card</option>
                </select>
              </div>
              <div className={styles.field}>
                <label>Notes</label>
                <input type="text" name="notes" placeholder="e.g. Term 2 instalment" />
              </div>
              <div className={styles.modalActions}>
                <button type="button" onClick={() => setShowPaymentModal(false)}>Cancel</button>
                <button type="submit" className={styles.submitBtn} disabled={saving}>
                  {saving ? 'Saving...' : 'Submit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showChargeModal && (
        <div className={styles.modalOverlay}>
          <div className={styles.modal}>
            <h3>Add Extra Charge</h3>
            <p className={styles.modalNote}>
              {isPooled
                ? 'The charge is recorded against the sibling you pick and added to the family pool.'
                : 'The charge is added to this student’s payable amount.'}
            </p>
            <form onSubmit={handleCharge}>
              <div className={styles.field}>
                <label>Purpose</label>
                <input type="text" name="description" placeholder="e.g. Examination fee, Transport fee" required autoFocus />
              </div>
              {isPooled && (
                <div className={styles.field}>
                  <label>Charge for</label>
                  <select name="forStudentId" defaultValue={id}>
                    {members.map((member) => (
                      <option key={member.id} value={member.id}>{member.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div className={styles.field}>
                <label>Amount</label>
                <input type="number" name="amount" step="0.01" required />
              </div>
              <div className={styles.modalActions}>
                <button type="button" onClick={() => setShowChargeModal(false)}>Cancel</button>
                <button type="submit" className={styles.submitBtn} disabled={saving}>
                  {saving ? 'Saving...' : 'Submit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
