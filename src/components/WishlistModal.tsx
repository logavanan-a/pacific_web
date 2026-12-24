"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useStore, type WishlistItem } from "@/components/Store";
import styles from "./WishlistModal.module.css";
import { API_BASE_URL } from "@/config/api";


function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  return "";
}

function resolveImageUrl(raw: string): string {
  try {
    return new URL(raw, `${API_BASE_URL}/`).toString();
  } catch {
    return raw;
  }
}

function formatInr(amount: number | undefined): string {
  if (typeof amount !== "number" || !Number.isFinite(amount)) return "";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount).replace(/\.00$/, "");
}

function extractProductSnapshot(slug: string, payload: unknown): WishlistItem {
  if (!isRecord(payload)) return { slug };
  const record = isRecord(payload.data) ? payload.data : payload;
  const images = Array.isArray(record.images) ? record.images : [];
  const primary = images.find((img) => isRecord(img) && img.is_primary === true) ?? images[0];
  const rawImage = isRecord(primary)
    ? readText(primary.url ?? primary.image_url ?? primary.image ?? primary.src)
    : readText(primary);
  const variants = Array.isArray(record.variants) ? record.variants : [];
  const firstAvailable = variants.find((v) => isRecord(v) && v.available !== false) ?? variants[0];
  const rawPrice = isRecord(firstAvailable) ? firstAvailable.price : record.price;
  const numericPrice = Number(String(rawPrice ?? "").replace(/[^0-9.]/g, ""));
  const rawSize = isRecord(firstAvailable) ? readText(firstAvailable.size) : "";
  const sku = readText(record.sku ?? record.product_code);
  return {
    slug,
    name: readText(record.name) || slug,
    price: Number.isFinite(numericPrice) && numericPrice > 0 ? numericPrice : undefined,
    size: rawSize || undefined,
    sku: sku || undefined,
    image: rawImage ? resolveImageUrl(rawImage) : undefined,
    subtitle: [rawSize, sku].filter(Boolean).join(" · ") || undefined,
  };
}

export function WishlistModal() {
  const { wishlist, wishlistCount, setWishlistOpen, removeFromWishlist, moveToBag } = useStore();
  const [query, setQuery] = useState("");
  const [resolvedMap, setResolvedMap] = useState<Record<string, WishlistItem>>({});

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setWishlistOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setWishlistOpen]);

  // Dynamically hydrate any wishlist entries missing name/image/price from the backend API.
  useEffect(() => {
    const missing = wishlist.filter(
      (item) => (!item.image || !item.name || item.price === undefined) && !resolvedMap[item.slug],
    );
    if (missing.length === 0) return;

    let active = true;
    void Promise.all(
      missing.map(async (item) => {
        try {
          const response = await fetch(`/api/products/${encodeURIComponent(item.slug)}`);
          if (!response.ok) return null;
          const data: unknown = await response.json();
          return extractProductSnapshot(item.slug, data);
        } catch {
          return null;
        }
      }),
    ).then((results) => {
      if (!active) return;
      const updates: Record<string, WishlistItem> = {};
      for (const entry of results) {
        if (entry) updates[entry.slug] = entry;
      }
      if (Object.keys(updates).length > 0) {
        setResolvedMap((prev) => ({ ...prev, ...updates }));
      }
    });

    return () => {
      active = false;
    };
  }, [wishlist, resolvedMap]);

  const enrichedItems = useMemo(() => (
    wishlist.map((item) => {
      const hydrated = resolvedMap[item.slug];
      return {
        slug: item.slug,
        name: item.name ?? hydrated?.name ?? item.slug,
        price: item.price ?? hydrated?.price,
        size: item.size ?? hydrated?.size,
        sku: item.sku ?? hydrated?.sku,
        image: item.image ?? hydrated?.image,
        subtitle: item.subtitle ?? hydrated?.subtitle,
      };
    })
  ), [wishlist, resolvedMap]);

  const filteredItems = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return enrichedItems;
    return enrichedItems.filter((item) => (
      item.name.toLowerCase().includes(term)
      || (item.sku ?? "").toLowerCase().includes(term)
      || (item.size ?? "").toLowerCase().includes(term)
      || item.slug.toLowerCase().includes(term)
    ));
  }, [enrichedItems, query]);

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="wishlist-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) setWishlistOpen(false);
      }}
    >
      <div className={styles.modal}>
        <header className={styles.header}>
          <div className={styles.titleWrap}>
            <h2 id="wishlist-modal-title">MY WISHLIST</h2>
            <span>({wishlistCount})</span>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={() => setWishlistOpen(false)}
            aria-label="Close wishlist"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className={styles.searchWrap}>
          <label className={styles.searchBox}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
              <circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.7" />
              <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search item"
              aria-label="Search wishlist items"
            />
          </label>
        </div>

        <div className={styles.listWrap}>
          {filteredItems.length === 0 ? (
            <div className={styles.empty}>
              <p>
                {wishlistCount === 0
                  ? "Your wishlist is empty."
                  : "No wishlist items match your search."}
              </p>
              {wishlistCount === 0 && (
                <Link href="/products" onClick={() => setWishlistOpen(false)}>
                  Browse shirts
                </Link>
              )}
            </div>
          ) : (
            <ul className={styles.list}>
              {filteredItems.map((item) => {
                const href = `/products/${encodeURIComponent(item.slug)}`;
                const priceText = formatInr(item.price);
                return (
                  <li key={item.slug} className={styles.item}>
                    <Link
                      href={href}
                      className={styles.thumbLink}
                      onClick={() => setWishlistOpen(false)}
                    >
                      {item.image ? (
                        <Image
                          src={item.image}
                          alt={item.name}
                          fill
                          sizes="108px"
                          unoptimized
                        />
                      ) : (
                        <span className={styles.thumbFallback} aria-hidden="true" />
                      )}
                    </Link>

                    <div className={styles.info}>
                      <div className={styles.topRow}>
                        <div>
                          <Link
                            href={href}
                            className={styles.name}
                            onClick={() => setWishlistOpen(false)}
                          >
                            {item.name}
                          </Link>
                          {item.sku && <p className={styles.sku}>{item.sku}</p>}
                        </div>
                        <button
                          type="button"
                          className={styles.removeBtn}
                          aria-label={`Remove ${item.name} from wishlist`}
                          onClick={() => removeFromWishlist(item.slug)}
                        >
                          <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none">
                            <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13h10l1-13M10 11v6M14 11v6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                      </div>

                      {priceText && <p className={styles.price}>{priceText}</p>}
                      {item.size && <p className={styles.size}>{item.size}</p>}

                      <button
                        type="button"
                        className={styles.moveBtn}
                        onClick={() => moveToBag(item.slug)}
                      >
                        MOVE TO BAG
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
