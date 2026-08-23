-- Canonical schema for the gps-billing database.
-- Applied by `npm run db:setup`. Mirrors src/db/schema.ts.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY,
  admission_no TEXT NOT NULL UNIQUE,
  roll_no TEXT,
  pen_no TEXT,
  name TEXT NOT NULL,
  email TEXT,
  class TEXT,
  section TEXT,
  guardian_name TEXT,
  guardian_phone TEXT,
  guardian_email TEXT,
  photo_url TEXT,
  total_fee REAL NOT NULL DEFAULT 0,
  fee_period TEXT NOT NULL DEFAULT 'annual',
  fee_note TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS siblings (
  id TEXT PRIMARY KEY,
  student_id_1 TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  student_id_2 TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS sibling_pair_idx ON siblings(student_id_1, student_id_2);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  amount REAL NOT NULL,
  payment_date INTEGER NOT NULL,
  payment_mode TEXT DEFAULT 'cash',
  receipt_no TEXT NOT NULL UNIQUE,
  notes TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS extra_charges (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  description TEXT NOT NULL,
  amount REAL NOT NULL,
  date_added INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS school_settings (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT,
  email TEXT,
  phone TEXT,
  logo_url TEXT,
  updated_at INTEGER NOT NULL
);
