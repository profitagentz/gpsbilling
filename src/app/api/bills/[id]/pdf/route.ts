import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getBillDetails } from "@/lib/bill";
import { buildReceiptPdf } from "@/lib/receipt-pdf";

/** Only raster formats can be embedded in a PDF; an SVG logo is skipped. */
async function loadLogo(
  logoUrl: string | null | undefined,
  requestUrl: string
): Promise<{ bytes: Uint8Array; type: "png" | "jpg" } | null> {
  if (!logoUrl) return null;

  try {
    // Uploads are stored as site-relative paths in development and as absolute
    // blob URLs in production, so both have to resolve.
    const absolute = new URL(logoUrl, requestUrl).toString();
    const res = await fetch(absolute);
    if (!res.ok) return null;

    const contentType = res.headers.get("content-type") || "";
    const type = /png/i.test(contentType)
      ? "png"
      : /jpe?g/i.test(contentType)
        ? "jpg"
        : /\.png$/i.test(absolute)
          ? "png"
          : /\.jpe?g$/i.test(absolute)
            ? "jpg"
            : null;
    if (!type) return null;

    return { bytes: new Uint8Array(await res.arrayBuffer()), type };
  } catch {
    // The receipt is worth more than the logo on it.
    return null;
  }
}

/** Filesystem-safe filename, e.g. receipt-RCP-20250000-Aarav-Sharma.pdf */
function filenameFor(receiptNo: string, studentName: string): string {
  const slug = `${receiptNo}-${studentName}`
    .normalize("NFKD")
    .replace(/[^\w-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return `receipt-${slug || "fee"}.pdf`;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function GET(request: Request, ctx: any) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await ctx.params;
    const bill = await getBillDetails(id);
    if (!bill) return NextResponse.json({ error: "Bill not found" }, { status: 404 });

    const logo = await loadLogo(bill.schoolSettings.logoUrl, request.url);
    const pdf = await buildReceiptPdf(bill, { logo });

    const { searchParams } = new URL(request.url);
    // `inline` lets the same route back a preview; the default is a download.
    const disposition = searchParams.get("inline") === "1" ? "inline" : "attachment";

    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${disposition}; filename="${filenameFor(bill.receiptNo, bill.student.name)}"`,
        "Content-Length": String(pdf.byteLength),
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Error building receipt PDF:", error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
