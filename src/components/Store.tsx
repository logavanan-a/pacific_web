"use client";

import {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { PRODUCTS } from "@/data/products";
import { getAuthHeaders } from "@/lib/clientSession";
import { ProductView } from "@/components/ProductView";
import { Bag } from "@/components/Bag";
import { PageAnimator } from "@/components/PageAnimator";
import { WishlistModal } from "@/components/WishlistModal";
import { CheckoutModal, type CheckoutItem } from "@/components/CheckoutModal";

/**
 * Everything the sections share: smooth scrolling, the bag (lines, the drawer), wishlist (items, modal) and product view.
 * Persists both bag and wishlist to localStorage and syncs across browser tabs.
 */
export type Line = {
  product: string;
  colour: string;
  size: string;
  qty: number;
  name?: string;
  price?: number;
  mrp?: number;
  image?: string;
  subtitle?: string;
  tint?: string;
  slug?: string;
};

export type WishlistItem = {
  slug: string;
  name?: string;
  price?: number;
  size?: string;
  sku?: string;
  image?: string;
  subtitle?: string;
};

type Opened = { product: string; colour: string; from: DOMRect | null } | null;
type Store = {
  lines: Line[];
  count: number;
  wishlist: WishlistItem[];
  wishlistCount: number;
  wishlistOpen: boolean;
  setWishlistOpen: (v: boolean) => void;
  isWishlisted: (slug: string) => boolean;
  toggleWishlist: (slug: string, item?: Omit<WishlistItem, "slug">) => void;
  removeFromWishlist: (slug: string) => void;
  moveToBag: (slug: string) => void;
  add: (product: string, colour: string, size: string, from: HTMLElement | null) => void;
  addItem: (item: Omit<Line, "qty">, qty?: number, from?: HTMLElement | null) => void;
  setQty: (i: number, qty: number) => void;
  bagOpen: boolean;
  setBagOpen: (v: boolean) => void;
  openCheckout: (items: CheckoutItem[], source: "buy-now" | "bag") => void;
  openProduct: (product: string, colour: string, from: HTMLElement | null) => void;
};

const BAG_STORAGE_KEY = "fieldday:bag";
const BAG_EVENT = "fieldday:bag-change";
const WISHLIST_STORAGE_KEY = "fieldday:wishlist";
const WISHLIST_EVENT = "fieldday:wishlist";

const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

function readStorage(key: string): string {
  try {
    return localStorage.getItem(key) ?? "[]";
  } catch {
    return "[]";
  }
}

function writeStorage(key: string, eventName: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event(eventName));
  } catch {
    // Ignore storage errors (private mode / quota).
  }
}

function parseLines(raw: string): Line[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is Line => (
      typeof item === "object"
      && item !== null
      && typeof (item as Line).product === "string"
      && typeof (item as Line).colour === "string"
      && typeof (item as Line).size === "string"
      && typeof (item as Line).qty === "number"
      && (item as Line).qty > 0
    ));
  } catch {
    return [];
  }
}

function parseWishlist(raw: string): WishlistItem[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const items: WishlistItem[] = [];
    for (const entry of parsed) {
      if (typeof entry === "string" && entry.trim()) {
        items.push({ slug: entry.trim() });
      } else if (
        typeof entry === "object"
        && entry !== null
        && typeof (entry as WishlistItem).slug === "string"
        && (entry as WishlistItem).slug.trim()
      ) {
        items.push(entry as WishlistItem);
      }
    }
    return items.filter(
      (item, index) => items.findIndex((other) => other.slug === item.slug) === index,
    );
  } catch {
    return [];
  }
}

function subscribeStorage(eventName: string) {
  return (onChange: () => void) => {
    window.addEventListener("storage", onChange);
    window.addEventListener(eventName, onChange);
    return () => {
      window.removeEventListener("storage", onChange);
      window.removeEventListener(eventName, onChange);
    };
  };
}

