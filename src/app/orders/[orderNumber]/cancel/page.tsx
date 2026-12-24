"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Header } from "@/components/Header";
import { Spinner } from "@/components/Spinner";
import { StoreProvider } from "@/components/Store";
import styles from "./cancel.module.css";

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
  payment_method: string;
  payment_label: string;
  order_status: string;
  grand_total: string | number;
  items: OrderItem[];
};

const CANCEL_REASONS = [
  "I want to change the size/color/type",
  "I want to change my phone number",
  "I want to change the delivery address",
  "Expected delivery time is very long",
  "I found a better price elsewhere",
  "Ordered by mistake",
  "Other",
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

function CancelOrderInner() {
  const params = useParams<{ orderNumber: string }>();
  const router = useRouter();
  const orderNumber = params?.orderNumber ?? "";

  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeStep, setActiveStep] = useState<1 | 2>(1);
  const [reason, setReason] = useState<string>(CANCEL_REASONS[0]);
  const [comments, setComments] = useState("");
  const [stepError, setStepError] = useState("");
  const [refundMode, setRefundMode] = useState<"original" | "no_refund">("original");
  const [submitting, setSubmitting] = useState(false);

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
        if (!active) return;
        setOrder(data);
        setRefundMode(data.payment_method === "cod" ? "no_refund" : "original");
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

  const handleContinue = () => {
    if (!reason.trim()) {
      setStepError("Please select a reason for cancellation.");
      return;
    }
    if (!comments.trim()) {
      setStepError("Please add comments before continuing.");
      return;
    }
    setStepError("");
    setActiveStep(2);
  };

  const handleRequestCancellation = async () => {
    if (!order) return;
    setSubmitting(true);
    setStepError("");
    const authToken = (() => {
      try {
        return localStorage.getItem("access");
      } catch {
        return null;
      }
    })();

    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.order_number)}/cancel`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          reason,
          comments: comments.trim(),
          refund_mode: refundMode,
        }),
      });
      const data: unknown = await res.json();
      if (!res.ok) {
        const msg = typeof data === "object" && data !== null && "detail" in data
          ? String((data as Record<string, unknown>).detail ?? "Unable to cancel order.")
          : "Unable to cancel order.";
        throw new Error(msg);
      }
      router.push(`/orders/${encodeURIComponent(order.order_number)}`);
    } catch (err) {
      setStepError(err instanceof Error ? err.message : "Unable to cancel order.");
    } finally {
      setSubmitting(false);
    }
  };

  const firstItem = order?.items[0];
  const canCancel = order && order.order_status !== "delivered" && order.order_status !== "cancelled" && order.order_status !== "refund_completed";

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <Breadcrumb
          className={styles.breadcrumb}
          items={[
            { label: "Home", href: "/" },
            { label: "My Orders", href: "/orders" },
            { label: orderNumber, href: `/orders/${encodeURIComponent(orderNumber)}` },
            { label: "Cancel" },
          ]}
        />

        {loading ? (
          <div className={styles.stateBox}><Spinner /></div>
        ) : error || !order ? (
          <div className={styles.stateBox}>
            <p role="alert">{error || "Order not found."}</p>
            <Link href="/orders" className={styles.backLink}>← Back to My Orders</Link>
          </div>
        ) : !canCancel ? (
          <div className={styles.stateBox}>
            <p>This order cannot be cancelled because its status is <strong>{order.order_status.replace(/_/g, " ")}</strong>.</p>
            <Link href={`/orders/${encodeURIComponent(order.order_number)}`} className={styles.backLink}>
              ← Back to Order Details
            </Link>
          </div>
        ) : (
          <div className={styles.layout}>
            <div className={styles.stepsCol}>
              {/* Step 1: Easy Cancellation */}
              <section className={styles.stepCard}>
                {activeStep === 1 ? (
                  <>
                    <div className={styles.stepHeaderActive}>
                      <span className={styles.stepNumActive}>1</span>
                      <span>EASY CANCELLATION</span>
                    </div>
                    <div className={styles.stepBody}>
                      <div className={styles.formRow}>
                        <label htmlFor="cancel-reason" className={styles.formLabel}>
                          Reason for Cancellation <span className={styles.required}>*</span>
                        </label>
                        <select
                          id="cancel-reason"
                          className={styles.selectInput}
                          value={reason}
                          onChange={(e) => setReason(e.target.value)}
                        >
                          {CANCEL_REASONS.map((item) => (
                            <option key={item} value={item}>{item}</option>
                          ))}
                        </select>
                      </div>

                      <div className={styles.formRow}>
                        <label htmlFor="cancel-comments" className={styles.formLabel}>
                          Comments <span className={styles.required}>*</span>
                        </label>
                        <textarea
                          id="cancel-comments"
                          className={styles.commentsInput}
                          value={comments}
                          onChange={(e) => setComments(e.target.value)}
                          placeholder="Tell us why you are cancelling this order"
                        />
                      </div>

                      {stepError && <p className={styles.errorText} role="alert">{stepError}</p>}

                      <div className={styles.continueRow}>
                        <button type="button" className={styles.orangeBtn} onClick={handleContinue}>
                          CONTINUE
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className={styles.stepHeaderInactive}>
                    <div>
                      <div className={styles.stepHeaderLeft}>
                        <span className={styles.stepNumInactive}>1</span>
                        <span>EASY CANCELLATION</span>
                        <span className={styles.checkMark} aria-hidden="true">✓</span>
                      </div>
                      <p className={styles.completedSummary}>Reason for Cancellation: {reason}</p>
                    </div>
                    <button type="button" className={styles.changeBtn} onClick={() => setActiveStep(1)}>
                      CHANGE
                    </button>
                  </div>
                )}
              </section>

              {/* Step 2: Refund Modes */}
              <section className={styles.stepCard}>
                {activeStep === 2 ? (
                  <>
                    <div className={styles.stepHeaderActive}>
                      <span className={styles.stepNumActive}>2</span>
                      <span>REFUND MODES</span>
                    </div>
                    <div className={styles.stepBody}>
                      <h2 className={styles.refundTitle}>Select a Mode of Refund</h2>

                      <label className={styles.refundOption}>
                        <input
                          type="radio"
                          name="refund-mode"
                          value="original"
                          checked={refundMode === "original"}
                          onChange={() => setRefundMode("original")}
                        />
                        <div>
                          <p className={styles.refundOptionTitle}>Original Payment Mode</p>
                          <p className={styles.refundOptionSub}>Refund within 5-7 days</p>
                        </div>
                      </label>

                      {refundMode === "original" && (
                        <div className={styles.refundActionBlock}>
                          <p className={styles.termsNote}>
                            By clicking on &ldquo;Request Cancellation&rdquo;, I agree to{" "}
                            <Link href="/customer-care">Terms and Conditions</Link> of refunds.
                          </p>
                          {stepError && <p className={styles.errorText} role="alert">{stepError}</p>}
                          <button
                            type="button"
                            className={styles.orangeBtn}
                            disabled={submitting}
                            onClick={() => void handleRequestCancellation()}
                          >
                            {submitting ? "CANCELLING…" : "REQUEST CANCELLATION"}
                          </button>
                        </div>
                      )}

                      <div className={styles.refundDivider} />

                      <label className={styles.refundOption}>
                        <input
                          type="radio"
                          name="refund-mode"
                          value="no_refund"
                          checked={refundMode === "no_refund"}
                          onChange={() => setRefundMode("no_refund")}
                        />
                        <div>
                          <p className={styles.refundOptionTitle}>No valid refund</p>
                          <p className={styles.refundOptionSub}>
                            No amount will be charged for Cash on Delivery orders.
                          </p>
                        </div>
                      </label>

                      {refundMode === "no_refund" && (
                        <div className={styles.refundActionBlock}>
                          <p className={styles.termsNote}>
                            By clicking on &ldquo;Request Cancellation&rdquo;, I agree to{" "}
                            <Link href="/customer-care">Terms and Conditions</Link> of cancellations.
                          </p>
                          {stepError && <p className={styles.errorText} role="alert">{stepError}</p>}
                          <button
                            type="button"
                            className={styles.orangeBtn}
                            disabled={submitting}
                            onClick={() => void handleRequestCancellation()}
                          >
                            {submitting ? "CANCELLING…" : "REQUEST CANCELLATION"}
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className={styles.stepHeaderInactive}>
                    <div className={styles.stepHeaderLeft}>
                      <span className={styles.stepNumInactive}>2</span>
                      <span>REFUND MODES</span>
                    </div>
                  </div>
                )}
              </section>
            </div>

            {/* Right sidebar: Item Details */}
            {firstItem && (
              <aside className={styles.itemCard}>
                <div className={styles.itemCardHeader}>ITEM DETAILS</div>
                <div className={styles.itemCardBody}>
                  <div className={styles.itemMetaCol}>
                    <p className={styles.itemTitle}>{firstItem.product_name}</p>
                    <p className={styles.itemQty}>
                      Qty: {order.items.reduce((sum, item) => sum + item.qty, 0)}
                    </p>
                    <p className={styles.itemPrice}>{formatInr(order.grand_total)}</p>
                  </div>
                  {firstItem.image_url && (
                    <div className={styles.itemThumb}>
                      <Image
                        src={firstItem.image_url}
                        alt={firstItem.product_name}
                        fill
                        sizes="72px"
                        unoptimized
                      />
                    </div>
                  )}
                </div>
              </aside>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

export default function CancelOrderPage() {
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
        <CancelOrderInner />
      </Suspense>
    </StoreProvider>
  );
}
