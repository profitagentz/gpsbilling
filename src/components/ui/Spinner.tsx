"use client";

import styles from "./Spinner.module.css";

/**
 * Inline loading indicator. Sized in `em` so it always matches the font size
 * of whatever it sits inside — a button, a table cell, a heading.
 */
export default function Spinner({
  size,
  className = "",
  label = "Loading",
}: {
  size?: number | string;
  className?: string;
  label?: string;
}) {
  const style = size ? { width: size, height: size } : undefined;
  return (
    <span
      className={`${styles.spinner} ${className}`}
      style={style}
      role="status"
      aria-label={label}
    />
  );
}
