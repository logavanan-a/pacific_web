"use client";

import { useState } from "react";
import styles from "./FilterSidebar.module.css";

export type ProductFacets = {
  brands: string[];
  genders: string[];
  colors: string[];
  sizes: string[];
  fits: string[];
  patterns: string[];
  materials: string[];
  occasions: string[];
  sleeves: string[];
};

export type ActiveFilters = {
  minPrice: string;
  maxPrice: string;
  minDiscount: string;
  newArrival: boolean;
  includeOutOfStock: boolean;
  sale: boolean;
  brand: string[];
  gender: string[];
  color: string[];
  size: string[];
  fit: string[];
  pattern: string[];
  material: string[];
  occasion: string[];
  sleeves: string[];
};

type ArrayKey = "brand" | "gender" | "color" | "size" | "fit" | "pattern" | "material" | "occasion" | "sleeves";

type Props = {
  categories: string[];
  activeCategory: string;
  onCategoryChange: (cat: string) => void;
  facets: ProductFacets;
  filters: ActiveFilters;
  onChange: (next: ActiveFilters) => void;
  onClearAll: () => void;
  showCategories?: boolean;
};

const PRICE_MIN_OPTIONS = ["", "500", "1000", "1500", "2000", "2500", "3000"];
const PRICE_MAX_OPTIONS = ["", "1000", "1500", "2000", "2500", "3000", "5000"];
const DISCOUNT_OPTIONS = ["10", "20", "30", "40", "50"];

const ACCORDION_GROUPS: Array<{ key: ArrayKey; label: string; facetKey: keyof ProductFacets }> = [
  { key: "gender", label: "GENDER", facetKey: "genders" },
  { key: "color", label: "COLOR", facetKey: "colors" },
  { key: "size", label: "SIZE", facetKey: "sizes" },
  { key: "fit", label: "FIT", facetKey: "fits" },
  { key: "pattern", label: "PATTERN", facetKey: "patterns" },
  { key: "material", label: "FABRIC", facetKey: "materials" },
  { key: "occasion", label: "OCCASION", facetKey: "occasions" },
  { key: "sleeves", label: "SLEEVE TYPE", facetKey: "sleeves" },
];

