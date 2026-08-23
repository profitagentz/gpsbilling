import { db } from "@/db";
import {
  students,
  payments,
  extraCharges,
  siblings,
  type Student,
  type Payment,
  type ExtraCharge,
} from "@/db/schema";
import { inArray } from "drizzle-orm";

/**
 * Fee pooling
 * -----------
 * A "family" is a student plus every sibling reachable through the sibling
 * links (transitively — if A↔B and B↔C then A, B and C are one family).
 *
 * Charges are always attributed to one student (we keep the record of *what*
 * the charge was for and *which* sibling it belongs to), but they all flow
 * into a single pooled amount payable.
 *
 * Payments are recorded under whichever student's account they were collected
 * from, but they are never applied to that student alone — they reduce the
 * family's pooled outstanding amount.
 */

export type Totals = {
  /** Base fee (students.totalFee) */
  fee: number;
  /** Extra charges */
  charges: number;
  /** fee + charges */
  billed: number;
  /** Payments recorded here */
  paid: number;
  /** billed - paid */
  balance: number;
};

export type SiblingLink = { studentId1: string; studentId2: string };

export const emptyTotals = (): Totals => ({
  fee: 0,
  charges: 0,
  billed: 0,
  paid: 0,
  balance: 0,
});

function totalsFrom(fee: number, charges: number, paid: number): Totals {
  const billed = fee + charges;
  return { fee, charges, billed, paid, balance: billed - paid };
}

/**
 * Union-find over the sibling links so every student maps to exactly one
 * family. The family id is the smallest student id in the group, which keeps
 * it stable regardless of which sibling you look at.
 */
export function buildFamilies(studentIds: string[], links: SiblingLink[]) {
  const parent = new Map<string, string>();
  for (const id of studentIds) parent.set(id, id);

  const find = (x: string): string => {
    let root = x;
    while (parent.get(root) !== root) root = parent.get(root)!;
    let cur = x;
    while (parent.get(cur) !== root) {
      const next = parent.get(cur)!;
      parent.set(cur, root);
      cur = next;
    }
    return root;
  };

  const union = (a: string, b: string) => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return;
    // Keep the smaller id as the root so family ids are deterministic
    if (ra < rb) parent.set(rb, ra);
    else parent.set(ra, rb);
  };

  for (const link of links) {
    // Ignore links pointing at students that no longer exist
    if (!parent.has(link.studentId1) || !parent.has(link.studentId2)) continue;
    union(link.studentId1, link.studentId2);
  }

  const familyIdOf = new Map<string, string>();
  const membersOf = new Map<string, string[]>();

  for (const id of studentIds) {
    const familyId = find(id);
    familyIdOf.set(id, familyId);
    const list = membersOf.get(familyId);
    if (list) list.push(id);
    else membersOf.set(familyId, [id]);
  }

  return { familyIdOf, membersOf };
}

