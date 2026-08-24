import { NextResponse } from 'next/server';
import { db } from "@/db";
import { students, siblings } from "@/db/schema";
import { eq, or, and } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { generateId } from "@/lib/utils";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function GET(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;

    const siblingLinks = await db.select().from(siblings).where(or(eq(siblings.studentId1, id), eq(siblings.studentId2, id)));
    const siblingIds = siblingLinks.map(s => s.studentId1 === id ? s.studentId2 : s.studentId1);
    
    if (siblingIds.length === 0) return NextResponse.json([]);

    const allStudents = await db.select().from(students);
    const siblingDetails = allStudents.filter(s => siblingIds.includes(s.id));

    return NextResponse.json(siblingDetails);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function POST(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const body = await request.json();
    const { siblingId } = body;

    if (!siblingId) return NextResponse.json({ error: "Missing siblingId" }, { status: 400 });

    const id1 = id < siblingId ? id : siblingId;
    const id2 = id < siblingId ? siblingId : id;

    const existing = await db.select().from(siblings).where(and(eq(siblings.studentId1, id1), eq(siblings.studentId2, id2)));
    if (existing.length > 0) return NextResponse.json({ error: "Sibling link already exists" }, { status: 400 });

    await db.insert(siblings).values({
      id: generateId(),
      studentId1: id1,
      studentId2: id2,
      createdAt: new Date()
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function DELETE(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const body = await request.json();
    const { siblingId } = body;

    const id1 = id < siblingId ? id : siblingId;
    const id2 = id < siblingId ? siblingId : id;

    await db.delete(siblings).where(and(eq(siblings.studentId1, id1), eq(siblings.studentId2, id2)));

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
