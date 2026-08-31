"use client";

import { useEffect, useRef } from "react";
import { isRoll, pageStyleFor, type PaperSize } from "@/lib/receipt-paper";

/** Set on <html> once the page box is final and the document is safe to print. */
export const PRINT_READY_ATTR = "data-receipt-print-ready";

/** CSS pixels per millimetre at the 96dpi the page box is measured in. */
const PX_PER_MM = 96 / 25.4;

/**
 * Trailing tape, in millimetres.
 *
 * Rounding and hinting can leave the printed sheet a hair taller than the
 * measured one, and a hair is enough to push a second, near-empty slip out of
 * the printer. A few millimetres of slack is much cheaper than that.
 */
const SLACK_MM = 4;

/**
 * Sizes the printed page to the receipt.
 *
 * A4 needs nothing measured — the page is a sheet of paper and the margins are
 * fixed. A thermal roll is the opposite: it is a continuous strip, so the page
 * length has to be stated, and stating it wrong either cuts the receipt in two
 * or feeds a hand's width of blank tape after every payment. So the receipt is
 * measured as laid out on screen — the roll classes constrain it to the same
 * width the tape has — and the `@page` box is rewritten to match.
 */
export default function ReceiptPageSize({ paper }: { paper: PaperSize }) {
  const styleRef = useRef<HTMLStyleElement>(null);

  useEffect(() => {
    const style = styleRef.current;
    if (!style) return;

    const root = document.documentElement;
    const ready = () => root.setAttribute(PRINT_READY_ATTR, "");

    if (!isRoll(paper)) {
      ready();
      return;
    }

    const sheet = document.querySelector<HTMLElement>("[data-paper]");
    if (!sheet) {
      ready();
      return;
    }

    let stale = false;

    const apply = () => {
      if (stale) return;
      style.textContent = pageStyleFor(paper, sheet.offsetHeight / PX_PER_MM + SLACK_MM);
      ready();
    };

    // The height depends on how the text wraps, so it is only trustworthy once
    // the webfont has replaced the fallback.
    if (document.fonts) document.fonts.ready.then(apply, apply);
    else apply();

    // A logo finishing loading, or the window being resized under the sheet,
    // changes the height after that.
    const observer = new ResizeObserver(apply);
    observer.observe(sheet);

    return () => {
      stale = true;
      observer.disconnect();
      root.removeAttribute(PRINT_READY_ATTR);
    };
  }, [paper]);

  // Rendered on the server too, so a print that somehow beats the effect still
  // gets the right paper width and a length no receipt will overrun.
  return (
    <style ref={styleRef} dangerouslySetInnerHTML={{ __html: pageStyleFor(paper) }} />
  );
}
