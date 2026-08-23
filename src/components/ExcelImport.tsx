"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./ExcelImport.module.css";

type RowResult = {
  row: number;
  name: string;
  admissionNo: string;
  status: "created" | "skipped" | "error";
  message?: string;
};

type ImportSummary = {
  created: number;
  skipped: number;
  failed: number;
  siblingLinks: number;
  totalRows: number;
  warnings: string[];
  results: RowResult[];
};

export default function ExcelImport({ onImported }: { onImported?: () => void }) {
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset so picking the same file again still fires a change event
    event.target.value = "";
    if (!file) return;

    setUploading(true);
    setError(null);
    setSummary(null);

    try {
      const body = new FormData();
      body.append("file", file);

      const res = await fetch("/api/students/import", { method: "POST", body });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "The sheet could not be imported.");
      } else {
        setSummary(data);
        if (data.created > 0 || data.siblingLinks > 0) onImported?.();
      }
    } catch (err) {
      console.error(err);
      setError("The sheet could not be uploaded.");
    } finally {
      setUploading(false);
    }
  };

  const problemRows = summary?.results.filter((r) => r.status !== "created") ?? [];

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => setOpen((value) => !value)}
        disabled={uploading}
      >
        {uploading ? "Importing..." : "Create via Excel Sheet"}
        <span className={styles.caret} aria-hidden="true">▾</span>
      </button>

      {open && (
        <div className={styles.menu}>
          <button
            type="button"
            className={styles.menuItem}
            onClick={() => {
              setOpen(false);
              fileInputRef.current?.click();
            }}
          >
            <span className={styles.menuItemTitle}>Upload Excel sheet</span>
            <span className={styles.menuItemNote}>
              .xlsx or .csv, creates the students and links siblings
            </span>
          </button>

          {/* A plain anchor, not next/link: this is a file download, not a page */}
          <a
            className={styles.menuItem}
            href="/api/students/import/template"
            download="student-import-format.xlsx"
            onClick={() => setOpen(false)}
          >
            <span className={styles.menuItemTitle}>Download sample format</span>
            <span className={styles.menuItemNote}>
              Fill your students into this sheet, then upload it
            </span>
          </a>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xlsm,.xls,.csv"
        onChange={handleFile}
        hidden
      />

      {(summary || error) && (
        <div className={styles.modalOverlay} onClick={() => { setSummary(null); setError(null); }}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h3>{error ? "Import failed" : "Import complete"}</h3>

            {error ? (
              <p className={styles.errorText}>{error}</p>
            ) : summary ? (
              <>
                <div className={styles.statGrid}>
                  <div className={styles.stat}>
                    <span>Created</span>
                    <strong className={styles.textSuccess}>{summary.created}</strong>
                  </div>
                  <div className={styles.stat}>
                    <span>Skipped</span>
                    <strong>{summary.skipped}</strong>
                  </div>
                  <div className={styles.stat}>
                    <span>Failed</span>
                    <strong className={summary.failed ? styles.textDanger : undefined}>
                      {summary.failed}
                    </strong>
                  </div>
                  <div className={styles.stat}>
                    <span>Sibling links</span>
                    <strong>{summary.siblingLinks}</strong>
                  </div>
                </div>

                {summary.siblingLinks > 0 && (
                  <p className={styles.note}>
                    Linked siblings now share one pooled fee account. Any payment
                    made from any of their profiles settles the family total.
                  </p>
                )}

                {summary.warnings.length > 0 && (
                  <div className={styles.block}>
                    <h4>Warnings</h4>
                    <ul>
                      {summary.warnings.map((warning, index) => (
                        <li key={index}>{warning}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {problemRows.length > 0 && (
                  <div className={styles.block}>
                    <h4>Rows that need attention</h4>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Row</th>
                          <th>Student</th>
                          <th>Status</th>
                          <th>Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {problemRows.map((row) => (
                          <tr key={`${row.row}-${row.admissionNo}`}>
                            <td>{row.row}</td>
                            <td>{row.name || row.admissionNo || '-'}</td>
                            <td className={row.status === "error" ? styles.textDanger : undefined}>
                              {row.status}
                            </td>
                            <td>{row.message}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            ) : null}

            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => { setSummary(null); setError(null); }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
