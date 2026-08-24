"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import styles from './student-detail.module.css';
import { formatCurrency, formatDateTime, formatPaymentMode } from '@/lib/utils';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import LinkButton from '@/components/ui/LinkButton';
import DataTable from '@/components/ui/DataTable';
import Pagination from '@/components/ui/Pagination';
import ListToolbar from '@/components/ui/ListToolbar';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { usePagedList } from '@/hooks/usePagedList';
import { useToast } from '@/components/Toast';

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

type Payment = {
  id: string;
  studentId: string;
  studentName: string;
  receiptNo: string;
  paymentDate: number;
  paymentMode: string;
  notes?: string | null;
  amount: number;
};

type Charge = {
  id: string;
  studentId: string;
  studentName: string;
  description: string;
  dateAdded: number;
  amount: number;
};

const LEDGER_PAGE_SIZE = 5;
const EMPTY_TOTALS: Totals = { fee: 0, charges: 0, billed: 0, paid: 0, balance: 0 };

const PAYMENT_SORTS = [
  { value: 'date:desc', label: 'Newest first' },
  { value: 'date:asc', label: 'Oldest first' },
  { value: 'amount:desc', label: 'Amount (high → low)' },
  { value: 'amount:asc', label: 'Amount (low → high)' },
];

const CHARGE_SORTS = [
  { value: 'date:desc', label: 'Newest first' },
  { value: 'date:asc', label: 'Oldest first' },
  { value: 'amount:desc', label: 'Amount (high → low)' },
  { value: 'amount:asc', label: 'Amount (low → high)' },
];

