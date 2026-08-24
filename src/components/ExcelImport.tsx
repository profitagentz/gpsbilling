"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import styles from "./ExcelImport.module.css";
import Button from "./ui/Button";
import DataTable from "./ui/DataTable";
import Pagination from "./ui/Pagination";
import { usePagedList } from "@/hooks/usePagedList";
import { useToast } from "./Toast";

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

const PROBLEM_ROWS_PER_PAGE = 5;

export default function ExcelImport({ onImported }: { onImported?: () => void }) {
  const [open, setOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    const onClickOutside = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onEscape);
    };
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
        if (data.created > 0 || data.siblingLinks > 0) {
          toast.success(
            `Imported ${data.created} ${data.created === 1 ? "student" : "students"}`,
            data.siblingLinks > 0 ? `${data.siblingLinks} sibling links created.` : undefined
          );
          onImported?.();
        }
      }
    } catch (err) {
      console.error(err);
      setError("The sheet could not be uploaded.");
    } finally {
      setUploading(false);
    }
  };

  const problemRows = summary?.results.filter((r) => r.status !== "created") ?? [];
  const paged = usePagedList({ items: problemRows, pageSize: PROBLEM_ROWS_PER_PAGE });

  const closeReport = () => {
    setSummary(null);
    setError(null);
  };

  return (
    <div className={styles.wrapper} ref={wrapperRef}>
      <Button
        variant="secondary"
        icon={<FileSpreadsheet size={16} />}
        onClick={() => setOpen((value) => !value)}
        loading={uploading}
        loadingText="Importing…"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span className={styles.triggerFull}>Import Excel</span>
        <span className={styles.triggerShort}>Excel</span>
      </Button>

      {open && (
        <>
          {/* Backdrop for the mobile sheet; inert on wider screens. */}
          <div className={styles.menuBackdrop} onClick={() => setOpen(false)} aria-hidden="true" />
          <div className={styles.menu} role="menu">
            <button
              type="button"
              className={styles.menuItem}
              role="menuitem"
              onClick={() => {
                setOpen(false);
                fileInputRef.current?.click();
              }}
            >
              <Upload size={16} className={styles.menuIcon} />
              <span>
                <span className={styles.menuItemTitle}>Upload Excel sheet</span>
                <span className={styles.menuItemNote}>
                  .xlsx or .csv — creates the students and links siblings
                </span>
              </span>
            </button>

            {/* A plain anchor, not next/link: this is a file download, not a page */}
            <a
              className={styles.menuItem}
              role="menuitem"
              href="/api/students/import/template"
              download="student-import-format.xlsx"
              onClick={() => setOpen(false)}
            >
              <Download size={16} className={styles.menuIcon} />
              <span>
                <span className={styles.menuItemTitle}>Download sample format</span>
                <span className={styles.menuItemNote}>
                  Fill your students into this sheet, then upload it
                </span>
              </span>
            </a>
          </div>
        </>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xlsm,.xls,.csv"
        onChange={handleFile}
        hidden
      />

      {(summary || error) && (
        <div className={styles.modalOverlay} onClick={closeReport}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <h3 className={styles.modalTitle}>{error ? "Import failed" : "Import complete"}</h3>

            <div className={styles.modalBody}>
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
                      <ul className={styles.warningList}>
                        {summary.warnings.map((warning, index) => (
                          <li key={index}>{warning}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {problemRows.length > 0 && (
                    <div className={styles.block}>
                      <h4>
                        Rows that need attention{" "}
                        <span className={styles.count}>({problemRows.length})</span>
                      </h4>
                      <DataTable
                        rows={paged.pageItems}
                        rowKey={(row) => `${row.row}-${row.admissionNo}`}
                        columns={[
                          { key: "row", header: "Row", render: (r) => r.row },
                          {
                            key: "student",
                            header: "Student",
                            primary: true,
                            render: (r) => r.name || r.admissionNo || "-",
                          },
                          {
                            key: "status",
                            header: "Status",
                            render: (r) => (
                              <span className={r.status === "error" ? styles.textDanger : undefined}>
                                {r.status}
                              </span>
                            ),
                          },
                          { key: "reason", header: "Reason", render: (r) => r.message || "-" },
                        ]}
                      />
                      <Pagination
                        page={paged.page}
                        pageCount={paged.pageCount}
                        total={paged.total}
                        pageSize={PROBLEM_ROWS_PER_PAGE}
                        onPageChange={paged.setPage}
                        itemLabel="rows"
                        compact
                      />
                    </div>
                  )}
                </>
              ) : null}
            </div>

            <div className={styles.modalActions}>
              <Button variant="primary" onClick={closeReport}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
