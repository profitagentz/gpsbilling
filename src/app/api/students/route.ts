import { NextResponse } from 'next/server';
import { db } from "@/db";
import { students, siblings } from "@/db/schema";
import { auth } from "@/lib/auth";
import { generateId } from "@/lib/utils";
import { getAllFamilySummaries } from "@/lib/family";
import { or, like, asc } from "drizzle-orm";
import { isUniqueViolation } from "@/lib/db-errors";

const PAGE_SIZES = [10, 25, 50, 100];
const DEFAULT_PAGE_SIZE = 10;

type SortKey = 'name' | 'admissionNo' | 'studentClass' | 'balance' | 'totalFee' | 'createdAt';
const SORT_KEYS: SortKey[] = ['name', 'admissionNo', 'studentClass', 'balance', 'totalFee', 'createdAt'];

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim() || '';

    // ── Lightweight mode ────────────────────────────────────────────
    // Used by the sibling pickers, which only need names to match against.
    // It skips the family roll-up entirely instead of paying for every
    // student's pooled totals just to fill a dropdown.
    if (searchParams.get('basic') === '1') {
      const limit = Math.min(Number(searchParams.get('limit')) || 20, 50);
      const rows = await db
        .select({
          id: students.id,
          name: students.name,
          admissionNo: students.admissionNo,
          studentClass: students.studentClass,
          section: students.section,
        })
        .from(students)
        .where(
          search
            ? or(like(students.name, `%${search}%`), like(students.admissionNo, `%${search}%`))
            : undefined
        )
        .orderBy(asc(students.name))
        .limit(limit);

      return NextResponse.json({ items: rows });
    }

    const { allStudents, familyIdOf, membersOf, summaries, ownTotalsOf } =
      await getAllFamilySummaries();

    const nameOf = new Map(allStudents.map(s => [s.id, s.name]));

    // Decorate every student with its pooled family figures first, so filters
    // and sorts below can work off the same numbers the cards display.
    const decorated = allStudents.map(student => {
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

    // The class list is drawn from every student, not the filtered set, so the
    // dropdown does not lose options as you narrow the list down.
    const classes = [...new Set(
      allStudents.map(s => (s.studentClass || '').trim()).filter(Boolean)
    )].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    let visible = decorated;

    if (search) {
      const lower = search.toLowerCase();
      visible = visible.filter(s =>
        (s.name && s.name.toLowerCase().includes(lower)) ||
        (s.admissionNo && s.admissionNo.toLowerCase().includes(lower)) ||
        (s.guardianName && s.guardianName.toLowerCase().includes(lower)) ||
        (s.guardianPhone && s.guardianPhone.toLowerCase().includes(lower))
      );
    }

    const studentClass = searchParams.get('class');
    if (studentClass && studentClass !== 'all') {
      visible = visible.filter(s => (s.studentClass || '').trim() === studentClass);
    }

    const status = searchParams.get('status');
    if (status === 'due') visible = visible.filter(s => s.balance > 0);
    else if (status === 'paid') visible = visible.filter(s => s.balance <= 0);
    else if (status === 'pooled') visible = visible.filter(s => s.familySize > 1);

    const requestedSort = searchParams.get('sort') as SortKey | null;
    const sort: SortKey = requestedSort && SORT_KEYS.includes(requestedSort) ? requestedSort : 'name';
    const dir = searchParams.get('dir') === 'desc' ? -1 : 1;

    visible = [...visible].sort((a, b) => {
      let result: number;
      switch (sort) {
        case 'balance':
          result = a.balance - b.balance;
          break;
        case 'totalFee':
          result = (a.totalFee || 0) - (b.totalFee || 0);
          break;
        case 'createdAt':
          result = new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
          break;
        case 'studentClass':
          result = (a.studentClass || '').localeCompare(b.studentClass || '', undefined, { numeric: true });
          break;
        case 'admissionNo':
          result = (a.admissionNo || '').localeCompare(b.admissionNo || '', undefined, { numeric: true });
          break;
        default:
          result = (a.name || '').localeCompare(b.name || '');
      }
      // Names break every tie so the order never shuffles between requests.
      if (result === 0) result = (a.name || '').localeCompare(b.name || '');
      return result * dir;
    });

    // ── Legacy mode ─────────────────────────────────────────────────
    // Without a page parameter the whole list comes back as a bare array, the
    // shape older callers still expect.
    if (!searchParams.has('page')) {
      return NextResponse.json(visible);
    }

    const requestedSize = Number(searchParams.get('pageSize'));
    const pageSize = PAGE_SIZES.includes(requestedSize) ? requestedSize : DEFAULT_PAGE_SIZE;
    const total = visible.length;
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(Math.max(Number(searchParams.get('page')) || 1, 1), pageCount);

    return NextResponse.json({
      items: visible.slice((page - 1) * pageSize, page * pageSize),
      total,
      page,
      pageSize,
      pageCount,
      classes,
      totalUnfiltered: decorated.length,
    });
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
    // A clashing admission number is a normal data-entry mistake, not a server
    // fault — say so, so the form can point at the field.
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: "A student with this admission number already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
