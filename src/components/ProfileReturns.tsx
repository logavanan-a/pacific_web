"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ensureValidAccessToken } from "@/lib/clientSession";
import { Spinner } from "./Spinner";
import styles from "./ProfileWallet.module.css";

type ReturnRequestRecord = {
  id: number;
  request_number: string;
  order_number: string;
  product_name: string;
  image_url: string;
  request_type_label: string;
  reason_label: string;
  exchange_size: string;
  refund_mode: string;
  refund_mode_label: string;
  request_status: string;
  status_label: string;
  server_created_on: string;
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function ProfileReturns() {
  const [requests, setRequests] = useState<ReturnRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const token = await ensureValidAccessToken();
        if (!active || !token) return;
        const res = await fetch("/api/return-requests", {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!active) return;
        if (!res.ok) {
          setError("Unable to load return/exchange requests.");
          return;
        }
        const data: unknown = await res.json();
        if (Array.isArray(data)) {
          setRequests(data as ReturnRequestRecord[]);
        }
      } catch {
        if (active) setError("Unable to load return/exchange requests.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}>
        <h2>Your Return / Exchange Requests ({requests.length})</h2>
        <Link href="/return-exchange" className={styles.panelLink}>
          + New request
        </Link>
      </div>

      {loading ? (
        <Spinner />
      ) : error ? (
        <p className={styles.error} role="alert">{error}</p>
      ) : requests.length === 0 ? (
        <p className={styles.empty}>
          No return or exchange requests yet. Start one from the{" "}
          <Link href="/return-exchange" className={styles.panelLink}>Return / Exchange Request</Link> page.
        </p>
      ) : (
        <div className={styles.list}>
          {requests.map((req) => (
            <article key={req.request_number} className={styles.row}>
              <div className={styles.rowLeft}>
                <div className={styles.thumb}>
                  {req.image_url ? (
                    <Image src={req.image_url} alt={req.product_name} fill sizes="46px" unoptimized />
                  ) : null}
                </div>
                <div className={styles.rowInfo}>
                  <strong>
                    {req.request_number} · {req.request_type_label}
                    {req.exchange_size ? ` → Size ${req.exchange_size}` : ""}
                  </strong>
                  <p>
                    {req.product_name} · Order #{req.order_number} · {req.reason_label}
                  </p>
                  <p>
                    {req.refund_mode_label ? `${req.refund_mode_label} · ` : ""}
                    {formatDate(req.server_created_on)}
                  </p>
                </div>
              </div>
              <span
                className={`${styles.badge} ${
                  req.request_status === "completed"
                    ? styles.badgeDone
                    : req.request_status === "rejected"
                      ? styles.badgeRejected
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
  );
}
