import { db } from "@/db";
import { payments, schoolSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getFamilyContext } from "@/lib/family";

export type ReceiptFamilyMember = {
  id: string;
  name: string;
  admissionNo: string;
  studentClass?: string | null;
  section?: string | null;
  totalFee: number;
};

export type ReceiptSchool = {
  name: string;
  address: string;
  email: string;
  phone: string;
  logoUrl?: string | null;
};

export type BillDetails = {
  id: string;
  receiptNo: string;
  amount: number;
  /** A Date when read on the server, an ISO string once it has been through JSON. */
  paymentDate: string | number | Date;
  paymentMode: string;
  notes: string | null;
  student: {
    id: string;
    name: string;
    admissionNo: string;
    studentClass: string | null;
    section: string | null;
    guardianName: string | null;
    totalFee: number;
  };
  family: {
    memberCount: number;
    members: ReceiptFamilyMember[];
    currentBalance: number;
  };
  /** The pooled figures the receipt is made of. */
  totalOwedBeforePayment: number;
  totalPreviousPayments: number;
  balanceBeforePayment: number;
  balanceRemaining: number;
  /** Unix seconds, stamped when the receipt was assembled. */
  generatedAt: number;
  schoolSettings: ReceiptSchool;
};

const FALLBACK_SCHOOL: ReceiptSchool = {
  name: "GPS School",
  address: "123 Education Lane, Knowledge City",
  email: "info@gpsschool.edu",
  phone: "+91 98765 43210",
};

/**
 * Everything a receipt needs, as of the moment the payment was taken.
 *
 * Shared by the API route the on-screen receipt reads, the standalone print
 * document and the PDF export, so all three can never disagree about what a
 * receipt says.
 */
export async function getBillDetails(id: string): Promise<BillDetails | null> {
  const [payment] = await db.select().from(payments).where(eq(payments.id, id)).limit(1);
  if (!payment) return null;

  // The receipt is issued against the family's pooled account, not just the
  // student the payment was collected under.
  const family = await getFamilyContext(payment.studentId);
  if (!family) return null;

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

  const [settings] = await db
    .select()
    .from(schoolSettings)
    .where(eq(schoolSettings.id, "default"));

  return {
    ...payment,
    paymentDate: payment.paymentDate,
    paymentMode: payment.paymentMode || "cash",
    student: {
      id: student.id,
      name: student.name,
      admissionNo: student.admissionNo,
      studentClass: student.studentClass,
      section: student.section,
      guardianName: student.guardianName,
      totalFee: student.totalFee,
    },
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
    totalOwedBeforePayment,
    totalPreviousPayments,
    balanceBeforePayment,
    balanceRemaining,
    generatedAt: Math.floor(Date.now() / 1000),
    schoolSettings: settings
      ? {
          name: settings.name,
          address: settings.address ?? "",
          email: settings.email ?? "",
          phone: settings.phone ?? "",
          logoUrl: settings.logoUrl,
        }
      : FALLBACK_SCHOOL,
  };
}
