import { NextResponse } from 'next/server';
import { db } from '@/db';
import { students, payments } from '@/db/schema';
import { auth } from '@/lib/auth';
import { desc, eq } from 'drizzle-orm';
import { getAllFamilySummaries } from '@/lib/family';

export async function GET() {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const allPayments = await db.select().from(payments);
    const { allStudents, summaries, membersOf } = await getAllFamilySummaries();

    const totalStudentsCount = allStudents.length;
    const totalFeesCollected = allPayments.reduce((sum, p) => sum + p.amount, 0);

    // Outstanding is pooled per family, so each family is counted exactly once
    const totalOutstandingBalance = [...summaries.values()].reduce(
      (sum, family) => sum + family.totals.balance,
      0
    );

    const now = new Date();
    const startOfMonthDate = new Date(now.getFullYear(), now.getMonth(), 1);

    const paymentsThisMonthList = allPayments.filter(p => p.paymentDate >= startOfMonthDate);
    const paymentsThisMonthCount = paymentsThisMonthList.length;
    const paymentsThisMonthAmount = paymentsThisMonthList.reduce((sum, p) => sum + p.amount, 0);

    const recentPaymentsRaw = await db
      .select({
        id: payments.id,
        receiptNo: payments.receiptNo,
        amount: payments.amount,
        paymentDate: payments.paymentDate,
        studentName: students.name,
      })
      .from(payments)
      .innerJoin(students, eq(payments.studentId, students.id))
      .orderBy(desc(payments.paymentDate))
      .limit(10);

    const studentsById = new Map(allStudents.map(s => [s.id, s]));

    // Top defaulters are families, not individual students
    const topDefaulters = [...summaries.values()]
      .map(family => {
        const members = (membersOf.get(family.familyId) || [])
          .map(id => studentsById.get(id))
          .filter((s): s is NonNullable<typeof s> => Boolean(s))
          .sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        const lead = members[0];
        return {
          id: lead?.id ?? family.familyId,
          familyId: family.familyId,
          name: lead?.name ?? 'Unknown',
          studentClass: lead?.studentClass,
          section: lead?.section,
          memberCount: members.length,
          memberNames: members.map(m => m.name),
          balance: family.totals.balance,
        };
      })
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 5);

    return NextResponse.json({
      totalStudentsCount,
      totalFeesCollected,
      totalOutstandingBalance,
      paymentsThisMonth: {
        count: paymentsThisMonthCount,
        amount: paymentsThisMonthAmount,
      },
      recentPayments: recentPaymentsRaw,
      highestBalanceStudents: topDefaulters,
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
