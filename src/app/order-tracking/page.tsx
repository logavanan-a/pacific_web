"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Header } from "@/components/Header";
import { Spinner } from "@/components/Spinner";
import { OrderDetailView, type OrderRecord } from "@/components/OrderDetailView";
import { StoreProvider } from "@/components/Store";
import { ensureValidAccessToken } from "@/lib/clientSession";
import styles from "./orderTracking.module.css";

function OrderTrackingInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryOrder = (searchParams.get("order") ?? "").trim().toUpperCase();

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [lookupInput, setLookupInput] = useState(queryOrder);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");
  const [signedIn, setSignedIn] = useState(false);

  const fetchOrderByNumber = useCallback(async (orderNumber: string, token: string | null) => {
    const clean = orderNumber.trim().toUpperCase();
    if (!clean) return;
    setSearching(true);
    setError("");
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(clean)}`, {
        cache: "no-store",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const data: unknown = await res.json();
      if (!res.ok) {
        const msg = typeof data === "object" && data !== null && "detail" in data
          ? String((data as Record<string, unknown>).detail ?? "Order not found.")
          : `No order found for ${clean}.`;
        setSelectedOrder(null);
        setError(msg);
        return;
      }
      const record = data as OrderRecord;
      setSelectedOrder(record);
      setLookupInput(record.order_number);
      setError("");
    } catch {
      setSelectedOrder(null);
      setError("Unable to look up your order right now.");
    } finally {
      setSearching(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const token = await ensureValidAccessToken();
        if (!active) return;
        setSignedIn(Boolean(token));

        let loadedOrders: OrderRecord[] = [];
        if (token) {
          const listRes = await fetch("/api/orders", {
            cache: "no-store",
            headers: { Authorization: `Bearer ${token}` },
          });
          if (listRes.ok) {
            const listData: unknown = await listRes.json();
            if (Array.isArray(listData)) {
              loadedOrders = listData as OrderRecord[];
            } else if (
              typeof listData === "object" &&
              listData !== null &&
              "results" in listData &&
              Array.isArray((listData as { results: unknown }).results)
            ) {
              loadedOrders = (listData as { results: OrderRecord[] }).results;
            }
          }
        }

        if (!active) return;
        setOrders(loadedOrders);

        if (queryOrder) {
          const match = loadedOrders.find(
            (o) => o.order_number.toUpperCase() === queryOrder,
          );
          if (match) {
            setSelectedOrder(match);
            setLookupInput(match.order_number);
            setError("");
          } else {
            await fetchOrderByNumber(queryOrder, token);
          }
        } else if (loadedOrders.length > 0) {
          setSelectedOrder(loadedOrders[0]);
          setLookupInput(loadedOrders[0].order_number);
          setError("");
        } else {
          setSelectedOrder(null);
        }
      } catch {
        if (active) setError("Unable to load order tracking right now.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [queryOrder, fetchOrderByNumber]);

  const handleTrackSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = lookupInput.trim().toUpperCase();
    if (!clean) {
      setError("Please enter your Order ID (e.g. FD-140181).");
      return;
    }
    const token = await ensureValidAccessToken();
    router.replace(`/order-tracking?order=${encodeURIComponent(clean)}`, { scroll: false });
    const match = orders.find((o) => o.order_number.toUpperCase() === clean);
    if (match) {
      setSelectedOrder(match);
      setError("");
      return;
    }
    await fetchOrderByNumber(clean, token);
  };

  const handleSelectOrder = (order: OrderRecord) => {
    setSelectedOrder(order);
    setLookupInput(order.order_number);
    setError("");
    router.replace(`/order-tracking?order=${encodeURIComponent(order.order_number)}`, {
      scroll: false,
    });
  };

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <Breadcrumb
          className={styles.breadcrumb}
          items={[
            { label: "Home", href: "/" },
            { label: "My Orders", href: "/orders" },
            { label: selectedOrder?.order_number || "Order Tracking" },
          ]}
        />

        <section className={styles.trackerBar} aria-label="Track your order">
          <div className={styles.trackerTop}>
            <div>
              <h1 className={styles.trackerTitle}>Order Tracking</h1>
              <p className={styles.trackerSub}>
                Live status, delivery details, and price summary for your order.
              </p>
            </div>
            <form className={styles.searchForm} onSubmit={(e) => void handleTrackSubmit(e)}>
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value.toUpperCase())}
                placeholder="Enter Order ID (e.g. FD-140181)"
                aria-label="Order ID"
                autoCapitalize="characters"
              />
              <button type="submit" disabled={searching}>
                {searching ? "Tracking…" : "Track Order"}
              </button>
            </form>
          </div>

          {orders.length > 1 && (
            <div className={styles.recentPills} aria-label="Your recent orders">
              <span className={styles.recentLabel}>Your orders</span>
              {orders.slice(0, 6).map((order) => {
                const active = selectedOrder?.order_number === order.order_number;
                return (
                  <button
                    key={order.order_number}
                    type="button"
                    className={`${styles.orderPill} ${active ? styles.orderPillActive : ""}`}
                    onClick={() => handleSelectOrder(order)}
                  >
                    <span>{order.order_number}</span>
                    <small>{order.status_label}</small>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {loading || searching ? (
          <div className={styles.stateBox}><Spinner /></div>
        ) : error ? (
          <div className={styles.stateBox}>
            <p role="alert">{error}</p>
            <div className={styles.stateActions}>
              <Link href="/orders" className={styles.primaryLink}>View My Orders</Link>
              <Link href="/products" className={styles.secondaryLink}>Continue Shopping</Link>
            </div>
          </div>
        ) : selectedOrder ? (
          <OrderDetailView key={selectedOrder.order_number} order={selectedOrder} />
        ) : (
          <div className={styles.stateBox}>
            <p>
              {signedIn
                ? "You haven't placed any orders yet. Enter an Order ID above to track an order."
                : "Enter your Order ID above, or sign in to automatically view your latest order."}
            </p>
            <div className={styles.stateActions}>
              {!signedIn && (
                <Link href="/login?next=/order-tracking" className={styles.primaryLink}>
                  Sign In to Track Orders
                </Link>
              )}
              <Link href="/products" className={styles.secondaryLink}>
                Shop Collection
              </Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function OrderTrackingPage() {
  return (
    <StoreProvider>
      <Header />
      <Suspense
        fallback={(
          <main className={styles.page}>
            <div className={styles.container}>
              <div className={styles.stateBox}><Spinner /></div>
            </div>
          </main>
        )}
      >
        <OrderTrackingInner />
      </Suspense>
    </StoreProvider>
  );
}
