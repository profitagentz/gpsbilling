import { NextResponse } from 'next/server';
import { db } from "@/db";
import { extraCharges } from "@/db/schema";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { generateId } from "@/lib/utils";
import { getFamilyContext, getFamilyIds } from "@/lib/family";

/** Charges of the whole family pool, each tagged with the sibling it belongs to. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function GET(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get('scope'); // "own" limits it to this student

    if (scope === 'own') {
      const charges = await db.select().from(extraCharges).where(eq(extraCharges.studentId, id));
      return NextResponse.json(charges);
    }

    const family = await getFamilyContext(id);
    if (!family) return NextResponse.json({ error: "Not found" }, { status: 404 });

    return NextResponse.json(family.charges);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function POST(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const body = await request.json();
    const { description, amount, forStudentId } = body;

    if (!description) {
      return NextResponse.json({ error: "A description is required" }, { status: 400 });
    }

    const parsedAmount = parseFloat(amount);
    if (!Number.isFinite(parsedAmount)) {
      return NextResponse.json({ error: "A valid amount is required" }, { status: 400 });
    }

    // The charge is recorded against one sibling (so we keep the record of what
    // it was for and who it belongs to) but it adds to the family's pool.
    const familyIds = await getFamilyIds(id);
    const studentId =
      forStudentId && familyIds.includes(forStudentId) ? forStudentId : id;

    const [charge] = await db.insert(extraCharges).values({
      id: generateId(),
      studentId,
      description,
      amount: parsedAmount,
      dateAdded: new Date(),
      createdAt: new Date()
    }).returning();

    const family = await getFamilyContext(id);

    return NextResponse.json({
      ...charge,
      familyBalance: family?.totals.balance ?? null,
      familyTotals: family?.totals ?? null,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function DELETE(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const body = await request.json();
    const { chargeId } = body;

    // Only charges inside this family pool may be removed from here
    const familyIds = await getFamilyIds(id);
    const [charge] = await db.select().from(extraCharges).where(eq(extraCharges.id, chargeId));

    if (!charge || !familyIds.includes(charge.studentId)) {
      return NextResponse.json({ error: "Charge not found in this family" }, { status: 404 });
    }

    await db.delete(extraCharges).where(eq(extraCharges.id, chargeId));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
