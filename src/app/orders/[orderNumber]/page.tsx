"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Header } from "@/components/Header";
import { Spinner } from "@/components/Spinner";
import { OrderDetailView, type OrderRecord } from "@/components/OrderDetailView";
import { StoreProvider } from "@/components/Store";
import styles from "./orderDetail.module.css";

function OrderDetailInner() {
  const params = useParams<{ orderNumber: string }>();
  const orderNumber = params?.orderNumber ?? "";

  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!orderNumber) return;
    let active = true;
    const authToken = (() => {
      try {
        return localStorage.getItem("access");
      } catch {
        return null;
      }
    })();

    void fetch(`/api/orders/${encodeURIComponent(orderNumber)}`, {
      cache: "no-store",
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    })
      .then(async (res) => {
        const data: unknown = await res.json();
        if (!res.ok) {
          const msg = typeof data === "object" && data !== null && "detail" in data
            ? String((data as Record<string, unknown>).detail ?? "Order not found.")
            : "Order not found.";
          throw new Error(msg);
        }
        return data as OrderRecord;
      })
      .then((data) => {
        if (active) setOrder(data);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Unable to load order.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [orderNumber]);

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <Breadcrumb
          className={styles.breadcrumb}
          items={[
            { label: "Home", href: "/" },
            { label: "My Orders", href: "/orders" },
            { label: orderNumber || "Order Details" },
          ]}
        />

        {loading ? (
          <div className={styles.stateBox}><Spinner /></div>
        ) : error || !order ? (
          <div className={styles.stateBox}>
            <p role="alert">{error || "Order not found."}</p>
            <Link href="/orders" className={styles.backLink}>← Back to My Orders</Link>
          </div>
        ) : (
          <OrderDetailView key={order.order_number} order={order} />
        )}
      </div>
    </main>
  );
}

export default function OrderDetailPage() {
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
        <OrderDetailInner />
      </Suspense>
    </StoreProvider>
  );
}
