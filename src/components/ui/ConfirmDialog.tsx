"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle } from "lucide-react";
import Button from "./Button";
import styles from "./ConfirmDialog.module.css";

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" for destructive actions — the confirm button turns red. */
  tone?: "danger" | "primary";
  onConfirm: () => void | Promise<unknown>;
  onCancel: () => void;
}

/**
 * Replaces `window.confirm`, which cannot show progress: the browser dialog
 * closes on click and the page then sits silently through the request.
 * Here the confirm button keeps a spinner until the work finishes.
 */
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const [working, setWorking] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      // Escape must not abandon a request that is already running.
      if (event.key === "Escape" && !working) onCancel();
    };

    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    confirmRef.current?.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onCancel, working]);

  // Rendered only from a click, so `document` is always there by this point;
  // during server rendering `open` is false and this returns before the portal.
  if (!open || typeof document === "undefined") return null;

  const handleConfirm = async () => {
    setWorking(true);
    try {
      await onConfirm();
    } finally {
      setWorking(false);
    }
  };

  return createPortal(
    <div
      className={styles.overlay}
      onClick={() => {
        if (!working) onCancel();
      }}
    >
      <div
        className={styles.dialog}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`${styles.iconWrap} ${tone === "danger" ? styles.iconDanger : ""}`}>
          <AlertTriangle size={22} />
        </div>
        <h3 id="confirm-title" className={styles.title}>
          {title}
        </h3>
        <div className={styles.message}>{message}</div>
        <div className={styles.actions}>
          <Button variant="secondary" onClick={onCancel} disabled={working} block>
            {cancelLabel}
          </Button>
          <Button
            ref={confirmRef}
            variant={tone === "danger" ? "danger" : "primary"}
            onClick={handleConfirm}
            loading={working}
            loadingText="Working…"
            block
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
