"use client";

import Link from "next/link";
import { useLinkStatus } from "next/link";
import Spinner from "./Spinner";
import buttonStyles from "./Button.module.css";
import styles from "./LinkButton.module.css";
import type { ButtonSize, ButtonVariant } from "./Button";

/**
 * Lives inside the <Link>, which is what `useLinkStatus` requires, and swaps the
 * button's icon for a spinner while the route is still being fetched. Same
 * footprint either way, so nothing jumps when the swap happens.
 */
function LeadingIndicator({ icon }: { icon?: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return (
    <span className={styles.leading} aria-hidden={!pending}>
      {pending ? <Spinner /> : icon}
    </span>
  );
}

export interface LinkButtonProps {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  block?: boolean;
  icon?: React.ReactNode;
  className?: string;
  title?: string;
  prefetch?: boolean;
  children: React.ReactNode;
}

/**
 * A <Link> that looks like a Button and tells the user it heard the click.
 *
 * Navigations to dynamic routes are not prefetched, so without this a tap on
 * "Add Student" looks like nothing happened until the server responds.
 */
export default function LinkButton({
  href,
  variant = "secondary",
  size = "md",
  block = false,
  icon,
  className = "",
  title,
  prefetch,
  children,
}: LinkButtonProps) {
  return (
    <Link
      href={href}
      title={title}
      prefetch={prefetch}
      className={[
        buttonStyles.btn,
        buttonStyles[variant],
        buttonStyles[size],
        block ? buttonStyles.block : "",
        styles.linkBtn,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <LeadingIndicator icon={icon} />
      <span className={buttonStyles.label}>{children}</span>
    </Link>
  );
}
