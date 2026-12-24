"use client";

import Image from "next/image";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Header } from "@/components/Header";
import { Spinner } from "@/components/Spinner";
import type { OrderItem, OrderRecord } from "@/components/OrderDetailView";
import { StoreProvider } from "@/components/Store";
import { ensureValidAccessToken } from "@/lib/clientSession";
import styles from "./returnExchange.module.css";

type ReturnRequestRecord = {
  id: number;
  request_number: string;
  order_number: string;
  product_name: string;
  product_slug: string;
  image_url: string;
  current_size: string;
  request_type: "return" | "exchange";
  request_type_label: string;
  reason: string;
  reason_label: string;
  exchange_size: string;
  refund_mode: string;
  refund_mode_label: string;
  upi_id: string;
  comments: string;
  request_status: string;
  status_label: string;
  server_created_on: string;
};

const REASONS = [
  { value: "size_issue", label: "Size / Fit Issue" },
  { value: "damaged", label: "Damaged or Defective" },
  { value: "wrong_item", label: "Received Wrong Item" },
  { value: "color_mismatch", label: "Color Mismatch" },
  { value: "quality_issue", label: "Quality Not as Expected" },
  { value: "changed_mind", label: "Changed Mind" },
  { value: "other", label: "Other" },
] as const;

const REFUND_MODES = [
  { value: "original", label: "Original Payment Method" },
  { value: "upi", label: "UPI Refund" },
  { value: "wallet", label: "Store Wallet Credit" },
] as const;

