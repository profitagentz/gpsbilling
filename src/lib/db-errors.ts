/**
 * Drizzle wraps driver errors in a "Failed query" error and hangs the real one
 * off `cause` — sometimes two levels deep — so the constraint has to be looked
 * for down the chain rather than on the message you are first handed.
 */
export function isUniqueViolation(error: unknown): boolean {
  let current: unknown = error;

  for (let depth = 0; current && depth < 6; depth++) {
    const candidate = current as { code?: string; message?: string; cause?: unknown };

    if (candidate.code === "SQLITE_CONSTRAINT_UNIQUE") return true;
    if (typeof candidate.message === "string" && /UNIQUE constraint failed/i.test(candidate.message)) {
      return true;
    }

    current = candidate.cause;
  }

  return false;
}