/** Every student id in the same family as `studentId` (including itself). */
export async function getFamilyIds(studentId: string): Promise<string[]> {
  const links = await db
    .select({ studentId1: siblings.studentId1, studentId2: siblings.studentId2 })
    .from(siblings);

  const adjacency = new Map<string, string[]>();
  for (const link of links) {
    if (!adjacency.has(link.studentId1)) adjacency.set(link.studentId1, []);
    if (!adjacency.has(link.studentId2)) adjacency.set(link.studentId2, []);
    adjacency.get(link.studentId1)!.push(link.studentId2);
    adjacency.get(link.studentId2)!.push(link.studentId1);
  }

  const seen = new Set<string>([studentId]);
  const queue = [studentId];
  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const next of adjacency.get(current) ?? []) {
      if (seen.has(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }

  return [...seen];
}

export type LedgerPayment = Payment & { studentName: string };
export type LedgerCharge = ExtraCharge & { studentName: string };

export type FamilyContext = {
  /** The student the page/request is about */
  student: Student;
  /** Everyone in the pool, the student first, then siblings by name */
  members: Student[];
  memberIds: string[];
  siblings: Student[];
  /** Pooled totals across the whole family */
  totals: Totals;
  /** Per-student attribution (informational only — money is pooled) */
  perMember: Record<string, Totals>;
  /** Pooled ledgers, newest first */
  payments: LedgerPayment[];
  charges: LedgerCharge[];
};

/**
 * Load the whole pooled picture for one student: siblings, pooled ledger and
 * pooled totals. Returns null when the student does not exist.
 */
export async function getFamilyContext(
  studentId: string
): Promise<FamilyContext | null> {
  const memberIds = await getFamilyIds(studentId);

  const memberRows = await db
    .select()
    .from(students)
    .where(inArray(students.id, memberIds));

  const student = memberRows.find((s) => s.id === studentId);
  if (!student) return null;

  // Sibling links can reference rows that were removed — trust the students table
  const existingIds = memberRows.map((s) => s.id);

  const [paymentRows, chargeRows] = await Promise.all([
    db.select().from(payments).where(inArray(payments.studentId, existingIds)),
    db
      .select()
      .from(extraCharges)
      .where(inArray(extraCharges.studentId, existingIds)),
  ]);

  const nameOf = new Map(memberRows.map((s) => [s.id, s.name]));

  const siblingRows = memberRows
    .filter((s) => s.id !== studentId)
    .sort((a, b) => (a.name || "").localeCompare(b.name || ""));

  const perMember: Record<string, Totals> = {};
  for (const member of memberRows) {
    const charges = chargeRows
      .filter((c) => c.studentId === member.id)
      .reduce((sum, c) => sum + (c.amount || 0), 0);
    const paid = paymentRows
      .filter((p) => p.studentId === member.id)
      .reduce((sum, p) => sum + (p.amount || 0), 0);
    perMember[member.id] = totalsFrom(member.totalFee || 0, charges, paid);
  }

  const totals = totalsFrom(
    memberRows.reduce((sum, s) => sum + (s.totalFee || 0), 0),
    chargeRows.reduce((sum, c) => sum + (c.amount || 0), 0),
    paymentRows.reduce((sum, p) => sum + (p.amount || 0), 0)
  );

  const toTime = (d: Date | number | string) => new Date(d).getTime();

  return {
    student,
    members: [student, ...siblingRows],
    memberIds: existingIds,
    siblings: siblingRows,
    totals,
    perMember,
    payments: paymentRows
      .map((p) => ({ ...p, studentName: nameOf.get(p.studentId) || "Unknown" }))
      .sort((a, b) => toTime(b.paymentDate) - toTime(a.paymentDate)),
    charges: chargeRows
      .map((c) => ({ ...c, studentName: nameOf.get(c.studentId) || "Unknown" }))
      .sort((a, b) => toTime(b.dateAdded) - toTime(a.dateAdded)),
  };
}

export type FamilySummary = {
  familyId: string;
  memberIds: string[];
  totals: Totals;
};

/**
 * Pooled totals for every family in the school — used by list views and
 * dashboard stats so no family's outstanding amount is counted twice.
 */
export async function getAllFamilySummaries() {
  const [allStudents, allPayments, allCharges, links] = await Promise.all([
    db.select().from(students),
    db.select().from(payments),
    db.select().from(extraCharges),
    db
      .select({
        studentId1: siblings.studentId1,
        studentId2: siblings.studentId2,
      })
      .from(siblings),
  ]);

  const { familyIdOf, membersOf } = buildFamilies(
    allStudents.map((s) => s.id),
    links
  );

  const feeByStudent = new Map(allStudents.map((s) => [s.id, s.totalFee || 0]));
  const chargesByStudent = new Map<string, number>();
  for (const charge of allCharges) {
    chargesByStudent.set(
      charge.studentId,
      (chargesByStudent.get(charge.studentId) || 0) + (charge.amount || 0)
    );
  }
  const paidByStudent = new Map<string, number>();
  for (const payment of allPayments) {
    paidByStudent.set(
      payment.studentId,
      (paidByStudent.get(payment.studentId) || 0) + (payment.amount || 0)
    );
  }

  const summaries = new Map<string, FamilySummary>();
  for (const [familyId, memberIds] of membersOf) {
    let fee = 0;
    let charges = 0;
    let paid = 0;
    for (const memberId of memberIds) {
      fee += feeByStudent.get(memberId) || 0;
      charges += chargesByStudent.get(memberId) || 0;
      paid += paidByStudent.get(memberId) || 0;
    }
    summaries.set(familyId, {
      familyId,
      memberIds,
      totals: totalsFrom(fee, charges, paid),
    });
  }

  const ownTotalsOf = (studentId: string) =>
    totalsFrom(
      feeByStudent.get(studentId) || 0,
      chargesByStudent.get(studentId) || 0,
      paidByStudent.get(studentId) || 0
    );

  return {
    allStudents,
    familyIdOf,
    membersOf,
    summaries,
    ownTotalsOf,
  };
}
