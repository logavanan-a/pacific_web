"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/Store";
import { HeaderSearch } from "@/components/HeaderSearch";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { AUTH_EVENT, clearAuthTokens, ensureValidAccessToken } from "@/lib/clientSession";
import { fetchMenuItems, filterMenuItemsByDisplay, type MenuItem } from "@/lib/menus";
import { API_BASE_URL } from "@/config/api";

const DEFAULT_MENUS: MenuItem[] = [];

const MENU_LINK_FALLBACKS: Record<string, string> = {
  "track-order": "https://bananaclub.clickpost.ai/en",
  "return-exchange": "/return-exchange",
};


function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function responseMessage(value: unknown, fallback: string): string {
  return isRecord(value) && typeof value.message === "string" ? value.message : fallback;
}

function menuHref(menu: MenuItem) {
  return menu.app_link?.trim() || (menu.slug ? MENU_LINK_FALLBACKS[menu.slug] ?? null : null);
}

function MenuLinks({
  menus,
  className,
  mobile = false,
  open = false,
  expandedMenuIds,
  onToggle,
  hoveredDesktopMenuId,
  clickedDesktopMenuId,
  dismissedHoverMenuId,
  onDesktopToggle,
  onDesktopHover,
  onDesktopLeave,
  onNavigate,
}: {
  menus: MenuItem[];
  className: string;
  mobile?: boolean;
  open?: boolean;
  expandedMenuIds: Set<string>;
  onToggle: (id: number | string) => void;
  hoveredDesktopMenuId: string | null;
  clickedDesktopMenuId: string | null;
  dismissedHoverMenuId: string | null;
  onDesktopToggle: (id: number | string) => void;
  onDesktopHover: (id: number | string) => void;
  onDesktopLeave: (id: number | string) => void;
  onNavigate?: () => void;
}) {
  return (
    <>
      {menus.map((menu) => {
        const children = menu.sub_menus ?? [];
        const hasChildren = children.length > 0;
        const href = menuHref(menu);
        const isDesktopRoot = !mobile && className === "nav-item";
        const expanded = mobile
          ? expandedMenuIds.has(String(menu.id))
          : isDesktopRoot && (
            clickedDesktopMenuId === String(menu.id) ||
            (hoveredDesktopMenuId === String(menu.id) && dismissedHoverMenuId !== String(menu.id))
          );
        const submenuId = `${mobile ? "mobile" : "desktop"}-submenu-${menu.id}`;
        const toggleFromLabel = hasChildren && (mobile || (isDesktopRoot && !href));
        const showChildren = hasChildren && (mobile ? expanded : (!isDesktopRoot || expanded));

        return (
          <div
            className={`${className}${expanded ? " is-open" : ""}${hasChildren ? "" : " is-leaf"}`}
            key={menu.id}
            onMouseEnter={isDesktopRoot ? () => onDesktopHover(menu.id) : undefined}
            onMouseLeave={isDesktopRoot ? () => onDesktopLeave(menu.id) : undefined}
            onFocusCapture={isDesktopRoot ? () => onDesktopHover(menu.id) : undefined}
            onBlurCapture={isDesktopRoot ? (event) => {
              if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) {
                onDesktopLeave(menu.id);
              }
            } : undefined}
          >
            {toggleFromLabel ? (
              <button
                type="button"
                className={mobile ? "menu-parent" : "menu-parent menu-parent-desktop"}
                aria-haspopup="true"
                aria-expanded={expanded}
                aria-controls={expanded ? submenuId : undefined}
                tabIndex={mobile ? (open ? 0 : -1) : undefined}
                onClick={() => mobile ? onToggle(menu.id) : onDesktopToggle(menu.id)}
              >
                <span>{menu.name}</span>
                <span className="submenu-chevron" aria-hidden="true" />
              </button>
            ) : href ? (
              <a
                href={href}
                aria-haspopup={hasChildren ? "true" : undefined}
                aria-expanded={hasChildren ? expanded : undefined}
                tabIndex={mobile ? (open ? 0 : -1) : undefined}
                onClick={mobile
                  ? onNavigate
                  : isDesktopRoot && hasChildren
                    ? (event) => {
                      event.preventDefault();
                      onDesktopToggle(menu.id);
                    }
                    : undefined}
              >
                {menu.name}
                {hasChildren && <span className="submenu-chevron" aria-hidden="true" />}
              </a>
            ) : (
              <span className="menu-label">{menu.name}</span>
            )}
            {showChildren && (
              <div className="submenu" id={submenuId}>
                {href && (mobile || isDesktopRoot) && (
                  <a
                    className="submenu-view-all"
                    href={href}
                    onClick={mobile ? onNavigate : undefined}
                    tabIndex={mobile ? (open ? 0 : -1) : undefined}
                  >
                    View all {menu.name}
                  </a>
                )}
                <MenuLinks
                  menus={children}
                  className="submenu-item"
                  mobile={mobile}
                  open={open}
                  expandedMenuIds={expandedMenuIds}
                  onToggle={onToggle}
                  hoveredDesktopMenuId={hoveredDesktopMenuId}
                  clickedDesktopMenuId={clickedDesktopMenuId}
                  dismissedHoverMenuId={dismissedHoverMenuId}
                  onDesktopToggle={onDesktopToggle}
                  onDesktopHover={onDesktopHover}
                  onDesktopLeave={onDesktopLeave}
                  onNavigate={onNavigate}
                />
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

function AccountMenuIcon({ icon }: { icon?: string | null }) {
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

/** The header: links on wide screens, a full-screen menu on phones; a frosted backing once the page moves. */
export function Header() {
  const { count, setBagOpen, wishlistCount, setWishlistOpen } = useStore();
  const [solid, setSolid] = useState(false);
  /** Announcement bar: visible only at the very top, and until the user closes it. */
  const [atTop, setAtTop] = useState(true);
  const [annClosed, setAnnClosed] = useState(false);
  /** Tablet and phone: scrolling down swaps the full header for a compact back + search bar; scrolling up brings it back. */
  const [compact, setCompact] = useState(false);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [accountMenuMode, setAccountMenuMode] = useState<"closed" | "hover" | "click">("closed");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [menus, setMenus] = useState(DEFAULT_MENUS);
  const [profileMenus, setProfileMenus] = useState<MenuItem[]>([]);
  const [expandedMenuIds, setExpandedMenuIds] = useState<Set<string>>(() => new Set());
  const [hoveredDesktopMenuId, setHoveredDesktopMenuId] = useState<string | null>(null);
  const [clickedDesktopMenuId, setClickedDesktopMenuId] = useState<string | null>(null);
  const [dismissedHoverMenuId, setDismissedHoverMenuId] = useState<string | null>(null);
  const accountMenuOpen = accountMenuMode === "hover" || accountMenuMode === "click";
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const safeWishlistCount = hydrated ? wishlistCount : 0;
  const safeBagCount = hydrated ? count : 0;

  useEffect(() => {
    let active = true;
    const syncAuthentication = () => {
      const hasTokens = Boolean(
        localStorage.getItem("access") && localStorage.getItem("refresh"),
      );
      if (!hasTokens) {
        if (active) setIsAuthenticated(false);
        return;
      }
      setIsAuthenticated(true);
      void ensureValidAccessToken().then((validToken) => {
        if (active) setIsAuthenticated(Boolean(validToken));
      });
    };

    syncAuthentication();
    window.addEventListener("storage", syncAuthentication);
    window.addEventListener(AUTH_EVENT, syncAuthentication);
    return () => {
      active = false;
      window.removeEventListener("storage", syncAuthentication);
      window.removeEventListener(AUTH_EVENT, syncAuthentication);
    };
  }, []);

  const completeLogout = () => {
    clearAuthTokens();
    setIsAuthenticated(false);
    setAccountMenuMode("click");
  };

  const logout = async () => {
    const refresh = localStorage.getItem("refresh");
    if (!refresh) {
      completeLogout();
      return;
    }

    setLogoutError("");
    setIsLoggingOut(true);
    try {
      const response = await fetch(`${API_BASE_URL}/logout/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
      });
      const data: unknown = await response.json();
      const message = responseMessage(data, "Unable to log out. Please try again.");

      if (!response.ok) {
        if (message.toLowerCase().includes("invalid or expired refresh token")) {
          completeLogout();
          return;
        }
        throw new Error(message);
      }

      if (!isRecord(data) || data.success !== true) {
        throw new Error(message);
      }

      completeLogout();
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "Unable to log out. Please try again.");
    } finally {
      setIsLoggingOut(false);
    }
  };

  const toggleMenu = (id: number | string) => {
    setExpandedMenuIds((current) => {
      const next = new Set(current);
      const key = String(id);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleDesktopMenu = (id: number | string) => {
    const key = String(id);
    if (clickedDesktopMenuId === key) {
      setClickedDesktopMenuId(null);
      if (hoveredDesktopMenuId === key) setDismissedHoverMenuId(key);
    } else {
      setClickedDesktopMenuId(key);
      setDismissedHoverMenuId(null);
    }
  };
  const hoverDesktopMenu = (id: number | string) => {
    setHoveredDesktopMenuId(String(id));
    setClickedDesktopMenuId(null);
    setDismissedHoverMenuId(null);
  };
  const leaveDesktopMenu = (id: number | string) => {
    const key = String(id);
    setHoveredDesktopMenuId((current) => current === key ? null : current);
    setClickedDesktopMenuId((current) => current === key ? null : current);
    setDismissedHoverMenuId((current) => current === key ? null : current);
  };

  useEffect(() => {
    let active = true;
    const loadMenus = async () => {
      try {
        const data = await fetchMenuItems();
        if (active) {
          setMenus(filterMenuItemsByDisplay(data, 1));
          const accountParents = filterMenuItemsByDisplay(data, 3);
          const dynamicSubMenus = accountParents.flatMap((m) => m.sub_menus ?? []);
          setProfileMenus(dynamicSubMenus);
        }
      } catch (error) {
        if (active) {
          console.error("Unable to load navigation menus:", error);
        }
      }
    };

    void loadMenus();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const on = () => {
      const y = scrollY;
      setSolid(y > 40);
      setAtTop(y < 80);
      setCompact(false);
    };
    on(); addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    if (!open) return;
    const lenis = (window as unknown as { __lenis?: { stop(): void; start(): void } }).__lenis;
    lenis?.stop(); document.documentElement.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", esc);
    return () => { lenis?.start(); document.documentElement.style.overflow = ""; removeEventListener("keydown", esc); };
  }, [open]);

  return (
    <>
    <header className={`top${solid ? " solid" : ""}${compact ? " is-compact" : ""}`}>
      <div className={`announcement${atTop && !annClosed ? "" : " is-hidden"}`} aria-hidden={!(atTop && !annClosed)}>
        <span>Free Shipping Sitewide on Every Order.</span>
        <strong>Don&apos;t Miss Out!</strong>
        <button type="button" className="ann-close" aria-label="Close announcement" tabIndex={atTop && !annClosed ? 0 : -1} onClick={() => setAnnClosed(true)}>
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </div>
      <div className="header-compact" aria-hidden={!compact}>
        <button type="button" className="hc-back" aria-label="Go back" tabIndex={compact ? 0 : -1} onClick={() => (history.length > 1 ? router.back() : router.push("/"))}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6" /></svg>
        </button>
        <button type="button" className="hc-field" tabIndex={compact ? 0 : -1} onClick={() => window.dispatchEvent(new Event("pacific:open-search"))}>
          <span>Search...</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></svg>
        </button>
        <button type="button" className="icon-button wishlist" tabIndex={compact ? 0 : -1} aria-label={`Wishlist, ${safeWishlistCount} saved items`} aria-pressed={safeWishlistCount > 0} onClick={() => setWishlistOpen(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 8.8 2.7Z" /></svg>
          {safeWishlistCount > 0 ? <b>{safeWishlistCount}</b> : null}
        </button>
        <button type="button" className="bag" tabIndex={compact ? 0 : -1} aria-label={`Bag, ${safeBagCount} items`} onClick={() => setBagOpen(true)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></svg>
          {safeBagCount > 0 ? <b>{safeBagCount}</b> : null}
        </button>
      </div>
      <div className="header-main">
        <Link className="brand" href="/">PACIFIC<i>.</i></Link>
        <nav aria-label="Main">
          <MenuLinks
            menus={menus}
            className="nav-item"
            expandedMenuIds={expandedMenuIds}
            onToggle={toggleMenu}
            hoveredDesktopMenuId={hoveredDesktopMenuId}
            clickedDesktopMenuId={clickedDesktopMenuId}
            dismissedHoverMenuId={dismissedHoverMenuId}
            onDesktopToggle={toggleDesktopMenu}
            onDesktopHover={hoverDesktopMenu}
            onDesktopLeave={leaveDesktopMenu}
          />
        </nav>
        <div className="icons">
          <HeaderSearch />
          <button
            type="button"
            className="icon-button wishlist"
            aria-label={`Wishlist, ${safeWishlistCount} saved items`}
            aria-pressed={safeWishlistCount > 0}
            onClick={() => setWishlistOpen(true)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.8c0 5.2-8.8 11-8.8 11s-8.8-5.8-8.8-11A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 8.8 2.7Z" /></svg>
            {safeWishlistCount > 0 ? <b>{safeWishlistCount}</b> : null}
          </button>
          <div
            className={`account-menu${accountMenuOpen ? " is-open" : ""}`}
            onMouseEnter={() => setAccountMenuMode((current) => current === "click" ? current : "hover")}
            onMouseLeave={() => setAccountMenuMode((current) => current === "click" ? current : "closed")}
          >
            <button
              type="button"
              className="icon-button"
              aria-label="Account"
              aria-haspopup="true"
              aria-expanded={accountMenuOpen}
              aria-controls="account-submenu"
              onClick={() => setAccountMenuMode((current) => {
                if (current === "click") return "closed";
                return "click";
              })}
              onKeyDown={(event) => {
                if (event.key === "Escape") setAccountMenuMode("closed");
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="10" r="3.2" /><path d="M6.5 18.2c1.4-2 3.3-3 5.5-3s4.1 1 5.5 3" /></svg>
            </button>
            <div className="account-submenu" id="account-submenu">
              {(() => {
                const authItems = profileMenus.filter((item) => item.icon !== "support" && item.slug !== "profile-support");
                const supportItems = profileMenus.filter((item) => item.icon === "support" || item.slug === "profile-support");
                return (
                  <>
                    {isAuthenticated ? (
                      <>
                        {authItems.map((item) => (
                          <Link key={item.id} href={item.app_link || "/profile"}>
                            <AccountMenuIcon icon={item.icon} />
                            <span>{item.name}</span>
                          </Link>
                        ))}
                        <button className="account-submenu-action" type="button" disabled={isLoggingOut} onClick={() => void logout()}>
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5" />
                            <path d="m10 16 4-4-4-4m4 4H3" />
                          </svg>
                          <span>{isLoggingOut ? "Logging out..." : "Log out"}</span>
                        </button>
                        {logoutError && <p className="account-submenu-error" role="alert">{logoutError}</p>}
                      </>
                    ) : (
                      <Link href="/login">
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5" />
                          <path d="m10 16 4-4-4-4m4 4H3" />
                        </svg>
                        <span>Login</span>
                      </Link>
                    )}
                    {supportItems.map((item) => (
                      <Link key={item.id} className="account-submenu-support" href={item.app_link || "/customer-care"}>
                        <AccountMenuIcon icon={item.icon || "support"} />
                        <span>{item.name}</span>
                      </Link>
                    ))}
                  </>
                );
              })()}
            </div>
          </div>
          <button type="button" className="bag" aria-label={`Bag, ${safeBagCount} items`} onClick={() => setBagOpen(true)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6L5 8Z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></svg>
            {safeBagCount > 0 ? <b>{safeBagCount}</b> : null}
          </button>
          <button type="button" className="menu-btn" aria-label={open ? "Close menu" : "Menu"} aria-expanded={open} aria-controls="menu" onClick={() => setOpen((o) => !o)}><i /><i /></button>
        </div>
      </div>
      <nav id="menu" className={`menu${open ? " open" : ""}`} aria-label="Menu" aria-hidden={!open}>
        <button
          type="button"
          className="menu-close"
          aria-label="Close menu"
          tabIndex={open ? 0 : -1}
          onClick={() => setOpen(false)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
        <MenuLinks
          menus={menus}
          className="menu-item"
          mobile
          open={open}
          expandedMenuIds={expandedMenuIds}
          onToggle={toggleMenu}
          hoveredDesktopMenuId={hoveredDesktopMenuId}
          clickedDesktopMenuId={clickedDesktopMenuId}
          dismissedHoverMenuId={dismissedHoverMenuId}
          onDesktopToggle={toggleDesktopMenu}
          onDesktopHover={hoverDesktopMenu}
          onDesktopLeave={leaveDesktopMenu}
          onNavigate={() => {
            setOpen(false);
            setExpandedMenuIds(new Set());
          }}
        />
        <p>New pieces every Friday · Small runs</p>
      </nav>
    </header>
    <MobileBottomNav />
    </>
  );
}
