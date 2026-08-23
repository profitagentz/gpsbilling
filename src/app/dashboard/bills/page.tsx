'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { formatCurrency, formatDate } from '@/lib/utils';
import styles from './bills.module.css';

interface Bill {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  amount: number;
  paymentDate: number;
  paymentMode: string;
  notes: string;
}

export default function BillsPage() {
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const [stats, setStats] = useState({
    totalBills: 0,
    totalCollected: 0,
    thisMonthCollected: 0
  });

  const fetchBills = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (from) params.append('from', (new Date(from).getTime() / 1000).toString());
      if (to) {
        const toDate = new Date(to);
        toDate.setHours(23, 59, 59, 999);
        params.append('to', (toDate.getTime() / 1000).toString());
      }
      
      const res = await fetch(`/api/bills?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setBills(data);
        
        // Calculate stats
        const totalAmount = data.reduce((sum: number, bill: Bill) => sum + bill.amount, 0);
        
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime() / 1000;
        const thisMonthAmount = data
          .filter((b: Bill) => b.paymentDate >= startOfMonth)
          .reduce((sum: number, bill: Bill) => sum + bill.amount, 0);

        setStats({
          totalBills: data.length,
          totalCollected: totalAmount,
          thisMonthCollected: thisMonthAmount
        });
      }
    } catch (error) {
      console.error("Failed to fetch bills", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBills();
  }, [search, from, to]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Bills & Payments</h1>
        <button className={styles.exportBtn} title="Export functionality coming soon">
          Export CSV
        </button>
      </div>

      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <h3>Total Bills</h3>
          <p className={styles.statValue}>{stats.totalBills}</p>
        </div>
        <div className={styles.statCard}>
          <h3>Total Collected</h3>
          <p className={styles.statValue}>{formatCurrency(stats.totalCollected)}</p>
        </div>
        <div className={styles.statCard}>
          <h3>This Month</h3>
          <p className={styles.statValue}>{formatCurrency(stats.thisMonthCollected)}</p>
        </div>
      </div>

      <div className={styles.filters}>
        <input 
          type="text" 
          placeholder="Search by student name or receipt no..." 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={styles.searchInput}
        />
        <div className={styles.dateFilters}>
          <input 
            type="date" 
            value={from} 
            onChange={(e) => setFrom(e.target.value)}
            className={styles.dateInput}
            title="From Date"
          />
          <span className={styles.dateSeparator}>to</span>
          <input 
            type="date" 
            value={to} 
            onChange={(e) => setTo(e.target.value)}
            className={styles.dateInput}
            title="To Date"
          />
        </div>
      </div>

      <div className={styles.tableContainer}>
        {loading ? (
          <div className={styles.loading}>Loading bills...</div>
        ) : bills.length === 0 ? (
          <div className={styles.emptyState}>No bills found matching your criteria.</div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Receipt No</th>
                <th>Student Name</th>
                <th>Amount</th>
                <th>Date</th>
                <th>Mode</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {bills.map((bill) => (
                <tr key={bill.id}>
                  <td className={styles.receiptNo}>{bill.receiptNo}</td>
                  <td className={styles.studentName}>{bill.studentName}</td>
                  <td className={styles.amount}>{formatCurrency(bill.amount)}</td>
                  <td className={styles.date}>{formatDate(bill.paymentDate)}</td>
                  <td className={styles.mode}>
                    <span className={`${styles.modeBadge} ${styles[bill.paymentMode.toLowerCase()] || ''}`}>
                      {bill.paymentMode}
                    </span>
                  </td>
                  <td className={styles.actions}>
                    <Link href={`/dashboard/bills/${bill.id}`} className={styles.viewBtn}>
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
