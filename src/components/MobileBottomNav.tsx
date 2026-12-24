"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useStore } from "@/components/Store";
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

export function MobileBottomNav() {
  const pathname = usePathname();
  const { count, setBagOpen, wishlistCount, setWishlistOpen } = useStore();
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [profileMenus, setProfileMenus] = useState<MenuItem[]>([]);
  const [loggingOut, setLoggingOut] = useState(false);

  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const safeBag = hydrated ? count : 0;
  const safeLiked = hydrated ? wishlistCount : 0;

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
      setAccountSheetOpen(false);
    }
  };

  const isHome = pathname === "/";
  const isShop = pathname.startsWith("/products") || pathname.startsWith("/collections");
  const isLiked = pathname.startsWith("/wishlist");
  const isAccount =
    accountSheetOpen ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/login") ||
    pathname.startsWith("/orders") ||
    pathname.startsWith("/wallet") ||
    pathname.startsWith("/coupons") ||
    pathname.startsWith("/return-exchange");

  const authItems = profileMenus.filter((i) => i.icon !== "support" && i.slug !== "profile-support");
  const supportItems = profileMenus.filter((i) => i.icon === "support" || i.slug === "profile-support");

  return (
    <>
      {accountSheetOpen && (
        <div
          className={styles.sheetBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label="Account menu"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAccountSheetOpen(false);
          }}
        >
          <div className={styles.sheet}>
            {isAuthenticated ? (
              <>
                {authItems.map((item) => (
                  <Link
                    key={item.id}
                    href={item.app_link || "/profile"}
                    className={styles.sheetLink}
                    onClick={() => setAccountSheetOpen(false)}
                  >
                    <SheetIcon icon={item.icon} />
                    <span>{item.name}</span>
                  </Link>
                ))}
                <button
                  type="button"
                  className={styles.sheetAction}
                  disabled={loggingOut}
                  onClick={() => void handleLogout()}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5" />
                    <path d="m10 16 4-4-4-4m4 4H3" />
                  </svg>
                  <span>{loggingOut ? "Logging out..." : "Log out"}</span>
                </button>
              </>
            ) : (
              <Link
                href="/login"
                className={styles.sheetLink}
                onClick={() => setAccountSheetOpen(false)}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5" />
                  <path d="m10 16 4-4-4-4m4 4H3" />
                </svg>
                <span>Login</span>
              </Link>
            )}
            {supportItems.map((item) => (
              <Link
                key={item.id}
                href={item.app_link || "/customer-care"}
                className={`${styles.sheetLink} ${styles.sheetSupport}`}
                onClick={() => setAccountSheetOpen(false)}
              >
                <SheetIcon icon={item.icon || "support"} />
                <span>{item.name}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      <nav className={styles.nav} aria-label="Mobile navigation">
        <Link href="/" className={`${styles.item} ${isHome ? styles.active : ""}`} onClick={() => setAccountSheetOpen(false)}>
          <span className={styles.iconWrap}>
            <svg viewBox="0 0 24 24" fill={isHome ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5Z" strokeLinejoin="round" />
            </svg>
          </span>
          <span>Home</span>
        </Link>

        <Link href="/products" className={`${styles.item} ${isShop ? styles.active : ""}`} onClick={() => setAccountSheetOpen(false)}>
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

        <button
          type="button"
          className={styles.item}
          onClick={() => {
            setAccountSheetOpen(false);
            setBagOpen(true);
          }}
        >
          <span className={styles.iconWrap}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M5 8h14l-1 12H6L5 8Z" strokeLinejoin="round" />
              <path d="M9 8V6.5a3 3 0 0 1 6 0V8" />
            </svg>
            {safeBag > 0 && <b className={styles.badge}>{safeBag > 99 ? "99" : safeBag}</b>}
          </span>
          <span>Bag</span>
        </button>

        <button
          type="button"
          className={`${styles.item} ${isLiked ? styles.active : ""}`}
          onClick={() => {
            setAccountSheetOpen(false);
            setWishlistOpen(true);
          }}
        >
          <span className={styles.iconWrap}>
            <svg viewBox="0 0 24 24" fill={isLiked ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 8.8 2.7Z" strokeLinejoin="round" />
            </svg>
            {safeLiked > 0 && (
              <b className={`${styles.badge} ${styles.badgeRed}`}>
                {safeLiked > 99 ? "99" : safeLiked}
              </b>
            )}
          </span>
          <span>Liked</span>
        </button>

        <button
          type="button"
          className={`${styles.item} ${isAccount ? styles.active : ""}`}
          aria-expanded={accountSheetOpen}
          onClick={() => setAccountSheetOpen((v) => !v)}
        >
          <span className={styles.iconWrap}>
            <svg viewBox="0 0 24 24" fill={isAccount ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="9.5" r="3" />
              <path d="M6.5 18.2c1.4-2 3.3-3 5.5-3s4.1 1 5.5 3" strokeLinecap="round" />
            </svg>
          </span>
          <span>Account</span>
        </button>
      </nav>
    </>
  );
}