function flyToBag(from: HTMLElement, done: () => void) {
  const bag = document.querySelector(".bag");
  if (!bag || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    done();
    return;
  }
  const a = from.getBoundingClientRect();
  const b = bag.getBoundingClientRect();
  const fly = from.cloneNode(true) as HTMLElement;
  Object.assign(fly.style, {
    position: "fixed",
    left: `${a.left}px`,
    top: `${a.top}px`,
    width: `${a.width}px`,
    height: `${a.height}px`,
    margin: "0",
    zIndex: "300",
    borderRadius: "20px",
    overflow: "hidden",
    pointerEvents: "none",
    transform: "none",
    opacity: "1",
  });
  document.body.appendChild(fly);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2);
  const dy = b.top + b.height / 2 - (a.top + a.height / 2);
  gsap.timeline({ onComplete: () => { fly.remove(); done(); } })
    .to(fly, { x: dx, duration: 0.85, ease: "power1.inOut" }, 0)
    .to(fly, { y: dy, duration: 0.85, ease: "back.in(1.4)" }, 0)
    .to(fly, { scale: 0.06, rotation: 18, borderRadius: "50%", duration: 0.85, ease: "power2.in" }, 0);
}

const subscribeBag = subscribeStorage(BAG_EVENT);
const subscribeWishlist = subscribeStorage(WISHLIST_EVENT);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const bagSnapshot = useSyncExternalStore(
    subscribeBag,
    () => readStorage(BAG_STORAGE_KEY),
    () => "[]",
  );
  const wishlistSnapshot = useSyncExternalStore(
    subscribeWishlist,
    () => readStorage(WISHLIST_STORAGE_KEY),
    () => "[]",
  );
  const lines = useMemo(() => parseLines(bagSnapshot), [bagSnapshot]);
  const wishlist = useMemo(() => parseWishlist(wishlistSnapshot), [wishlistSnapshot]);
  const [bagOpen, setBagOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [checkoutState, setCheckoutState] = useState<{
    items: CheckoutItem[];
    source: "buy-now" | "bag";
  } | null>(null);
  const [opened, setOpened] = useState<Opened>(null);
  const [note, setNote] = useState("");
  const noteTimerRef = useRef<number | null>(null);

  const showNote = useCallback((message: string) => {
    setNote(message);
    if (noteTimerRef.current !== null) {
      window.clearTimeout(noteTimerRef.current);
    }
    noteTimerRef.current = window.setTimeout(() => setNote(""), 2400);
  }, []);

  useEffect(() => () => {
    if (noteTimerRef.current !== null) {
      window.clearTimeout(noteTimerRef.current);
    }
  }, []);

  // smooth scrolling for the whole page, kept in step with ScrollTrigger
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // allowNestedScroll: popups and side panels keep scrolling while the page behind them is stopped
    const lenis = new Lenis({ lerp: 0.085, allowNestedScroll: true });
    (window as unknown as { __lenis?: Lenis }).__lenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  // no page scrolling under the product view, bag, wishlist or checkout modal
  useEffect(() => {
    const l = (window as unknown as { __lenis?: Lenis }).__lenis;
    if (opened || bagOpen || wishlistOpen || checkoutState) l?.stop();
    else l?.start();
    document.documentElement.classList.toggle("locked", !!opened || bagOpen || wishlistOpen || !!checkoutState);
  }, [opened, bagOpen, wishlistOpen, checkoutState]);

  const addItem = useCallback((item: Omit<Line, "qty">, qty = 1, from: HTMLElement | null = null) => {
    const amount = Math.max(1, Math.floor(qty));
    const done = () => {
      const current = parseLines(readStorage(BAG_STORAGE_KEY));
      const i = current.findIndex(
        (l) => l.product === item.product && l.colour === item.colour && l.size === item.size,
      );
      const next = i < 0
        ? [...current, { ...item, qty: amount }]
        : current.map((l, k) => (k === i ? { ...l, ...item, qty: l.qty + amount } : l));
      writeStorage(BAG_STORAGE_KEY, BAG_EVENT, next);
      const bag = document.querySelector(".bag");
      if (bag) gsap.fromTo(bag, { scale: 1.35 }, { scale: 1, duration: 0.6, ease: "elastic.out(1, 0.4)" });
      const demo = PRODUCTS.find((p) => p.id === item.product);
      const label = item.name ?? demo?.name ?? item.product;
      const suffix = item.size ? `, ${item.size}` : "";
      showNote(`${label}${suffix} is in your bag`);
    };
    if (from) flyToBag(from, done);
    else done();
  }, [showNote]);

  const add = useCallback((product: string, colour: string, size: string, from: HTMLElement | null) => {
    addItem({ product, colour, size }, 1, from);
  }, [addItem]);

  const setQty = useCallback((i: number, qty: number) => {
    const current = parseLines(readStorage(BAG_STORAGE_KEY));
    const next = qty <= 0
      ? current.filter((_, k) => k !== i)
      : current.map((l, k) => (k === i ? { ...l, qty } : l));
    writeStorage(BAG_STORAGE_KEY, BAG_EVENT, next);
  }, []);

  const isWishlisted = useCallback(
    (slug: string) => wishlist.some((item) => item.slug === slug),
    [wishlist],
  );

  const toggleWishlist = useCallback((slug: string, item?: Omit<WishlistItem, "slug">) => {
    if (!slug) return;
    const current = parseWishlist(readStorage(WISHLIST_STORAGE_KEY));
    const exists = current.some((entry) => entry.slug === slug);
    const next = exists
      ? current.filter((entry) => entry.slug !== slug)
      : [{ slug, ...item }, ...current];
    writeStorage(WISHLIST_STORAGE_KEY, WISHLIST_EVENT, next);
    showNote(exists ? "Removed from wishlist" : "Saved to wishlist");
    const headers = getAuthHeaders();
    if (exists) {
      void fetch(`/api/wishlist/${encodeURIComponent(slug)}`, { method: "DELETE", headers }).catch(() => {});
    } else {
      void fetch("/api/wishlist", {
        method: "POST",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify({ product_slug: slug, size: item?.size ?? "" }),
      }).catch(() => {});
    }
  }, [showNote]);

  const removeFromWishlist = useCallback((slug: string) => {
    const current = parseWishlist(readStorage(WISHLIST_STORAGE_KEY));
    const next = current.filter((entry) => entry.slug !== slug);
    writeStorage(WISHLIST_STORAGE_KEY, WISHLIST_EVENT, next);
    showNote("Removed from wishlist");
    void fetch(`/api/wishlist/${encodeURIComponent(slug)}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    }).catch(() => {});
  }, [showNote]);

  const moveToBag = useCallback((slug: string) => {
    const current = parseWishlist(readStorage(WISHLIST_STORAGE_KEY));
    const target = current.find((entry) => entry.slug === slug);
    if (!target) return;
    const size = target.size ?? "";
    const subtitleParts = [size, target.sku].filter(Boolean);
    addItem(
      {
        product: target.slug,
        colour: "default",
        size,
        name: target.name ?? target.slug,
        price: typeof target.price === "number" && Number.isFinite(target.price) ? target.price : 0,
        image: target.image,
        subtitle: target.subtitle ?? subtitleParts.join(" · "),
        tint: "#f0f0f0",
        slug: target.slug,
      },
      1,
      null,
    );
    const next = current.filter((entry) => entry.slug !== slug);
    writeStorage(WISHLIST_STORAGE_KEY, WISHLIST_EVENT, next);
    void fetch(`/api/wishlist/${encodeURIComponent(slug)}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    }).catch(() => {});
  }, [addItem]);

  const openCheckout = useCallback((items: CheckoutItem[], source: "buy-now" | "bag") => {
    if (!items.length) return;
    setBagOpen(false);
    setWishlistOpen(false);
    setCheckoutState({ items, source });
  }, []);

  const handleOrderComplete = useCallback((orderId: string, source: "buy-now" | "bag") => {
    if (source === "bag") {
      writeStorage(BAG_STORAGE_KEY, BAG_EVENT, []);
    }
    showNote(`Order ${orderId} confirmed`);
  }, [showNote]);

  const openProduct = useCallback(
    (product: string, colour: string, from: HTMLElement | null) =>
      setOpened({ product, colour, from: from?.getBoundingClientRect() ?? null }),
    [],
  );

  const count = lines.reduce((n, l) => n + l.qty, 0);
  const wishlistCount = wishlist.length;

  return (
    <Ctx.Provider
      value={{
        lines,
        count,
        wishlist,
        wishlistCount,
        wishlistOpen,
        setWishlistOpen,
        isWishlisted,
        toggleWishlist,
        removeFromWishlist,
        moveToBag,
        add,
        addItem,
        setQty,
        bagOpen,
        setBagOpen,
        openCheckout,
        openProduct,
      }}
    >
      {children}
      <Suspense fallback={null}>
        <PageAnimator />
      </Suspense>
      {opened ? <ProductView start={opened} onClose={() => setOpened(null)} /> : null}
      <Bag />
      {wishlistOpen ? <WishlistModal /> : null}
      {checkoutState ? (
        <CheckoutModal
          initialItems={checkoutState.items}
          source={checkoutState.source}
          onClose={() => setCheckoutState(null)}
          onOrderComplete={handleOrderComplete}
        />
      ) : null}
      <p className={`note${note ? " on" : ""}`} role="status" aria-live="polite">{note}</p>
    </Ctx.Provider>
  );
}
