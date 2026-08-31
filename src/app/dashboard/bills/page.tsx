'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Download, Receipt } from 'lucide-react';
import { formatCurrency, formatDate, formatPaymentMode } from '@/lib/utils';
import styles from './bills.module.css';
import PageHeader from '@/components/ui/PageHeader';
import ListToolbar from '@/components/ui/ListToolbar';
import DataTable from '@/components/ui/DataTable';
import Pagination from '@/components/ui/Pagination';
import Button from '@/components/ui/Button';
import ReceiptActions from '@/components/receipt/ReceiptActions';
import PaperSizePicker from '@/components/receipt/PaperSizePicker';
import EmptyState from '@/components/ui/EmptyState';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { usePaperSize } from '@/hooks/usePaperSize';
import { useToast } from '@/components/Toast';

interface Bill {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  admissionNo: string;
  studentClass: string | null;
  amount: number;
  paymentDate: number;
  paymentMode: string;
  notes: string;
}

interface BillsResponse {
  items: Bill[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  modes: string[];
  stats: { totalBills: number; totalCollected: number; thisMonthCollected: number };
}

const SORT_OPTIONS = [
  { value: 'paymentDate:desc', label: 'Newest first' },
  { value: 'paymentDate:asc', label: 'Oldest first' },
  { value: 'amount:desc', label: 'Amount (high → low)' },
  { value: 'amount:asc', label: 'Amount (low → high)' },
  { value: 'studentName:asc', label: 'Student (A–Z)' },
  { value: 'receiptNo:asc', label: 'Receipt no.' },
];

const DEFAULTS = { sort: 'paymentDate:desc', mode: 'all', from: '', to: '' };
const PAGE_SIZE_OPTIONS = [10, 25, 50];

export default function BillsPage() {
  const toast = useToast();
  // Every Print button on this list prints to whatever is chosen here.
  const [paper, setPaper] = usePaperSize();

  const [search, setSearchValue] = useState('');
  const [debouncedSearch, searchSettling] = useDebouncedValue(search, 300);
  const [sort, setSortValue] = useState(DEFAULTS.sort);
  const [mode, setModeValue] = useState(DEFAULTS.mode);
  const [from, setFromValue] = useState(DEFAULTS.from);
  const [to, setToValue] = useState(DEFAULTS.to);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeValue] = useState(PAGE_SIZE_OPTIONS[0]);

  // Every control that changes the result set also sends you back to page one.
  const setSearch = (value: string) => { setSearchValue(value); setPage(1); };
  const setSort = (value: string) => { setSortValue(value); setPage(1); };
  const setMode = (value: string) => { setModeValue(value); setPage(1); };
  const setFrom = (value: string) => { setFromValue(value); setPage(1); };
  const setTo = (value: string) => { setToValue(value); setPage(1); };
  const setPageSize = (value: number) => { setPageSizeValue(value); setPage(1); };

