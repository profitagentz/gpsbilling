"use client";

import { useCallback, useSyncExternalStore } from "react";
import { DEFAULT_PAPER_SIZE, parsePaperSize, type PaperSize } from "@/lib/receipt-paper";

const STORAGE_KEY = "gpsbilling.receiptPaper";
const CHANGE_EVENT = "gpsbilling:receipt-paper-change";

/** Holds the choice for the session when localStorage is unavailable. */
let fallback: PaperSize | null = null;

/**
 * Which paper the receipts on this machine come out on.
 *
 * The printer is a property of the desk, not of the school, so the choice
 * lives in localStorage rather than in the database: the front office can run
 * a thermal roll while the accounts room prints A4 from the same login.
 */
export function readStoredPaperSize(): PaperSize {
  if (typeof window === "undefined") return DEFAULT_PAPER_SIZE;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored !== null) return parsePaperSize(stored);
  } catch {
    // Some browsers throw on storage access rather than returning null.
  }
  return fallback ?? DEFAULT_PAPER_SIZE;
}

/** Keeps every picker on the page — and every other tab — in step. */
function subscribe(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function usePaperSize(): [PaperSize, (next: PaperSize) => void] {
  // Storage is the store; the server renders the default, so the first client
  // render matches it and the real choice arrives on the next tick.
  const paper = useSyncExternalStore(
    subscribe,
    readStoredPaperSize,
    () => DEFAULT_PAPER_SIZE
  );

  const setPaper = useCallback((next: PaperSize) => {
    fallback = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Not being able to remember the choice past this session must not stop
      // the choice working for this one.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  return [paper, setPaper];
}
