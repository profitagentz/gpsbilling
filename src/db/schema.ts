import { sqliteTable, text, real, integer, uniqueIndex } from "drizzle-orm/sqlite-core";

// ── Users ──────────────────────────────────────────────────────────
export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// ── Students ───────────────────────────────────────────────────────
export const students = sqliteTable("students", {
  id: text("id").primaryKey(),
  admissionNo: text("admission_no").notNull().unique(),
  rollNo: text("roll_no"),
  penNo: text("pen_no"),
  name: text("name").notNull(),
  email: text("email"),
  studentClass: text("class"),
  section: text("section"),
  guardianName: text("guardian_name"),
  guardianPhone: text("guardian_phone"),
  guardianEmail: text("guardian_email"),
  photoUrl: text("photo_url"),
  totalFee: real("total_fee").notNull().default(0),
  feePeriod: text("fee_period").notNull().default("annual"), // annual, monthly, quarterly, term
  feeNote: text("fee_note"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

// ── Siblings (bidirectional, always store smaller ID first) ────────
export const siblings = sqliteTable(
  "siblings",
  {
    id: text("id").primaryKey(),
    studentId1: text("student_id_1")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    studentId2: text("student_id_2")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    uniqueIndex("sibling_pair_idx").on(table.studentId1, table.studentId2),
  ]
);

// ── Payments ───────────────────────────────────────────────────────
export const payments = sqliteTable("payments", {
  id: text("id").primaryKey(),
  studentId: text("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  amount: real("amount").notNull(),
  paymentDate: integer("payment_date", { mode: "timestamp" }).notNull(),
  paymentMode: text("payment_mode").default("cash"), // cash, online, cheque, upi
  receiptNo: text("receipt_no").notNull().unique(),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// ── Extra Charges ──────────────────────────────────────────────────
export const extraCharges = sqliteTable("extra_charges", {
  id: text("id").primaryKey(),
  studentId: text("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  amount: real("amount").notNull(),
  dateAdded: integer("date_added", { mode: "timestamp" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

// ── School Settings ────────────────────────────────────────────────
export const schoolSettings = sqliteTable("school_settings", {
  id: text("id").primaryKey(), // Single row, so id can be fixed, e.g., 'default'
  name: text("name").notNull(),
  address: text("address"),
  email: text("email"),
  phone: text("phone"),
  logoUrl: text("logo_url"),
  updatedAt: integer("updated_at", { mode: "timestamp" }).notNull(),
});

// ── Type exports ───────────────────────────────────────────────────
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Student = typeof students.$inferSelect;
export type NewStudent = typeof students.$inferInsert;
export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;
export type ExtraCharge = typeof extraCharges.$inferSelect;
export type NewExtraCharge = typeof extraCharges.$inferInsert;
export type Sibling = typeof siblings.$inferSelect;
