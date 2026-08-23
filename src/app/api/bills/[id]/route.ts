import { NextResponse } from 'next/server';
import { db } from '@/db';
import { payments, schoolSettings } from '@/db/schema';
import { auth } from '@/lib/auth';
import { eq } from 'drizzle-orm';
import { getFamilyContext } from '@/lib/family';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function GET(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { id } = await ctx.params;

    const paymentRecords = await db
      .select()
      .from(payments)
      .where(eq(payments.id, id))
      .limit(1);

    if (paymentRecords.length === 0) {
      return NextResponse.json({ error: 'Bill not found' }, { status: 404 });
    }

    const payment = paymentRecords[0];

    // The receipt is issued against the family's pooled account, not just the
    // student the payment was collected under.
    const family = await getFamilyContext(payment.studentId);
    if (!family) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 });
    }

    const student = family.student;
    const paymentTime = new Date(payment.paymentDate).getTime();

    // Everything billed to the family up to the moment of this payment
    const chargesBefore = family.charges.filter(
      (c) => new Date(c.dateAdded).getTime() < paymentTime
    );
    const paymentsBefore = family.payments.filter(
      (p) => p.id !== payment.id && new Date(p.paymentDate).getTime() < paymentTime
    );

    const totalBaseFee = family.members.reduce((sum, m) => sum + (m.totalFee || 0), 0);
    const totalExtraCharges = chargesBefore.reduce((sum, c) => sum + c.amount, 0);
    const totalPreviousPayments = paymentsBefore.reduce((sum, p) => sum + p.amount, 0);

    const totalOwedBeforePayment = totalBaseFee + totalExtraCharges;
    const balanceBeforePayment = totalOwedBeforePayment - totalPreviousPayments;
    const balanceRemaining = balanceBeforePayment - payment.amount;

    const [settings] = await db.select().from(schoolSettings).where(eq(schoolSettings.id, 'default'));

    return NextResponse.json({
      ...payment,
      student: {
        id: student.id,
        name: student.name,
        admissionNo: student.admissionNo,
        studentClass: student.studentClass,
        section: student.section,
        guardianName: student.guardianName,
        totalFee: student.totalFee,
      },
      // Pooled family view used for the fee breakdown on the receipt
      family: {
        memberCount: family.members.length,
        members: family.members.map((m) => ({
          id: m.id,
          name: m.name,
          admissionNo: m.admissionNo,
          studentClass: m.studentClass,
          section: m.section,
          totalFee: m.totalFee,
        })),
        currentBalance: family.totals.balance,
      },
      baseFeeTotal: totalBaseFee,
      extraChargesDetails: chargesBefore,
      totalOwedBeforePayment,
      totalPreviousPayments,
      balanceBeforePayment,
      balanceRemaining,
      schoolSettings: settings || {
        name: 'GPS School',
        address: '123 Education Lane, Knowledge City',
        email: 'info@gpsschool.edu',
        phone: '+91 98765 43210',
      },
    });
  } catch (error) {
    console.error('Error fetching bill details:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
