"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getAuthHeaders } from "@/lib/clientSession";
import { useStore } from "@/components/Store";
import styles from "./SimilarProducts.module.css";

type SummaryProduct = {
  id: number;
  product_slug: string;
  product_name: string;
  product_code: string;
  category_name: string;
  price: string | number;
  mrp: string | number;
  discount_percentage: number;
  is_new_arrival?: boolean;
  image_url: string;
};

type Props = {
  currentSlug?: string;
};

function formatInr(amount: string | number): string {
  const numeric = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(numeric)) return String(amount);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(numeric).replace(/\.00$/, "");
}

function ShelfSection({
  id,
  title,
  count,
  href,
  items,
}: {
  id: string;
  title: string;
  count: number;
  href: string;
  items: SummaryProduct[];
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const { isWishlisted, toggleWishlist } = useStore();
  if (items.length === 0) return null;

  const scrollBy = (dir: -1 | 1) => {
    railRef.current?.scrollBy({ left: dir * 560, behavior: "smooth" });
  };

  return (
    <section className={styles.section} aria-labelledby={id}>
      <div className={styles.header}>
        <h2 id={id} className={styles.heading}>
          {title}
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
            {count}
          </span>
        </h2>
        <Link href={href} className={styles.viewAllBtn} aria-label={`View all ${title}`}>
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
            const liked = isWishlisted(item.product_slug);
            const priceNum = Number(item.price);
            const mrpNum = Number(item.mrp || item.price);
            const discount = item.discount_percentage > 0
              ? item.discount_percentage
              : mrpNum > priceNum
                ? Math.round(((mrpNum - priceNum) / mrpNum) * 100)
                : 0;
            const productHref = `/products/${encodeURIComponent(item.product_slug)}`;

            return (
              <article key={`${id}-${item.product_slug}`} className={styles.card}>
                <div className={styles.mediaWrap}>
                  {discount > 0 ? (
                    <span className={styles.badgeOff}>{discount}% OFF</span>
                  ) : item.is_new_arrival ? (
                    <span className={styles.badgeNew}>NEW IN</span>
                  ) : null}
                  <button
                    type="button"
                    className={`${styles.heartBtn} ${liked ? styles.heartActive : ""}`}
                    aria-label={liked ? `Remove ${item.product_name} from wishlist` : `Save ${item.product_name} to wishlist`}
                    aria-pressed={liked}
                    onClick={() => toggleWishlist(item.product_slug, {
                      name: item.product_name,
                      price: priceNum,
                      sku: item.product_code,
                      image: item.image_url,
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
                  <Link href={productHref} style={{ display: "block", width: "100%", height: "100%" }}>
                    {item.image_url ? (
                      <Image
                        src={item.image_url}
                        alt={item.product_name}
                        fill
                        sizes="(max-width: 960px) 50vw, 25vw"
                        unoptimized
                      />
                    ) : null}
                  </Link>
                </div>

                <Link href={productHref} className={styles.info}>
                  {item.product_code && <span className={styles.sku}>{item.product_code}</span>}
                  <span className={styles.name}>{item.product_name}</span>
                  <div className={styles.priceRow}>
                    {discount > 0 && <s className={styles.mrp}>{formatInr(mrpNum)}</s>}
                    <span className={styles.price}>{formatInr(priceNum)}</span>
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

export function RecentlyViewedAndLiked({ currentSlug = "" }: Props) {
  const { wishlistCount } = useStore();
  const [recentItems, setRecentItems] = useState<SummaryProduct[]>([]);
  const [likedItems, setLikedItems] = useState<SummaryProduct[]>([]);

  useEffect(() => {
    let active = true;
    const headers = getAuthHeaders();
    const excludeQuery = currentSlug ? `?exclude=${encodeURIComponent(currentSlug)}` : "";

    void Promise.all([
      fetch(`/api/recently-viewed${excludeQuery}`, { cache: "no-store", headers })
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
      fetch("/api/wishlist", { cache: "no-store", headers })
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []),
    ]).then(([recentData, likedData]: [unknown, unknown]) => {
      if (!active) return;
      if (Array.isArray(recentData)) setRecentItems(recentData.slice(0, 12) as SummaryProduct[]);
      if (Array.isArray(likedData)) setLikedItems(likedData.slice(0, 12) as SummaryProduct[]);
    });

    return () => {
      active = false;
    };
  }, [currentSlug, wishlistCount]);

  if (likedItems.length === 0 && recentItems.length === 0) return null;

  return (
    <>
      <ShelfSection
        id="liked-products-heading"
        title="Liked by you"
        count={likedItems.length}
        href="/wishlist"
        items={likedItems}
      />
      <ShelfSection
        id="recently-viewed-heading"
        title="Recently viewed"
        count={recentItems.length}
        href="/recently-viewed"
        items={recentItems}
      />
    </>
  );
}
