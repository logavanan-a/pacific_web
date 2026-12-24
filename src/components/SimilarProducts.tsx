"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useStore } from "@/components/Store";
import styles from "./SimilarProducts.module.css";

type SimilarItem = {
  slug: string;
  name: string;
  productCode: string;
  category: string;
  price: number;
  mrp: number;
  discountPercentage: number;
  isNewArrival: boolean;
  imageUrl: string;
};

type Props = {
  category: string;
  currentSlug: string;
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

function parseSimilar(payload: unknown, currentSlug: string): SimilarItem[] {
  const list = Array.isArray(payload)
    ? payload
    : isRecord(payload) && Array.isArray(payload.results)
      ? payload.results
      : [];

  const out: SimilarItem[] = [];
  for (const entry of list) {
    if (!isRecord(entry)) continue;
    const slug = typeof entry.slug === "string" ? entry.slug.trim() : "";
    const name = typeof entry.name === "string" ? entry.name.trim() : "";
    if (!slug || !name || slug === currentSlug) continue;

    const images = Array.isArray(entry.images) ? entry.images : [];
    const primary = images.find((img) => isRecord(img) && img.is_primary === true) ?? images[0];
    const imageUrl = isRecord(primary) && typeof primary.image === "string"
      ? primary.image.trim()
      : "";

    const variants = Array.isArray(entry.variants) ? entry.variants : [];
    const firstVar = isRecord(variants[0]) ? variants[0] : null;
    const price = Number(firstVar?.price ?? entry.price ?? 0);
    const mrp = Number(firstVar?.mrp ?? entry.mrp ?? price);
    const discountPercentage = mrp > price && mrp > 0
      ? Math.round(((mrp - price) / mrp) * 100)
      : 0;

    const catObj = isRecord(entry.category) ? entry.category : null;
    const category = typeof catObj?.name === "string" ? catObj.name.trim() : "";

    out.push({
      slug,
      name,
      productCode: typeof entry.product_code === "string" ? entry.product_code.trim() : "",
      category,
      price,
      mrp,
      discountPercentage,
      isNewArrival: entry.is_new_arrival === true,
      imageUrl,
    });
  }
  return out;
}

export function SimilarProducts({ category, currentSlug }: Props) {
  const [items, setItems] = useState<SimilarItem[]>([]);
  const railRef = useRef<HTMLDivElement>(null);
  const { isWishlisted, toggleWishlist } = useStore();

  useEffect(() => {
    if (!category || !currentSlug) return;
    let active = true;
    const url = `/api/products?category=${encodeURIComponent(category)}&limit=14&offset=0`;
    fetch(url, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (!active || !data) return;
        setItems(parseSimilar(data, currentSlug).slice(0, 12));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [category, currentSlug]);

  if (items.length === 0) return null;

  const scrollBy = (dir: -1 | 1) => {
    railRef.current?.scrollBy({ left: dir * 500, behavior: "smooth" });
  };

  return (
    <section className={styles.section} aria-labelledby="similar-products-heading">
      <div className={styles.header}>
        <h2 id="similar-products-heading" className={styles.heading}>
          Similar Products
          <span
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: "#6b7280",
              background: "#f3f4f6",
              padding: "2px 9px",
              borderRadius: 999,
            }}
          >
            {items.length}
          </span>
        </h2>
        <Link
          href={`/products?category=${encodeURIComponent(category)}`}
          className={styles.viewAllBtn}
          aria-label={`View all ${category}`}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14" />
            <path d="m13 6 6 6-6 6" />
          </svg>
        </Link>
      </div>

      <div className={styles.railWrap}>
        {items.length > 4 && (
          <button
            type="button"
            className={`${styles.navBtn} ${styles.navPrev}`}
            aria-label="Scroll left"
            onClick={() => scrollBy(-1)}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
        )}

        <div className={styles.rail} ref={railRef}>
          {items.map((item) => {
            const href = `/products/${encodeURIComponent(item.slug)}`;
            const liked = isWishlisted(item.slug);
            return (
              <article key={item.slug} className={styles.card}>
                <div className={styles.mediaWrap}>
                  {item.discountPercentage > 0 ? (
                    <span className={styles.badgeOff}>{item.discountPercentage}% OFF</span>
                  ) : item.isNewArrival ? (
                    <span className={styles.badgeNew}>NEW IN</span>
                  ) : null}
                  <button
                    type="button"
                    className={`${styles.heartBtn} ${liked ? styles.heartActive : ""}`}
                    aria-label={liked ? `Remove ${item.name} from wishlist` : `Save ${item.name} to wishlist`}
                    aria-pressed={liked}
                    onClick={() => toggleWishlist(item.slug, {
                      name: item.name,
                      price: item.price,
                      sku: item.productCode,
                      image: item.imageUrl,
                    })}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      width="16"
                      height="16"
                      fill={liked ? "currentColor" : "none"}
                      stroke="currentColor"
                      strokeWidth="1.9"
                      aria-hidden="true"
                    >
                      <path d="M12 20.5 4.8 13.6a4.7 4.7 0 0 1 6.7-6.6L12 7.5l.5-.5a4.7 4.7 0 0 1 6.7 6.6L12 20.5z" />
                    </svg>
                  </button>
                  <Link href={href} style={{ display: "block", width: "100%", height: "100%" }}>
                    {item.imageUrl ? (
                      <Image src={item.imageUrl} alt={item.name} fill sizes="228px" unoptimized />
                    ) : null}
                  </Link>
                </div>

                <Link href={href} className={styles.info}>
                  {item.productCode && <span className={styles.sku}>{item.productCode}</span>}
                  <span className={styles.name}>{item.name}</span>
                  <div className={styles.priceRow}>
                    {item.discountPercentage > 0 && (
                      <s className={styles.mrp}>{formatInr(item.mrp)}</s>
                    )}
                    <span className={styles.price}>{formatInr(item.price)}</span>
                  </div>
                </Link>
              </article>
            );
          })}
        </div>

        {items.length > 4 && (
          <button
            type="button"
            className={`${styles.navBtn} ${styles.navNext}`}
            aria-label="Scroll right"
            onClick={() => scrollBy(1)}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        )}
      </div>
    </section>
  );
}
