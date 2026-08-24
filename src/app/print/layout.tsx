import { ReactNode } from "react";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import styles from "./print.module.css";

/**
 * A standalone document shell, deliberately outside the dashboard layout.
 *
 * The dashboard is an app shell: a full-height container with `overflow:
 * hidden` and its own scrolling pane. Printing from inside it gives you only
 * what happened to be on screen, which is why the top of the receipt was being
 * cut off. Printing this route instead prints a plain document with nothing
 * around it.
 */
export default async function PrintLayout({ children }: { children: ReactNode }) {
  const session = await auth();
  if (!session) redirect("/login");

  return <div className={styles.document}>{children}</div>;
}
