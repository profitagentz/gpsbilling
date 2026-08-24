"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Users } from 'lucide-react';
import styles from './students.module.css';
import { formatCurrency } from '@/lib/utils';
import ExcelImport from '@/components/ExcelImport';
import PageHeader from '@/components/ui/PageHeader';
import ListToolbar from '@/components/ui/ListToolbar';
import Pagination from '@/components/ui/Pagination';
import LinkButton from '@/components/ui/LinkButton';
import Button from '@/components/ui/Button';
import EmptyState from '@/components/ui/EmptyState';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';

interface StudentCard {
  id: string;
  name: string;
  admissionNo: string;
  studentClass?: string | null;
  section?: string | null;
  photoUrl?: string | null;
  guardianName?: string | null;
  balance: number;
  familySize: number;
  siblingNames: string[];
}

interface StudentsResponse {
  items: StudentCard[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
  classes: string[];
  totalUnfiltered: number;
}

const SORT_OPTIONS = [
  { value: 'name:asc', label: 'Name (A–Z)' },
  { value: 'name:desc', label: 'Name (Z–A)' },
  { value: 'balance:desc', label: 'Outstanding (high → low)' },
  { value: 'balance:asc', label: 'Outstanding (low → high)' },
  { value: 'studentClass:asc', label: 'Class' },
  { value: 'admissionNo:asc', label: 'Admission no.' },
  { value: 'createdAt:desc', label: 'Recently added' },
];

const STATUS_OPTIONS = [
  { value: 'all', label: 'All students' },
  { value: 'due', label: 'Has outstanding' },
  { value: 'paid', label: 'Fully settled' },
  { value: 'pooled', label: 'In a pooled family' },
];

const DEFAULTS = { studentClass: 'all', status: 'all', sort: 'name:asc' };
const PAGE_SIZE_OPTIONS = [10, 25, 50];

export default function StudentsPage() {
  const router = useRouter();

  const [search, setSearchValue] = useState('');
  const [debouncedSearch, searchSettling] = useDebouncedValue(search, 300);
  const [studentClass, setStudentClassValue] = useState(DEFAULTS.studentClass);
  const [status, setStatusValue] = useState(DEFAULTS.status);
  const [sort, setSortValue] = useState(DEFAULTS.sort);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSizeValue] = useState(PAGE_SIZE_OPTIONS[0]);

  // Narrowing the list invalidates whatever page you were on, so every control
  // that changes the result set sends you back to the first one.
  const setSearch = (value: string) => { setSearchValue(value); setPage(1); };
  const setStudentClass = (value: string) => { setStudentClassValue(value); setPage(1); };
  const setStatus = (value: string) => { setStatusValue(value); setPage(1); };
  const setSort = (value: string) => { setSortValue(value); setPage(1); };
  const setPageSize = (value: number) => { setPageSizeValue(value); setPage(1); };

