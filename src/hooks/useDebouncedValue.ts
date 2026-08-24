"use client";

import { useEffect, useState } from "react";

/**
 * Returns `value` only after it has stopped changing for `delay` ms.
 * Also reports whether a change is still settling, so a list can show that it
 * is about to refresh instead of looking frozen between keystrokes.
 */
export function useDebouncedValue<T>(value: T, delay = 300): [T, boolean] {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    if (value === debounced) return;
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay, debounced]);

  return [debounced, value !== debounced];
}