  const [data, setData] = useState<BillsResponse | null>(null);
  const [modes, setModes] = useState<string[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestId = useRef(0);
  const loadedOnce = useRef(false);
  const [reloadToken, setReloadToken] = useState(0);

  /** Re-runs the current query — used by the retry button. */
  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  /** The filter half of the query, shared by the list fetch and the CSV export. */
  const filterParams = useCallback(() => {
    const [sortKey, sortDir] = sort.split(':');
    const params = new URLSearchParams({ sort: sortKey, dir: sortDir, mode });
    if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
    if (from) params.set('from', String(Math.floor(new Date(from).getTime() / 1000)));
    if (to) {
      const toDate = new Date(to);
      toDate.setHours(23, 59, 59, 999);
      params.set('to', String(Math.floor(toDate.getTime() / 1000)));
    }
    return params;
  }, [sort, mode, debouncedSearch, from, to]);

  const query = useMemo(() => {
    const params = filterParams();
    params.set('page', String(page));
    params.set('pageSize', String(pageSize));
    return params.toString();
  }, [filterParams, page, pageSize]);

  useEffect(() => {
    const currentRequest = ++requestId.current;
    const controller = new AbortController();

    const run = async () => {
      if (loadedOnce.current) setRefreshing(true);
      setError(null);

      try {
        const res = await fetch(`/api/bills?${query}`, { signal: controller.signal });
        if (currentRequest !== requestId.current) return;
        if (!res.ok) throw new Error('Request failed');

        const payload: BillsResponse = await res.json();
        if (currentRequest !== requestId.current) return;

        setData(payload);
        setModes(payload.modes || []);
        if (payload.page !== page) setPage(payload.page);
      } catch (err) {
        if (currentRequest !== requestId.current || controller.signal.aborted) return;
        console.error('Failed to fetch bills', err);
        setError('Could not load payments. Check your connection and try again.');
      } finally {
        if (currentRequest === requestId.current) {
          loadedOnce.current = true;
          setInitialLoading(false);
          setRefreshing(false);
        }
      }
    };

    run();
    return () => controller.abort();
    // `page` is read only to compare against the server's answer; it is already
    // part of `query`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, reloadToken]);

  const activeFilterCount = useMemo(
    () =>
      (sort !== DEFAULTS.sort ? 1 : 0) +
      (mode !== DEFAULTS.mode ? 1 : 0) +
      (from ? 1 : 0) +
      (to ? 1 : 0),
    [sort, mode, from, to]
  );

  const resetFilters = () => {
    setSortValue(DEFAULTS.sort);
    setModeValue(DEFAULTS.mode);
    setFromValue(DEFAULTS.from);
    setToValue(DEFAULTS.to);
    setPage(1);
  };

  /** Downloads exactly what the current filters select, not just this page. */
  const handleExport = async () => {
    const params = filterParams();
    params.set('format', 'csv');

    try {
      const res = await fetch(`/api/bills?${params.toString()}`);
      if (!res.ok) throw new Error('Export failed');

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `payments-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success('Export ready', 'The CSV has been downloaded.');
    } catch (err) {
      console.error(err);
      toast.error('Export failed', 'The file could not be generated. Please try again.');
    }
  };

  const stats = data?.stats;
  const bills = data?.items ?? [];
  const busy = refreshing || searchSettling;
  const hasQuery = Boolean(debouncedSearch.trim()) || activeFilterCount > 0;

  return (
    <div className={styles.container}>
      <PageHeader
        title="Bills & Payments"
        subtitle={data ? `${data.total} ${data.total === 1 ? 'payment' : 'payments'}` : 'Loading…'}
        actions={
          <div className={styles.headerActions}>
            <PaperSizePicker value={paper} onChange={setPaper} compact />
            <Button
              variant="secondary"
              icon={<Download size={16} />}
              onClick={handleExport}
              loadingText="Preparing…"
              disabled={!data || data.total === 0}
              title="Download the filtered payments as CSV"
            >
              <span className={styles.exportFull}>Export CSV</span>
              <span className={styles.exportShort}>CSV</span>
            </Button>
          </div>
        }
      />

      <div className={styles.statsGrid}>
        <StatCard label="Payments" value={stats ? String(stats.totalBills) : '—'} loading={!stats} />
        <StatCard
          label="Total Collected"
          value={stats ? formatCurrency(stats.totalCollected) : '—'}
          loading={!stats}
        />
        <StatCard
          label="This Month"
          value={stats ? formatCurrency(stats.thisMonthCollected) : '—'}
          loading={!stats}
        />
      </div>

      <ListToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search student, receipt no. or admission no.…"
        busy={busy}
        activeCount={activeFilterCount}
        onReset={resetFilters}
        controls={[
          {
            id: 'mode',
            label: 'Payment mode',
            value: mode,
            onChange: setMode,
            options: [
              { value: 'all', label: 'All modes' },
              ...modes.map((m) => ({ value: m, label: formatPaymentMode(m) })),
            ],
          },
          { id: 'sort', label: 'Sort by', value: sort, onChange: setSort, options: SORT_OPTIONS },
        ]}
        extra={
          <div className={styles.dateRange}>
            <label className={styles.dateField}>
              <span className={styles.dateLabel}>From</span>
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label className={styles.dateField}>
              <span className={styles.dateLabel}>To</span>
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
          </div>
        }
      />

      <div className={styles.tableCard}>
        {error ? (
          <EmptyState
            title="Something went wrong"
            message={error}
            action={
              <Button
                variant="primary"
                onClick={reload}
                loading={refreshing}
                loadingText="Retrying…"
              >
                Try again
              </Button>
            }
          />
        ) : initialLoading ? (
          <div className={styles.skeletonList} aria-busy="true" aria-label="Loading payments">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={styles.skeletonRow} />
            ))}
          </div>
        ) : bills.length === 0 ? (
          <EmptyState
            icon={<Receipt size={40} />}
            title={hasQuery ? 'No payments match these filters' : 'No payments recorded yet'}
            message={
              hasQuery
                ? 'Try widening the date range, or clear the filters.'
                : 'Payments recorded against a student appear here with their receipts.'
            }
            action={
              hasQuery ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearch('');
                    resetFilters();
                  }}
                >
                  Clear search and filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <DataTable
              rows={bills}
              rowKey={(bill) => bill.id}
              busy={busy}
              columns={[
                {
                  key: 'receiptNo',
                  header: 'Receipt No',
                  render: (bill) => <span className={styles.receiptNo}>{bill.receiptNo}</span>,
                },
                {
                  key: 'student',
                  header: 'Student',
                  primary: true,
                  render: (bill) => (
                    <Link href={`/dashboard/students/${bill.studentId}`} className={styles.studentLink}>
                      {bill.studentName}
                    </Link>
                  ),
                },
                {
                  key: 'class',
                  header: 'Class',
                  hideOnMobile: true,
                  render: (bill) => bill.studentClass || '-',
                },
                { key: 'date', header: 'Date', render: (bill) => formatDate(bill.paymentDate) },
                {
                  key: 'mode',
                  header: 'Mode',
                  render: (bill) => (
                    <span className={`${styles.modeBadge} ${styles[bill.paymentMode] || ''}`}>
                      {formatPaymentMode(bill.paymentMode)}
                    </span>
                  ),
                },
                {
                  key: 'amount',
                  header: 'Amount',
                  align: 'right',
                  render: (bill) => (
                    <strong className={styles.amount}>{formatCurrency(bill.amount)}</strong>
                  ),
                },
                {
                  key: 'actions',
                  header: 'Receipt',
                  align: 'right',
                  render: (bill) => (
                    <ReceiptActions billId={bill.id} receiptNo={bill.receiptNo} />
                  ),
                },
              ]}
            />

            {data && (
              <Pagination
                page={data.page}
                pageCount={data.pageCount}
                total={data.total}
                pageSize={data.pageSize}
                onPageChange={(next) => {
                  setPage(next);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                itemLabel="payments"
                pageSizeOptions={PAGE_SIZE_OPTIONS}
                onPageSizeChange={setPageSize}
                busy={busy}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  loading,
}: {
  label: string;
  value: string;
  loading: boolean;
}) {
  return (
    <div className={styles.statCard}>
      <span className={styles.statLabel}>{label}</span>
      <span className={`${styles.statValue} ${loading ? styles.statValueLoading : ''}`}>
        {value}
      </span>
    </div>
  );
}

