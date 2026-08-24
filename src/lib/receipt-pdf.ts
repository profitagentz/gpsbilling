import {
  PDFDocument,
  PDFFont,
  PDFPage,
  StandardFonts,
  rgb,
  type RGB,
} from "pdf-lib";
import type { BillDetails } from "@/lib/bill";
import { formatDate, formatDateTime, formatPaymentMode } from "@/lib/utils";

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 42;
const CONTENT_WIDTH = A4[0] - MARGIN * 2;

const INK = rgb(0.067, 0.094, 0.153); // #111827
const MUTED = rgb(0.294, 0.333, 0.388); // #4b5563
const FAINT = rgb(0.612, 0.639, 0.686); // #9ca3af
const LINE = rgb(0.898, 0.906, 0.922); // #e5e7eb
const PANEL = rgb(0.976, 0.98, 0.984); // #f9fafb
const HEAD = rgb(0.953, 0.957, 0.965); // #f3f4f6
const PAID_BG = rgb(0.925, 0.992, 0.961); // #ecfdf5
const PAID_INK = rgb(0.024, 0.365, 0.278); // #065f46

/**
 * The PDF is drawn with the standard PDF fonts, which only carry the WinAnsi
 * character set: the rupee sign is not in it, and neither is any non-Latin
 * script. Amounts are therefore written as "Rs.", and any character the font
 * cannot represent is dropped rather than being allowed to throw mid-render.
 */
function formatAmount(value: number): string {
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(value));
  return `${value < 0 ? "-" : ""}Rs. ${formatted}`;
}

/** Maps the few typographic characters the app emits, then drops the rest. */
function toWinAnsi(text: string): string {
  return (text ?? "")
    .replace(/₹/g, "Rs.")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/·/g, "-")
    // Anything left outside Latin-1 has no glyph in the standard fonts.
    .replace(/[^ -ÿ]/g, "");
}

type Ctx = {
  page: PDFPage;
  regular: PDFFont;
  bold: PDFFont;
  italic: PDFFont;
};

type TextOptions = { size?: number; font?: PDFFont; color?: RGB };

function draw(ctx: Ctx, text: string, x: number, y: number, options: TextOptions = {}) {
  const { size = 10, font = ctx.regular, color = INK } = options;
  ctx.page.drawText(toWinAnsi(text), { x, y, size, font, color });
}

function drawRight(ctx: Ctx, text: string, right: number, y: number, options: TextOptions = {}) {
  const { size = 10, font = ctx.regular, color = INK } = options;
  const clean = toWinAnsi(text);
  ctx.page.drawText(clean, {
    x: right - font.widthOfTextAtSize(clean, size),
    y,
    size,
    font,
    color,
  });
}

