"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { useCallback, useEffect, useRef, useState } from "react";
import styles from "./HeaderSearch.module.css";

type SearchHit = {
  slug: string;
  name: string;
  sku: string;
  price: number;
  mrp: number;
  discount: number;
  imageUrl: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount).replace(/\.00$/, "");
}

function parseHits(payload: unknown): SearchHit[] {
  const list = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.results)
      ? payload.results
      : [];
  const out: SearchHit[] = [];
  for (const row of list) {
    if (!isRecord(row)) continue;
    const slug = typeof row.slug === "string" ? row.slug.trim() : "";
    const name = typeof row.name === "string" ? row.name.trim() : "";
    if (!slug || !name) continue;
    const images = Array.isArray(row.images) ? row.images : [];
    const primary = images.find((img) => isRecord(img) && img.is_primary === true) ?? images[0];
    const imageUrl = isRecord(primary) && typeof primary.image === "string" ? primary.image.trim() : "";
    const variants = Array.isArray(row.variants) ? row.variants : [];
    const firstVar = isRecord(variants[0]) ? variants[0] : null;
    const price = Number(firstVar?.price ?? row.price ?? 0);
    const mrp = Math.max(Number(firstVar?.mrp ?? row.mrp ?? price), price);
    const rawDisc = Number(firstVar?.discount_percentage ?? row.discount_percentage ?? 0);
    const discount =
      rawDisc > 0
        ? Math.round(rawDisc)
        : mrp > price && mrp > 0
          ? Math.round(((mrp - price) / mrp) * 100)
          : 0;
    out.push({
      slug,
      name,
      sku: typeof row.product_code === "string" ? row.product_code.trim() : "",
      price,
      mrp,
      discount,
      imageUrl,
    });
  }
  return out;
}

const RECENT_KEY = "pacific:recent-searches";
const RECENT_MAX = 8;

function readRecent(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((v): v is string => typeof v === "string").slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

function writeRecent(list: string[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX)));
  } catch {
    /* storage unavailable: recent searches simply are not kept */
  }
}

