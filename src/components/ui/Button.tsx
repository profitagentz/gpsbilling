"use client";

import { forwardRef, useCallback, useRef, useState } from "react";
import Spinner from "./Spinner";
import styles from "./Button.module.css";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost" | "outline";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Force the busy state (e.g. driven by a parent form's submit state). */
  loading?: boolean;
  /** Label swapped in while busy. Defaults to keeping the original label. */
  loadingText?: string;
  /** Stretch to the full width of the container — the default on narrow screens. */
  block?: boolean;
  icon?: React.ReactNode;
  onClick?: (
    event: React.MouseEvent<HTMLButtonElement>
  ) => void | Promise<unknown>;
}

/**
 * The single button used across the app.
 *
 * If `onClick` returns a promise the button puts itself into a busy state until
 * that promise settles, so a slow request can never look like a dead click, and
 * a second click can't fire the same request twice.
 */
const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "secondary",
    size = "md",
    loading = false,
    loadingText,
    block = false,
    icon,
    className = "",
    children,
    disabled,
    onClick,
    type = "button",
    ...rest
  },
  ref
) {
  const [pending, setPending] = useState(false);
  // Guards against setState after the button unmounts (e.g. a click that navigates away).
  const mounted = useRef(true);

  const handleClick = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      if (!onClick) return;
      const result = onClick(event);
      if (result && typeof (result as Promise<unknown>).then === "function") {
        setPending(true);
        (result as Promise<unknown>).finally(() => {
          if (mounted.current) setPending(false);
        });
      }
    },
    [onClick]
  );

  const busy = loading || pending;

  return (
    <button
      ref={(node) => {
        mounted.current = node !== null;
        if (typeof ref === "function") ref(node);
        else if (ref) ref.current = node;
      }}
      type={type}
      className={[
        styles.btn,
        styles[variant],
        styles[size],
        block ? styles.block : "",
        busy ? styles.busy : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={handleClick}
      {...rest}
    >
      {busy ? <Spinner /> : icon}
      <span className={styles.label}>
        {busy && loadingText ? loadingText : children}
      </span>
    </button>
  );
});

export default Button;
