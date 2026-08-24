import { NextResponse } from 'next/server';
import { db } from '@/db';
import { payments, students } from '@/db/schema';
import { auth } from '@/lib/auth';
import { eq, desc, asc, and, or, like, gte, lte, sql } from 'drizzle-orm';
import { formatDate } from '@/lib/utils';

const PAGE_SIZES = [10, 25, 50, 100];
const DEFAULT_PAGE_SIZE = 10;

const SORT_COLUMNS = {
  paymentDate: payments.paymentDate,
  amount: payments.amount,
  receiptNo: payments.receiptNo,
  studentName: students.name,
  paymentMode: payments.paymentMode,
} as const;

type SortKey = keyof typeof SORT_COLUMNS;

export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim();
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const mode = searchParams.get('mode');

    const conditions = [];

    if (search) {
      conditions.push(
        or(
          like(students.name, `%${search}%`),
          like(payments.receiptNo, `%${search}%`),
          like(students.admissionNo, `%${search}%`)
        )
      );
    }

    if (from) {
      conditions.push(gte(payments.paymentDate, new Date(parseInt(from, 10) * 1000)));
    }

    if (to) {
      conditions.push(lte(payments.paymentDate, new Date(parseInt(to, 10) * 1000)));
    }

    if (mode && mode !== 'all') {
      conditions.push(eq(payments.paymentMode, mode));
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const requestedSort = searchParams.get('sort') as SortKey | null;
    const sortKey: SortKey =
      requestedSort && requestedSort in SORT_COLUMNS ? requestedSort : 'paymentDate';
    // Newest first is the useful default for a payment ledger.
    const dir = searchParams.get('dir') === 'asc' ? asc : desc;

    const selection = {
      id: payments.id,
      receiptNo: payments.receiptNo,
      studentId: payments.studentId,
      studentName: students.name,
      admissionNo: students.admissionNo,
      studentClass: students.studentClass,
      amount: payments.amount,
      paymentDate: payments.paymentDate,
      paymentMode: payments.paymentMode,
      notes: payments.notes,
    };

    const baseQuery = db
      .select(selection)
      .from(payments)
      .innerJoin(students, eq(payments.studentId, students.id))
      .where(where)
      .orderBy(dir(SORT_COLUMNS[sortKey]), desc(payments.id));

    // ── CSV export ──────────────────────────────────────────────────
    // Exports what the filters currently select, not just the visible page.
    if (searchParams.get('format') === 'csv') {
      const rows = await baseQuery;
      const header = ['Receipt No', 'Date', 'Student', 'Admission No', 'Class', 'Mode', 'Amount', 'Notes'];
      const body = rows.map((row) => [
        row.receiptNo,
        formatDate(row.paymentDate),
        row.studentName ?? '',
        row.admissionNo ?? '',
        row.studentClass ?? '',
        row.paymentMode ?? '',
        String(row.amount ?? 0),
        row.notes ?? '',
      ]);

      const csv = [header, ...body]
        .map((cells) => cells.map(escapeCsv).join(','))
        .join('\r\n');

      const stamp = new Date().toISOString().slice(0, 10);
      // The BOM keeps Excel from mangling names with non-ASCII characters.
      return new NextResponse('﻿' + csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="payments-${stamp}.csv"`,
        },
      });
    }

    // Totals are computed over the whole filtered set in SQL, so they stay
    // correct no matter which page is being shown.
    const [aggregate] = await db
      .select({
        count: sql<number>`count(*)`,
        total: sql<number>`coalesce(sum(${payments.amount}), 0)`,
      })
      .from(payments)
      .innerJoin(students, eq(payments.studentId, students.id))
      .where(where);

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const [monthAggregate] = await db
      .select({ total: sql<number>`coalesce(sum(${payments.amount}), 0)` })
      .from(payments)
      .innerJoin(students, eq(payments.studentId, students.id))
      .where(
        where
          ? and(where, gte(payments.paymentDate, startOfMonth))
          : gte(payments.paymentDate, startOfMonth)
      );

    const total = Number(aggregate?.count || 0);
    const stats = {
      totalBills: total,
      totalCollected: Number(aggregate?.total || 0),
      thisMonthCollected: Number(monthAggregate?.total || 0),
    };

    if (!searchParams.has('page')) {
      // Older callers still expect a bare array.
      return NextResponse.json(await baseQuery);
    }

    const requestedSize = Number(searchParams.get('pageSize'));
    const pageSize = PAGE_SIZES.includes(requestedSize) ? requestedSize : DEFAULT_PAGE_SIZE;
    const pageCount = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(Math.max(Number(searchParams.get('page')) || 1, 1), pageCount);

    const items = await baseQuery.limit(pageSize).offset((page - 1) * pageSize);

    const modeRows = await db
      .selectDistinct({ paymentMode: payments.paymentMode })
      .from(payments);
    const modes = modeRows
      .map((row) => row.paymentMode)
      .filter((value): value is string => Boolean(value))
      .sort();

    return NextResponse.json({ items, total, page, pageSize, pageCount, stats, modes });
  } catch (error) {
    console.error('Error fetching bills:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

/** Quotes a CSV cell, doubling any quotes it already contains. */
function escapeCsv(value: string): string {
  const text = value ?? '';
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
