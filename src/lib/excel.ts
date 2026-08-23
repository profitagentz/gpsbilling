import ExcelJS from "exceljs";
import { Readable } from "stream";

/**
 * Bulk student import
 * -------------------
 * Column definitions are shared between the downloadable sample sheet and the
 * parser, so the format the user downloads is exactly the format we read back.
 */

export type ImportColumn = {
  key: string;
  header: string;
  required?: boolean;
  width: number;
  /** Extra header spellings accepted on upload (normalised) */
  aliases?: string[];
  note: string;
};

export const IMPORT_COLUMNS: ImportColumn[] = [
  {
    key: "name",
    header: "Name",
    required: true,
    width: 24,
    aliases: ["fullname", "studentname"],
    note: "Required. Full name of the student.",
  },
  {
    key: "admissionNo",
    header: "Admission No",
    required: true,
    width: 16,
    aliases: ["admissionnumber", "admno", "admno."],
    note: "Required. Must be unique. This is also how siblings are matched.",
  },
  {
    key: "rollNo",
    header: "Roll No",
    width: 12,
    aliases: ["rollnumber"],
    note: "Optional.",
  },
  {
    key: "penNo",
    header: "PEN No",
    width: 14,
    aliases: ["pennumber", "pen"],
    note: "Optional.",
  },
  {
    key: "email",
    header: "Email",
    width: 24,
    aliases: ["studentemail"],
    note: "Optional.",
  },
  {
    key: "studentClass",
    header: "Class",
    width: 10,
    aliases: ["standard", "grade"],
    note: "Optional. e.g. 5, X, Nursery.",
  },
  {
    key: "section",
    header: "Section",
    width: 10,
    note: "Optional. e.g. A, B.",
  },
  {
    key: "guardianName",
    header: "Guardian Name",
    width: 22,
    aliases: ["parentname", "fathername"],
    note: "Optional.",
  },
  {
    key: "guardianPhone",
    header: "Guardian Phone",
    width: 18,
    aliases: ["parentphone", "phone", "mobile", "contact"],
    note: "Optional.",
  },
  {
    key: "guardianEmail",
    header: "Guardian Email",
    width: 24,
    aliases: ["parentemail"],
    note: "Optional.",
  },
  {
    key: "photoUrl",
    header: "Photo URL",
    width: 32,
    aliases: ["photo", "picture", "imageurl", "image"],
    note: "Optional. A link to the photo (https://...). Leave blank if you have none.",
  },
  {
    key: "totalFee",
    header: "Total Fee",
    width: 12,
    aliases: ["fee", "fees", "totalfees"],
    note: "Optional. Numbers only, e.g. 25000. Defaults to 0.",
  },
  {
    key: "feePeriod",
    header: "Fee Period",
    width: 12,
    aliases: ["period"],
    note: "Optional. One of: annual, monthly, quarterly, term. Defaults to annual.",
  },
  {
    key: "feeNote",
    header: "Fee Note",
    width: 26,
    aliases: ["note", "notes", "remarks"],
    note: "Optional. Free text.",
  },
  {
    key: "siblingAdmissionNos",
    header: "Sibling Admission Nos",
    width: 28,
    aliases: [
      "siblings",
      "siblingadmissionno",
      "siblingadmissionnumbers",
      "siblingadmno",
      "siblingadmissionnos",
    ],
    note:
      "Optional. Comma separated admission numbers of siblings, e.g. \"A102, A103\". " +
      "They may already exist in the system or appear elsewhere in this same sheet. " +
      "They are linked automatically, and the siblings' fees are pooled into one account.",
  },
];

export const FEE_PERIODS = ["annual", "monthly", "quarterly", "term"];

export const SAMPLE_ROWS: Record<string, string | number>[] = [
  {
    name: "Aarav Sharma",
    admissionNo: "A101",
    rollNo: "12",
    penNo: "PEN10001",
    email: "aarav@example.com",
    studentClass: "5",
    section: "A",
    guardianName: "Rakesh Sharma",
    guardianPhone: "9876543210",
    guardianEmail: "rakesh@example.com",
    photoUrl: "",
    totalFee: 25000,
    feePeriod: "annual",
    feeNote: "Includes lab fee",
    siblingAdmissionNos: "A102, A103",
  },
  {
    name: "Diya Sharma",
    admissionNo: "A102",
    rollNo: "7",
    penNo: "PEN10002",
    email: "",
    studentClass: "3",
    section: "B",
    guardianName: "Rakesh Sharma",
    guardianPhone: "9876543210",
    guardianEmail: "rakesh@example.com",
    photoUrl: "",
    totalFee: 21000,
    feePeriod: "annual",
    feeNote: "",
    siblingAdmissionNos: "A101",
  },
  {
    name: "Kabir Sharma",
    admissionNo: "A103",
    rollNo: "2",
    penNo: "",
    email: "",
    studentClass: "1",
    section: "A",
    guardianName: "Rakesh Sharma",
    guardianPhone: "9876543210",
    guardianEmail: "",
    photoUrl: "https://example.com/photos/kabir.jpg",
    totalFee: 18000,
    feePeriod: "annual",
    feeNote: "",
    siblingAdmissionNos: "A101",
  },
  {
    name: "Meera Nair",
    admissionNo: "B201",
    rollNo: "4",
    penNo: "",
    email: "",
    studentClass: "8",
    section: "C",
    guardianName: "Suresh Nair",
    guardianPhone: "9812345678",
    guardianEmail: "",
    photoUrl: "",
    totalFee: 30000,
    feePeriod: "annual",
    feeNote: "No siblings, leave the last column blank",
    siblingAdmissionNos: "",
  },
];