export default function StudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [student, setStudent] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showChargeModal, setShowChargeModal] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Ledger controls
  const [paymentQuery, setPaymentQuery] = useState('');
  const [paymentSort, setPaymentSort] = useState('date:desc');
  const [paymentWho, setPaymentWho] = useState('all');
  const [chargeQuery, setChargeQuery] = useState('');
  const [chargeSort, setChargeSort] = useState('date:desc');
  const [chargeWho, setChargeWho] = useState('all');

  const [reloadToken, setReloadToken] = useState(0);
  const loadedOnce = useRef(false);

  /**
   * Pulls the record again after a payment or a charge is added. The fetch
   * itself lives in the effect below: calling a shared loader straight from an
   * effect is what makes a render cascade, so the effect owns it and this only
   * nudges it. While that refetch runs the ledger is dimmed, so the figures on
   * screen are never silently out of date.
   */
  const refresh = useCallback(() => setReloadToken((token) => token + 1), []);

  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();

    const run = async () => {
      if (loadedOnce.current) setRefreshing(true);

      try {
        const res = await fetch(`/api/students/${id}`, { signal: controller.signal });
        if (res.status === 404) {
          setStudent(null);
          setLoadError('This student no longer exists.');
          return;
        }
        if (!res.ok) throw new Error('Request failed');
        setStudent(await res.json());
        setLoadError(null);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error(error);
        setLoadError('Could not load this student. Check your connection and try again.');
      } finally {
        if (!controller.signal.aborted) {
          loadedOnce.current = true;
          setLoading(false);
          setRefreshing(false);
        }
      }
    };

    run();
    return () => controller.abort();
  }, [id, reloadToken]);

  const members: FamilyMember[] = useMemo(() => student?.family?.members ?? [], [student]);
  const familyTotals: Totals = student?.family?.totals ?? EMPTY_TOTALS;
  const own: Totals = student?.own ?? EMPTY_TOTALS;
  const isPooled = members.length > 1;

  const payments: Payment[] = useMemo(() => student?.payments ?? [], [student]);
  const charges: Charge[] = useMemo(() => student?.extraCharges ?? [], [student]);

  const paymentSearchFields = useCallback(
    (p: Payment) => [p.receiptNo, p.studentName, p.paymentMode, p.notes, p.amount],
    []
  );
  const chargeSearchFields = useCallback(
    (c: Charge) => [c.description, c.studentName, c.amount],
    []
  );

  const paymentSorters = useMemo(
    () => ({
      'date:desc': (a: Payment, b: Payment) => Number(b.paymentDate) - Number(a.paymentDate),
      'date:asc': (a: Payment, b: Payment) => Number(a.paymentDate) - Number(b.paymentDate),
      'amount:desc': (a: Payment, b: Payment) => b.amount - a.amount,
      'amount:asc': (a: Payment, b: Payment) => a.amount - b.amount,
    }),
    []
  );

  const chargeSorters = useMemo(
    () => ({
      'date:desc': (a: Charge, b: Charge) => Number(b.dateAdded) - Number(a.dateAdded),
      'date:asc': (a: Charge, b: Charge) => Number(a.dateAdded) - Number(b.dateAdded),
      'amount:desc': (a: Charge, b: Charge) => b.amount - a.amount,
      'amount:asc': (a: Charge, b: Charge) => a.amount - b.amount,
    }),
    []
  );

  const paymentFilter = useCallback(
    (p: Payment) => paymentWho === 'all' || p.studentId === paymentWho,
    [paymentWho]
  );
  const chargeFilter = useCallback(
    (c: Charge) => chargeWho === 'all' || c.studentId === chargeWho,
    [chargeWho]
  );

  const pagedPayments = usePagedList({
    items: payments,
    pageSize: LEDGER_PAGE_SIZE,
    query: paymentQuery,
    searchFields: paymentSearchFields,
    sorters: paymentSorters,
    sortKey: paymentSort,
    filter: paymentFilter,
  });

  const pagedCharges = usePagedList({
    items: charges,
    pageSize: LEDGER_PAGE_SIZE,
    query: chargeQuery,
    searchFields: chargeSearchFields,
    sorters: chargeSorters,
    sortKey: chargeSort,
    filter: chargeFilter,
  });

  const pagedMembers = usePagedList({ items: members, pageSize: LEDGER_PAGE_SIZE });

  const handlePayment = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());

    try {
      const res = await fetch(`/api/students/${id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        setFormError(payload.error || 'The payment could not be recorded.');
        return;
      }
      setShowPaymentModal(false);
      toast.success('Payment recorded', `${formatCurrency(Number(data.amount))} received.`);
      refresh();
    } catch (error) {
      console.error(error);
      setFormError('The payment could not be recorded. Check your connection.');
    }
  };

  const handleCharge = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());

    try {
      const res = await fetch(`/api/students/${id}/charges`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        setFormError(payload.error || 'The charge could not be added.');
        return;
      }
      setShowChargeModal(false);
      toast.success('Charge added', `${data.description} · ${formatCurrency(Number(data.amount))}`);
      refresh();
    } catch (error) {
      console.error(error);
      setFormError('The charge could not be added. Check your connection.');
    }
  };

  const handleDelete = async () => {
    try {
      const res = await fetch(`/api/students/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      toast.success('Student deleted');
      // Keep the dialog's spinner up until the next page takes over.
      router.push('/dashboard/students');
      router.refresh();
    } catch (error) {
      console.error(error);
      setConfirmDelete(false);
      toast.error('Could not delete this student', 'Please try again.');
    }
  };

  if (loading) return <DetailSkeleton />;

  if (!student) {
    return (
      <div className={styles.container}>
        <div className={styles.notFound}>
          <p>{loadError || 'Student not found.'}</p>
          <LinkButton href="/dashboard/students" variant="primary" icon={<ArrowLeft size={16} />}>
            Back to students
          </LinkButton>
        </div>
      </div>
    );
  }

  const memberOptions = [
    { value: 'all', label: 'Everyone in the family' },
    ...members.map((m) => ({ value: m.id, label: m.name })),
  ];

  return (
    <div className={styles.container}>
      <PageHeader
        title={student.name}
        subtitle={
          <>
            Class {student.studentClass || '-'} {student.section || ''} · Adm{' '}
            {student.admissionNo}
          </>
        }
        above={
          <Link href="/dashboard/students" className={styles.backLink}>
            <ArrowLeft size={15} /> All students
          </Link>
        }
        actions={
          <>
            <Button
              variant="outline"
              icon={<Trash2 size={16} />}
              onClick={() => setConfirmDelete(true)}
            >
              <span className={styles.actionFull}>Delete</span>
            </Button>
            <LinkButton
              href={`/dashboard/students/${id}/edit`}
              variant="primary"
              icon={<Pencil size={16} />}
            >
              Edit
            </LinkButton>
          </>
        }
      />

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

      <div className={`${styles.content} ${refreshing ? styles.contentRefreshing : ''}`}>
        <div className={styles.leftCol}>
          <section className={styles.card}>
            <div className={styles.profileHeader}>
              {student.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={student.photoUrl} alt="" className={styles.photoLarge} />
              ) : (
                <div className={styles.avatarLarge} aria-hidden="true">
                  {(student.name || '?')[0].toUpperCase()}
                </div>
              )}
              <h2>{student.name}</h2>
              <p>
                Class {student.studentClass || '-'} {student.section || ''}
              </p>
            </div>

            <dl className={styles.detailsList}>
              <DetailRow label="Admission No" value={student.admissionNo} />
              <DetailRow label="Roll No" value={student.rollNo} />
              <DetailRow label="PEN No" value={student.penNo} />
              <DetailRow label="Email" value={student.email} />
              <DetailRow label="Guardian" value={student.guardianName} />
              <DetailRow label="Phone" value={student.guardianPhone} />
            </dl>
          </section>

          <section className={styles.card}>
            <div className={styles.cardHeaderFlex}>
              <h3>Siblings</h3>
              {isPooled && <span className={styles.pill}>Fees pooled</span>}
            </div>
            {student.siblings?.length > 0 ? (
              <div className={styles.siblingList}>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {student.siblings.map((sib: any) => {
                  const totals = members.find((m) => m.id === sib.id)?.totals;
                  return (
                    <Link
                      key={sib.id}
                      href={`/dashboard/students/${sib.id}`}
                      className={styles.siblingItem}
                    >
                      <span className={styles.siblingName}>{sib.name}</span>
                      <span className={styles.siblingMeta}>
                        Class {sib.studentClass || '-'} · Adm {sib.admissionNo}
                      </span>
                      {totals && (
                        <span className={styles.siblingMeta}>
                          Billed {formatCurrency(totals.billed)} · Collected{' '}
                          {formatCurrency(totals.paid)}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className={styles.emptyText}>No siblings linked.</p>
            )}
          </section>
        </div>

        <div className={styles.rightCol}>
          <section className={`${styles.card} ${styles.poolCard}`}>
            <div className={styles.cardHeaderFlex}>
              <h3>{isPooled ? 'Family Fee Pool' : 'Fee Overview'}</h3>
              {isPooled && <span className={styles.pill}>{members.length} students pooled</span>}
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

            {isPooled ? (
              <div className={styles.breakdown}>
                <h4>Breakdown by student</h4>
                <DataTable
                  rows={pagedMembers.pageItems}
                  rowKey={(m) => m.id}
                  rowClassName={(m) => (m.id === id ? styles.rowHighlight : undefined)}
                  columns={[
                    {
                      key: 'student',
                      header: 'Student',
                      primary: true,
                      render: (m) => (
                        <Link href={`/dashboard/students/${m.id}`} className={styles.inlineLink}>
                          {m.name}
                        </Link>
                      ),
                    },
                    {
                      key: 'fee',
                      header: 'Base Fee',
                      align: 'right',
                      render: (m) => formatCurrency(m.totals.fee),
                    },
                    {
                      key: 'charges',
                      header: 'Charges',
                      align: 'right',
                      render: (m) => formatCurrency(m.totals.charges),
                    },
                    {
                      key: 'billed',
                      header: 'Billed',
                      align: 'right',
                      render: (m) => formatCurrency(m.totals.billed),
                    },
                    {
                      key: 'paid',
                      header: 'Collected under',
                      align: 'right',
                      render: (m) => formatCurrency(m.totals.paid),
                    },
                  ]}
                  footer={
                    // Only a true total when the whole pool is on this page.
                    pagedMembers.pageCount === 1 ? (
                      <tr className={styles.rowTotal}>
                        <td>Pool total</td>
                        <td style={{ textAlign: 'right' }}>{formatCurrency(familyTotals.fee)}</td>
                        <td style={{ textAlign: 'right' }}>{formatCurrency(familyTotals.charges)}</td>
                        <td style={{ textAlign: 'right' }}>{formatCurrency(familyTotals.billed)}</td>
                        <td style={{ textAlign: 'right' }}>{formatCurrency(familyTotals.paid)}</td>
                      </tr>
                    ) : null
                  }
                />
                <Pagination
                  page={pagedMembers.page}
                  pageCount={pagedMembers.pageCount}
                  total={pagedMembers.total}
                  pageSize={LEDGER_PAGE_SIZE}
                  onPageChange={pagedMembers.setPage}
                  itemLabel="students"
                  compact
                />
                <p className={styles.poolNote}>
                  Per-student figures are only a record of what each charge was for and
                  who it belongs to. Money owed and money paid are settled as one pool.
                </p>
              </div>
            ) : (
              <div className={styles.breakdown}>
                <p className={styles.poolNote}>
                  Billed to this student: {formatCurrency(own.billed)} · Collected:{' '}
                  {formatCurrency(own.paid)}
                </p>
              </div>
            )}
          </section>

          <section className={styles.card}>
            <div className={styles.cardHeaderFlex}>
              <h3>
                Payment History{' '}
                {isPooled && <span className={styles.subTitle}>(whole family)</span>}
              </h3>
              <Button
                variant="primary"
                size="sm"
                icon={<Wallet size={15} />}
                onClick={() => {
                  setFormError(null);
                  setShowPaymentModal(true);
                }}
              >
                Record Payment
              </Button>
            </div>

            {payments.length > 0 ? (
              <>
                <div className={styles.ledgerToolbar}>
                  <ListToolbar
                    searchValue={paymentQuery}
                    onSearchChange={setPaymentQuery}
                    searchPlaceholder="Search receipt no., mode or note…"
                    activeCount={
                      (paymentSort !== 'date:desc' ? 1 : 0) + (paymentWho !== 'all' ? 1 : 0)
                    }
                    onReset={() => {
                      setPaymentSort('date:desc');
                      setPaymentWho('all');
                    }}
                    controls={[
                      ...(isPooled
                        ? [
                            {
                              id: 'who',
                              label: 'Recorded under',
                              value: paymentWho,
                              onChange: setPaymentWho,
                              options: memberOptions,
                            },
                          ]
                        : []),
                      {
                        id: 'sort',
                        label: 'Sort by',
                        value: paymentSort,
                        onChange: setPaymentSort,
                        options: PAYMENT_SORTS,
                      },
                    ]}
                  />
                </div>

                <DataTable
                  rows={pagedPayments.pageItems}
                  rowKey={(p) => p.id}
                  rowClassName={(p) => (p.studentId === id ? styles.rowHighlight : undefined)}
                  emptyMessage="No payments match this search."
                  columns={[
                    {
                      key: 'receipt',
                      header: 'Receipt No',
                      primary: true,
                      render: (p) => (
                        <Link href={`/dashboard/bills/${p.id}`} className={styles.inlineLink}>
                          {p.receiptNo}
                        </Link>
                      ),
                    },
                    { key: 'date', header: 'Date', render: (p) => formatDateTime(p.paymentDate) },
                    ...(isPooled
                      ? [
                          {
                            key: 'under',
                            header: 'Recorded under',
                            render: (p: Payment) => (
                              <Link
                                href={`/dashboard/students/${p.studentId}`}
                                className={styles.inlineLink}
                              >
                                {p.studentName}
                              </Link>
                            ),
                          },
                        ]
                      : []),
                    { key: 'mode', header: 'Mode', render: (p) => formatPaymentMode(p.paymentMode) },
                    {
                      key: 'notes',
                      header: 'Notes',
                      hideOnMobile: true,
                      render: (p) => p.notes || '-',
                    },
                    {
                      key: 'amount',
                      header: 'Amount',
                      align: 'right',
                      render: (p) => (
                        <strong className={styles.textSuccess}>{formatCurrency(p.amount)}</strong>
                      ),
                    },
                  ]}
                />

                <Pagination
                  page={pagedPayments.page}
                  pageCount={pagedPayments.pageCount}
                  total={pagedPayments.total}
                  pageSize={LEDGER_PAGE_SIZE}
                  onPageChange={pagedPayments.setPage}
                  itemLabel="payments"
                />
              </>
            ) : (
              <p className={styles.emptyText}>No payments recorded yet.</p>
            )}
          </section>

          <section className={styles.card}>
            <div className={styles.cardHeaderFlex}>
              <h3>
                Extra Charges {isPooled && <span className={styles.subTitle}>(whole family)</span>}
              </h3>
              <Button
                variant="secondary"
                size="sm"
                icon={<Plus size={15} />}
                onClick={() => {
                  setFormError(null);
                  setShowChargeModal(true);
                }}
              >
                Add Charge
              </Button>
            </div>

            {charges.length > 0 ? (
              <>
                <div className={styles.ledgerToolbar}>
                  <ListToolbar
                    searchValue={chargeQuery}
                    onSearchChange={setChargeQuery}
                    searchPlaceholder="Search purpose…"
                    activeCount={
                      (chargeSort !== 'date:desc' ? 1 : 0) + (chargeWho !== 'all' ? 1 : 0)
                    }
                    onReset={() => {
                      setChargeSort('date:desc');
                      setChargeWho('all');
                    }}
                    controls={[
                      ...(isPooled
                        ? [
                            {
                              id: 'who',
                              label: 'Charged to',
                              value: chargeWho,
                              onChange: setChargeWho,
                              options: memberOptions,
                            },
                          ]
                        : []),
                      {
                        id: 'sort',
                        label: 'Sort by',
                        value: chargeSort,
                        onChange: setChargeSort,
                        options: CHARGE_SORTS,
                      },
                    ]}
                  />
                </div>

                <DataTable
                  rows={pagedCharges.pageItems}
                  rowKey={(c) => c.id}
                  rowClassName={(c) => (c.studentId === id ? styles.rowHighlight : undefined)}
                  emptyMessage="No charges match this search."
                  columns={[
                    {
                      key: 'purpose',
                      header: 'Purpose',
                      primary: true,
                      render: (c) => c.description,
                    },
                    { key: 'date', header: 'Date', render: (c) => formatDateTime(c.dateAdded) },
                    ...(isPooled
                      ? [
                          {
                            key: 'to',
                            header: 'Charged to',
                            render: (c: Charge) => (
                              <Link
                                href={`/dashboard/students/${c.studentId}`}
                                className={styles.inlineLink}
                              >
                                {c.studentName}
                              </Link>
                            ),
                          },
                        ]
                      : []),
                    {
                      key: 'amount',
                      header: 'Amount',
                      align: 'right',
                      render: (c) => formatCurrency(c.amount),
                    },
                  ]}
                />

                <Pagination
                  page={pagedCharges.page}
                  pageCount={pagedCharges.pageCount}
                  total={pagedCharges.total}
                  pageSize={LEDGER_PAGE_SIZE}
                  onPageChange={pagedCharges.setPage}
                  itemLabel="charges"
                />
              </>
            ) : (
              <p className={styles.emptyText}>No extra charges yet.</p>
            )}
          </section>
        </div>
      </div>

      {showPaymentModal && (
        <FormDialog
          title="Record Payment"
          note={
            isPooled
              ? `This payment reduces the pooled outstanding of ${members.length} siblings (currently ${formatCurrency(familyTotals.balance)}).`
              : `Current outstanding: ${formatCurrency(familyTotals.balance)}.`
          }
          error={formError}
          submitLabel="Record payment"
          submittingLabel="Recording…"
          onClose={() => setShowPaymentModal(false)}
          onSubmit={handlePayment}
        >
          <div className={styles.field}>
            <label htmlFor="payment-amount">Amount</label>
            <input
              id="payment-amount"
              type="number"
              name="amount"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              required
              autoFocus
            />
          </div>
          {isPooled && (
            <div className={styles.field}>
              <label htmlFor="payment-under">Recorded under</label>
              <select id="payment-under" name="recordedUnderId" defaultValue={id}>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className={styles.field}>
            <label htmlFor="payment-mode">Payment Mode</label>
            <select id="payment-mode" name="paymentMode" required>
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
            </select>
          </div>
          <div className={styles.field}>
            <label htmlFor="payment-notes">Notes</label>
            <input
              id="payment-notes"
              type="text"
              name="notes"
              placeholder="e.g. Term 2 instalment"
            />
          </div>
        </FormDialog>
      )}

      {showChargeModal && (
        <FormDialog
          title="Add Extra Charge"
          note={
            isPooled
              ? 'The charge is recorded against the sibling you pick and added to the family pool.'
              : "The charge is added to this student's payable amount."
          }
          error={formError}
          submitLabel="Add charge"
          submittingLabel="Adding…"
          onClose={() => setShowChargeModal(false)}
          onSubmit={handleCharge}
        >
          <div className={styles.field}>
            <label htmlFor="charge-purpose">Purpose</label>
            <input
              id="charge-purpose"
              type="text"
              name="description"
              placeholder="e.g. Examination fee, Transport fee"
              required
              autoFocus
            />
          </div>
          {isPooled && (
            <div className={styles.field}>
              <label htmlFor="charge-for">Charge for</label>
              <select id="charge-for" name="forStudentId" defaultValue={id}>
                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className={styles.field}>
            <label htmlFor="charge-amount">Amount</label>
            <input
              id="charge-amount"
              type="number"
              name="amount"
              step="0.01"
              min="0.01"
              inputMode="decimal"
              required
            />
          </div>
        </FormDialog>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this student?"
        message={
          (student?.siblings?.length || 0) > 0
            ? "Their fees, charges and the payments recorded under their name will be removed from the family's pooled account as well. This cannot be undone."
            : 'All related records — payments, charges and sibling links — are permanently deleted. This cannot be undone.'
        }
        confirmLabel="Delete student"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className={styles.detailItem}>
      <dt>{label}</dt>
      <dd>{value || '-'}</dd>
    </div>
  );
}


/**
 * Small form dialog used for recording a payment and adding a charge. It owns
 * its own submitting state so the button can hold a spinner until the request
 * comes back, and it never closes itself while that request is in flight.
 */
function FormDialog({
  title,
  note,
  error,
  submitLabel,
  submittingLabel,
  onClose,
  onSubmit,
  children,
}: {
  title: string;
  note: string;
  error: string | null;
  submitLabel: string;
  submittingLabel: string;
  onClose: () => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => Promise<void>;
  children: React.ReactNode;
}) {
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previous;
    };
  }, [onClose, submitting]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    setSubmitting(true);
    try {
      await onSubmit(e);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={styles.modalOverlay}
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <h3>{title}</h3>
        <p className={styles.modalNote}>{note}</p>
        <form onSubmit={handleSubmit}>
          {children}
          {error && <p className={styles.formError}>{error}</p>}
          <div className={styles.modalActions}>
            <Button variant="secondary" onClick={onClose} disabled={submitting} block>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              loadingText={submittingLabel}
              block
            >
              {submitLabel}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className={styles.container} aria-busy="true" aria-label="Loading student">
      <div className={`${styles.skeleton} ${styles.skeletonHeader}`} />
      <div className={styles.content}>
        <div className={styles.leftCol}>
          <div className={`${styles.skeleton} ${styles.skeletonCardTall}`} />
          <div className={`${styles.skeleton} ${styles.skeletonCardShort}`} />
        </div>
        <div className={styles.rightCol}>
          <div className={`${styles.skeleton} ${styles.skeletonCardTall}`} />
          <div className={`${styles.skeleton} ${styles.skeletonCardShort}`} />
        </div>
      </div>
    </div>
  );
}
