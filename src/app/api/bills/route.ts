import { NextResponse } from 'next/server';
import { db } from '@/db';
import { payments, students } from '@/db/schema';
import { auth } from '@/lib/auth';
import { eq, desc, and, or, like, gte, lte } from 'drizzle-orm';

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');
    const from = searchParams.get('from');
    const to = searchParams.get('to');

    let conditions = [];

    if (search) {
      conditions.push(
        or(
          like(students.name, `%${search}%`),
          like(payments.receiptNo, `%${search}%`)
        )
      );
    }

    if (from) {
      conditions.push(gte(payments.paymentDate, new Date(parseInt(from, 10) * 1000)));
    }

    if (to) {
      conditions.push(lte(payments.paymentDate, new Date(parseInt(to, 10) * 1000)));
    }

    const queryConditions = conditions.length > 0 ? and(...conditions) : undefined;

    const bills = await db
      .select({
        id: payments.id,
        receiptNo: payments.receiptNo,
        studentId: payments.studentId,
        studentName: students.name,
        amount: payments.amount,
        paymentDate: payments.paymentDate,
        paymentMode: payments.paymentMode,
        notes: payments.notes,
      })
      .from(payments)
      .innerJoin(students, eq(payments.studentId, students.id))
      .where(queryConditions)
      .orderBy(desc(payments.paymentDate));

    return NextResponse.json(bills);
  } catch (error: any) {
    console.error('Error fetching bills:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
