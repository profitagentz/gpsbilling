"use client";

import { useId } from "react";
import { Printer } from "lucide-react";
import { PAPER_SIZES, type PaperSize } from "@/lib/receipt-paper";
import styles from "./PaperSizePicker.module.css";

/**
 * Which printer the receipts on this machine go to.
 *
 * Schools run either an ordinary A4 printer or one of the small thermal roll
 * printers, and the machine rarely changes once it is on the desk — so this is
 * a remembered setting, not a question asked at every print.
 */
export default function PaperSizePicker({
  value,
  onChange,
  label = "Printer",
  compact = false,
}: {
  value: PaperSize;
  onChange: (next: PaperSize) => void;
  label?: string;
  /** Drops the icon and tightens the control for a crowded toolbar. */
  compact?: boolean;
}) {
  const id = useId();

  return (
    <div className={`${styles.wrap} ${compact ? styles.compact : ""}`}>
      {!compact && <Printer size={15} className={styles.icon} aria-hidden="true" />}
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className={styles.select}
        value={value}
        onChange={(event) => onChange(event.target.value as PaperSize)}
        aria-label="Receipt paper size"
        title="Paper the receipt is laid out for"
      >
        {PAPER_SIZES.map((size) => (
          <option key={size.value} value={size.value}>
            {size.label}
          </option>
        ))}
      </select>
    </div>
  );
}
