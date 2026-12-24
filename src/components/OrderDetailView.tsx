"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import styles from "@/app/orders/[orderNumber]/orderDetail.module.css";

export type OrderItem = {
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

export type OrderRecord = {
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
  mrp_total: string | number;
  discount_total: string | number;
  coupon_code?: string;
  coupon_discount?: string | number;
  wallet_amount?: string | number;
  cod_fee: string | number;
  grand_total: string | number;
  server_created_on: string;
  server_modified_on: string;
  items: OrderItem[];
};

const RATING_LABELS = ["", "Poor", "Fair", "Good", "Very Good", "Great"] as const;

function formatInr(amount: string | number): string {
  const numeric = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(numeric)) return String(amount);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(numeric).replace(/\.00$/, "");
}

function formatShortDate(iso: string, addDays = 0): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  if (addDays) date.setDate(date.getDate() + addDays);
  return date.toLocaleDateString("en-IN", {
    weekday: addDays >= 5 ? "short" : undefined,
    day: "2-digit",
    month: "short",
  });
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function reviewStorageKey(orderNumber: string): string {
  return `field-day:review:${orderNumber}`;
}

export function OrderDetailView({ order }: { order: OrderRecord }) {
  const [showUpdates, setShowUpdates] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sharedMsg, setSharedMsg] = useState("");
  const [payNotice, setPayNotice] = useState("");

  const [deliveryOpen, setDeliveryOpen] = useState(true);
  const [priceOpen, setPriceOpen] = useState(true);
  const [feesOpen, setFeesOpen] = useState(false);

  const readSavedFeedback = () => {
    try {
      const savedRaw = localStorage.getItem(reviewStorageKey(order.order_number));
      if (!savedRaw) return { rating: 0, text: "", helpful: "" as const };
      const parsed = JSON.parse(savedRaw) as { rating?: number; text?: string; helpful?: "yes" | "no" };
      return {
        rating: typeof parsed.rating === "number" ? parsed.rating : 0,
        text: typeof parsed.text === "string" ? parsed.text : "",
        helpful: parsed.helpful === "yes" || parsed.helpful === "no" ? parsed.helpful : ("" as const),
      };
    } catch {
      return { rating: 0, text: "", helpful: "" as const };
    }
  };

  const [helpfulOpen, setHelpfulOpen] = useState(false);
  const [helpfulVote, setHelpfulVote] = useState<"yes" | "no" | "">(() => readSavedFeedback().helpful);

  const [rating, setRating] = useState(() => readSavedFeedback().rating);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewText, setReviewText] = useState(() => readSavedFeedback().text);
  const [reviewSaved, setReviewSaved] = useState(false);

  const handleCopyOrderId = () => {
    void navigator.clipboard?.writeText(order.order_number).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    });
  };

  const handleShareOrder = () => {
    const summary = `Order #${order.order_number} · ${order.status_label} · ${formatInr(order.grand_total)} — ${order.items.map((i) => i.product_name).join(", ")}`;
    if (typeof navigator !== "undefined" && navigator.share) {
      void navigator.share({ title: `Order #${order.order_number}`, text: summary }).catch(() => {});
      return;
    }
    void navigator.clipboard?.writeText(summary).then(() => {
      setSharedMsg("Order details copied!");
      window.setTimeout(() => setSharedMsg(""), 2000);
    });
  };

  const saveFeedback = (patch: { rating?: number; text?: string; helpful?: "yes" | "no" }) => {
    try {
      const next = {
        rating: patch.rating ?? rating,
        text: patch.text ?? reviewText,
        helpful: patch.helpful ?? helpfulVote,
      };
      localStorage.setItem(reviewStorageKey(order.order_number), JSON.stringify(next));
      if (patch.rating !== undefined || patch.text !== undefined) {
        setReviewSaved(true);
        window.setTimeout(() => setReviewSaved(false), 2000);
      }
    } catch {
      // Ignore storage errors.
    }
  };

  const orderedDate = formatShortDate(order.server_created_on);
  const shippedExpected = formatShortDate(order.server_created_on, 1);
  const deliveryExpected = formatShortDate(order.server_created_on, 5);
  const updatedDate = formatShortDate(order.server_modified_on);

  const isDelivered = order.order_status === "delivered";
  const isCancelled = order.order_status === "cancelled";
  const isRefund = order.order_status === "refund_completed";
  const isCancelledLike = isCancelled || isRefund;
  const isActiveCod = order.order_status === "confirmed" && order.payment_method === "cod";

  const mrpTotal = Number(order.mrp_total ?? order.subtotal ?? 0);
  const subtotal = Number(order.subtotal ?? 0);
  const couponDiscount = Number(order.coupon_discount ?? 0);
  const walletAmount = Number(order.wallet_amount ?? 0);
  const codFee = Number(order.cod_fee ?? 0);
  const grandTotal = Number(order.grand_total ?? 0);

  return (
    <>
      <div className={styles.layout}>
        <div className={styles.mainCol}>
          <section className={styles.card}>
            {isActiveCod && (
              <div className={styles.payBanner}>
                <p className={styles.payBannerText}>
                  {payNotice || "Pay online for a smooth doorstep experience"}
                </p>
                <button
                  type="button"
                  className={styles.payOnlineBtn}
                  onClick={() => setPayNotice("Online UPI payment preview is static — Cash on Delivery remains active.")}
                >
                  Pay {formatInr(grandTotal)}
                </button>
              </div>
            )}

            {order.items.map((item) => {
              const href = item.product_slug
                ? `/products/${encodeURIComponent(item.product_slug)}`
                : undefined;
              const itemPrice = Number(item.price);
              const itemMrp = Number(item.mrp || item.price);
              const discountPct = itemMrp > itemPrice
                ? Math.round(((itemMrp - itemPrice) / itemMrp) * 100)
                : 0;

              return (
                <div key={item.id} className={styles.productRow}>
                  <div className={styles.productInfo}>
                    {href ? (
                      <Link href={href} className={styles.productTitle}>{item.product_name}</Link>
                    ) : (
                      <span className={styles.productTitle}>{item.product_name}</span>
                    )}
                    <p className={styles.productMeta}>
                      {[item.size, item.color, `Qty: ${item.qty}`].filter(Boolean).join(", ")}
                    </p>
                    <p className={styles.sellerLine}>
                      Seller: PACIFIC.{item.sku ? ` · ${item.sku}` : ""}
                    </p>
                    <div className={styles.priceRow}>
                      <span className={styles.price}>{formatInr(itemPrice * item.qty)}</span>
                      {discountPct > 0 && (
                        <>
                          <span className={styles.mrp}>{formatInr(itemMrp * item.qty)}</span>
                          <span className={styles.offerBadge}>{discountPct}% OFF</span>
                        </>
                      )}
                    </div>
                  </div>

                  {href ? (
                    <Link href={href} className={styles.thumb}>
                      {item.image_url ? (
                        <Image src={item.image_url} alt={item.product_name} fill sizes="78px" unoptimized />
                      ) : null}
                    </Link>
                  ) : (
                    <div className={styles.thumb}>
                      {item.image_url ? (
                        <Image src={item.image_url} alt={item.product_name} fill sizes="78px" unoptimized />
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}

            <div className={styles.timelineSection}>
              <ul className={styles.timeline}>
                <li
                  className={`${styles.timelineStep} ${
                    !isDelivered && !isCancelledLike ? styles.timelineStepHighlight : ""
                  } ${isCancelledLike ? styles.timelineStepCancelled : styles.timelineStepDone}`}
                >
                  <span className={`${styles.stepIcon} ${styles.stepIconDone}`} aria-hidden="true">✓</span>
                  <div className={styles.stepContent}>
                    <p className={styles.stepTitle}>Order Confirmed, {orderedDate}</p>
                    <p className={styles.stepSub}>Your Order has been placed., {orderedDate}</p>
                  </div>
                </li>

                {isDelivered ? (
                  <>
                    <li className={`${styles.timelineStep} ${styles.timelineStepDone}`}>
                      <span className={`${styles.stepIcon} ${styles.stepIconDone}`} aria-hidden="true">✓</span>
                      <div className={styles.stepContent}>
                        <p className={styles.stepTitle}>Shipped &amp; Out For Delivery</p>
                        <p className={styles.stepSub}>Dispatched from PACIFIC. warehouse</p>
                      </div>
                    </li>
                    <li className={`${styles.timelineStep} ${styles.timelineStepHighlight}`}>
                      <span className={`${styles.stepIcon} ${styles.stepIconDone}`} aria-hidden="true">✓</span>
                      <div className={styles.stepContent}>
                        <p className={styles.stepTitle}>Delivered, {updatedDate || orderedDate}</p>
                        <p className={styles.stepSub}>Your item has been delivered to {order.city}.</p>
                      </div>
                    </li>
                  </>
                ) : isCancelledLike ? (
                  <li className={`${styles.timelineStep} ${styles.timelineStepCancelHighlight}`}>
                    <span className={`${styles.stepIcon} ${styles.stepIconCancelled}`} aria-hidden="true">×</span>
                    <div className={styles.stepContent}>
                      <p className={styles.stepTitle}>
                        {isRefund ? `Refund Completed, ${updatedDate || orderedDate}` : `Cancelled, ${updatedDate || orderedDate}`}
                      </p>
                      <p className={styles.stepSub}>
                        {order.refund_id
                          ? `Refund ID: ${order.refund_id}`
                          : "No amount was charged for Cash on Delivery."}
                      </p>
                    </div>
                  </li>
                ) : (
                  <>
                    <li className={styles.timelineStep}>
                      <span className={styles.stepIcon} aria-hidden="true">•</span>
                      <div className={styles.stepContent}>
                        <p className={`${styles.stepTitle} ${styles.stepTitlePending}`}>
                          Shipped, Expected By {shippedExpected}
                        </p>
                      </div>
                    </li>
                    <li className={styles.timelineStep}>
                      <span className={styles.stepIcon} aria-hidden="true">•</span>
                      <div className={styles.stepContent}>
                        <p className={`${styles.stepTitle} ${styles.stepTitlePending}`}>
                          Out For Delivery
                        </p>
                      </div>
                    </li>
                    <li className={styles.timelineStep}>
                      <span className={styles.stepIcon} aria-hidden="true">•</span>
                      <div className={styles.stepContent}>
                        <p className={`${styles.stepTitle} ${styles.stepTitlePending}`}>
                          Delivery, {deliveryExpected} By 11 PM
                        </p>
                      </div>
                    </li>
                  </>
                )}
              </ul>

              <div className={styles.updatesWrap}>
                <button
                  type="button"
                  className={styles.updatesToggle}
                  onClick={() => setShowUpdates((v) => !v)}
                  aria-expanded={showUpdates}
                >
                  {showUpdates ? "Hide Updates" : "See All Updates"}{" "}
                  <span aria-hidden="true">{showUpdates ? "‹" : "›"}</span>
                </button>

                {showUpdates && (
                  <div className={styles.updatesBox}>
                    <strong>Latest Update ({formatDateTime(order.server_modified_on)})</strong>
                    <p>{order.status_note || `Order status is ${order.status_label}.`}</p>
                    {order.refund_id && <p>Refund Reference: <strong>{order.refund_id}</strong></p>}
                  </div>
                )}
              </div>
            </div>

            {!isDelivered && !isCancelledLike && (
              <div className={styles.execNote}>
                Delivery Executive details will be available once the order is out for delivery
              </div>
            )}

            <div className={`${styles.splitActions} ${isDelivered || isCancelledLike ? styles.splitActionsSingle : ""}`}>
              {!isDelivered && !isCancelledLike && (
                <button
                  type="button"
                  className={styles.splitBtn}
                  onClick={() => setCancelModalOpen(true)}
                >
                  Cancel
                </button>
              )}
              <Link href="/customer-care" className={styles.splitBtn}>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v8z" />
                </svg>
                Chat with us
              </Link>
            </div>
          </section>

          <section className={`${styles.card} ${styles.rateCard}`}>
            <h2 className={styles.rateTitle}>Rate your experience</h2>
            {isDelivered ? (
              <div className={styles.rateInner}>
                <div className={styles.rateSubhead}>Write a product review</div>
                <div className={styles.rateActions}>
                  <div className={styles.starsWrap}>
                    {rating > 0 && <span className={styles.ratingLabel}>{RATING_LABELS[rating]}</span>}
                    <div className={styles.stars} role="group" aria-label="Rate this order">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          className={`${styles.starBtn} ${star <= rating ? styles.starActive : ""}`}
                          aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
                          aria-pressed={rating === star}
                          onClick={() => {
                            setRating(star);
                            saveFeedback({ rating: star });
                          }}
                        >
                          ★
                        </button>
                      ))}
                    </div>
                  </div>
                  <button type="button" className={styles.writeReviewBtn} onClick={() => setReviewOpen((v) => !v)}>
                    <span aria-hidden="true">✎</span> Write review
                  </button>
                </div>
                {reviewOpen && (
                  <div className={styles.reviewForm}>
                    <textarea
                      value={reviewText}
                      onChange={(e) => setReviewText(e.target.value)}
                      placeholder="Share your feedback about fit, fabric, and delivery..."
                    />
                    <div className={styles.reviewSaveRow}>
                      <button
                        type="button"
                        className={styles.saveReviewBtn}
                        onClick={() => {
                          saveFeedback({ rating: rating || 5, text: reviewText });
                          if (!rating) setRating(5);
                        }}
                      >
                        Save review
                      </button>
                      {reviewSaved && <span className={styles.reviewSavedNote}>Saved!</span>}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <button
                  type="button"
                  className={styles.helpfulRow}
                  onClick={() => setHelpfulOpen((v) => !v)}
                >
                  <span className={styles.helpfulLeft}>
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                      <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3H14zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
                    </svg>
                    Did you find this page helpful?
                  </span>
                  <span aria-hidden="true">{helpfulOpen ? "⌄" : "›"}</span>
                </button>
                {helpfulOpen && (
                  <div className={styles.helpfulChoices}>
                    <button
                      type="button"
                      className={`${styles.helpfulBtn} ${helpfulVote === "yes" ? styles.helpfulBtnActive : ""}`}
                      onClick={() => {
                        setHelpfulVote("yes");
                        saveFeedback({ helpful: "yes" });
                      }}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      className={`${styles.helpfulBtn} ${helpfulVote === "no" ? styles.helpfulBtnActive : ""}`}
                      onClick={() => {
                        setHelpfulVote("no");
                        saveFeedback({ helpful: "no" });
                      }}
                    >
                      No
                    </button>
                    {helpfulVote && <span className={styles.reviewSavedNote}>Thanks for your feedback!</span>}
                  </div>
                )}
              </>
            )}
          </section>

          <button type="button" className={styles.sendOrderBar} onClick={handleShareOrder}>
            <span className={styles.sendOrderLeft}>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="#a65308" strokeWidth="1.9" aria-hidden="true">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98" />
              </svg>
              Send Order Details
            </span>
            {sharedMsg ? <span className={styles.reviewSavedNote}>{sharedMsg}</span> : <span aria-hidden="true">›</span>}
          </button>

          <div className={styles.orderIdBar}>
            <span>Order #<strong>{order.order_number}</strong></span>
            <button type="button" className={styles.copyBtn} onClick={handleCopyOrderId}>
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>

        <aside className={styles.sideCol}>
          <section className={styles.sideCard}>
            <button
              type="button"
              className={styles.sideHeader}
              onClick={() => setDeliveryOpen((v) => !v)}
              aria-expanded={deliveryOpen}
            >
              <h2 className={styles.sideTitle}>Delivery details</h2>
              <span className={styles.chevronBox} aria-hidden="true">{deliveryOpen ? "⌃" : "⌄"}</span>
            </button>
            {deliveryOpen && (
              <div className={styles.sideInnerBox}>
                <div className={styles.deliveryRow}>
                  <div className={styles.deliveryRowLeft}>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                      <path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V10z" />
                    </svg>
                    <span>
                      <strong>Home</strong> {order.address}, {[order.city, order.state].filter(Boolean).join(", ")} — {order.pincode}
                    </span>
                  </div>
                  <span aria-hidden="true">›</span>
                </div>
                <div className={styles.deliveryRow}>
                  <div className={styles.deliveryRowLeft}>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                      <circle cx="12" cy="8" r="4" />
                      <path d="M5 20a7 7 0 0 1 14 0" />
                    </svg>
                    <span><strong>{order.full_name}</strong> {order.mobile}</span>
                  </div>
                  <span aria-hidden="true">›</span>
                </div>
              </div>
            )}
          </section>

          <section className={styles.sideCard}>
            <button
              type="button"
              className={styles.sideHeader}
              onClick={() => setPriceOpen((v) => !v)}
              aria-expanded={priceOpen}
            >
              <h2 className={styles.sideTitle}>Price details</h2>
              <span className={styles.chevronBox} aria-hidden="true">{priceOpen ? "⌃" : "⌄"}</span>
            </button>
            {priceOpen && (
              <div className={styles.sideInnerBox}>
                <div className={styles.priceList}>
                  <div className={styles.priceItem}>
                    <span>Listing price</span>
                    <span className={mrpTotal > subtotal ? styles.mrp : ""}>{formatInr(mrpTotal)}</span>
                  </div>
                  <div className={styles.priceItem}>
                    <span>Selling price</span>
                    <span>{formatInr(subtotal)}</span>
                  </div>
                  {couponDiscount > 0 && (
                    <div className={styles.priceItem}>
                      <span>Coupon{order.coupon_code ? ` (${order.coupon_code})` : ""}</span>
                      <span className={styles.discountText}>−{formatInr(couponDiscount)}</span>
                    </div>
                  )}
                  {walletAmount > 0 && (
                    <div className={styles.priceItem}>
                      <span>Store Wallet</span>
                      <span className={styles.discountText}>−{formatInr(walletAmount)}</span>
                    </div>
                  )}
                  <div className={styles.priceItem}>
                    <button
                      type="button"
                      className={styles.feesToggle}
                      onClick={() => setFeesOpen((v) => !v)}
                      aria-expanded={feesOpen}
                    >
                      Total fees <span aria-hidden="true">{feesOpen ? "⌃" : "⌄"}</span>
                    </button>
                    <span>{formatInr(codFee)}</span>
                  </div>
                  {feesOpen && (
                    <div className={styles.feesBreakdown}>
                      <div className={styles.priceItem}>
                        <span>Shipping</span>
                        <span className={styles.discountText}>FREE</span>
                      </div>
                      {codFee > 0 && (
                        <div className={styles.priceItem}>
                          <span>COD Handling Fee</span>
                          <span>{formatInr(codFee)}</span>
                        </div>
                      )}
                    </div>
                  )}
                  <div className={styles.totalDivider} />
                  <div className={`${styles.priceItem} ${styles.grandTotal}`}>
                    <span>Total amount</span>
                    <span>{formatInr(grandTotal)}</span>
                  </div>
                </div>

                <div className={styles.paidByBox}>
                  <span>Paid By</span>
                  <strong>{order.payment_label}</strong>
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>

      {cancelModalOpen && (
        <div
          className={styles.cancelBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label="Cancel order confirmation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCancelModalOpen(false);
          }}
        >
          <div className={styles.cancelModalWrap}>
            <button
              type="button"
              className={styles.cancelCloseBtn}
              aria-label="Close cancel confirmation"
              onClick={() => setCancelModalOpen(false)}
            >
              ×
            </button>
            <div className={styles.cancelModal}>
              <div className={styles.cancelHeader}>
                <div className={styles.cancelHeaderLeft}>
                  <span className={styles.cancelBadgeIcon} aria-hidden="true">%</span>
                  <p className={styles.cancelHeaderText}>
                    {Number(order.discount_total ?? 0) > 0
                      ? `You saved ${formatInr(order.discount_total)} on this product!`
                      : `Cancel order #${order.order_number}?`}
                  </p>
                </div>
                {order.items[0]?.image_url && (
                  <div className={styles.cancelThumb}>
                    <Image
                      src={order.items[0].image_url}
                      alt={order.items[0].product_name}
                      fill
                      sizes="68px"
                      unoptimized
                    />
                  </div>
                )}
              </div>
              <div className={styles.cancelBody}>
                <p>
                  If you cancel now, you may not be able to avail this deal again. Do you still want to cancel?
                </p>
              </div>
              <div className={styles.cancelActions}>
                <button
                  type="button"
                  className={styles.dontCancelBtn}
                  onClick={() => setCancelModalOpen(false)}
                >
                  Don&apos;t cancel
                </button>
                <Link
                  href={`/orders/${encodeURIComponent(order.order_number)}/cancel`}
                  className={styles.confirmCancelLink}
                >
                  Cancel Order
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
