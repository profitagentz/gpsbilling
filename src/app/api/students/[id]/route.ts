import { NextResponse } from 'next/server';
import { db } from "@/db";
import { students, payments, extraCharges, siblings } from "@/db/schema";
import { eq, or } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { generateId } from "@/lib/utils";
import { getFamilyContext } from "@/lib/family";
import { isUniqueViolation } from "@/lib/db-errors";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function GET(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;

    const family = await getFamilyContext(id);
    if (!family) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const own = family.perMember[id];

    return NextResponse.json({
      ...family.student,
      // Siblings, so the UI can switch between the accounts in the pool
      siblings: family.siblings,
      // Pooled ledger — every charge and payment across the whole family, each
      // tagged with the sibling it was recorded against
      payments: family.payments,
      extraCharges: family.charges,
      // What is attributed to this student alone (reference only)
      own,
      // The pooled picture: this is what "outstanding" means everywhere
      family: {
        memberCount: family.members.length,
        members: family.members.map((m) => ({
          id: m.id,
          name: m.name,
          admissionNo: m.admissionNo,
          studentClass: m.studentClass,
          section: m.section,
          photoUrl: m.photoUrl,
          totals: family.perMember[m.id],
        })),
        totals: family.totals,
      },
      // Balance shown for a student is always the family's pooled outstanding
      balance: family.totals.balance,
      ownBalance: own.balance,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function PUT(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const body = await request.json();
    const { siblingIds, totalFee, ...restBody } = body;

    const [updated] = await db.update(students).set({
      ...restBody,
      totalFee: totalFee ? parseFloat(totalFee) : 0,
      updatedAt: new Date()
    }).where(eq(students.id, id)).returning();

    // Re-link siblings
    if (Array.isArray(siblingIds)) {
      // First, remove old sibling links for this student
      await db.delete(siblings).where(or(eq(siblings.studentId1, id), eq(siblings.studentId2, id)));

      // Now insert the new links
      if (siblingIds.length > 0) {
        const now = new Date();
        const siblingRecords = siblingIds.map((siblingId: string) => {
          // Ensure student_id_1 < student_id_2 to avoid duplicates and index errors
          const [id1, id2] = id < siblingId ? [id, siblingId] : [siblingId, id];
          return {
            id: generateId(),
            studentId1: id1,
            studentId2: id2,
            createdAt: now
          };
        });
        await db.insert(siblings).values(siblingRecords).onConflictDoNothing();
      }
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    // Admission numbers are unique; a clash is a data-entry mistake, so report
    // it as one rather than as a server failure.
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: "A student with this admission number already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function DELETE(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;

    // Delete related records first
    await db.delete(payments).where(eq(payments.studentId, id));
    await db.delete(extraCharges).where(eq(extraCharges.studentId, id));
    await db.delete(siblings).where(or(eq(siblings.studentId1, id), eq(siblings.studentId2, id)));

    await db.delete(students).where(eq(students.id, id));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
