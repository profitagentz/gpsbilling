import { v4 as uuidv4 } from "uuid";

/**
 * Generate a unique ID using UUID v4
 */
export function generateId(): string {
  return uuidv4();
}

/**
 * Generate a receipt number derived from the current timestamp.
 * Format: RCP-YYYYMMDD-HHMMSS-XXX (XXX = random 3 digits)
 */
export function generateReceiptNo(): string {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, "");
  const time = now.toTimeString().slice(0, 8).replace(/:/g, "");
  const rand = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, "0");
  return `RCP-${date}-${time}-${rand}`;
}

/**
 * Format a number as Indian Rupee currency
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Format a date for display
 */
export function formatDate(date: Date | number | string): string {
  const d = typeof date === "number" ? new Date(date * 1000) : new Date(date);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/**
 * Format a date with time for display
 */
export function formatDateTime(date: Date | number | string): string {
  const d = typeof date === "number" ? new Date(date * 1000) : new Date(date);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Human label for a stored payment mode ("bank_transfer" -> "Bank Transfer").
 * Acronyms are spelled the way people write them, not title-cased into "Upi".
 */
const PAYMENT_MODE_LABELS: Record<string, string> = {
  upi: "UPI",
  cash: "Cash",
  card: "Card",
  cheque: "Cheque",
  online: "Online",
  bank_transfer: "Bank Transfer",
};

export function formatPaymentMode(mode: string | null | undefined): string {
  if (!mode) return "-";
  return (
    PAYMENT_MODE_LABELS[mode.toLowerCase()] ??
    mode.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  );
}
