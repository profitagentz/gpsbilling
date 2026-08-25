"use client";

import { useEffect, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import styles from "./PhotoField.module.css";

const MAX_BYTES = 5 * 1024 * 1024;

/**
 * File picker that shows what was picked. A bare `<input type=file>` gives no
 * sign that anything happened on a phone, where the filename is often clipped.
 */
export default function PhotoField({
  onChange,
  currentUrl,
  onRemove,
}: {
  onChange: (file: File | null) => void;
  currentUrl?: string | null;
  /** When given, the already-saved image can be removed, not just a new pick. */
  onRemove?: () => void | Promise<void>;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Object URLs hold on to the file until they are released.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setError(null);

    if (file && file.size > MAX_BYTES) {
      setError("That image is larger than 5 MB. Please pick a smaller one.");
      event.target.value = "";
      return;
    }

    if (preview) URL.revokeObjectURL(preview);
    setPreview(file ? URL.createObjectURL(file) : null);
    onChange(file);
  };

  const clear = () => {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setError(null);
    onChange(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const removeSaved = async () => {
    if (!onRemove) return;
    setError(null);
    setRemoving(true);
    try {
      await onRemove();
    } finally {
      setRemoving(false);
    }
  };

  const shown = preview || currentUrl;
  // A fresh pick is only discarded locally; a saved image needs the caller.
  const canRemove = Boolean(preview) || Boolean(currentUrl && onRemove);

  return (
    <div className={styles.wrapper}>
      <div className={styles.row}>
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="" className={styles.preview} />
        ) : (
          <div className={styles.placeholder} aria-hidden="true">
            <ImagePlus size={20} />
          </div>
        )}

        <div className={styles.controls}>
          <button type="button" className={styles.pickBtn} onClick={() => inputRef.current?.click()}>
            {shown ? "Change photo" : "Choose photo"}
          </button>
          {canRemove && (
            <button
              type="button"
              className={styles.clearBtn}
              onClick={preview ? clear : removeSaved}
              disabled={removing}
            >
              <X size={14} /> {removing ? "Removing…" : "Remove"}
            </button>
          )}
          <span className={styles.hint}>JPG or PNG, up to 5 MB</span>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        onChange={handleFile}
        className={styles.hiddenInput}
      />

      {error && <p className={styles.error}>{error}</p>}
    </div>
  );
}
