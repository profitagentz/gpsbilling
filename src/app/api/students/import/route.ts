import { NextResponse } from "next/server";
import { db } from "@/db";
import { students, siblings } from "@/db/schema";
import { auth } from "@/lib/auth";
import { generateId } from "@/lib/utils";
import { FEE_PERIODS, parseStudentSheet } from "@/lib/excel";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_ROWS = 5000;

type RowResult = {
  row: number;
  name: string;
  admissionNo: string;
  status: "created" | "skipped" | "error";
  message?: string;
};

const keyOf = (admissionNo: string) => admissionNo.trim().toUpperCase();

function parseFee(raw: string): number | null {
  if (!raw) return 0;
  const cleaned = raw.replace(/[₹,\s]/g, "");
  const value = Number(cleaned);
  if (!Number.isFinite(value) || value < 0) return null;
  return value;
}

function validPhotoUrl(raw: string): boolean {
  if (!raw) return false;
  return /^https?:\/\//i.test(raw) || raw.startsWith("/");
}

/**
 * Creates students in bulk from an uploaded Excel/CSV sheet and links siblings
 * by admission number — whether the sibling already exists in the system or is
 * another row of the same sheet.
 */
export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "The file is larger than 5 MB. Please split it into smaller sheets." },
        { status: 400 }
      );
    }

    const filename = file.name || "upload.xlsx";
    if (!/\.(xlsx|xlsm|xls|csv)$/i.test(filename)) {
      return NextResponse.json(
        { error: "Unsupported file type. Upload an .xlsx or .csv file." },
        { status: 400 }
      );
    }

    let sheet;
    try {
      sheet = await parseStudentSheet(
        Buffer.from(await file.arrayBuffer()),
        filename
      );
    } catch (parseError) {
      return NextResponse.json(
        {
          error:
            parseError instanceof Error
              ? parseError.message
              : "The file could not be read.",
        },
        { status: 400 }
      );
    }

    if (sheet.missingRequired.length > 0) {
      return NextResponse.json(
        {
          error: `These required columns are missing: ${sheet.missingRequired.join(", ")}. Download the sample format to see the expected headers.`,
        },
        { status: 400 }
      );
    }

    if (sheet.rows.length === 0) {
      return NextResponse.json(
        { error: "The sheet has headers but no student rows." },
        { status: 400 }
      );
    }

    if (sheet.rows.length > MAX_ROWS) {
      return NextResponse.json(
        { error: `The sheet has ${sheet.rows.length} rows, but the limit is ${MAX_ROWS} per upload.` },
        { status: 400 }
      );
    }

    const warnings: string[] = [];
    if (sheet.unknownHeaders.length > 0) {
      warnings.push(
        `Ignored unrecognised column(s): ${sheet.unknownHeaders.join(", ")}.`
      );
    }

    // ── Existing students, so we can detect duplicates and link siblings ──
    const existing = await db
      .select({ id: students.id, admissionNo: students.admissionNo })
      .from(students);

    const idByAdmissionNo = new Map<string, string>();
    for (const student of existing) {
      idByAdmissionNo.set(keyOf(student.admissionNo), student.id);
    }

    const results: RowResult[] = [];
    const seenInSheet = new Map<string, number>();
    /** admissionNo key -> sibling admission numbers listed for that row */
    const siblingWishlist = new Map<string, string[]>();
    const now = new Date();

    let created = 0;
    let skipped = 0;
    let failed = 0;

    for (const row of sheet.rows) {
      const values = row.values;
      const name = (values.name || "").trim();
      const admissionNo = (values.admissionNo || "").trim();

      const record = (status: RowResult["status"], message?: string) => {
        results.push({ row: row.rowNumber, name, admissionNo, status, message });
        if (status === "created") created++;
        else if (status === "skipped") skipped++;
        else failed++;
      };

      if (!name || !admissionNo) {
        record("error", "Name and Admission No are both required.");
        continue;
      }

      const key = keyOf(admissionNo);

      const duplicateRow = seenInSheet.get(key);
      if (duplicateRow) {
        record("error", `Admission No repeated in this sheet (also on row ${duplicateRow}).`);
        continue;
      }
      seenInSheet.set(key, row.rowNumber);

      const siblingRefs = (values.siblingAdmissionNos || "")
        .split(/[,;/|]/)
        .map((ref) => ref.trim())
        .filter(Boolean);
      if (siblingRefs.length > 0) siblingWishlist.set(key, siblingRefs);

      if (idByAdmissionNo.has(key)) {
        record("skipped", "A student with this Admission No already exists, so the row was kept as is.");
        continue;
      }

      const totalFee = parseFee(values.totalFee || "");
      if (totalFee === null) {
        record("error", `"${values.totalFee}" is not a valid Total Fee.`);
        continue;
      }

      let feePeriod = (values.feePeriod || "").trim().toLowerCase();
      if (feePeriod && !FEE_PERIODS.includes(feePeriod)) {
        warnings.push(
          `Row ${row.rowNumber}: fee period "${values.feePeriod}" is not one of ${FEE_PERIODS.join(", ")}, so "annual" was used.`
        );
        feePeriod = "annual";
      }

      let photoUrl = (values.photoUrl || "").trim();
      if (photoUrl && !validPhotoUrl(photoUrl)) {
        warnings.push(
          `Row ${row.rowNumber}: photo URL "${photoUrl}" is not a valid link, so it was left blank.`
        );
        photoUrl = "";
      }

      const id = generateId();

      try {
        await db.insert(students).values({
          id,
          name,
          admissionNo,
          rollNo: (values.rollNo || "").trim() || null,
          penNo: (values.penNo || "").trim() || null,
          email: (values.email || "").trim() || null,
          studentClass: (values.studentClass || "").trim() || null,
          section: (values.section || "").trim() || null,
          guardianName: (values.guardianName || "").trim() || null,
          guardianPhone: (values.guardianPhone || "").trim() || null,
          guardianEmail: (values.guardianEmail || "").trim() || null,
          photoUrl: photoUrl || null,
          totalFee,
          feePeriod: feePeriod || "annual",
          feeNote: (values.feeNote || "").trim() || null,
          createdAt: now,
          updatedAt: now,
        });

        idByAdmissionNo.set(key, id);
        record("created");
      } catch (insertError) {
        console.error(insertError);
        record("error", "Could not be saved. Check for a duplicate Admission No.");
      }
    }

    // ── Link siblings once every student in the sheet exists ──
    const pairs = new Map<string, { studentId1: string; studentId2: string }>();
    const unresolved = new Set<string>();

    for (const [ownerKey, refs] of siblingWishlist) {
      const ownerId = idByAdmissionNo.get(ownerKey);
      if (!ownerId) continue; // the row itself failed to import

      for (const ref of refs) {
        const refKey = keyOf(ref);
        if (refKey === ownerKey) continue;

        const siblingId = idByAdmissionNo.get(refKey);
        if (!siblingId) {
          unresolved.add(ref);
          continue;
        }

        const [id1, id2] =
          ownerId < siblingId ? [ownerId, siblingId] : [siblingId, ownerId];
        pairs.set(`${id1}:${id2}`, { studentId1: id1, studentId2: id2 });
      }
    }

    let siblingLinks = 0;
    if (pairs.size > 0) {
      const inserted = await db
        .insert(siblings)
        .values(
          [...pairs.values()].map((pair) => ({
            id: generateId(),
            studentId1: pair.studentId1,
            studentId2: pair.studentId2,
            createdAt: now,
          }))
        )
        .onConflictDoNothing()
        .returning({ id: siblings.id });
      siblingLinks = inserted.length;
    }

    if (unresolved.size > 0) {
      warnings.push(
        `No student found for these sibling admission numbers: ${[...unresolved].join(", ")}.`
      );
    }

    return NextResponse.json({
      created,
      skipped,
      failed,
      siblingLinks,
      totalRows: sheet.rows.length,
      warnings,
      results,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
