"use client";

import { Breadcrumb } from "@/components/Breadcrumb";
import { Header } from "@/components/Header";
import { ProfileWallet } from "@/components/ProfileWallet";
import { StoreProvider } from "@/components/Store";
import styles from "@/app/profile/profile.module.css";

export default function WalletPage() {
  return (
    <StoreProvider>
      <Header />
      <main className={styles.page}>
        <div className={`${styles.content} ${styles.wide}`}>
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Profile", href: "/profile" },
              { label: "Store Wallet" },
            ]}
          />
          <div className={styles.pageHeading}>
            <div>
              <p className={styles.eyebrow}>YOUR ACCOUNT</p>
              <h1>Store Wallet</h1>
              <p className={styles.intro}>Your wallet balance, pending return refunds, and transaction history.</p>
            </div>
          </div>
          <ProfileWallet />
        </div>
      </main>
    </StoreProvider>
  );
}
