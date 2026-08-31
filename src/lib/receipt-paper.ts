/**
 * Paper sizes a receipt can be printed on.
 *
 * Schools here print on one of two very different machines: an ordinary A4
 * printer, or one of the small thermal roll printers used across Indian shops
 * (58mm and 80mm rolls). The same receipt has to come out well on both, so the
 * chosen size travels with the print document as `?paper=` and drives both the
 * `@page` box and the layout of the sheet itself.
 */
export type PaperSize = "a4" | "80mm" | "58mm";
/** The thermal sizes, which share a layout and differ only in width. */
export type RollSize = Extract<PaperSize, "80mm" | "58mm">;

export const PAPER_SIZES: { value: PaperSize; label: string; hint: string }[] = [
  { value: "a4", label: "A4 / Letter", hint: "Ordinary office printer" },
  { value: "80mm", label: "80mm roll", hint: "Thermal bill printer" },
  { value: "58mm", label: "58mm roll", hint: "Compact thermal printer" },
];

export const DEFAULT_PAPER_SIZE: PaperSize = "a4";

/** True for the thermal roll sizes, which share a layout and differ only in width. */
export function isRoll(paper: PaperSize): paper is RollSize {
  return paper === "80mm" || paper === "58mm";
}

/** Printable width of each roll, in millimetres. */
export const ROLL_WIDTH_MM: Record<RollSize, number> = { "80mm": 80, "58mm": 58 };

/**
 * Page length used for a roll until the receipt has been measured.
 *
 * Long enough that no receipt is ever cut in half, which is the failure worth
 * avoiding — a roll that has fed too far is only wasted tape.
 */
export const ROLL_FALLBACK_HEIGHT_MM = 297;

/** Narrows anything (a query string, a stored preference) to a known size. */
export function parsePaperSize(value: unknown): PaperSize {
  const candidate = Array.isArray(value) ? value[0] : value;
  return PAPER_SIZES.some((size) => size.value === candidate)
    ? (candidate as PaperSize)
    : DEFAULT_PAPER_SIZE;
}

/**
 * The `@page` rule for a size, injected into the print document per request.
 *
 * A4 asks for `size: auto` rather than `size: A4` so the paper chosen in the
 * print dialog wins — Letter comes out as Letter rather than a scaled-down A4.
 * Note that nothing can detect the paper for us: inside `@media print` Chrome
 * still measures width media queries against the window, not the page box, so
 * the roll layout can only ever be a choice the user makes, never a guess.
 *
 * A roll has to name both dimensions. `size: 80mm auto` is the obvious way to
 * ask for "80mm wide, as long as it needs to be" and it is what most write,
 * but it is not valid CSS: `auto` cannot be combined with a length, so the
 * whole declaration is dropped and the receipt silently prints on Letter. The
 * height therefore has to be a real length — `ReceiptPageSize` measures the
 * rendered receipt and passes it in, so the printer feeds exactly the tape the
 * receipt needs.
 *
 * A roll's margin is zero because the sheet carries its own padding; that way
 * the screen preview and the tape agree.
 */
export function pageStyleFor(
  paper: PaperSize,
  heightMm: number = ROLL_FALLBACK_HEIGHT_MM
): string {
  if (!isRoll(paper)) return "@page { size: auto; margin: 12mm; }";

  const width = ROLL_WIDTH_MM[paper];
  const height = Math.max(20, Math.round(heightMm * 10) / 10);

  return [
    `@page { size: ${width}mm ${height}mm; margin: 0; }`,
    // A roll has no room for a stray scrollbar's worth of overflow, so the
    // document is pinned to the tape width exactly.
    `@media print { html, body { width: ${width}mm; margin: 0; padding: 0; } }`,
  ].join("\n");
}
