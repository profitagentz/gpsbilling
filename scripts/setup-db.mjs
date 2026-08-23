/**
 * Creates the schema in the target database, and optionally copies rows
 * across from the local SQLite file left over from development.
 *
 *   npm run db:setup                 # create tables only
 *   npm run db:setup -- --from-local # create tables, then copy local data
 *
 * Reads TURSO_DATABASE_URL / TURSO_AUTH_TOKEN from .env.local, falling back
 * to the local file so it can also be run against a dev database.
 */
import { createClient } from "@libsql/client";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";

// Minimal .env.local loader — avoids adding a dotenv dependency.
const envPath = path.join(process.cwd(), ".env.local");
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  }
}

const url = process.env.TURSO_DATABASE_URL ?? "file:gps-billing.db";
const authToken = process.env.TURSO_AUTH_TOKEN;
const copyLocal = process.argv.includes("--from-local");

const target = createClient({ url, authToken });

console.log(`→ Applying schema to ${url}`);
const sql = readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8");
// executeMultiple runs the whole file as a script.
await target.executeMultiple(sql);
console.log("✓ Schema applied");

if (copyLocal) {
  const localFile = path.join(process.cwd(), "gps-billing.db");
  if (!existsSync(localFile)) {
    console.error(`✗ No local database found at ${localFile}`);
    process.exit(1);
  }
  if (url.startsWith("file:")) {
    console.error("✗ --from-local needs TURSO_DATABASE_URL to point at Turso, not a local file.");
    process.exit(1);
  }

  const source = createClient({ url: `file:${localFile}` });

  // Parents before children, so the foreign keys always resolve.
  const tables = [
    "users",
    "students",
    "siblings",
    "payments",
    "extra_charges",
    "school_settings",
  ];

  for (const table of tables) {
    const { rows, columns } = await source.execute(`SELECT * FROM ${table}`);
    if (rows.length === 0) {
      console.log(`  ${table}: empty, skipped`);
      continue;
    }

    const placeholders = columns.map(() => "?").join(", ");
    const stmts = rows.map((row) => ({
      // INSERT OR IGNORE makes the script safe to re-run.
      sql: `INSERT OR IGNORE INTO ${table} (${columns.join(", ")}) VALUES (${placeholders})`,
      args: columns.map((c) => row[c]),
    }));

    await target.batch(stmts, "write");
    console.log(`  ${table}: ${rows.length} row(s) copied`);
  }

  source.close();
  console.log("✓ Local data copied");
}

target.close();
