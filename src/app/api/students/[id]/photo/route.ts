import { NextResponse } from 'next/server';
import { put } from '@vercel/blob';
import { db } from "@/db";
import { students } from "@/db/schema";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const formData = await request.formData();
    const file = formData.get('photo') as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Vercel's filesystem is read-only, so the image goes to Blob storage and
    // we persist the returned CDN URL rather than a /public path.
    const ext = file.name.split('.').pop();
    const { url: photoUrl } = await put(`students/${id}-${Date.now()}.${ext}`, file, {
      access: 'public',
      addRandomSuffix: false,
    });

    await db.update(students).set({ photoUrl }).where(eq(students.id, id));

    return NextResponse.json({ url: photoUrl });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
