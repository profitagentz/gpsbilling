"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import styles from "./Pagination.module.css";

export interface PaginationProps {
  page: number;
  pageCount: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  /** Plural noun for the summary line, e.g. "students", "payments". */
  itemLabel?: string;
  pageSizeOptions?: number[];
  onPageSizeChange?: (size: number) => void;
  /** Dims the controls while a fetch for the next page is in flight. */
  busy?: boolean;
  compact?: boolean;
}

/** Page numbers around the current page, with 1 and the last page always shown. */
function pageWindow(page: number, pageCount: number): (number | "gap")[] {
  if (pageCount <= 7) {
    return Array.from({ length: pageCount }, (_, i) => i + 1);
  }

  const pages = new Set<number>([1, pageCount, page]);
  if (page - 1 > 1) pages.add(page - 1);
  if (page + 1 < pageCount) pages.add(page + 1);
  // Keep the row a stable width near the ends.
  if (page <= 3) [2, 3, 4].forEach((p) => pages.add(p));
  if (page >= pageCount - 2)
    [pageCount - 3, pageCount - 2, pageCount - 1].forEach((p) => pages.add(p));

  const sorted = [...pages].filter((p) => p >= 1 && p <= pageCount).sort((a, b) => a - b);

  const out: (number | "gap")[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push("gap");
    out.push(p);
  });
  return out;
}

export default function Pagination({
  page,
  pageCount,
  total,
  pageSize,
  onPageChange,
  itemLabel = "items",
  pageSizeOptions,
  onPageSizeChange,
  busy = false,
  compact = false,
}: PaginationProps) {
  if (total === 0) return null;

  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  const windowed = pageWindow(page, pageCount);

  return (
    <div className={`${styles.wrap} ${busy ? styles.busy : ""}`}>
      <div className={styles.summary}>
        Showing <strong>{first}</strong>–<strong>{last}</strong> of{" "}
        <strong>{total}</strong> {itemLabel}
        {pageSizeOptions && onPageSizeChange && (
          <>
            <span className={styles.divider} aria-hidden="true">
              ·
            </span>
            <label className={styles.pageSize}>
              <span className={styles.pageSizeLabel}>Per page</span>
              <select
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
                aria-label={`${itemLabel} per page`}
              >
                {pageSizeOptions.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>

      {pageCount > 1 && (
        <nav className={styles.controls} aria-label="Pagination">
          <button
            type="button"
            className={styles.arrow}
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <ChevronLeft size={16} />
            <span className={styles.arrowText}>Prev</span>
          </button>

          {!compact && (
            <div className={styles.pages}>
              {windowed.map((p, i) =>
                p === "gap" ? (
                  <span key={`gap-${i}`} className={styles.gap} aria-hidden="true">
                    …
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    className={`${styles.page} ${p === page ? styles.pageActive : ""}`}
                    onClick={() => onPageChange(p)}
                    aria-current={p === page ? "page" : undefined}
                    aria-label={`Page ${p}`}
                  >
                    {p}
                  </button>
                )
              )}
            </div>
          )}

          <span className={`${styles.mobilePages} ${compact ? styles.mobilePagesAlways : ""}`}>
            {page} / {pageCount}
          </span>

          <button
            type="button"
            className={styles.arrow}
            onClick={() => onPageChange(page + 1)}
            disabled={page >= pageCount}
            aria-label="Next page"
          >
            <span className={styles.arrowText}>Next</span>
            <ChevronRight size={16} />
          </button>
        </nav>
      )}
    </div>
  );
}
