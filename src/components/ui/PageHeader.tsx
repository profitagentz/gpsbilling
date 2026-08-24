import styles from "./PageHeader.module.css";

export interface PageHeaderProps {
  title: string;
  subtitle?: React.ReactNode;
  /** Buttons for this page — pinned to the top right at every screen width. */
  actions?: React.ReactNode;
  /** A back link or breadcrumb rendered above the title. */
  above?: React.ReactNode;
}

export default function PageHeader({ title, subtitle, actions, above }: PageHeaderProps) {
  return (
    <header className={styles.header}>
      {above && <div className={styles.above}>{above}</div>}
      <div className={styles.row}>
        <div className={styles.titleBlock}>
          <h1 className={styles.title}>{title}</h1>
          {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </header>
  );
}
