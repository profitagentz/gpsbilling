import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

// Turso (libSQL) in production; a local SQLite file during development.
//
// libSQL speaks the same SQL dialect as better-sqlite3, so the schema in
// ./schema.ts is unchanged — only the driver moved. Vercel's filesystem is
// read-only, which is why the database can no longer live next to the code.

type Db = ReturnType<typeof drizzle<typeof schema>>;

// Cached on globalThis so hot-reload and build workers reuse one connection
// instead of opening a new one per module evaluation.
const globalForDb = globalThis as unknown as { __db?: Db };

function getDb(): Db {
  if (globalForDb.__db) return globalForDb.__db;

  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  if (!url && process.env.NODE_ENV === "production") {
    throw new Error(
      "TURSO_DATABASE_URL is not set. A local SQLite file cannot be used in " +
        "production — Vercel's filesystem is read-only. Set TURSO_DATABASE_URL " +
        "and TURSO_AUTH_TOKEN in your Vercel project's environment variables."
    );
  }

  const client = createClient({ url: url ?? "file:gps-billing.db", authToken });
  return (globalForDb.__db = drizzle(client, { schema }));
}

// Connect lazily on first use. `next build` imports every route module to
// collect page data, so opening the connection at module scope would make a
// missing env var fail the build instead of the request that needs it.
export const db = new Proxy({} as Db, {
  get(_target, prop) {
    const instance = getDb();
    const value = instance[prop as keyof Db];
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
