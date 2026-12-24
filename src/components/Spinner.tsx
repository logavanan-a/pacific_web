import styles from "./Spinner.module.css";

type Props = {
  label?: string;
  size?: "sm" | "md" | "lg";
  compact?: boolean;
};

export function Spinner({ label, size = "md", compact = false }: Props) {
  const ringClass =
    size === "sm"
      ? `${styles.ring} ${styles.ringSm}`
      : size === "lg"
        ? `${styles.ring} ${styles.ringLg}`
        : styles.ring;

  return (
    <div
      className={`${styles.wrap} ${compact ? styles.compact : ""}`}
      role="status"
      aria-live="polite"
      aria-label={label || "Loading"}
    >
      <span className={ringClass} aria-hidden="true" />
      {label ? <p className={styles.label}>{label}</p> : null}
    </div>
  );
}
