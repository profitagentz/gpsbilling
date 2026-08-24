"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Receipt,
  LogOut,
  Menu,
  X,
  GraduationCap,
  Settings,
} from "lucide-react";
import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import Spinner from "./ui/Spinner";
import styles from "./Sidebar.module.css";

const NAV_LINKS = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Students", href: "/dashboard/students", icon: Users },
  { name: "Bills & Payments", href: "/dashboard/bills", icon: Receipt },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
];

/** Swaps a nav item's icon for a spinner while its route is being fetched. */
function NavIcon({ Icon }: { Icon: typeof LayoutDashboard }) {
  const { pending } = useLinkStatus();
  return (
    <span className={styles.navIcon}>
      {pending ? <Spinner size={18} /> : <Icon size={20} />}
    </span>
  );
}

function SignOutButton() {
  const [signingOut, setSigningOut] = useState(false);

  return (
    <button
      onClick={() => {
        setSigningOut(true);
        // No reset: the page is on its way out, and a button that springs back
        // reads as a failed click.
        signOut({ callbackUrl: "/login" });
      }}
      className={styles.signOutBtn}
      disabled={signingOut}
      aria-busy={signingOut || undefined}
    >
      <span className={styles.navIcon}>
        {signingOut ? <Spinner size={18} /> : <LogOut size={20} />}
      </span>
      <span>{signingOut ? "Signing out…" : "Sign Out"}</span>
    </button>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);

  // The page behind an open drawer must not scroll under the user's finger.
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", onEscape);

    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onEscape);
    };
  }, [isOpen]);

  return (
    <>
      <header className={styles.mobileBar}>
        <button
          className={styles.mobileToggle}
          onClick={() => setIsOpen((open) => !open)}
          aria-label={isOpen ? "Close menu" : "Open menu"}
          aria-expanded={isOpen}
        >
          {isOpen ? <X size={22} /> : <Menu size={22} />}
        </button>
        <span className={styles.mobileTitle}>
          <GraduationCap size={20} className={styles.logoIcon} />
          School Fees
        </span>
      </header>

      <div
        className={`${styles.overlay} ${isOpen ? styles.overlayOpen : ""}`}
        onClick={() => setIsOpen(false)}
        aria-hidden="true"
      />

      <aside className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ""}`}>
        <div className={styles.logoArea}>
          <GraduationCap className={styles.logoIcon} size={26} />
          <span className={styles.logoText}>School Fees</span>
        </div>

        <nav className={styles.nav}>
          {NAV_LINKS.map((link) => {
            const isActive =
              pathname === link.href ||
              (pathname.startsWith(link.href) && link.href !== "/dashboard");

            return (
              <Link
                key={link.name}
                href={link.href}
                className={`${styles.link} ${isActive ? styles.linkActive : ""}`}
                aria-current={isActive ? "page" : undefined}
                onClick={() => setIsOpen(false)}
              >
                <NavIcon Icon={link.icon} />
                <span>{link.name}</span>
              </Link>
            );
          })}
        </nav>

        <div className={styles.userArea}>
          <SignOutButton />
        </div>
      </aside>
    </>
  );
}
