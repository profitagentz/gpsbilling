"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import styles from "./DataTable.module.css";

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  align?: "left" | "right";
  /** Dropped from the mobile card view — noise on a small screen. */
  hideOnMobile?: boolean;
  /** Becomes the card heading on mobile instead of a labelled row. */
  primary?: boolean;
  /** Clicking the header sorts by this id. */
  sortKey?: string;
  width?: string;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  rowClassName?: (row: T) => string | undefined;
  /** Rendered after the body — totals rows and the like. */
  footer?: React.ReactNode;
  sortKey?: string;
  sortDir?: "asc" | "desc";
  onSortChange?: (key: string) => void;
  emptyMessage?: string;
  /** Dims the table while the rows behind it are being refetched. */
  busy?: boolean;
}

/**
 * One table definition, two presentations: a real table on wide screens and a
 * stack of labelled cards under 720px, where a six-column table would otherwise
 * force horizontal scrolling.
 */
export default function DataTable<T>({
  columns,
  rows,
  rowKey,
  rowClassName,
  footer,
  sortKey,
  sortDir = "asc",
  onSortChange,
  emptyMessage = "Nothing to show.",
  busy = false,
}: DataTableProps<T>) {
  if (rows.length === 0) {
    return <p className={styles.empty}>{emptyMessage}</p>;
  }

  const mobileColumns = columns.filter((c) => !c.hideOnMobile);
  const primary = columns.find((c) => c.primary);

  return (
    <div className={busy ? styles.busy : undefined}>
      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              {columns.map((column) => {
                const sortable = Boolean(column.sortKey && onSortChange);
                const active = column.sortKey && column.sortKey === sortKey;
                return (
                  <th
                    key={column.key}
                    style={{ width: column.width, textAlign: column.align ?? "left" }}
                    aria-sort={
                      active ? (sortDir === "asc" ? "ascending" : "descending") : undefined
                    }
                  >
                    {sortable ? (
                      <button
                        type="button"
                        className={`${styles.sortBtn} ${active ? styles.sortActive : ""}`}
                        onClick={() => onSortChange!(column.sortKey!)}
                      >
                        {column.header}
                        {active &&
                          (sortDir === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={rowKey(row)} className={rowClassName?.(row)}>
                {columns.map((column) => (
                  <td key={column.key} style={{ textAlign: column.align ?? "left" }}>
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
            {footer}
          </tbody>
        </table>
      </div>

      <div className={styles.cards}>
        {rows.map((row) => (
          <div key={rowKey(row)} className={`${styles.card} ${rowClassName?.(row) ?? ""}`}>
            {primary && <div className={styles.cardTitle}>{primary.render(row)}</div>}
            <dl className={styles.cardBody}>
              {mobileColumns
                .filter((column) => !column.primary)
                .map((column) => (
                  <div key={column.key} className={styles.cardRow}>
                    <dt>{column.header}</dt>
                    <dd>{column.render(row)}</dd>
                  </div>
                ))}
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}
