"use client";

import { useCallback } from "react";
import { useToast } from "@/components/Toast";
import { readStoredPaperSize } from "@/hooks/usePaperSize";
import { PRINT_READY_ATTR } from "@/components/receipt/ReceiptPageSize";
import type { PaperSize } from "@/lib/receipt-paper";

const PRINT_FRAME_ID = "receipt-print-frame";

/** Roughly the printable width of each paper, in CSS pixels at 96dpi. */
const FRAME_WIDTH: Record<PaperSize, number> = { a4: 794, "80mm": 302, "58mm": 219 };

/**
 * Prints a URL without leaving the current page.
 *
 * The document is loaded into an off-screen iframe and printed from there, so
 * what reaches the printer is the standalone receipt rather than whatever part
 * of the dashboard shell happened to be on screen. `load` only fires once the
 * iframe's images are in, and the print route renders on the server, so by the
 * time we call print() the sheet is complete.
 *
 * On a thermal roll the page box is only final once the receipt inside has
 * been measured, so the frame also has to say it is ready before the dialog
 * opens — otherwise the length printed is the fallback, not this receipt's.
 */
function printDocument(url: string, width: number): Promise<void> {
  return new Promise((resolve, reject) => {
    document.getElementById(PRINT_FRAME_ID)?.remove();

    const frame = document.createElement("iframe");
    frame.id = PRINT_FRAME_ID;
    frame.setAttribute("aria-hidden", "true");
    frame.setAttribute("tabindex", "-1");
    // Kept on-screen-sized but off-canvas: a zero-sized or hidden frame is not
    // laid out, and some browsers then print a blank page.
    // Sized to the target paper so the sheet has already settled at the width
    // it will print at by the time the dialog opens.
    frame.style.cssText =
      `position:fixed;left:-10000px;top:0;width:${width}px;height:1123px;border:0;opacity:0;`;

    let settled = false;
    const cleanup = () => {
      // Chrome keeps the print dialog attached to the frame, so it can only be
      // removed once the dialog is done with it.
      setTimeout(() => frame.remove(), 60_000);
    };

    frame.onload = () => {
      if (settled) return;
      settled = true;

      whenPageBoxIsSet(frame).then(() => {
        try {
          frame.contentWindow?.focus();
          frame.contentWindow?.print();
          resolve();
        } catch (error) {
          reject(error);
        } finally {
          cleanup();
        }
      });
    };

    frame.onerror = () => {
      if (settled) return;
      settled = true;
      frame.remove();
      reject(new Error("The receipt could not be opened for printing."));
    };

    frame.src = url;
    document.body.appendChild(frame);
  });
}

/**
 * Waits for the framed document to finish sizing its own page.
 *
 * It gives up after a moment and prints anyway: a receipt on a page box that
 * is merely generous still comes out — one that never printed does not.
 */
function whenPageBoxIsSet(frame: HTMLIFrameElement, timeoutMs = 2000): Promise<void> {
  const startedAt = Date.now();

  return new Promise((resolve) => {
    const check = () => {
      const root = frame.contentDocument?.documentElement;
      if (root?.hasAttribute(PRINT_READY_ATTR) || Date.now() - startedAt > timeoutMs) {
        // One more frame for layout to settle after the box was rewritten.
        setTimeout(resolve, 100);
        return;
      }
      setTimeout(check, 50);
    };

    check();
  });
}

/** Pulls the filename the server chose, falling back to a sensible one. */
function filenameFromResponse(res: Response, fallback: string): string {
  const header = res.headers.get("content-disposition") || "";
  const match = header.match(/filename="?([^";]+)"?/i);
  return match?.[1] || fallback;
}

export function useReceiptActions() {
  const toast = useToast();

  const downloadReceipt = useCallback(
    async (billId: string) => {
      try {
        const res = await fetch(`/api/bills/${billId}/pdf`);
        if (!res.ok) throw new Error("Request failed");

        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = filenameFromResponse(res, `receipt-${billId}.pdf`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);

        toast.success("Receipt downloaded", "Saved as a PDF.");
      } catch (error) {
        console.error(error);
        toast.error("Download failed", "The receipt PDF could not be generated.");
      }
    },
    [toast]
  );

  /**
   * `paper` is only passed by the receipt page, which has a picker of its own.
   * Everywhere else — the row buttons on the payments list — it falls back to
   * whatever printer this machine was last set to.
   */
  const printReceipt = useCallback(
    async (billId: string, paper?: PaperSize) => {
      const target = paper ?? readStoredPaperSize();
      try {
        await printDocument(
          `/print/bills/${billId}?paper=${target}`,
          FRAME_WIDTH[target]
        );
      } catch (error) {
        console.error(error);
        toast.error("Print failed", "The receipt could not be opened for printing.");
      }
    },
    [toast]
  );

  return { downloadReceipt, printReceipt };
}
