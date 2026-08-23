"use client";

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import styles from './students.module.css';
import { formatCurrency } from '@/lib/utils';
import ExcelImport from '@/components/ExcelImport';

export default function StudentsPage() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const router = useRouter();

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/students${search ? `?search=${encodeURIComponent(search)}` : ''}`);
      if (res.ok) {
        const data = await res.json();
        setStudents(data);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const delay = setTimeout(() => {
      fetchStudents();
    }, 300);

    return () => clearTimeout(delay);
  }, [fetchStudents]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1>Students</h1>
        <div className={styles.headerActions}>
          <ExcelImport onImported={fetchStudents} />
          <Link href="/dashboard/students/new" className={styles.addButton}>
            Add Student
          </Link>
        </div>
      </div>

      <div className={styles.searchBar}>
        <input
          type="text"
          placeholder="Search by name or admission no..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={styles.searchInput}
        />
      </div>

      {loading ? (
        <div className={styles.grid}>
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className={styles.skeletonCard}></div>
          ))}
        </div>
      ) : students.length === 0 ? (
        <div className={styles.emptyState}>
          <p>No students found.</p>
        </div>
      ) : (
        <div className={styles.grid}>
          {students.map(student => {
            const pooled = (student.familySize || 1) > 1;
            return (
              <div
                key={student.id}
                className={styles.card}
                onClick={() => router.push(`/dashboard/students/${student.id}`)}
              >
                <div className={styles.cardHeader}>
                  {student.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={student.photoUrl} alt={student.name} className={styles.photo} />
                  ) : (
                    <div className={styles.avatarInitial}>{(student.name || '?')[0].toUpperCase()}</div>
                  )}
                  <div>
                    <h3>{student.name}</h3>
                    <p className={styles.meta}>Class: {student.studentClass} {student.section}</p>
                  </div>
                </div>
                <div className={styles.cardBody}>
                  <p><strong>Adm No:</strong> {student.admissionNo}</p>
                  {pooled && (
                    <p className={styles.familyTag}>
                      Fees pooled with {student.siblingNames.join(', ')}
                    </p>
                  )}
                  <div className={styles.balanceRow}>
                    <span>{pooled ? 'Family Outstanding:' : 'Balance:'}</span>
                    <span className={`${styles.balance} ${student.balance > 0 ? styles.balanceOverdue : student.balance === 0 ? styles.balancePaid : styles.balancePartial}`}>
                      {formatCurrency(student.balance)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
