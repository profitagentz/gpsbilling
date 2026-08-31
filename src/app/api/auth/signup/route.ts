import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { hash } from "bcryptjs";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { generateId } from "@/lib/utils";

// Signup is gated behind ADMIN_SIGNUP_SECRET — without a matching secret in the
// request nobody can create an account. If the env var is missing or blank,
// signup stays closed rather than falling open.
function isValidAdminSecret(provided: unknown): boolean {
  const expected = process.env.ADMIN_SIGNUP_SECRET;
  if (!expected || typeof provided !== "string" || !provided) return false;

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  try {
    const { name, email, password, adminSecret } = await request.json();

    if (!process.env.ADMIN_SIGNUP_SECRET) {
      return NextResponse.json(
        { error: "Signup is disabled. Contact the administrator." },
        { status: 503 }
      );
    }

    if (!name || !email || !password) {
      return NextResponse.json(
        { error: "Name, email, and password are required" },
        { status: 400 }
      );
    }

    if (!isValidAdminSecret(adminSecret)) {
      return NextResponse.json(
        { error: "Invalid admin secret" },
        { status: 403 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters" },
        { status: 400 }
      );
    }

    // Check if user already exists
    const [existingUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const passwordHash = await hash(password, 12);

    await db.insert(users).values({
      id: generateId(),
      name,
      email,
      passwordHash,
      createdAt: new Date(),
    });

    return NextResponse.json(
      { message: "Account created successfully" },
      { status: 201 }
    );
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
