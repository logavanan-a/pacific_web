"use client";

import styles from "./CategoryFilter.module.css";

type Props = {
  categories: string[];
  active: string;
  onSelect: (category: string) => void;
  ariaLabel?: string;
  maxVisible?: number;
};

/**
 * Clean single-row category filter: shows `All` + a compact set of quick pills,
 * plus a dropdown for the rest so pages never wrap into giant walls of pills.
 */
export function CategoryFilter({
  categories,
  active,
  onSelect,
  ariaLabel = "Filter products by category",
  maxVisible = 5,
}: Props) {
  const unique = Array.from(new Set(categories.filter(Boolean)));
  const quick = unique.slice(0, maxVisible);
  if (active && unique.includes(active) && !quick.includes(active)) {
    quick[quick.length - 1] = active;
  }
  const hasOverflow = unique.length > maxVisible;

  return (
    <div className={styles.row} role="group" aria-label={ariaLabel}>
      {quick.map((category) => (
        <button
          key={category}
          type="button"
          aria-pressed={active === category}
          className={`${styles.pill} ${active === category ? styles.pillActive : ""}`}
          onClick={() => onSelect(category)}
        >
          {category}
        </button>
      ))}

      {hasOverflow && (
        <label className={styles.selectWrap}>
          <select
            className={styles.select}
            value={active}
            aria-label="More categories"
            onChange={(event) => onSelect(event.target.value)}
          >
            {unique.map((category) => (
              <option key={category} value={category}>
                {category === "All" ? "All categories" : category}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
