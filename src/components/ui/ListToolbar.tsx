"use client";

import { useId, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import Spinner from "./Spinner";
import styles from "./ListToolbar.module.css";

export interface SelectControl {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}

export interface ListToolbarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  /** Filter and sort dropdowns, rendered in order. */
  controls?: SelectControl[];
  /** Shows a spinner inside the search box while results are being fetched. */
  busy?: boolean;
  onReset?: () => void;
  /** Number of controls that are away from their default — drives the mobile badge. */
  activeCount?: number;
  /** Extra controls (a date range, say) rendered alongside the dropdowns. */
  extra?: React.ReactNode;
}

/**
 * Search + filter + sort bar shared by every list in the app.
 *
 * On phones the dropdowns collapse behind a Filters toggle so the list itself
 * stays the thing you see first.
 */
export default function ListToolbar({
  searchValue,
  onSearchChange,
  searchPlaceholder = "Search…",
  controls = [],
  busy = false,
  onReset,
  activeCount = 0,
  extra,
}: ListToolbarProps) {
  const [showFilters, setShowFilters] = useState(false);
  const searchId = useId();
  const hasControls = controls.length > 0 || Boolean(extra);

  return (
    <div className={styles.toolbar}>
      <div className={styles.topRow}>
        <div className={styles.searchWrap}>
          <Search size={16} className={styles.searchIcon} aria-hidden="true" />
          <input
            id={searchId}
            type="search"
            className={styles.searchInput}
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label={searchPlaceholder}
          />
          {busy ? (
            <span className={styles.trailing}>
              <Spinner />
            </span>
          ) : searchValue ? (
            <button
              type="button"
              className={styles.clearBtn}
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          ) : null}
        </div>

        {hasControls && (
          <button
            type="button"
            className={`${styles.filterToggle} ${showFilters ? styles.filterToggleOpen : ""}`}
            onClick={() => setShowFilters((open) => !open)}
            aria-expanded={showFilters}
          >
            <SlidersHorizontal size={16} />
            <span>Filters</span>
            {activeCount > 0 && <span className={styles.badge}>{activeCount}</span>}
          </button>
        )}
      </div>

      {hasControls && (
        <div className={`${styles.controls} ${showFilters ? styles.controlsOpen : ""}`}>
          {controls.map((control) => (
            <label key={control.id} className={styles.control}>
              <span className={styles.controlLabel}>{control.label}</span>
              <select
                value={control.value}
                onChange={(e) => control.onChange(e.target.value)}
                className={styles.select}
              >
                {control.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ))}

          {extra}

          {onReset && activeCount > 0 && (
            <button type="button" className={styles.resetBtn} onClick={onReset}>
              Reset
            </button>
          )}
        </div>
      )}
    </div>
  );
}