export function FilterSidebar({
  categories,
  activeCategory,
  onCategoryChange,
  facets,
  filters,
  onChange,
  onClearAll,
  showCategories = true,
}: Props) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set(["categories", "price"]));

  const toggleGroup = (key: string) => {
    setOpenGroups((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleValue = (key: ArrayKey, value: string) => {
    const existing = filters[key];
    const next = existing.includes(value)
      ? existing.filter((v) => v !== value)
      : [...existing, value];
    onChange({ ...filters, [key]: next });
  };

  const hasActive = Boolean(
    filters.minPrice
    || filters.maxPrice
    || filters.minDiscount
    || filters.newArrival
    || filters.includeOutOfStock
    || filters.sale
    || activeCategory !== "All"
    || ACCORDION_GROUPS.some((g) => filters[g.key].length > 0),
  );

  const activeCount =
    ACCORDION_GROUPS.reduce((total, g) => total + filters[g.key].length, 0)
    + [filters.minPrice, filters.maxPrice, filters.minDiscount].filter(Boolean).length
    + [filters.newArrival, filters.includeOutOfStock, filters.sale].filter(Boolean).length
    + (activeCategory !== "All" ? 1 : 0);

  return (
    <>
    <button
      type="button"
      className={styles.mobileToggle}
      aria-expanded={mobileOpen}
      aria-controls="product-filters"
      onClick={() => setMobileOpen((open) => !open)}
    >
      <span>Filters{activeCount > 0 ? ` (${activeCount})` : ""}</span>
      <span aria-hidden="true">{mobileOpen ? "⌃" : "⌄"}</span>
    </button>
    <aside
      id="product-filters"
      className={`${styles.sidebar} ${mobileOpen ? styles.sidebarOpen : ""}`}
      aria-label="Filters"
    >
      <div className={styles.header}>
        <h3>Filters</h3>
        {hasActive && (
          <button type="button" className={styles.clearBtn} onClick={onClearAll}>
            Clear all
          </button>
        )}
      </div>

      {showCategories && categories.length > 1 && (
        <div className={styles.section}>
          <button
            type="button"
            className={styles.sectionBtn}
            aria-expanded={openGroups.has("categories")}
            onClick={() => toggleGroup("categories")}
          >
            <span>CATEGORIES</span>
            <span aria-hidden="true">{openGroups.has("categories") ? "⌃" : "⌄"}</span>
          </button>
          {openGroups.has("categories") && (
            <div className={styles.sectionBody}>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`${styles.catBtn} ${activeCategory === cat ? styles.catActive : ""}`}
                  onClick={() => onCategoryChange(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className={styles.section}>
        <button
          type="button"
          className={styles.sectionBtn}
          aria-expanded={openGroups.has("price")}
          onClick={() => toggleGroup("price")}
        >
          <span>PRICE</span>
          <span aria-hidden="true">{openGroups.has("price") ? "⌃" : "⌄"}</span>
        </button>
        {openGroups.has("price") && (
          <div className={styles.priceRow}>
            <select
              aria-label="Minimum price"
              value={filters.minPrice}
              onChange={(event) => onChange({ ...filters, minPrice: event.target.value })}
            >
              {PRICE_MIN_OPTIONS.map((v) => (
                <option key={`min-${v}`} value={v}>
                  {v ? `₹${v}` : "Min"}
                </option>
              ))}
            </select>
            <span className={styles.priceTo}>to</span>
            <select
              aria-label="Maximum price"
              value={filters.maxPrice}
              onChange={(event) => onChange({ ...filters, maxPrice: event.target.value })}
            >
              {PRICE_MAX_OPTIONS.map((v) => (
                <option key={`max-${v}`} value={v}>
                  {v ? `₹${v}` : "₹5000+"}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className={styles.section}>
        <button
          type="button"
          className={styles.sectionBtn}
          aria-expanded={openGroups.has("discount")}
          onClick={() => toggleGroup("discount")}
        >
          <span>DISCOUNT{filters.minDiscount ? ` (${filters.minDiscount}%+)` : ""}</span>
          <span aria-hidden="true">{openGroups.has("discount") ? "⌃" : "⌄"}</span>
        </button>
        {openGroups.has("discount") && (
          <div className={styles.sectionBody}>
            {DISCOUNT_OPTIONS.map((pct) => (
              <label key={pct} className={styles.checkRow}>
                <input
                  type="checkbox"
                  checked={filters.minDiscount === pct}
                  onChange={() => onChange({
                    ...filters,
                    minDiscount: filters.minDiscount === pct ? "" : pct,
                  })}
                />
                <span>{pct}% or more</span>
              </label>
            ))}
          </div>
        )}
      </div>

      <div className={styles.section}>
        <button
          type="button"
          className={styles.sectionBtn}
          aria-expanded={openGroups.has("offers")}
          onClick={() => toggleGroup("offers")}
        >
          <span>OFFERS</span>
          <span aria-hidden="true">{openGroups.has("offers") ? "⌃" : "⌄"}</span>
        </button>
        {openGroups.has("offers") && (
          <div className={styles.sectionBody}>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={filters.sale}
                onChange={(event) => onChange({ ...filters, sale: event.target.checked })}
              />
              <span>Special Price</span>
            </label>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={filters.newArrival}
                onChange={(event) => onChange({ ...filters, newArrival: event.target.checked })}
              />
              <span>New Arrivals</span>
            </label>
          </div>
        )}
      </div>

      <div className={styles.section}>
        <button
          type="button"
          className={styles.sectionBtn}
          aria-expanded={openGroups.has("availability")}
          onClick={() => toggleGroup("availability")}
        >
          <span>AVAILABILITY</span>
          <span aria-hidden="true">{openGroups.has("availability") ? "⌃" : "⌄"}</span>
        </button>
        {openGroups.has("availability") && (
          <div className={styles.sectionBody}>
            <label className={styles.checkRow}>
              <input
                type="checkbox"
                checked={filters.includeOutOfStock}
                onChange={(event) => onChange({ ...filters, includeOutOfStock: event.target.checked })}
              />
              <span>Include Out of Stock</span>
            </label>
          </div>
        )}
      </div>

      {ACCORDION_GROUPS.map((group) => {
        const options = facets[group.facetKey] ?? [];
        if (options.length === 0) return null;
        const isOpen = openGroups.has(group.key);
        const selectedCount = filters[group.key].length;

        return (
          <div key={group.key} className={styles.section}>
            <button
              type="button"
              className={styles.sectionBtn}
              aria-expanded={isOpen}
              onClick={() => toggleGroup(group.key)}
            >
              <span>
                {group.label}
                {selectedCount > 0 ? ` (${selectedCount})` : ""}
              </span>
              <span aria-hidden="true">{isOpen ? "⌃" : "⌄"}</span>
            </button>
            {isOpen && (
              <div className={styles.sectionBody}>
                {options.map((value) => (
                  <label key={value} className={styles.checkRow}>
                    <input
                      type="checkbox"
                      checked={filters[group.key].includes(value)}
                      onChange={() => toggleValue(group.key, value)}
                    />
                    <span>{value}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </aside>
    </>
  );
}
