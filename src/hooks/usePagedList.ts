"use client";

import { useMemo, useState } from "react";

export interface PagedListOptions<T> {
  items: T[];
  pageSize: number;
  /** Free-text query — matched with `searchFields`. */
  query?: string;
  /** Values pulled off each row and matched against the query. */
  searchFields?: (item: T) => (string | number | null | undefined)[];
  /** Comparators keyed by sort id. */
  sorters?: Record<string, (a: T, b: T) => number>;
  sortKey?: string;
  /** Predicates keyed by filter id; only the active ones are applied. */
  filter?: (item: T) => boolean;
}

export interface PagedListResult<T> {
  pageItems: T[];
  page: number;
  setPage: (page: number) => void;
  pageCount: number;
  /** Rows left after search and filters — the number pagination counts against. */
  total: number;
  /** Rows before search and filters, for "no results" vs "nothing here yet". */
  sourceTotal: number;
}

/**
 * Client-side search → filter → sort → paginate for lists that are already
 * fully in memory (a family's ledger, a settings table). Lists that can grow
 * without bound are paginated on the server instead.
 */
export function usePagedList<T>({
  items,
  pageSize,
  query = "",
  searchFields,
  sorters,
  sortKey,
  filter,
}: PagedListOptions<T>): PagedListResult<T> {
  const [page, setPage] = useState(1);

  const processed = useMemo(() => {
    let rows = items;

    const trimmed = query.trim().toLowerCase();
    if (trimmed && searchFields) {
      rows = rows.filter((item) =>
        searchFields(item).some((field) =>
          field != null && String(field).toLowerCase().includes(trimmed)
        )
      );
    }

    if (filter) rows = rows.filter(filter);

    const sorter = sortKey && sorters ? sorters[sortKey] : undefined;
    if (sorter) rows = [...rows].sort(sorter);

    return rows;
  }, [items, query, searchFields, filter, sortKey, sorters]);

  const total = processed.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  // A narrowed result set can leave the cursor past the end, so the page in use
  // is always clamped on the way out. The stored page is left alone, which puts
  // the user back where they were if the filter is widened again.
  const safePage = Math.min(page, pageCount);
  const pageItems = useMemo(
    () => processed.slice((safePage - 1) * pageSize, safePage * pageSize),
    [processed, safePage, pageSize]
  );

  return {
    pageItems,
    page: safePage,
    setPage,
    pageCount,
    total,
    sourceTotal: items.length,
  };
}
