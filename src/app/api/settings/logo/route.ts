import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { db } from "@/db";
import { schoolSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const formData = await request.formData();
    const file = formData.get("logo") as File;

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    // Vercel's filesystem is read-only, so the image goes to Blob storage and
    // we persist the returned CDN URL rather than a /public path.
    const filename = `logo-${Date.now()}-${file.name.replace(/\s/g, "_")}`;
    const { url: logoUrl } = await put(`logos/${filename}`, file, {
      access: "public",
      addRandomSuffix: false,
    });

    const [existing] = await db.select().from(schoolSettings).where(eq(schoolSettings.id, "default"));

    if (existing) {
      await db.update(schoolSettings).set({ logoUrl }).where(eq(schoolSettings.id, "default"));
    } else {
      await db.insert(schoolSettings).values({
        id: "default",
        name: "School Name",
        logoUrl,
        updatedAt: new Date()
      });
    }

    return NextResponse.json({ success: true, logoUrl });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
