import { NextResponse } from 'next/server';
import { db } from "@/db";
import { payments } from "@/db/schema";
import { auth } from "@/lib/auth";
import { generateId, generateReceiptNo } from "@/lib/utils";
import { getFamilyContext, getFamilyIds } from "@/lib/family";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function POST(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const body = await request.json();
    const { amount, paymentMode, notes, recordedUnderId } = body;

    const parsedAmount = parseFloat(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return NextResponse.json({ error: "A positive amount is required" }, { status: 400 });
    }

    // A payment can be collected through any sibling's profile — it always
    // settles the family's pooled outstanding. We only store which account it
    // was taken under, for the record.
    const familyIds = await getFamilyIds(id);
    const studentId =
      recordedUnderId && familyIds.includes(recordedUnderId) ? recordedUnderId : id;

    const [payment] = await db.insert(payments).values({
      id: generateId(),
      studentId,
      amount: parsedAmount,
      paymentMode,
      notes,
      receiptNo: generateReceiptNo(),
      paymentDate: new Date(),
      createdAt: new Date()
    }).returning();

    const family = await getFamilyContext(id);

    return NextResponse.json({
      ...payment,
      familyBalance: family?.totals.balance ?? null,
      familyTotals: family?.totals ?? null,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