/** lowercase + strip everything that is not a letter or a digit */
export function normaliseHeader(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

const HEADER_LOOKUP = new Map<string, string>();
for (const column of IMPORT_COLUMNS) {
  HEADER_LOOKUP.set(normaliseHeader(column.header), column.key);
  HEADER_LOOKUP.set(normaliseHeader(column.key), column.key);
  for (const alias of column.aliases ?? []) {
    HEADER_LOOKUP.set(normaliseHeader(alias), column.key);
  }
}

/** ExcelJS cell values can be rich text, hyperlinks, formulas or dates. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function cellText(value: any): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    if ("text" in value && value.text !== undefined) return cellText(value.text);
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part: { text: string }) => part.text).join("").trim();
    }
    if ("result" in value) return cellText(value.result);
    if ("hyperlink" in value) return cellText(value.hyperlink);
  }
  return String(value).trim();
}

export type ParsedRow = {
  /** 1-based row number in the sheet, for error messages */
  rowNumber: number;
  values: Record<string, string>;
};

export type ParsedSheet = {
  rows: ParsedRow[];
  /** Headers we did not recognise — reported back as warnings */
  unknownHeaders: string[];
  missingRequired: string[];
};

/**
 * Read the uploaded workbook (.xlsx / .xls / .csv) into plain rows keyed by the
 * import column keys.
 */
export async function parseStudentSheet(
  buffer: Buffer,
  filename: string
): Promise<ParsedSheet> {
  const workbook = new ExcelJS.Workbook();

  if (filename.toLowerCase().endsWith(".csv")) {
    await workbook.csv.read(Readable.from(buffer));
  } else {
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  }

  const worksheet =
    workbook.getWorksheet("Students") ?? workbook.worksheets[0] ?? null;

  if (!worksheet) {
    throw new Error("The file does not contain any sheet.");
  }

  // The header row is the first row that contains at least one known column
  let headerRowNumber = 0;
  let columnMap = new Map<number, string>();

  const lastHeaderCandidate = Math.min(worksheet.rowCount, 10);
  for (let rowNumber = 1; rowNumber <= lastHeaderCandidate; rowNumber++) {
    const row = worksheet.getRow(rowNumber);
    const candidate = new Map<number, string>();
    row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
      const key = HEADER_LOOKUP.get(normaliseHeader(cellText(cell.value)));
      if (key) candidate.set(colNumber, key);
    });
    if (candidate.size > 0) {
      headerRowNumber = rowNumber;
      columnMap = candidate;
      break;
    }
  }

  if (headerRowNumber === 0) {
    throw new Error(
      "Could not find a header row. Download the sample format and keep the header names."
    );
  }

  const unknownHeaders: string[] = [];
  worksheet.getRow(headerRowNumber).eachCell({ includeEmpty: false }, (cell, colNumber) => {
    const text = cellText(cell.value);
    if (text && !columnMap.has(colNumber)) unknownHeaders.push(text);
  });

  const mappedKeys = new Set(columnMap.values());
  const missingRequired = IMPORT_COLUMNS.filter(
    (column) => column.required && !mappedKeys.has(column.key)
  ).map((column) => column.header);

  const rows: ParsedRow[] = [];
  for (let rowNumber = headerRowNumber + 1; rowNumber <= worksheet.rowCount; rowNumber++) {
    const row = worksheet.getRow(rowNumber);
    const values: Record<string, string> = {};
    let hasValue = false;

    for (const [colNumber, key] of columnMap) {
      const text = cellText(row.getCell(colNumber).value);
      values[key] = text;
      if (text) hasValue = true;
    }

    if (hasValue) rows.push({ rowNumber, values });
  }

  return { rows, unknownHeaders, missingRequired };
}

/** Build the downloadable sample workbook. */
export async function buildTemplateWorkbook(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "GPS Billing";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Students");
  sheet.columns = IMPORT_COLUMNS.map((column) => ({
    header: column.header,
    key: column.key,
    width: column.width,
  }));

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF2563EB" },
  };
  headerRow.alignment = { vertical: "middle" };
  headerRow.height = 22;
  sheet.views = [{ state: "frozen", ySplit: 1 }];

  for (const sample of SAMPLE_ROWS) {
    sheet.addRow(sample);
  }

  // Guidance sheet so whoever fills the format knows the rules
  const guide = workbook.addWorksheet("Instructions");
  guide.columns = [
    { header: "Column", key: "column", width: 26 },
    { header: "Required", key: "required", width: 12 },
    { header: "What to put in it", key: "note", width: 90 },
  ];
  guide.getRow(1).font = { bold: true };

  for (const column of IMPORT_COLUMNS) {
    guide.addRow({
      column: column.header,
      required: column.required ? "Yes" : "No",
      note: column.note,
    });
  }

  guide.addRow({});
  guide.addRow({
    column: "How siblings work",
    required: "",
    note:
      "Siblings share one pooled fee account. Charges stay recorded against each " +
      "child, but any payment collected from any sibling reduces the family's single " +
      "outstanding amount. Link them by putting each other's admission numbers in the " +
      "\"Sibling Admission Nos\" column. One side is enough, the link works both ways.",
  });
  guide.addRow({
    column: "Rows in the sample",
    required: "",
    note:
      "The four rows on the Students sheet are examples. Delete them and add your own " +
      "students. Keep the header row exactly as it is.",
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