export function HeaderSearch() {
  const router = useRouter();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [total, setTotal] = useState(0);
  /** Full-screen search sheet (tablet and phone). */
  const [sheet, setSheet] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const [defaultHits, setDefaultHits] = useState<SearchHit[]>([]);
  const [defaultLoading, setDefaultLoading] = useState(false);
  const sheetInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!sheet || defaultHits.length > 0) return;
    let active = true;
    setDefaultLoading(true);
    void fetch("/api/products?limit=24", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : []))
      .then((payload: unknown) => {
        if (active) setDefaultHits(parseHits(payload));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setDefaultLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sheet, defaultHits.length]);

  const remember = useCallback((value: string) => {
    const v = value.trim();
    if (!v) return;
    setRecent((cur) => {
      const next = [v, ...cur.filter((c) => c.toLowerCase() !== v.toLowerCase())].slice(0, RECENT_MAX);
      writeRecent(next);
      return next;
    });
  }, []);

  const openSheet = () => {
    setRecent(readRecent());
    setSheet(true);
  };

  /** The compact header bar opens the same sheet. */
  useEffect(() => {
    const open = () => { setRecent(readRecent()); setSheet(true); };
    window.addEventListener("pacific:open-search", open);
    return () => window.removeEventListener("pacific:open-search", open);
  }, []);

  const closeSheet = useCallback(() => {
    setSheet(false);
    setEditing(false);
  }, []);

  useEffect(() => {
    if (!sheet) return;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.documentElement.dataset.searchOpen = "1";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && closeSheet();
    window.addEventListener("keydown", esc);
    const t = window.setTimeout(() => sheetInput.current?.focus(), 60);
    return () => {
      document.documentElement.style.overflow = prev;
      delete document.documentElement.dataset.searchOpen;
      window.removeEventListener("keydown", esc);
      window.clearTimeout(t);
    };
  }, [sheet, closeSheet]);

  useEffect(() => {
    const onClickOutside = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;

    let active = true;
    const timer = window.setTimeout(() => {
      setLoading(true);
      void fetch(`/api/products?q=${encodeURIComponent(term)}&limit=6&offset=0`, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: unknown) => {
          if (!active || !data) return;
          setHits(parseHits(data));
          setTotal(isRecord(data) && typeof data.count === "number" ? data.count : 0);
        })
        .catch(() => {
          if (active) setHits([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 220);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  const term = query.trim();
  const showDropdown = open && term.length >= 2;

  const submitSheet = (value: string) => {
    const v = value.trim();
    if (!v) return;
    remember(v);
    closeSheet();
    router.push(`/products?q=${encodeURIComponent(v)}`);
  };

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <button type="button" className={`icon-button ${styles.searchBtn}`} aria-label="Search" onClick={openSheet}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10.8" cy="10.8" r="6.8" />
          <path d="m16 16 4.5 4.5" />
        </svg>
      </button>
      <form
        className="search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          if (!term) return;
          remember(term);
          setOpen(false);
          router.push(`/products?q=${encodeURIComponent(term)}`);
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10.8" cy="10.8" r="6.8" />
          <path d="m16 16 4.5 4.5" />
        </svg>
        <input
          type="search"
          aria-label="Search products"
          placeholder="Search products"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
        />
      </form>

      {showDropdown && (
        <div className={styles.dropdown} role="listbox" aria-label="Search suggestions">
          {loading ? (
            <p className={styles.status}>Searching…</p>
          ) : hits.length === 0 ? (
            <p className={styles.status}>No products found for &ldquo;{term}&rdquo;</p>
          ) : (
            <>
              <ul className={styles.list}>
                {hits.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={`/products/${encodeURIComponent(item.slug)}`}
                      className={styles.itemLink}
                      onClick={() => { remember(term); setOpen(false); }}
                    >
                      <div className={styles.thumb}>
                        {item.imageUrl ? (
                          <Image src={item.imageUrl} alt={item.name} fill sizes="44px" unoptimized />
                        ) : null}
                      </div>
                      <div className={styles.meta}>
                        {item.sku && <span className={styles.sku}>{item.sku}</span>}
                        <span className={styles.name}>{item.name}</span>
                        <span className={styles.price}>{formatInr(item.price)}</span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
              <Link
                href={`/products?q=${encodeURIComponent(term)}`}
                className={styles.footerLink}
                onClick={() => setOpen(false)}
              >
                View all {total || hits.length} results for &ldquo;{term}&rdquo; →
              </Link>
            </>
          )}
        </div>
      )}

      {sheet && createPortal(
        <div className={styles.sheet} role="dialog" aria-modal="true" aria-label="Search">
          <form
            className={styles.sheetBar}
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              submitSheet(query);
            }}
          >
            <button type="button" className={styles.back} aria-label="Close search" onClick={closeSheet}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6" /></svg>
            </button>
            <div className={styles.field}>
              <input
                ref={sheetInput}
                type="search"
                enterKeyHint="search"
                aria-label="Search products"
                placeholder="Search..."
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <button type="submit" aria-label="Search">
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>
              </button>
            </div>
          </form>

          <div className={styles.sheetBodyGrid}>
            {term.length < 2 ? (
              <>
                {recent.length > 0 && (
                  <div className={styles.recentWrap}>
                    <div className={styles.recentHead}>
                      <h2>Recent searches</h2>
                      <button
                        type="button"
                        className={styles.edit}
                        onClick={() => {
                          if (editing) { writeRecent([]); setRecent([]); }
                          setEditing((e) => !e);
                        }}
                      >
                        {editing ? "Clear all" : "Edit"}
                      </button>
                    </div>
                    <ul className={styles.chips}>
                      {recent.map((item) => (
                        <li key={item}>
                          <button type="button" className={styles.chip} onClick={() => submitSheet(item)}>{item}</button>
                          {editing && (
                            <button
                              type="button"
                              className={styles.chipX}
                              aria-label={`Remove ${item}`}
                              onClick={() => { const next = recent.filter((r) => r !== item); setRecent(next); writeRecent(next); if (!next.length) setEditing(false); }}
                            >
                              &times;
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {defaultLoading ? (
                  <p className={styles.status}>Loading products…</p>
                ) : (
                  <div className={styles.sheetGrid}>
                    {defaultHits.map((item) => (
                      <Link
                        key={item.slug}
                        href={`/products/${encodeURIComponent(item.slug)}`}
                        className={styles.sheetCard}
                        onClick={closeSheet}
                      >
                        <div className={styles.sheetImgWrap}>
                          {item.imageUrl ? <Image src={item.imageUrl} alt={item.name} fill sizes="50vw" unoptimized /> : null}
                          {item.discount > 0 && (
                            <span className={styles.sheetRibbon}>{item.discount}% OFF</span>
                          )}
                        </div>
                        <div className={styles.sheetMeta}>
                          <span className={styles.sheetCode}>{(item.sku || item.name).toUpperCase()}</span>
                          <div className={styles.sheetPrices}>
                            <strong>{formatInr(item.price)}</strong>
                            {item.mrp > item.price && <s className={styles.sheetMrp}>{formatInr(item.mrp)}</s>}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </>
            ) : loading ? (
              <p className={styles.status}>Searching…</p>
            ) : hits.length === 0 ? (
              <p className={styles.status}>No products found for &ldquo;{term}&rdquo;</p>
            ) : (
              <>
                <div className={styles.sheetGrid}>
                  {hits.map((item) => (
                    <Link
                      key={item.slug}
                      href={`/products/${encodeURIComponent(item.slug)}`}
                      className={styles.sheetCard}
                      onClick={() => { remember(term); closeSheet(); }}
                    >
                      <div className={styles.sheetImgWrap}>
                        {item.imageUrl ? <Image src={item.imageUrl} alt={item.name} fill sizes="50vw" unoptimized /> : null}
                        {item.discount > 0 && (
                          <span className={styles.sheetRibbon}>{item.discount}% OFF</span>
                        )}
                      </div>
                      <div className={styles.sheetMeta}>
                        <span className={styles.sheetCode}>{(item.sku || item.name).toUpperCase()}</span>
                        <div className={styles.sheetPrices}>
                          <strong>{formatInr(item.price)}</strong>
                          {item.mrp > item.price && <s className={styles.sheetMrp}>{formatInr(item.mrp)}</s>}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
                <button type="button" className={styles.footerLink} onClick={() => submitSheet(term)}>
                  View all {total || hits.length} results for &ldquo;{term}&rdquo; →
                </button>
              </>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
