import { db } from "@/db";
import { students, payments, extraCharges } from "@/db/schema";
import { sql, desc, eq, and, gte, lt } from "drizzle-orm";
import { formatCurrency } from "@/lib/utils";
import { getAllFamilySummaries } from "@/lib/family";
import { Users, IndianRupee, TrendingUp, Calendar } from "lucide-react";
import Link from "next/link";
import styles from "./dashboard.module.css";
import RecentPaymentsTable from "./RecentPaymentsTable";
import LinkButton from "@/components/ui/LinkButton";

/** Both dashboard panels stay short on purpose — the full lists are a click away. */
const RECENT_PAYMENTS_SHOWN = 5;
const TOP_OUTSTANDING_SHOWN = 5;

export default async function DashboardPage() {
  // Fetch stats directly in server component
  
  // 1. Total Students
  const studentsResult = await db.select({ count: sql<number>`count(*)` }).from(students);
  const totalStudents = Number(studentsResult[0]?.count || 0);

  // 2. Total Fees Collected
  const paymentsResult = await db.select({ total: sql<number>`sum(${payments.amount})` }).from(payments);
  const totalCollected = Number(paymentsResult[0]?.total || 0);

  // 3. Payments This Month
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfNextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  
  const monthPaymentsResult = await db
    .select({
      count: sql<number>`count(*)`,
      total: sql<number>`sum(${payments.amount})`
    })
    .from(payments)
    .where(
      and(
        gte(payments.paymentDate, startOfMonth),
        lt(payments.paymentDate, startOfNextMonth)
      )
    );
    
  const monthPaymentsCount = Number(monthPaymentsResult[0]?.count || 0);
  const monthPaymentsTotal = Number(monthPaymentsResult[0]?.total || 0);

  // 4. Calculate Total Outstanding (Complex query)
  // Outstanding = Sum of (totalFee + extraCharges) - Sum of payments
  const totalFeeResult = await db.select({ total: sql<number>`sum(${students.totalFee})` }).from(students);
  const totalFeeExpected = Number(totalFeeResult[0]?.total || 0);
  
  const extraChargesResult = await db.select({ total: sql<number>`sum(${extraCharges.amount})` }).from(extraCharges);
  const totalExtraCharges = Number(extraChargesResult[0]?.total || 0);
  
  const totalOutstanding = totalFeeExpected + totalExtraCharges - totalCollected;

  // 5. Recent Payments — the panel shows a short digest and links to the full,
  // paginated ledger rather than growing without limit.
  const recentPayments = await db
    .select({
      id: payments.id,
      amount: payments.amount,
      paymentDate: payments.paymentDate,
      receiptNo: payments.receiptNo,
      studentName: students.name,
      studentClass: students.studentClass,
      admissionNo: students.admissionNo
    })
    .from(payments)
    .leftJoin(students, eq(payments.studentId, students.id))
    .orderBy(desc(payments.paymentDate))
    .limit(RECENT_PAYMENTS_SHOWN);

  // 6. Top Outstanding Balances
  // Fees are pooled across siblings, so outstanding amounts are listed per
  // family — one row for a whole set of siblings, never one row each.
  const { allStudents, summaries, membersOf } = await getAllFamilySummaries();
  const studentsById = new Map(allStudents.map((s) => [s.id, s]));

  const familyBalances = [...summaries.values()]
    .map((family) => {
      const members = (membersOf.get(family.familyId) || [])
        .map((id) => studentsById.get(id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s))
        .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      const lead = members[0];

      return {
        id: lead?.id ?? family.familyId,
        name: members.map((m) => m.name).join(', '),
        studentClass: lead?.studentClass,
        admissionNo: lead?.admissionNo,
        memberCount: members.length,
        balance: family.totals.balance,
      };
    })
    .filter((f) => f.balance > 0)
    .sort((a, b) => b.balance - a.balance)
    .slice(0, TOP_OUTSTANDING_SHOWN);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Dashboard Overview</h1>
          <p className={styles.subtitle}>
            Outstanding amounts are pooled per family — siblings share one balance.
          </p>
        </div>
      </div>

      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={`${styles.statIconWrap} ${styles.iconBlue}`}>
            <Users size={24} />
          </div>
          <div className={styles.statInfo}>
            <div className={styles.statLabel}>Total Students</div>
            <div className={styles.statValue}>{totalStudents}</div>
          </div>
        </div>
        
        <div className={styles.statCard}>
          <div className={`${styles.statIconWrap} ${styles.iconGreen}`}>
            <IndianRupee size={24} />
          </div>
          <div className={styles.statInfo}>
            <div className={styles.statLabel}>Total Collected</div>
            <div className={styles.statValue}>{formatCurrency(totalCollected)}</div>
          </div>
        </div>
        
        <div className={styles.statCard}>
          <div className={`${styles.statIconWrap} ${styles.iconRed}`}>
            <TrendingUp size={24} />
          </div>
          <div className={styles.statInfo}>
            <div className={styles.statLabel}>Total Outstanding</div>
            <div className={styles.statValue}>{formatCurrency(totalOutstanding)}</div>
          </div>
        </div>
        
        <div className={styles.statCard}>
          <div className={`${styles.statIconWrap} ${styles.iconOrange}`}>
            <Calendar size={24} />
          </div>
          <div className={styles.statInfo}>
            <div className={styles.statLabel}>This Month ({monthPaymentsCount})</div>
            <div className={styles.statValue}>{formatCurrency(monthPaymentsTotal)}</div>
          </div>
        </div>
      </div>

      <div className={styles.gridContent}>
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Recent Payments</h2>
            <LinkButton href="/dashboard/bills" size="sm">
              View all
            </LinkButton>
          </div>
          
          <div className={styles.tableWrap}>
            <RecentPaymentsTable
              payments={recentPayments.map((payment) => ({
                id: payment.id,
                receiptNo: payment.receiptNo,
                paymentDate: payment.paymentDate as unknown as number,
                studentName: payment.studentName,
                studentClass: payment.studentClass,
                amount: payment.amount,
              }))}
            />
          </div>
        </div>

        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Top Outstanding</h2>
            <LinkButton href="/dashboard/students" size="sm">
              All students
            </LinkButton>
          </div>

          <div className={styles.list}>
            {familyBalances.length > 0 ? (
              familyBalances.map((family) => (
                <Link href={`/dashboard/students/${family.id}`} key={family.id} className={styles.listItem}>
                  <div className={styles.studentInfo}>
                    <span className={styles.studentName}>{family.name}</span>
                    <span className={styles.studentDetail}>
                      {family.memberCount > 1
                        ? `${family.memberCount} siblings • pooled fees`
                        : `${family.studentClass || '-'} • Adm: ${family.admissionNo}`}
                    </span>
                  </div>
                  <div className={`${styles.amount} ${styles.amountNegative}`}>
                    {formatCurrency(family.balance)}
                  </div>
                </Link>
              ))
            ) : (
              <div className={styles.emptyState}>
                <p>No outstanding balances.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