const SIZES = ["S", "M", "L", "XL", "2XL", "3XL"] as const;

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function ReturnExchangeInner() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [requests, setRequests] = useState<ReturnRequestRecord[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const [loading, setLoading] = useState(true);

  const [lookupInput, setLookupInput] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");

  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [selectedItem, setSelectedItem] = useState<OrderItem | null>(null);
  const [requestType, setRequestType] = useState<"return" | "exchange">("return");
  const [reason, setReason] = useState("size_issue");
  const [exchangeSize, setExchangeSize] = useState("L");
  const [refundMode, setRefundMode] = useState("original");
  const [upiId, setUpiId] = useState("");
  const [comments, setComments] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submittedRequest, setSubmittedRequest] = useState<ReturnRequestRecord | null>(null);

  const loadData = useCallback(async () => {
    try {
      const token = await ensureValidAccessToken();
      setSignedIn(Boolean(token));
      if (!token) {
        setOrders([]);
        setRequests([]);
        return;
      }
      const headers = { Authorization: `Bearer ${token}` };
      const [ordersRes, reqRes] = await Promise.all([
        fetch("/api/orders", { cache: "no-store", headers }),
        fetch("/api/return-requests", { cache: "no-store", headers }),
      ]);

      if (ordersRes.ok) {
        const orderData: unknown = await ordersRes.json();
        const list = Array.isArray(orderData)
          ? (orderData as OrderRecord[])
          : typeof orderData === "object" && orderData !== null && "results" in orderData && Array.isArray((orderData as { results: unknown }).results)
            ? (orderData as { results: OrderRecord[] }).results
            : [];
        const eligible = list.filter(
          (o) => o.order_status !== "cancelled" && o.order_status !== "refund_completed",
        );
        setOrders(eligible);
        if (eligible.length > 0) {
          setSelectedOrder((prev) => prev ?? eligible[0]);
          setSelectedItem((prev) => prev ?? eligible[0].items[0] ?? null);
        }
      }

      if (reqRes.ok) {
        const reqData: unknown = await reqRes.json();
        if (Array.isArray(reqData)) {
          setRequests(reqData as ReturnRequestRecord[]);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleLookupOrder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = lookupInput.trim().toUpperCase();
    if (!clean) {
      setLookupError("Please enter an Order ID (e.g. FD-140181).");
      return;
    }
    setLookupLoading(true);
    setLookupError("");
    setSubmittedRequest(null);
    try {
      const token = await ensureValidAccessToken();
      const res = await fetch(`/api/orders/${encodeURIComponent(clean)}`, {
        cache: "no-store",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      const data: unknown = await res.json();
      if (!res.ok) {
        const msg = typeof data === "object" && data !== null && "detail" in data
          ? String((data as Record<string, unknown>).detail ?? "Order not found.")
          : `No order found for ${clean}.`;
        setLookupError(msg);
        return;
      }
      const found = data as OrderRecord;
      if (found.order_status === "cancelled" || found.order_status === "refund_completed") {
        setLookupError("Cancelled orders are not eligible for return or exchange.");
        return;
      }
      setSelectedOrder(found);
      setSelectedItem(found.items[0] ?? null);
      setOrders((prev) =>
        prev.some((o) => o.order_number === found.order_number) ? prev : [found, ...prev],
      );
      if (!token) {
        const reqRes = await fetch(`/api/return-requests?order_number=${encodeURIComponent(clean)}`, {
          cache: "no-store",
        });
        if (reqRes.ok) {
          const reqData: unknown = await reqRes.json();
          if (Array.isArray(reqData)) setRequests(reqData as ReturnRequestRecord[]);
        }
      }
    } catch {
      setLookupError("Unable to look up order right now.");
    } finally {
      setLookupLoading(false);
    }
  };

  const handleSelectOrder = (order: OrderRecord) => {
    setSelectedOrder(order);
    setSelectedItem(order.items[0] ?? null);
    setLookupError("");
    setSubmitError("");
    setSubmittedRequest(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedOrder) {
      setSubmitError("Please select an order first.");
      return;
    }
    if (requestType === "return" && refundMode === "upi" && !upiId.trim()) {
      setSubmitError("Please enter your UPI ID for the refund.");
      return;
    }

    setSubmitting(true);
    setSubmitError("");
    setSubmittedRequest(null);
    try {
      const token = await ensureValidAccessToken();
      const res = await fetch("/api/return-requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          order_number: selectedOrder.order_number,
          order_item_id: selectedItem?.id,
          request_type: requestType,
          reason,
          exchange_size: requestType === "exchange" ? exchangeSize : "",
          refund_mode: requestType === "return" ? refundMode : "original",
          upi_id: requestType === "return" && refundMode === "upi" ? upiId.trim() : "",
          comments: comments.trim(),
        }),
      });
      const data: unknown = await res.json();
      if (!res.ok) {
        const msg = typeof data === "object" && data !== null && "detail" in data
          ? String((data as Record<string, unknown>).detail ?? "Unable to submit request.")
          : "Unable to submit request.";
        setSubmitError(msg);
        return;
      }
      const created = data as ReturnRequestRecord;
      setSubmittedRequest(created);
      setRequests((prev) => [created, ...prev]);
      setComments("");
      setUpiId("");
    } catch {
      setSubmitError("Unable to submit request right now.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <Breadcrumb
          className={styles.breadcrumb}
          items={[
            { label: "Home", href: "/" },
            { label: "Return / Exchange Request" },
          ]}
        />

        <div className={styles.hero}>
          <div>
            <h1>Return / Exchange Request</h1>
            <p>7-days easy return &amp; exchange on eligible apparel orders.</p>
          </div>
        </div>

        {submittedRequest && (
          <div className={styles.successBanner} role="status">
            <strong>
              {submittedRequest.request_type_label} Request Submitted · {submittedRequest.request_number}
            </strong>
            <p>
              Order #{submittedRequest.order_number} ({submittedRequest.product_name}) — our team will review your request and schedule pickup shortly.
            </p>
          </div>
        )}

        <section className={styles.card}>
          <div className={styles.stepHeader}>
            <span className={styles.stepNum}>1</span>
            <h2>Select or find your order</h2>
          </div>

          <form className={styles.lookupForm} onSubmit={(e) => void handleLookupOrder(e)}>
            <input
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value.toUpperCase())}
              placeholder="Enter Order ID (e.g. FD-140181)"
              aria-label="Order ID"
              autoCapitalize="characters"
            />
            <button type="submit" disabled={lookupLoading}>
              {lookupLoading ? "Finding…" : "Find Order"}
            </button>
          </form>
          {lookupError && <p className={styles.error} role="alert">{lookupError}</p>}

          {loading ? (
            <Spinner compact />
          ) : orders.length > 0 ? (
            <div className={styles.orderGrid}>
              {orders.map((order) => {
                const active = selectedOrder?.order_number === order.order_number;
                return (
                  <button
                    key={order.order_number}
                    type="button"
                    className={`${styles.orderCard} ${active ? styles.orderCardActive : ""}`}
                    onClick={() => handleSelectOrder(order)}
                  >
                    <div className={styles.orderCardTop}>
                      <strong>{order.order_number}</strong>
                      <span>{order.status_label}</span>
                    </div>
                    <small>
                      {order.items.length} item{order.items.length === 1 ? "" : "s"} · {formatDate(order.server_created_on)}
                    </small>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className={styles.emptyNote}>
              {signedIn ? (
                "No eligible orders found yet. Enter an Order ID above."
              ) : (
                <>
                  Enter an Order ID above or{" "}
                  <Link href="/login?next=/return-exchange" className={styles.signInLink}>
                    sign in
                  </Link>{" "}
                  to pick from your orders.
                </>
              )}
            </p>
          )}
        </section>

        {selectedOrder && (
          <form className={styles.card} onSubmit={(e) => void handleSubmit(e)}>
            <div className={styles.stepHeader}>
              <span className={styles.stepNum}>2</span>
              <h2>Choose item &amp; request type</h2>
            </div>

            <div className={styles.itemList}>
              {selectedOrder.items.map((item) => {
                const active = selectedItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`${styles.itemCard} ${active ? styles.itemCardActive : ""}`}
                    onClick={() => setSelectedItem(item)}
                  >
                    <div className={styles.thumb}>
                      {item.image_url ? (
                        <Image src={item.image_url} alt={item.product_name} fill sizes="62px" unoptimized />
                      ) : null}
                    </div>
                    <div className={styles.itemInfo}>
                      <strong>{item.product_name}</strong>
                      <span>
                        {[item.size ? `Size ${item.size}` : "", item.color, `Qty ${item.qty}`]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </div>
                    <span className={styles.radioCircle} aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            <div className={styles.typeToggle} role="radiogroup" aria-label="Request type">
              <button
                type="button"
                role="radio"
                aria-checked={requestType === "return"}
                className={`${styles.typeBtn} ${requestType === "return" ? styles.typeBtnActive : ""}`}
                onClick={() => setRequestType("return")}
              >
                <strong>Return for Refund</strong>
                <small>Send item back and receive a refund</small>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={requestType === "exchange"}
                className={`${styles.typeBtn} ${requestType === "exchange" ? styles.typeBtnActive : ""}`}
                onClick={() => setRequestType("exchange")}
              >
                <strong>Exchange Size</strong>
                <small>Swap for a different size free of charge</small>
              </button>
            </div>

            <div className={styles.stepHeader}>
              <span className={styles.stepNum}>3</span>
              <h2>Request details</h2>
            </div>

            <div className={styles.fieldGrid}>
              <label className={styles.field}>
                <span>Reason *</span>
                <select value={reason} onChange={(e) => setReason(e.target.value)}>
                  {REASONS.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </label>

              {requestType === "return" ? (
                <label className={styles.field}>
                  <span>Refund Mode *</span>
                  <select value={refundMode} onChange={(e) => setRefundMode(e.target.value)}>
                    {REFUND_MODES.map((m) => (
                      <option key={m.value} value={m.value}>{m.label}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <div className={styles.field}>
                  <span>Select New Size *</span>
                  <div className={styles.sizePills}>
                    {SIZES.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        className={`${styles.sizePill} ${exchangeSize === sz ? styles.sizePillActive : ""}`}
                        onClick={() => setExchangeSize(sz)}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {requestType === "return" && refundMode === "upi" && (
              <label className={styles.field}>
                <span>UPI ID *</span>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourname@upi"
                />
              </label>
            )}

            <label className={styles.field}>
              <span>Additional notes (optional)</span>
              <textarea
                rows={3}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Share any details about the issue or pickup preference..."
              />
            </label>

            {submitError && <p className={styles.error} role="alert">{submitError}</p>}

            <button type="submit" className={styles.submitBtn} disabled={submitting}>
              {submitting
                ? "Submitting Request…"
                : `Submit ${requestType === "return" ? "Return" : "Exchange"} Request`}
            </button>
          </form>
        )}

        <section className={styles.card}>
          <div className={styles.stepHeader}>
            <h2>Your Return / Exchange Requests ({requests.length})</h2>
          </div>

          {requests.length === 0 ? (
            <p className={styles.emptyNote}>No return or exchange requests submitted yet.</p>
          ) : (
            <div className={styles.historyList}>
              {requests.map((req) => (
                <article key={req.request_number} className={styles.historyCard}>
                  <div className={styles.historyLeft}>
                    <div className={styles.historyThumb}>
                      {req.image_url ? (
                        <Image src={req.image_url} alt={req.product_name} fill sizes="48px" unoptimized />
                      ) : null}
                    </div>
                    <div className={styles.historyMeta}>
                      <strong>
                        {req.request_number} · {req.request_type_label}
                        {req.exchange_size ? ` → Size ${req.exchange_size}` : ""}
                      </strong>
                      <p>
                        {req.product_name} · Order #{req.order_number} · {req.reason_label}
                      </p>
                      <p>{formatDate(req.server_created_on)}</p>
                    </div>
                  </div>
                  <span
                    className={`${styles.statusBadge} ${
                      req.request_status === "completed"
                        ? styles.statusDone
                        : req.request_status === "rejected"
                          ? styles.statusRejected
                          : ""
                    }`}
                  >
                    {req.status_label}
                  </span>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

export default function ReturnExchangePage() {
  return (
    <StoreProvider>
      <Header />
      <Suspense
        fallback={(
          <main className={styles.page}>
            <div className={styles.container}>
              <div className={styles.card}><Spinner /></div>
            </div>
          </main>
        )}
      >
        <ReturnExchangeInner />
      </Suspense>
    </StoreProvider>
  );
}
