import styles from "./RouteSkeleton.module.css";

export type SkeletonVariant = "list" | "detail" | "form" | "dashboard" | "receipt";

/**
 * Rendered by each route's `loading.tsx` while the server work for that route
 * is still running, so a tap on a link paints something immediately instead of
 * leaving the previous screen sitting there looking unresponsive.
 */
export default function RouteSkeleton({ variant = "list" }: { variant?: SkeletonVariant }) {
  return (
    <div className={styles.wrap} aria-busy="true" aria-label="Loading">
      <div className={styles.header}>
        <div className={`${styles.bar} ${styles.title}`} />
        <div className={`${styles.bar} ${styles.action}`} />
      </div>

      {variant === "dashboard" && (
        <>
          <div className={styles.statsGrid}>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className={`${styles.bar} ${styles.stat}`} />
            ))}
          </div>
          <div className={styles.split}>
            <div className={`${styles.bar} ${styles.panelTall}`} />
            <div className={`${styles.bar} ${styles.panelTall}`} />
          </div>
        </>
      )}

      {variant === "list" && (
        <>
          <div className={`${styles.bar} ${styles.toolbar}`} />
          <div className={styles.cardGrid}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className={`${styles.bar} ${styles.card}`} />
            ))}
          </div>
        </>
      )}

      {variant === "detail" && (
        <div className={styles.detailSplit}>
          <div className={styles.column}>
            <div className={`${styles.bar} ${styles.panelTall}`} />
            <div className={`${styles.bar} ${styles.panelShort}`} />
          </div>
          <div className={styles.column}>
            <div className={`${styles.bar} ${styles.panelTall}`} />
            <div className={`${styles.bar} ${styles.panelShort}`} />
          </div>
        </div>
      )}

      {variant === "form" && (
        <div className={styles.formGrid}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`${styles.bar} ${styles.panelShort}`} />
          ))}
        </div>
      )}

      {variant === "receipt" && <div className={`${styles.bar} ${styles.receipt}`} />}
    </div>
  );
}
