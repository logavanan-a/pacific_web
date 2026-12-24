"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ensureValidAccessToken } from "@/lib/clientSession";
import { Spinner } from "./Spinner";
import styles from "./ProfileWallet.module.css";

type WalletTransaction = {
  id: number;
  transaction_type: "credit" | "debit";
  transaction_type_label: string;
  amount: string | number;
  source: string;
  source_label: string;
  reference: string;
  description: string;
  server_created_on: string;
};

type WalletData = {
  balance: string | number;
  total_credited: string | number;
  total_debited: string | number;
  pending_refund_amount: string | number;
  pending_refund_count: number;
  transactions: WalletTransaction[];
};

function formatInr(amount: string | number): string {
  const numeric = typeof amount === "number" ? amount : Number(amount);
  if (!Number.isFinite(numeric)) return "₹0";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(numeric).replace(/\.00$/, "");
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function ProfileWallet() {
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [signedIn, setSignedIn] = useState(true);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const token = await ensureValidAccessToken();
        if (!active) return;
        if (!token) {
          setSignedIn(false);
          return;
        }
        const res = await fetch("/api/wallet", {
          cache: "no-store",
          headers: { Authorization: `Bearer ${token}` },
        });
        const data: unknown = await res.json();
        if (!active) return;
        if (!res.ok) {
          const msg = typeof data === "object" && data !== null && "detail" in data
            ? String((data as Record<string, unknown>).detail ?? "Unable to load store wallet.")
            : "Unable to load store wallet.";
          setError(msg);
          return;
        }
        setWallet(data as WalletData);
      } catch {
        if (active) setError("Unable to load store wallet right now.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <section className={styles.panel}>
        <Spinner />
      </section>
    );
  }

  if (!signedIn) {
    return (
      <section className={styles.panel}>
        <div className={styles.panelHead}>
          <h2>Store Wallet</h2>
        </div>
        <p className={styles.empty}>
          Please{" "}
          <Link href="/login?next=/wallet" className={styles.panelLink}>
            sign in
          </Link>{" "}
          to view your store wallet balance and refund transactions.
        </p>
      </section>
    );
  }

  if (error || !wallet) {
    return (
      <section className={styles.panel}>
        <p className={styles.error} role="alert">{error || "Unable to load store wallet."}</p>
      </section>
    );
  }

  return (
    <div className={styles.wrap}>
      <section className={styles.balanceCard} aria-label="Store wallet balance">
        <div className={styles.balanceTop}>
          <div>
            <p className={styles.eyebrow}>PACIFIC. Store Wallet</p>
            <h2 className={styles.balanceAmount}>{formatInr(wallet.balance)}</h2>
          </div>
          <Link href="/return-exchange" className={styles.actionBtn}>
            Return / Exchange
          </Link>
        </div>
        <div className={styles.statsRow}>
          <div className={styles.stat}>
            <span>Total Credited</span>
            <strong>{formatInr(wallet.total_credited)}</strong>
          </div>
          <div className={styles.stat}>
            <span>Total Used</span>
            <strong>{formatInr(wallet.total_debited)}</strong>
          </div>
          <div className={styles.stat}>
            <span>Pending Refunds ({wallet.pending_refund_count})</span>
            <strong>{formatInr(wallet.pending_refund_amount)}</strong>
          </div>
        </div>
      </section>

      <section className={styles.panel}>
        <div className={styles.panelHead}>
          <h2>Wallet Transactions ({wallet.transactions.length})</h2>
          <Link href="/return-exchange" className={styles.panelLink}>
            Request a return
          </Link>
        </div>
        <p className={styles.infoNote}>
          When a return with <strong>Store Wallet Credit</strong> is marked completed, the refund amount is automatically credited to your wallet.
        </p>

        {wallet.transactions.length === 0 ? (
          <p className={styles.empty}>No wallet transactions yet.</p>
        ) : (
          <div className={styles.list}>
            {wallet.transactions.map((txn) => (
              <article key={txn.id} className={styles.row}>
                <div className={styles.rowInfo}>
                  <strong>{txn.source_label}{txn.reference ? ` · ${txn.reference}` : ""}</strong>
                  <p>{txn.description || formatDate(txn.server_created_on)}</p>
                  <p>{formatDate(txn.server_created_on)}</p>
                </div>
                <span className={txn.transaction_type === "credit" ? styles.credit : styles.debit}>
                  {txn.transaction_type === "credit" ? "+" : "−"}{formatInr(txn.amount)}
                </span>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
