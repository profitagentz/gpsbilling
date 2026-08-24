"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import Spinner from "./ui/Spinner";
import styles from "./SiblingPicker.module.css";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";

export interface SiblingOption {
  id: string;
  name: string;
  admissionNo: string;
  studentClass?: string | null;
}

/**
 * Types a name, gets matches from the server.
 *
 * The old version downloaded every student — with their pooled family totals —
 * just to filter in the browser, which is the slowest thing on the page once a
 * school has a few hundred records.
 */
export default function SiblingPicker({
  selected,
  onChange,
  excludeId,
}: {
  selected: SiblingOption[];
  onChange: (next: SiblingOption[]) => void;
  excludeId?: string;
}) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, settling] = useDebouncedValue(query, 250);
  // Results are stored with the term they belong to, so "still searching" is a
  // comparison rather than another piece of state to keep in sync.
  const [results, setResults] = useState<{ term: string; items: SiblingOption[] }>({
    term: "",
    items: [],
  });
  const [open, setOpen] = useState(false);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);
  const listId = useId();

  useEffect(() => {
    const term = debouncedQuery.trim();
    if (!term) return;

    const currentRequest = ++requestId.current;
    const controller = new AbortController();

    fetch(`/api/students?basic=1&limit=20&search=${encodeURIComponent(term)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data) => {
        // Only the newest search may land — an earlier, slower one is stale.
        if (currentRequest !== requestId.current) return;
        setResults({ term, items: Array.isArray(data.items) ? data.items : [] });
      })
      .catch((error) => {
        if (error?.name !== "AbortError") console.error(error);
      });

    return () => controller.abort();
  }, [debouncedQuery]);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  const term = debouncedQuery.trim();
  const busy = settling || (term.length > 0 && results.term !== term);

  const suggestions = (results.term === term ? results.items : []).filter(
    (student) =>
      student.id !== excludeId && !selected.some((chosen) => chosen.id === student.id)
  );

  const add = (student: SiblingOption) => {
    onChange([...selected, student]);
    setQuery("");
    setOpen(false);
  };

  const remove = (id: string) => onChange(selected.filter((s) => s.id !== id));

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <label htmlFor={listId}>Search and select siblings</label>
      <div className={styles.inputWrap}>
        <input
          id={listId}
          type="text"
          autoComplete="off"
          placeholder="Type a student name or admission no…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
        />
        {busy && query.trim() && (
          <span className={styles.inputSpinner}>
            <Spinner />
          </span>
        )}
      </div>

      {open && query.trim().length > 0 && (
        <div className={styles.dropdown} role="listbox">
          {busy ? (
            <p className={styles.dropdownNote}>Searching…</p>
          ) : suggestions.length > 0 ? (
            suggestions.map((student) => (
              <button
                key={student.id}
                type="button"
                role="option"
                aria-selected="false"
                className={styles.suggestion}
                onClick={() => add(student)}
              >
                <span className={styles.suggestionName}>{student.name}</span>
                <span className={styles.suggestionMeta}>
                  Adm {student.admissionNo}
                  {student.studentClass ? ` · Class ${student.studentClass}` : ""}
                </span>
              </button>
            ))
          ) : (
            <p className={styles.dropdownNote}>No matching students found.</p>
          )}
        </div>
      )}

      {selected.length > 0 && (
        <div className={styles.chips}>
          {selected.map((student) => (
            <span key={student.id} className={styles.chip}>
              {student.name}
              <button
                type="button"
                onClick={() => remove(student.id)}
                aria-label={`Remove ${student.name}`}
              >
                <X size={14} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