/** Greedy wrap; returns the lines that fit inside `maxWidth`. */
function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = toWinAnsi(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Renders one receipt as a single A4 page.
 *
 * It mirrors the on-screen sheet: the school block, who the receipt is for,
 * and the five pooled figures - total owed, previous payments, balance before
 * the payment, this payment, and the balance remaining.
 */
export async function buildReceiptPdf(
  bill: BillDetails,
  options: { logo?: { bytes: Uint8Array; type: "png" | "jpg" } | null } = {}
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage(A4);

  const ctx: Ctx = {
    page,
    regular: await pdf.embedFont(StandardFonts.Helvetica),
    bold: await pdf.embedFont(StandardFonts.HelveticaBold),
    italic: await pdf.embedFont(StandardFonts.HelveticaOblique),
  };

  const school = bill.schoolSettings;
  const isPooled = (bill.family?.memberCount || 1) > 1;

  pdf.setTitle(`Fee Receipt ${toWinAnsi(bill.receiptNo)}`);
  pdf.setSubject(`Fee receipt for ${toWinAnsi(bill.student.name)}`);

  const rightEdge = A4[0] - MARGIN;
  let y = A4[1] - MARGIN;

  // -- Header: school on the left, receipt identity on the right --------
  const rightColumnWidth = 190;
  let leftX = MARGIN;
  const headerTop = y;

  if (options.logo) {
    try {
      const image =
        options.logo.type === "png"
          ? await pdf.embedPng(options.logo.bytes)
          : await pdf.embedJpg(options.logo.bytes);
      const box = 52;
      const scale = Math.min(box / image.width, box / image.height);
      page.drawImage(image, {
        x: MARGIN,
        y: headerTop - image.height * scale,
        width: image.width * scale,
        height: image.height * scale,
      });
      leftX = MARGIN + box + 12;
    } catch {
      // An unreadable logo must not cost the user their receipt.
    }
  }

  const schoolTextWidth = CONTENT_WIDTH - (leftX - MARGIN) - rightColumnWidth - 16;
  let leftY = headerTop - 14;
  draw(ctx, school.name || "School", leftX, leftY, { size: 16, font: ctx.bold });
  leftY -= 15;

  for (const line of wrap(school.address || "", ctx.regular, 8.5, schoolTextWidth)) {
    draw(ctx, line, leftX, leftY, { size: 8.5, color: MUTED });
    leftY -= 11;
  }

  const contact = [
    school.phone && `Phone: ${school.phone}`,
    school.email && `Email: ${school.email}`,
  ]
    .filter(Boolean)
    .join("   ");
  for (const line of wrap(contact, ctx.regular, 8.5, schoolTextWidth)) {
    draw(ctx, line, leftX, leftY, { size: 8.5, color: MUTED });
    leftY -= 11;
  }

  let rightY = headerTop - 13;
  drawRight(ctx, "FEE RECEIPT", rightEdge, rightY, { size: 14, font: ctx.bold });
  rightY -= 17;
  drawRight(ctx, `Receipt No: ${bill.receiptNo}`, rightEdge, rightY, { size: 9, color: MUTED });
  rightY -= 12;
  drawRight(ctx, `Date: ${formatDate(bill.paymentDate)}`, rightEdge, rightY, {
    size: 9,
    color: MUTED,
  });

  y = Math.min(leftY, rightY) - 14;
  page.drawLine({
    start: { x: MARGIN, y },
    end: { x: rightEdge, y },
    thickness: 1.2,
    color: LINE,
  });
  y -= 20;

  // -- Who the receipt is for -------------------------------------------
  const details: [string, string][] = [
    ["Student Name", bill.student.name],
    ["Admission No", bill.student.admissionNo],
    [
      "Class & Section",
      [bill.student.studentClass, bill.student.section].filter(Boolean).join(" - ") || "-",
    ],
    ["Guardian Name", bill.student.guardianName || "-"],
  ];

  const familyLine = isPooled
    ? bill.family.members.map((m) => `${m.name} (${m.admissionNo})`).join(", ")
    : null;

  const colWidth = (CONTENT_WIDTH - 32) / 2;
  const labelWidth = 84;
  const rowCount = Math.ceil(details.length / 2);
  const familyLines = familyLine
    ? wrap(familyLine, ctx.bold, 9.5, CONTENT_WIDTH - 32 - labelWidth)
    : [];
  const boxHeight = 16 + rowCount * 17 + (familyLine ? 8 + familyLines.length * 12 : 0);

  page.drawRectangle({
    x: MARGIN,
    y: y - boxHeight,
    width: CONTENT_WIDTH,
    height: boxHeight,
    color: PANEL,
    borderColor: LINE,
    borderWidth: 1,
  });

  details.forEach(([label, value], index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = MARGIN + 16 + column * (colWidth + 16);
    const rowY = y - 22 - row * 17;
    draw(ctx, `${label}:`, x, rowY, { size: 9, color: MUTED });
    draw(ctx, value || "-", x + labelWidth, rowY, { size: 9.5, font: ctx.bold });
  });

  if (familyLine) {
    const familyY = y - 22 - rowCount * 17 - 4;
    draw(ctx, "Family Account:", MARGIN + 16, familyY, { size: 9, color: MUTED });
    familyLines.forEach((line, index) => {
      draw(ctx, line, MARGIN + 16 + labelWidth, familyY - index * 12, {
        size: 9.5,
        font: ctx.bold,
      });
    });
  }

  y -= boxHeight + 16;

  if (isPooled) {
    const note =
      `Fees for these ${bill.family.memberCount} siblings are billed as a single pooled ` +
      `account. This payment settles the pooled amount, regardless of which sibling it ` +
      `was collected under.`;
    for (const line of wrap(note, ctx.italic, 8.5, CONTENT_WIDTH)) {
      draw(ctx, line, MARGIN, y, { size: 8.5, font: ctx.italic, color: MUTED });
      y -= 11;
    }
    y -= 8;
  }

  // -- The five figures --------------------------------------------------
  const rowHeight = 24;
  const amountRight = rightEdge - 14;

  page.drawRectangle({
    x: MARGIN,
    y: y - rowHeight,
    width: CONTENT_WIDTH,
    height: rowHeight,
    color: HEAD,
  });
  draw(ctx, "Description", MARGIN + 14, y - 16, { size: 9.5, font: ctx.bold, color: MUTED });
  drawRight(ctx, "Amount", amountRight, y - 16, { size: 9.5, font: ctx.bold, color: MUTED });
  y -= rowHeight;

  const lines: {
    label: string;
    value: number;
    minus?: boolean;
    fill?: RGB;
    ink?: RGB;
    bold?: boolean;
  }[] = [
    {
      label: isPooled ? "Total Owed (family pool)" : "Total Owed",
      value: bill.totalOwedBeforePayment,
    },
    { label: "Previous Payments", value: bill.totalPreviousPayments, minus: true },
    {
      label: "Balance Before Payment",
      value: bill.balanceBeforePayment,
      fill: PANEL,
      bold: true,
    },
    {
      label: "This Payment",
      value: bill.amount,
      minus: true,
      fill: PAID_BG,
      ink: PAID_INK,
      bold: true,
    },
    { label: "Balance Remaining", value: bill.balanceRemaining, fill: HEAD, bold: true },
  ];

  for (const line of lines) {
    if (line.fill) {
      page.drawRectangle({
        x: MARGIN,
        y: y - rowHeight,
        width: CONTENT_WIDTH,
        height: rowHeight,
        color: line.fill,
      });
    }
    const font = line.bold ? ctx.bold : ctx.regular;
    const ink = line.ink ?? INK;
    draw(ctx, line.label, MARGIN + 14, y - 16, { size: 10, font, color: ink });
    drawRight(ctx, `${line.minus ? "- " : ""}${formatAmount(line.value)}`, amountRight, y - 16, {
      size: 10,
      font,
      color: ink,
    });
    page.drawLine({
      start: { x: MARGIN, y: y - rowHeight },
      end: { x: rightEdge, y: y - rowHeight },
      thickness: 0.8,
      color: LINE,
    });
    y -= rowHeight;
  }

  y -= 22;

  // -- How it was paid ---------------------------------------------------
  const noteLines = bill.notes
    ? wrap(`Notes: ${bill.notes}`, ctx.regular, 9, CONTENT_WIDTH - 28)
    : [];
  const infoHeight = 20 + 13 + noteLines.length * 12;

  page.drawRectangle({
    x: MARGIN,
    y: y - infoHeight,
    width: CONTENT_WIDTH,
    height: infoHeight,
    color: PANEL,
    borderColor: LINE,
    borderWidth: 1,
  });

  let infoY = y - 20;
  const modeLabelText = "Payment Mode:";
  draw(ctx, modeLabelText, MARGIN + 14, infoY, { size: 9, font: ctx.bold, color: MUTED });
  draw(
    ctx,
    formatPaymentMode(bill.paymentMode),
    // A measured gap: a trailing space in the label is not reliably advanced.
    MARGIN + 14 + ctx.bold.widthOfTextAtSize(modeLabelText, 9) + 5,
    infoY,
    { size: 9.5 }
  );
  infoY -= 13;
  for (const line of noteLines) {
    draw(ctx, line, MARGIN + 14, infoY, { size: 9, color: MUTED });
    infoY -= 12;
  }

  y -= infoHeight + 46;

  // -- Footer ------------------------------------------------------------
  const signatureWidth = 170;
  page.drawLine({
    start: { x: rightEdge - signatureWidth, y },
    end: { x: rightEdge, y },
    thickness: 0.8,
    color: INK,
  });
  const caption = "Authorized Signature";
  const captionWidth = ctx.regular.widthOfTextAtSize(caption, 9);
  draw(ctx, caption, rightEdge - signatureWidth / 2 - captionWidth / 2, y - 12, {
    size: 9,
    color: MUTED,
  });
  draw(ctx, `Generated on: ${formatDateTime(bill.generatedAt)}`, MARGIN, y - 12, {
    size: 7.5,
    color: FAINT,
  });

  return pdf.save();
}

