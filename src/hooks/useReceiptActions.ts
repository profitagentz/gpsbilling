"use client";

import { useCallback } from "react";
import { useToast } from "@/components/Toast";

const PRINT_FRAME_ID = "receipt-print-frame";

/**
 * Prints a URL without leaving the current page.
 *
 * The document is loaded into an off-screen iframe and printed from there, so
 * what reaches the printer is the standalone receipt rather than whatever part
 * of the dashboard shell happened to be on screen. `load` only fires once the
 * iframe's images are in, and the print route renders on the server, so by the
 * time we call print() the sheet is complete.
 */
function printDocument(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    document.getElementById(PRINT_FRAME_ID)?.remove();

    const frame = document.createElement("iframe");
    frame.id = PRINT_FRAME_ID;
    frame.setAttribute("aria-hidden", "true");
    frame.setAttribute("tabindex", "-1");
    // Kept on-screen-sized but off-canvas: a zero-sized or hidden frame is not
    // laid out, and some browsers then print a blank page.
    frame.style.cssText =
      "position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;opacity:0;";

    let settled = false;
    const cleanup = () => {
      // Chrome keeps the print dialog attached to the frame, so it can only be
      // removed once the dialog is done with it.
      setTimeout(() => frame.remove(), 60_000);
    };

    frame.onload = () => {
      if (settled) return;
      settled = true;
      // One frame for layout and webfonts to settle before the snapshot.
      setTimeout(() => {
        try {
          frame.contentWindow?.focus();
          frame.contentWindow?.print();
          resolve();
        } catch (error) {
          reject(error);
        } finally {
          cleanup();
        }
      }, 250);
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

  const printReceipt = useCallback(
    async (billId: string) => {
      try {
        await printDocument(`/print/bills/${billId}`);
      } catch (error) {
        console.error(error);
        toast.error("Print failed", "The receipt could not be opened for printing.");
      }
    },
    [toast]
  );

  return { downloadReceipt, printReceipt };
}
