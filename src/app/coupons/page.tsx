"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Header } from "@/components/Header";
import { Spinner } from "@/components/Spinner";
import { StoreProvider } from "@/components/Store";
import profileStyles from "@/app/profile/profile.module.css";
import styles from "./coupons.module.css";

type CouponItem = {
  code: string;
  description: string;
  discount_type: "percent" | "flat";
  discount_value: string | number;
  min_order_amount: string | number;
  max_discount_amount: string | number | null;
};

function formatInr(amount: string | number): string {
  const num = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(num)) return String(amount);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

export default function CouponsPage() {
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState("");

  useEffect(() => {
    let active = true;
    void fetch("/api/coupons", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: unknown) => {
        if (active && Array.isArray(data)) {
          setCoupons(data as CouponItem[]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCopy = (code: string) => {
    void navigator.clipboard?.writeText(code).then(() => {
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(""), 1800);
    });
  };

  return (
    <StoreProvider>
      <Header />
      <main className={profileStyles.page}>
        <div className={`${profileStyles.content} ${profileStyles.wide}`}>
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Profile", href: "/profile" },
              { label: "Coupon Details" },
            ]}
          />
          <div className={profileStyles.pageHeading}>
            <div>
              <p className={profileStyles.eyebrow}>OFFERS &amp; SAVINGS</p>
              <h1>Coupon Details</h1>
              <p className={profileStyles.intro}>
                Available promo codes you can apply directly inside Express Checkout.
              </p>
            </div>
            <Link className={profileStyles.backLink} href="/products">
              Shop now <span aria-hidden="true">→</span>
            </Link>
          </div>

          {loading ? (
            <Spinner />
          ) : coupons.length === 0 ? (
            <p className={styles.empty}>No active coupons are available right now.</p>
          ) : (
            <div className={styles.grid}>
              {coupons.map((coupon) => {
                const isPercent = coupon.discount_type === "percent";
                const valueLabel = isPercent
                  ? `${Number(coupon.discount_value)}% OFF`
                  : `${formatInr(coupon.discount_value)} OFF`;
                return (
                  <article key={coupon.code} className={styles.card}>
                    <div className={styles.cardTop}>
                      <span className={styles.codeBadge}>{coupon.code}</span>
                      <button
                        type="button"
                        className={styles.copyBtn}
                        onClick={() => handleCopy(coupon.code)}
                      >
                        {copiedCode === coupon.code ? "Copied!" : "Copy code"}
                      </button>
                    </div>
                    <p className={styles.valueText}>{valueLabel}</p>
                    <p className={styles.desc}>{coupon.description}</p>
                    <div className={styles.meta}>
                      <span>Min order: {formatInr(coupon.min_order_amount)}</span>
                      {coupon.max_discount_amount !== null && (
                        <span>Max discount: {formatInr(coupon.max_discount_amount)}</span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <div className={styles.noteCard}>
            Apply any code above during checkout inside <strong>Order summary → Apply coupon</strong>.
            Looking for your store credit balance? Visit your <Link href="/wallet">Store Wallet</Link>.
          </div>
        </div>
      </main>
    </StoreProvider>
  );
}
