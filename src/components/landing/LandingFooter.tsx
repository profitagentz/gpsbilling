import Link from "next/link";
import { GraduationCap } from "lucide-react";
import styles from "./LandingFooter.module.css";

export default function LandingFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.top}>
          <div>
            <Link href="/" className={styles.brand}>
              <span className={styles.brandMark}>
                <GraduationCap size={17} strokeWidth={2.2} />
              </span>
              <span className={styles.brandName}>School Fees</span>
            </Link>
            <p className={styles.blurb}>
              Fee records, payments and printed receipts for schools, kept in one
              ledger that runs on your own computer.
            </p>
          </div>

          <div>
            <div className={styles.colTitle}>Product</div>
            <div className={styles.col}>
              <a href="#features" className={styles.link}>Features</a>
              <a href="#receipts" className={styles.link}>Receipts</a>
              <a href="#how-it-works" className={styles.link}>How it works</a>
              <a href="#security" className={styles.link}>Security</a>
            </div>
          </div>

          <div>
            <div className={styles.colTitle}>Application</div>
            <div className={styles.col}>
              <Link href="/dashboard" className={styles.link}>Dashboard</Link>
              <Link href="/dashboard/students" className={styles.link}>Students</Link>
              <Link href="/dashboard/bills" className={styles.link}>Bills &amp; payments</Link>
              <Link href="/dashboard/settings" className={styles.link}>School settings</Link>
            </div>
          </div>

          <div>
            <div className={styles.colTitle}>Account</div>
            <div className={styles.col}>
              <Link href="/login" className={styles.link}>Sign in</Link>
              <Link href="/signup" className={styles.link}>Create an account</Link>
            </div>
          </div>
        </div>

        <div className={styles.bottom}>
          <span className={styles.copyright}>
            © {new Date().getFullYear()} School Fees. All rights reserved.
          </span>
          <div className={styles.meta}>
            <span>Built for schools in India</span>
            <span className={styles.version}>
              <span className={styles.dot} />
              v1.0
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
