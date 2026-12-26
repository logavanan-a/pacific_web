"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AUTH_EVENT, clearAuthTokens, ensureValidAccessToken } from "@/lib/clientSession";
import { fetchMenuItems, filterMenuItemsByDisplay, type MenuItem } from "@/lib/menus";
import { API_BASE_URL } from "@/config/api";
import styles from "./MobileBottomNav.module.css";

function SheetIcon({ icon }: { icon?: string | null }) {
  switch ((icon ?? "").toLowerCase()) {
    case "profile":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="9" r="3" />
          <path d="M6.5 18c1.4-2.2 3.2-3.3 5.5-3.3s4.1 1.1 5.5 3.3" />
        </svg>
      );
    case "orders":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 4h14v16H5z" />
          <path d="M8 8h8M8 12h8M8 16h5" />
        </svg>
      );
    case "wallet":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="6" width="18" height="13" rx="2" />
          <path d="M16 12.5h5M3 10h18" />
        </svg>
      );
    case "coupon":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 6v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-6Z" />
          <path d="M9 12h6" />
        </svg>
      );
    case "returns":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M9 14 4 9l5-5" />
          <path d="M4 9h10a5 5 0 0 1 0 10h-3" />
        </svg>
      );
    case "address":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11Z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
      );
    case "logout":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5" />
          <path d="m10 16 4-4-4-4m4 4H3" />
        </svg>
      );
    case "support":
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 13v-1a8 8 0 0 1 16 0v1" />
          <path d="M4 13h3v6H6a2 2 0 0 1-2-2v-4Zm16 0h-3v6h1a2 2 0 0 0 2-2v-4ZM17 19a5 5 0 0 1-5 2" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}

/** Pages that belong to the account: they all carry the side bar on phone and tablet. */
const ACCOUNT_ROUTES = ["/profile", "/orders", "/wallet", "/coupons", "/return-exchange", "/customer-care"];
/** Fits under an icon on the narrow phone rail. */
const SHORT_LABEL: Record<string, string> = { profile: "Profile", orders: "Orders", wallet: "Wallet", coupon: "Coupons", returns: "Returns", support: "Support" };

type RailItem = { href: string; icon: string; label: string; short: string };

function AccountRail({ menus, onLogout, loggingOut }: { menus: MenuItem[]; onLogout: () => void; loggingOut: boolean }) {
  const pathname = usePathname();
  const tab = useSearchParams().get("tab");
  const current = pathname === "/profile" && tab === "addresses" ? "/profile?tab=addresses" : pathname;

  const items: RailItem[] = menus.map((menu) => {
    const icon = menu.slug === "profile-support" ? "support" : (menu.icon ?? "");
    return { href: menu.app_link || "/profile", icon, label: menu.name, short: SHORT_LABEL[icon] ?? menu.name };
  });
  // addresses live on the profile page, so the menu API does not list them
  items.splice(1, 0, { href: "/profile?tab=addresses", icon: "address", label: "Manage addresses", short: "Address" });

  return (
    <aside className={styles.rail} data-account-rail aria-label="Account sections">
      {items.map((item) => {
        const active = current === item.href || (item.href === "/orders" && current.startsWith("/orders/"));
        return (
          <Link key={item.href} href={item.href} className={`${styles.railItem} ${active ? styles.railActive : ""}`} aria-current={active ? "page" : undefined}>
            <SheetIcon icon={item.icon} />
            <span className={styles.railShort}>{item.short}</span>
            <span className={styles.railLong}>{item.label}</span>
          </Link>
        );
      })}
      <button type="button" className={`${styles.railItem} ${styles.railLogout}`} disabled={loggingOut} onClick={onLogout}>
        <SheetIcon icon="logout" />
        <span>{loggingOut ? "Wait…" : "Log out"}</span>
      </button>
    </aside>
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [profileMenus, setProfileMenus] = useState<MenuItem[]>([]);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    const syncAuth = () => {
      const hasTokens = Boolean(localStorage.getItem("access") && localStorage.getItem("refresh"));
      if (!hasTokens) {
        if (active) setIsAuthenticated(false);
        return;
      }
      setIsAuthenticated(true);
      void ensureValidAccessToken().then((t) => {
        if (active) setIsAuthenticated(Boolean(t));
      });
    };
    syncAuth();
    window.addEventListener("storage", syncAuth);
    window.addEventListener(AUTH_EVENT, syncAuth);
    void fetchMenuItems()
      .then((data) => {
        if (!active) return;
        const parents = filterMenuItemsByDisplay(data, 3);
        setProfileMenus(parents.flatMap((m) => m.sub_menus ?? []));
      })
      .catch(() => {});
    return () => {
      active = false;
      window.removeEventListener("storage", syncAuth);
      window.removeEventListener(AUTH_EVENT, syncAuth);
    };
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      const refresh = localStorage.getItem("refresh");
      if (refresh) {
        await fetch(`${API_BASE_URL}/logout/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh }),
        }).catch(() => {});
      }
    } finally {
      clearAuthTokens();
      setIsAuthenticated(false);
      setLoggingOut(false);
      router.replace("/login");
    }
  };

  const isHome = pathname === "/";
  const isShop = pathname.startsWith("/products") || pathname.startsWith("/collections");
  const inAccount = ACCOUNT_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
  const isAccount = inAccount || pathname.startsWith("/login");

  return (
    <>
      {inAccount && isAuthenticated && (
        <Suspense>
          <AccountRail menus={profileMenus} onLogout={() => void handleLogout()} loggingOut={loggingOut} />
        </Suspense>
      )}

      <nav className={styles.nav} aria-label="Mobile navigation">
        <Link href="/" className={`${styles.item} ${isHome ? styles.active : ""}`}>
          <span className={styles.iconWrap}>
            <svg viewBox="0 0 24 24" fill={isHome ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5Z" strokeLinejoin="round" />
            </svg>
          </span>
          <span>Home</span>
        </Link>

        <Link href="/products" className={`${styles.item} ${isShop ? styles.active : ""}`}>
          <span className={styles.iconWrap}>
            <svg viewBox="0 0 24 24" fill={isShop ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
              <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
              <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
              <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
            </svg>
          </span>
          <span>Shop</span>
        </Link>

        {/* straight to the profile; it sends signed-out visitors to login */}
        <Link href="/profile" className={`${styles.item} ${isAccount ? styles.active : ""}`}>
          <span className={styles.iconWrap}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={isAccount ? 2.3 : 1.8} aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="9.5" r="3" />
              <path d="M6.5 18.2c1.4-2 3.3-3 5.5-3s4.1 1 5.5 3" strokeLinecap="round" />
            </svg>
          </span>
          <span>Account</span>
        </Link>
      </nav>
    </>
  );
}
