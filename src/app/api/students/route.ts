import { NextResponse } from 'next/server';
import { db } from "@/db";
import { students, siblings } from "@/db/schema";
import { auth } from "@/lib/auth";
import { generateId } from "@/lib/utils";
import { getAllFamilySummaries } from "@/lib/family";

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search');

    const { allStudents, familyIdOf, membersOf, summaries, ownTotalsOf } =
      await getAllFamilySummaries();

    let visibleStudents = allStudents;

    if (search) {
      const lowerSearch = search.toLowerCase();
      visibleStudents = visibleStudents.filter(s =>
        (s.name && s.name.toLowerCase().includes(lowerSearch)) ||
        (s.admissionNo && s.admissionNo.toLowerCase().includes(lowerSearch))
      );
    }

    visibleStudents = [...visibleStudents].sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    const nameOf = new Map(allStudents.map(s => [s.id, s.name]));

    const result = visibleStudents.map(student => {
      const own = ownTotalsOf(student.id);
      const familyId = familyIdOf.get(student.id) || student.id;
      const family = summaries.get(familyId);
      const memberIds = membersOf.get(familyId) || [student.id];
      const siblingNames = memberIds
        .filter(id => id !== student.id)
        .map(id => nameOf.get(id) || '')
        .filter(Boolean);

      return {
        ...student,
        // Individual attribution — kept for reference only
        totalPaid: own.paid,
        totalCharges: own.charges,
        ownBalance: own.balance,
        // Everything payable is pooled with the siblings, so the balance we
        // surface anywhere in the app is the family's pooled outstanding.
        balance: family ? family.totals.balance : own.balance,
        familyId,
        familySize: memberIds.length,
        siblingNames,
        familyTotals: family ? family.totals : own,
      };
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const { name, admissionNo, totalFee, siblingIds, ...restBody } = body;

    if (!name || !admissionNo) {
      return NextResponse.json({ error: "Name and admission number are required" }, { status: 400 });
    }

    const id = generateId();
    const now = new Date();

    const [newStudent] = await db.insert(students).values({
      ...restBody,
      name,
      admissionNo,
      id,
      totalFee: totalFee ? parseFloat(totalFee) : 0,
      createdAt: now,
      updatedAt: now,
    }).returning();

    if (Array.isArray(siblingIds) && siblingIds.length > 0) {
      const siblingRecords = siblingIds.map(siblingId => {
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

    return NextResponse.json(newStudent);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
