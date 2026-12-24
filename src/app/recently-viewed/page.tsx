"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Header } from "@/components/Header";
import { StoreProvider, useStore } from "@/components/Store";
import { getAuthHeaders } from "@/lib/clientSession";
import styles from "@/components/SimilarProducts.module.css";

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

function formatInr(amount: string | number): string {
  const numeric = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(numeric)) return String(amount);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(numeric).replace(/\.00$/, "");
}

function RecentlyViewedPageInner() {
  const { isWishlisted, toggleWishlist } = useStore();
  const [items, setItems] = useState<SummaryProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch("/api/recently-viewed", { cache: "no-store", headers: getAuthHeaders() })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: unknown) => {
        if (active && Array.isArray(data)) setItems(data as SummaryProduct[]);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main style={{ minHeight: "100vh", padding: "126px clamp(18px, 4vw, 56px) 90px" }}>
      <div style={{ maxWidth: 1240, margin: "0 auto" }}>
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            { label: "Recently viewed" },
          ]}
        />
        <header style={{ margin: "18px 0 32px" }}>
          <h1 style={{ margin: 0, fontSize: "clamp(28px, 3vw, 40px)", fontWeight: 700, letterSpacing: "-0.02em" }}>
            Recently viewed
          </h1>
          <p style={{ margin: "6px 0 0", fontSize: 14, color: "#6b7280" }}>
            {loading ? "Loading recently viewed items…" : `${items.length} item${items.length === 1 ? "" : "s"}`}
          </p>
        </header>

        {!loading && items.length === 0 ? (
          <div style={{ padding: "60px 20px", textAlign: "center", background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12 }}>
            <p style={{ margin: 0, color: "#52525b" }}>You haven&apos;t viewed any products yet.</p>
            <Link
              href="/products"
              style={{
                display: "inline-flex",
                marginTop: 16,
                padding: "10px 22px",
                borderRadius: 999,
                background: "#171717",
                color: "#fff",
                textDecoration: "none",
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              Browse products →
            </Link>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
              gap: "28px 18px",
            }}
          >
            {items.map((item) => {
              const liked = isWishlisted(item.product_slug);
              const priceNum = Number(item.price);
              const mrpNum = Number(item.mrp || item.price);
              const discount = item.discount_percentage > 0
                ? item.discount_percentage
                : mrpNum > priceNum
                  ? Math.round(((mrpNum - priceNum) / mrpNum) * 100)
                  : 0;
              const href = `/products/${encodeURIComponent(item.product_slug)}`;

              return (
                <article key={item.product_slug} className={styles.card}>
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
                      <svg viewBox="0 0 24 24" width="16" height="16" fill={liked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                        <path d="M12 20.5 4.8 13.6a4.7 4.7 0 0 1 6.7-6.6L12 7.5l.5-.5a4.7 4.7 0 0 1 6.7 6.6L12 20.5z" />
                      </svg>
                    </button>
                    <Link href={href} style={{ display: "block", width: "100%", height: "100%" }}>
                      {item.image_url ? (
                        <Image src={item.image_url} alt={item.product_name} fill sizes="(max-width: 760px) 50vw, 25vw" unoptimized />
                      ) : null}
                    </Link>
                  </div>
                  <Link href={href} className={styles.info}>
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
        )}
      </div>
    </main>
  );
}

export default function RecentlyViewedPage() {
  return (
    <StoreProvider>
      <Header />
      <RecentlyViewedPageInner />
    </StoreProvider>
  );
}
