"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Header } from "@/components/Header";
import { Spinner } from "@/components/Spinner";
import { StoreProvider } from "@/components/Store";
import styles from "./orders.module.css";

type OrderItem = {
  id: number | string;
  product_slug: string;
  product_name: string;
  sku: string;
  size: string;
  color: string;
  image_url: string;
  price: string | number;
  mrp: string | number;
  qty: number;
};

type OrderRecord = {
  id: number;
  order_number: string;
  full_name: string;
  mobile: string;
  email: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  payment_method: string;
  payment_label: string;
  order_status: string;
  status_label: string;
  status_note: string;
  refund_id: string;
  subtotal: string | number;
  cod_fee: string | number;
  grand_total: string | number;
  server_created_on: string;
  server_modified_on: string;
  items: OrderItem[];
};

const STATUS_FILTERS = [
  { key: "all", label: "All" },
  { key: "confirmed", label: "Confirmed" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled / Refund" },
] as const;

function formatInr(amount: string | number): string {
  const numeric = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(numeric)) return String(amount);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(numeric).replace(/\.00$/, "");
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function isCancelledLike(status: string): boolean {
  return status === "cancelled" || status === "refund_completed";
}

function OrdersPageInner() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [activeStatus, setActiveStatus] = useState<(typeof STATUS_FILTERS)[number]["key"]>("all");

  const [retryCount, setRetryCount] = useState(0);

  const loadOrders = useCallback(() => {
    setLoading(true);
    setError("");
    setRetryCount((count) => count + 1);
  }, []);

  useEffect(() => {
    let active = true;
    const authToken = (() => {
      try {
        return localStorage.getItem("access");
      } catch {
        return null;
      }
    })();

    void fetch("/api/orders", {
      cache: "no-store",
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    })
      .then(async (response) => {
        const data: unknown = await response.json();
        if (!response.ok) {
          const message = typeof data === "object" && data !== null && "detail" in data
            ? String((data as Record<string, unknown>).detail ?? "Unable to load orders.")
            : "Unable to load orders.";
          throw new Error(message);
        }
        return Array.isArray(data) ? (data as OrderRecord[]) : [];
      })
      .then((items) => {
        if (active) setOrders(items);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Unable to load orders.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [retryCount]);

  const filteredOrders = useMemo(() => {
    const term = query.trim().toLowerCase();
    return orders.filter((order) => {
      if (activeStatus === "cancelled" && !isCancelledLike(order.order_status)) return false;
      if (activeStatus !== "all" && activeStatus !== "cancelled" && order.order_status !== activeStatus) {
        return false;
      }
      if (!term) return true;
      return (
        order.order_number.toLowerCase().includes(term)
        || order.full_name.toLowerCase().includes(term)
        || order.items.some(
          (item) =>
            item.product_name.toLowerCase().includes(term)
            || item.sku.toLowerCase().includes(term),
        )
      );
    });
  }, [orders, query, activeStatus]);

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <Breadcrumb
          className={styles.breadcrumb}
          items={[
            { label: "Home", href: "/" },
            { label: "orders" },
          ]}
        />

        <header className={styles.header}>
          <div>
            <p className={styles.eyebrow}>YOUR ACCOUNT</p>
            <h1 id="orders-title">Order history</h1>
          </div>
          {!loading && orders.length > 0 && (
            <label className={styles.searchBox}>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
                <circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.7" />
                <path d="m16 16 4.5 4.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search your orders here"
                aria-label="Search orders"
              />
            </label>
          )}
        </header>

        {!loading && orders.length > 0 && (
          <div className={styles.filters} role="group" aria-label="Filter orders by status">
            {STATUS_FILTERS.map((filter) => (
              <button
                key={filter.key}
                type="button"
                aria-pressed={activeStatus === filter.key}
                className={activeStatus === filter.key ? styles.activeFilter : ""}
                onClick={() => setActiveStatus(filter.key)}
              >
                {filter.label}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <Spinner />
        ) : error ? (
          <div className={styles.emptyFiltered}>
            <p role="alert">{error}</p>
            <button type="button" className={styles.shopLink} onClick={() => void loadOrders()}>
              Try again
            </button>
          </div>
        ) : orders.length === 0 ? (
          <section className={styles.emptyState} aria-labelledby="orders-title">
            <span className={styles.icon} aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M5 4h14v16H5z" />
                <path d="M8 8h8M8 12h8M8 16h5" />
              </svg>
            </span>
            <h2>No orders yet</h2>
            <p className={styles.message}>
              Orders you place using Buy Now or Checkout will appear here with live status from the store database.
            </p>
            <Link className={styles.shopLink} href="/products?category=Shirts">
              Browse shirts <span aria-hidden="true">→</span>
            </Link>
          </section>
        ) : filteredOrders.length === 0 ? (
          <div className={styles.emptyFiltered}>
            <p>No orders match your search or filter.</p>
          </div>
        ) : (
          <ul className={styles.orderList}>
            {filteredOrders.map((order) => {
              const cancelledLike = isCancelledLike(order.order_status);
              const isDelivered = order.order_status === "delivered";
              const isRefund = order.order_status === "refund_completed";
              const orderedDate = formatDate(order.server_created_on);
              const modifiedDate = formatDate(order.server_modified_on);

              return order.items.map((item) => {
                const lineTotal = Number(item.price) * item.qty;
                const detailHref = `/orders/${encodeURIComponent(order.order_number)}`;
                const href = item.product_slug
                  ? `/products/${encodeURIComponent(item.product_slug)}`
                  : undefined;

                return (
                  <li key={`${order.order_number}-${item.id}`} className={styles.orderCard}>
                    <div className={styles.cardMain}>
                      <div className={styles.productCol}>
                        <Link href={detailHref} className={styles.thumb}>
                          {item.image_url ? (
                            <Image src={item.image_url} alt={item.product_name} fill sizes="76px" unoptimized />
                          ) : (
                            <span aria-hidden="true" />
                          )}
                        </Link>

                        <div className={styles.productInfo}>
                          <Link href={detailHref} className={styles.productName}>{item.product_name}</Link>
                          <p className={styles.productMeta}>
                            {[
                              item.color ? `Color: ${item.color}` : "",
                              item.size ? `Size: ${item.size}` : "",
                              `Qty: ${item.qty}`,
                            ].filter(Boolean).join(" · ")}
                          </p>
                          <p className={styles.orderSubMeta}>
                            Order #{order.order_number} · {order.payment_label}
                          </p>
                        </div>
                      </div>

                      <div className={styles.priceCol}>
                        <strong>{formatInr(lineTotal)}</strong>
                        {order.items.length === 1 && Number(order.cod_fee) > 0 && (
                          <small>+ {formatInr(order.cod_fee)} COD fee</small>
                        )}
                      </div>

                      <div className={styles.statusCol}>
                        <p className={styles.statusLine}>
                          <span
                            className={`${styles.statusDot} ${cancelledLike ? styles.dotCancelled : styles.dotSuccess}`}
                            aria-hidden="true"
                          />
                          <strong>
                            {isDelivered
                              ? `Delivered on ${modifiedDate || orderedDate}`
                              : isRefund
                                ? "Refund completed"
                                : order.order_status === "cancelled"
                                  ? `Cancelled on ${modifiedDate || orderedDate}`
                                  : `${order.status_label} on ${orderedDate}`}
                          </strong>
                        </p>
                        <p className={styles.statusNote}>
                          {order.status_note || `Delivering to ${order.city} — ${order.pincode}`}
                        </p>
                        <div className={styles.cardActions}>
                          <Link href={detailHref} className={styles.reviewLink}>
                            View Details →
                          </Link>
                          {!cancelledLike && !isDelivered && (
                            <Link
                              href={`${detailHref}/cancel`}
                              className={styles.cancelLink}
                            >
                              Cancel Order
                            </Link>
                          )}
                          {href && (
                            <Link href={href} className={styles.reviewLink}>
                              {isDelivered
                                ? "★ Rate & Review Product"
                                : cancelledLike
                                  ? "Buy Again"
                                  : "View Product"}
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>

                    {isRefund && (
                      <div className={styles.refundBox}>
                        <strong>Refund Completed</strong>
                        {order.refund_id ? <span> (Refund ID: {order.refund_id})</span> : null}
                        <p>{order.status_note}</p>
                      </div>
                    )}
                    {order.order_status === "cancelled" && (
                      <div className={styles.refundBox}>
                        <strong style={{ color: "#dc2626" }}>Order Cancelled</strong>
                        <span> (Order ID: {order.order_number})</span>
                        <p>{order.status_note}</p>
                      </div>
                    )}
                  </li>
                );
              });
            })}
          </ul>
        )}
      </div>
    </main>
  );
}

export default function OrdersPage() {
  return (
    <StoreProvider>
      <Header />
      <OrdersPageInner />
    </StoreProvider>
  );
}
