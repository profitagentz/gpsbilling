import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { buildTemplateWorkbook } from "@/lib/excel";

export const runtime = "nodejs";

/** Downloads the sample Excel sheet students can be prepared in. */
export async function GET() {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const buffer = await buildTemplateWorkbook();

    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="student-import-format.xlsx"',
        "Content-Length": String(buffer.length),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