  const [data, setData] = useState<StudentsResponse | null>(null);
  const [classes, setClasses] = useState<string[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Only the newest request may write to state — a slow earlier one must not
  // land on top of fresher results.
  const requestId = useRef(0);
  const loadedOnce = useRef(false);
  const [reloadToken, setReloadToken] = useState(0);

  /** Re-runs the current query — used by the retry button and after an import. */
  const reload = useCallback(() => setReloadToken((token) => token + 1), []);

  const query = useMemo(() => {
    const [sortKey, sortDir] = sort.split(':');
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      sort: sortKey,
      dir: sortDir,
      status,
      class: studentClass,
    });
    if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim());
    return params.toString();
  }, [page, pageSize, sort, status, studentClass, debouncedSearch]);

  useEffect(() => {
    const currentRequest = ++requestId.current;
    const controller = new AbortController();

    const run = async () => {
      if (loadedOnce.current) setRefreshing(true);
      setError(null);

      try {
        const res = await fetch(`/api/students?${query}`, { signal: controller.signal });
        if (currentRequest !== requestId.current) return;
        if (!res.ok) throw new Error('Request failed');

        const payload: StudentsResponse = await res.json();
        if (currentRequest !== requestId.current) return;

        setData(payload);
        setClasses(payload.classes || []);
        // The server clamps the page to the last one that exists; follow it so
        // the controls agree with what is on screen.
        if (payload.page !== page) setPage(payload.page);
      } catch (err) {
        if (currentRequest !== requestId.current || controller.signal.aborted) return;
        console.error(err);
        setError('Could not load students. Check your connection and try again.');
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
    // `page` is read inside but only to compare against the server's answer;
    // it is already part of `query`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, reloadToken]);

  const activeFilterCount = useMemo(
    () =>
      (studentClass !== DEFAULTS.studentClass ? 1 : 0) +
      (status !== DEFAULTS.status ? 1 : 0) +
      (sort !== DEFAULTS.sort ? 1 : 0),
    [studentClass, status, sort]
  );

  const resetFilters = () => {
    setStudentClassValue(DEFAULTS.studentClass);
    setStatusValue(DEFAULTS.status);
    setSortValue(DEFAULTS.sort);
    setPage(1);
  };

  const students = data?.items ?? [];
  const busy = refreshing || searchSettling;
  const hasQuery = Boolean(debouncedSearch.trim()) || activeFilterCount > 0;

  return (
    <div className={styles.container}>
      <PageHeader
        title="Students"
        subtitle={
          data ? `${data.total} ${data.total === 1 ? 'student' : 'students'} listed` : 'Loading…'
        }
        actions={
          <>
            <ExcelImport onImported={reload} />
            <LinkButton
              href="/dashboard/students/new"
              variant="primary"
              icon={<Plus size={16} />}
            >
              Add Student
            </LinkButton>
          </>
        }
      />

      <ListToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name, admission no. or guardian…"
        busy={busy}
        activeCount={activeFilterCount}
        onReset={resetFilters}
        controls={[
          {
            id: 'class',
            label: 'Class',
            value: studentClass,
            onChange: setStudentClass,
            options: [
              { value: 'all', label: 'All classes' },
              ...classes.map((c) => ({ value: c, label: `Class ${c}` })),
            ],
          },
          {
            id: 'status',
            label: 'Status',
            value: status,
            onChange: setStatus,
            options: STATUS_OPTIONS,
          },
          {
            id: 'sort',
            label: 'Sort by',
            value: sort,
            onChange: setSort,
            options: SORT_OPTIONS,
          },
        ]}
      />

      {error ? (
        <EmptyState
          title="Something went wrong"
          message={error}
          action={
            <Button variant="primary" onClick={reload} loading={refreshing} loadingText="Retrying…">
              Try again
            </Button>
          }
        />
      ) : initialLoading ? (
        <div className={styles.grid} aria-busy="true" aria-label="Loading students">
          {Array.from({ length: pageSize > 10 ? 10 : pageSize }).map((_, i) => (
            <div key={i} className={styles.skeletonCard} />
          ))}
        </div>
      ) : students.length === 0 ? (
        <EmptyState
          icon={<Users size={40} />}
          title={hasQuery ? 'No students match this search' : 'No students yet'}
          message={
            hasQuery
              ? 'Try a different name, or clear the filters to see everyone.'
              : 'Add your first student, or import a whole class from an Excel sheet.'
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
            ) : (
              <LinkButton href="/dashboard/students/new" variant="primary" icon={<Plus size={16} />}>
                Add Student
              </LinkButton>
            )
          }
        />
      ) : (
        <>
          <div className={`${styles.grid} ${busy ? styles.gridBusy : ''}`}>
            {students.map((student) => {
              const pooled = (student.familySize || 1) > 1;
              const settled = student.balance <= 0;
              return (
                <article
                  key={student.id}
                  className={styles.card}
                  role="link"
                  tabIndex={0}
                  onClick={() => router.push(`/dashboard/students/${student.id}`)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      router.push(`/dashboard/students/${student.id}`);
                    }
                  }}
                >
                  <div className={styles.cardHeader}>
                    {student.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={student.photoUrl} alt="" className={styles.photo} />
                    ) : (
                      <div className={styles.avatarInitial} aria-hidden="true">
                        {(student.name || '?')[0].toUpperCase()}
                      </div>
                    )}
                    <div className={styles.identity}>
                      <h3 className={styles.name}>{student.name}</h3>
                      <p className={styles.meta}>
                        {student.studentClass ? `Class ${student.studentClass}` : 'No class'}
                        {student.section ? ` · ${student.section}` : ''}
                        <span className={styles.dot}>·</span>
                        {student.admissionNo}
                      </p>
                    </div>
                  </div>

                  {pooled && (
                    <p className={styles.familyTag} title={student.siblingNames.join(', ')}>
                      Pooled with {student.siblingNames.join(', ')}
                    </p>
                  )}

                  <div className={styles.balanceRow}>
                    <span className={styles.balanceLabel}>
                      {pooled ? 'Family outstanding' : 'Outstanding'}
                    </span>
                    <span
                      className={`${styles.balance} ${settled ? styles.balancePaid : styles.balanceDue}`}
                    >
                      {formatCurrency(student.balance)}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>

          {data && (
            <Pagination
              page={data.page}
              pageCount={data.pageCount}
              total={data.total}
              pageSize={data.pageSize}
              onPageChange={(next) => {
                setPage(next);
                // A new page starts at the top, the way a fresh list would.
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              itemLabel="students"
              pageSizeOptions={PAGE_SIZE_OPTIONS}
              onPageSizeChange={setPageSize}
              busy={busy}
            />
          )}
        </>
      )}
    </div>
  );
}
