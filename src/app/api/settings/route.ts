import { NextResponse } from 'next/server';
import { db } from "@/db";
import { schoolSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";

export async function GET() {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const [settings] = await db.select().from(schoolSettings).where(eq(schoolSettings.id, "default"));
    return NextResponse.json(settings || {});
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const body = await request.json();
    const now = new Date();
    
    // Check if settings exist
    const [existing] = await db.select().from(schoolSettings).where(eq(schoolSettings.id, "default"));
    
    let updated;
    if (existing) {
      [updated] = await db.update(schoolSettings).set({
        ...body,
        updatedAt: now
      }).where(eq(schoolSettings.id, "default")).returning();
    } else {
      [updated] = await db.insert(schoolSettings).values({
        id: "default",
        ...body,
        updatedAt: now
      }).returning();
    }

    return NextResponse.json(updated);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
