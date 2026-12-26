"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  BRAND,
  LOOKBOOK,
  PRODUCTS,
  TYPES,
  byId,
} from "@/data/products";
import { staticImage } from "@/lib/asset";
import { useStore } from "@/components/Store";
import { Spinner } from "@/components/Spinner";
import { CategoryFilter } from "@/components/CategoryFilter";
import { CardHeartButton } from "@/components/CardHeartButton";

const imageUrl = (name: string, small = false) =>
  staticImage(`${name}${small ? "-sm" : ""}.webp`);

type StoreProduct = {
  id: string;
  name: string;
  category: string;
  price: string | number;
  mrp?: string | number;
  discountPercentage: number;
  isNewArrival: boolean;
  colourName: string;
  imageUrl: string;
  code?: string;
};

type ShopItem = {
  key: string;
  product: string;
  name: string;
  price: string | number;
  mrp?: string | number;
  discountPercentage?: number;
  isNewArrival?: boolean;
  type: string;
  colourName: string;
  imageUrl: string;
  colourId?: string;
  tint?: string;
  code?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (isRecord(value)) {
    const nested = value.name ?? value.title ?? value.label;
    return typeof nested === "string" ? nested.trim() : "";
  }
  return "";
}

function normalizeStoreProduct(value: unknown, index: number): StoreProduct | null {
  if (!isRecord(value)) return null;

  const name = readText(value.name);
  if (!name) return null;

  const variants = Array.isArray(value.variants)
    ? value.variants.filter(isRecord)
    : [];
  const availableVariant = variants.find((variant) => variant.available !== false) ?? variants[0];
  const price = value.price
    ?? value.selling_price
    ?? value.amount
    ?? availableVariant?.price;

  if (typeof price !== "string" && typeof price !== "number") return null;

  const images = Array.isArray(value.images)
    ? value.images.filter(isRecord)
    : [];
  const primaryImage = images.find((image) => image.is_primary === true) ?? images[0];
  const imageValue = primaryImage?.image ?? primaryImage?.url ?? value.image ?? value.image_url;
  const rawImageUrl = readText(imageValue);
  let imageUrl = rawImageUrl;
  if (rawImageUrl) {
    try {
      imageUrl = new URL(rawImageUrl, window.location.origin).toString();
    } catch {
      imageUrl = rawImageUrl;
    }
  }

  const mrpValue = value.mrp ?? availableVariant?.mrp;
  const priceNum = Number(price);
  const mrpNum = Number(mrpValue);
  const rawDisc = Number(availableVariant?.discount_percentage ?? value.discount_percentage);
  const discountPercentage = Number.isFinite(rawDisc) && rawDisc > 0
    ? Math.round(rawDisc)
    : Number.isFinite(priceNum) && Number.isFinite(mrpNum) && mrpNum > priceNum
      ? Math.round(((mrpNum - priceNum) / mrpNum) * 100)
      : 0;
  const color = readText(availableVariant?.color);
  return {
    id: readText(value.slug) || readText(value.id) || `${name}-${index}`,
    name,
    category: readText(value.category) || "Shirts",
    price,
    mrp: typeof mrpValue === "string" || typeof mrpValue === "number" ? mrpValue : undefined,
    discountPercentage,
    isNewArrival: value.is_new_arrival === true,
    colourName: color,
    imageUrl,
    code: readText(value.product_code),
  };
}

type PaginatedStoreProducts = {
  items: StoreProduct[];
  count: number;
  hasMore: boolean;
};

async function loadStoreProducts(
  limit: number,
  offset: number,
  category?: string,
): Promise<PaginatedStoreProducts> {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  if (category && category !== "All") {
    params.set("category", category);
  }
  const response = await fetch(`/api/products?${params.toString()}`);
  if (!response.ok) throw new Error(`Products API returned ${response.status}`);

  const data: unknown = await response.json();
  const records = Array.isArray(data)
    ? data
    : isRecord(data) && Array.isArray(data.results)
      ? data.results
      : isRecord(data) && Array.isArray(data.products)
        ? data.products
        : [];
  const items = records
    .map(normalizeStoreProduct)
    .filter((product): product is StoreProduct => product !== null);
  const count = isRecord(data) && typeof data.count === "number" ? data.count : items.length;
  const hasMore = isRecord(data) ? Boolean(data.next) : false;

  return { items, count, hasMore };
}

const EXCLUDED_CATEGORY_NAMES = new Set([
  "accessories",
  "footwear",
  "sneakers",
  "shoes",
  "loafers",
  "slides",
  "sandals",
  "espadrilles",
  "sunglasses",
  "socks",
  "bags",
  "card holder",
  "cufflinks",
  "belt",
  "caps",
  "cap",
  "perfume",
  "bracelet & chain",
  "shop all",
]);

async function loadCategoryNames(): Promise<string[]> {
  try {
    const response = await fetch("/api/categories");
    if (!response.ok) return [];
    const data: unknown = await response.json();
    const list = Array.isArray(data)
      ? data
      : isRecord(data) && Array.isArray(data.results)
        ? data.results
        : [];
    const names = list
      .map((entry) => (isRecord(entry) && typeof entry.name === "string" ? entry.name.trim() : ""))
      .filter((name) => Boolean(name) && !EXCLUDED_CATEGORY_NAMES.has(name.toLowerCase()));
    return Array.from(new Set(names));
  } catch {
    return [];
  }
}

function formatStorePrice(price: string | number): string {
  const numericPrice = typeof price === "number" ? price : Number(price);
  if (!Number.isFinite(numericPrice)) return String(price);

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(numericPrice).replace(/\.00$/, "");
}

type StudyColour = {
  slug: string;
  productCode: string;
  name: string;
  colourLabel: string;
  swatch: string;
  price: number;
  imageUrl: string;
};

function inferSwatch(code: string, name: string): { label: string; hex: string } {
  const c = code.toUpperCase();
  const n = name.toLowerCase();
  if (c.endsWith("-MR") || n.includes("maroon")) return { label: "Maroon", hex: "#7a1c28" };
  if (c.endsWith("-NY") || n.includes("navy")) return { label: "Navy", hex: "#1d2d44" };
  if (c.endsWith("-OL") || n.includes("olive")) return { label: "Olive", hex: "#556b2f" };
  if (c.endsWith("-BK") || n.includes("black")) return { label: "Black", hex: "#171717" };
  if (c.endsWith("-OW") || n.includes("off white")) return { label: "Off White", hex: "#f5f3ee" };
  if (c.endsWith("-WH") || n.includes("white")) return { label: "White", hex: "#f8fafc" };
  if (c.endsWith("-BG") || n.includes("beige")) return { label: "Beige", hex: "#d6c6b2" };
  if (c.endsWith("-GY") || n.includes("grey")) return { label: "Grey", hex: "#6b7280" };
  if (c.endsWith("-BL") || n.includes("blue")) return { label: "Blue", hex: "#3b82f6" };
  if (c.endsWith("-GR") || n.includes("green")) return { label: "Green", hex: "#15803d" };
  if (c.endsWith("-PC") || n.includes("peach")) return { label: "Peach", hex: "#f4bfa8" };
  return { label: code.split("-").pop() || "Colour", hex: "#4b5563" };
}

function TryOnSection() {
  const root = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [activeIndex, setActiveIndex] = useState(0);
  const [dbColours, setDbColours] = useState<StudyColour[]>([]);
  const { add, addItem } = useStore();
  const fallbackProduct = byId("crewneck");
  const count = dbColours.length || fallbackProduct.colours.length;
  const safeIndex = Math.min(activeIndex, count - 1);
  const activeDb = dbColours[safeIndex];
  const fallbackColour = fallbackProduct.colours[safeIndex % fallbackProduct.colours.length];

  useEffect(() => {
    let active = true;
    fetch("/api/products/acacia-mr")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (!active || !isRecord(data) || !Array.isArray(data.related_colors)) return;
        const parsed: StudyColour[] = [];
        for (const item of data.related_colors) {
          if (!isRecord(item)) continue;
          const slug = readText(item.slug);
          const productCode = readText(item.product_code);
          const name = readText(item.name);
          const imageUrl = readText(item.image_url);
          const price = Number(item.price ?? 0);
          if (!slug || !name || !imageUrl) continue;
          const swatchInfo = inferSwatch(productCode, name);
          parsed.push({
            slug,
            productCode,
            name,
            colourLabel: swatchInfo.label,
            swatch: swatchInfo.hex,
            price,
            imageUrl,
          });
        }
        if (parsed.length >= 2) setDbColours(parsed);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const element = root.current;
    if (!element) return;

    gsap.registerPlugin(ScrollTrigger);
    const trigger = ScrollTrigger.create({
      trigger: element,
      start: "top top",
      end: "bottom bottom",
      onUpdate: ({ progress }) => {
        const nextIndex = Math.min(count - 1, Math.floor(progress * count));
        setActiveIndex((current) => (current === nextIndex ? current : nextIndex));
      },
    });

    return () => trigger.kill();
  }, [count]);

  return (
    <section className="try" ref={root} aria-label="Colour story">
      <div className="try-stage">
        <div className="try-back" aria-hidden="true">
          <div className="try-words"><p>PACIFIC</p></div>
        </div>
        <div className="try-side try-left">
          <p className="eyebrow">One good thing, {count === 3 ? "three" : count} ways</p>
          <h2>Pick your<br />own colour.</h2>
          <p>
            {activeDb
              ? "Relaxed fit crafted for everyday comfort. Switch shades as you scroll."
              : "Heavyweight loopback cotton. A relaxed fit that gets better with every wear."}
          </p>
        </div>
        <div
          className="try-frame"
          ref={frame}
          style={{ background: activeDb ? "#efeee9" : fallbackProduct.tint, cursor: activeDb ? "pointer" : undefined }}
          onClick={activeDb ? () => router.push(`/products/${encodeURIComponent(activeDb.slug)}`) : undefined}
        >
          {dbColours.length
            ? dbColours.map((item, index) => (
                <Image
                  key={item.slug}
                  className={`try-layer${index === safeIndex ? " on" : ""}`}
                  src={item.imageUrl}
                  alt={index === safeIndex ? `${item.name} in ${item.colourLabel}` : ""}
                  style={{ zIndex: index === safeIndex ? 2 : 1 }}
                  fill
                  sizes="(max-width: 760px) 60vw, 35vw"
                  unoptimized
                />
              ))
            : fallbackProduct.colours.map((item, index) => (
                <Image
                  key={item.id}
                  className={`try-layer${index === safeIndex ? " on" : ""}`}
                  src={imageUrl(item.img)}
                  alt={index === safeIndex ? `${fallbackProduct.name} in ${item.name}` : ""}
                  style={{ zIndex: index === safeIndex ? 2 : 1 }}
                  fill
                  sizes="(max-width: 760px) 60vw, 35vw"
                />
              ))}
        </div>
        <div className="try-side try-right" aria-live="polite">
          <p className="eyebrow">The colour study</p>
          <p className="try-name">
            {activeDb ? (activeDb.productCode || activeDb.name) : fallbackProduct.name}
          </p>
          <p className="try-colour">
            <i style={{ background: activeDb ? activeDb.swatch : fallbackColour.swatch }} />
            {activeDb ? activeDb.colourLabel : fallbackColour.name}
          </p>
          <p className="try-price">
            {activeDb ? formatStorePrice(activeDb.price) : `${BRAND.currency}${fallbackProduct.price}`}
          </p>
          <button
            className="btn"
            type="button"
            onClick={() => {
              if (activeDb) {
                addItem(
                  {
                    product: activeDb.slug,
                    slug: activeDb.slug,
                    colour: activeDb.colourLabel,
                    size: "M",
                    name: activeDb.name,
                    price: activeDb.price,
                    image: activeDb.imageUrl,
                    subtitle: activeDb.productCode,
                  },
                  1,
                  frame.current,
                );
              } else {
                add(fallbackProduct.id, fallbackColour.id, "M", frame.current);
              }
            }}
          >
            Add to bag
          </button>
          <ul className="try-dots" aria-label="Available colours">
            {(dbColours.length ? dbColours : fallbackProduct.colours).map((item, index) => {
              const key = "slug" in item ? item.slug : item.id;
              const label = "colourLabel" in item ? item.colourLabel : item.name;
              return (
                <li
                  className={index === safeIndex ? "on" : ""}
                  key={key}
                  aria-label={label}
                  aria-current={index === safeIndex ? "true" : undefined}
                  style={{ cursor: "pointer" }}
                  onClick={() => setActiveIndex(index)}
                />
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

function LookbookSection() {
  const { openProduct } = useStore();
  const [activeSpot, setActiveSpot] = useState<number | null>(null);

  return (
    <section className="lookbook" id="lookbook" aria-labelledby="lookbook-title">
      <header className="lb-head">
        <h2 id="lookbook-title">
          <span className="small">A day off,</span>
          <span className="big">IN SIX PLACES</span>
        </h2>
        <p>
          One day, everything in the drop, worn the way it&apos;s meant to be.
          Tap the dots to shop what he&apos;s wearing.
        </p>
      </header>
      <div className="lb-grid">
        {LOOKBOOK.map((moment, index) => {
          const product = byId(moment.spot.product);
          const colour = product.colours.find(
            (item) => item.id === moment.spot.colour,
          ) ?? product.colours[0];
          const isActive = activeSpot === index;

          return (
            <figure
              className={`lb-item ${moment.shape} n${index + 1}`}
              key={moment.img}
            >
              <span className="lb-time">{moment.time}</span>
              <div className="lb-frame">
                <Image
                  src={staticImage(`${moment.img}.webp`)}
                  alt={`${moment.place}, wearing ${product.name}`}
                  fill
                  sizes="(max-width: 760px) 100vw, (max-width: 1100px) 60vw, 50vw"
                />
                <button
                  className={`lb-dot${isActive ? " on" : ""}`}
                  type="button"
                  style={{
                    left: `${moment.spot.x}%`,
                    top: `${moment.spot.y}%`,
                  }}
                  aria-label={`${isActive ? "Hide" : "Shop"} ${product.name} in ${moment.place}`}
                  aria-expanded={isActive}
                  onClick={() => setActiveSpot(isActive ? null : index)}
                >
                  <i />
                </button>
                <button
                  className={`lb-tag${isActive ? " on" : ""}`}
                  type="button"
                  style={{
                    left: `${moment.spot.x}%`,
                    top: `${moment.spot.y}%`,
                  }}
                  tabIndex={isActive ? 0 : -1}
                  onClick={(event) => {
                    event.stopPropagation();
                    openProduct(product.id, colour.id, event.currentTarget);
                  }}
                >
                  <Image
                    src={imageUrl(colour.img, true)}
                    alt=""
                    width={46}
                    height={56}
                    sizes="46px"
                  />
                  <span>
                    <b>{product.name}</b>
                    <small>{colour.name}</small>
                  </span>
                  <em>{BRAND.currency}{product.price}</em>
                </button>
              </div>
              <figcaption className="lb-cap">
                <span>{moment.time}</span>
                <b>{moment.place}</b>
                <small>{product.name}, {colour.name}</small>
              </figcaption>
            </figure>
          );
        })}
      </div>
    </section>
  );
}

function DropGallery() {
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [galleryItems, setGalleryItems] = useState<StoreProduct[]>([]);

  useEffect(() => {
    let active = true;
    void loadStoreProducts(16, 0)
      .then((page) => {
        if (!active) return;
        const dressesOnly = page.items
          .filter((item) => Boolean(item.imageUrl) && !EXCLUDED_CATEGORY_NAMES.has(item.category.toLowerCase()))
          .slice(0, 8);
        setGalleryItems(dressesOnly);
      })
      .catch((error) => {
        console.error("Unable to load Field notes gallery:", error);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const container = section.current;
    const rail = track.current;
    if (!container || !rail || galleryItems.length === 0) return;

    gsap.registerPlugin(ScrollTrigger);
    const tween = gsap.to(rail, {
      x: () => -Math.max(0, rail.scrollWidth - window.innerWidth),
      ease: "none",
      scrollTrigger: {
        trigger: container,
        start: "top top",
        end: () => `+=${Math.max(1, rail.scrollWidth - window.innerWidth)}`,
        scrub: 1,
        pin: true,
        invalidateOnRefresh: true,
      },
    });
    ScrollTrigger.refresh();

    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, [galleryItems]);

  return (
    <section className="gallery" id="gallery" ref={section} aria-label="The latest drop">
      <div className="g-track" ref={track}>
        <div className="g-intro">
          <p className="eyebrow">Field notes / 001</p>
          <h2>Out for<br />the day.</h2>
          <p>Easy layers, heavyweight favourites, and the pieces that make the long way home worthwhile.</p>
        </div>
        {galleryItems.map((product, index) => {
          const href = `/products/${encodeURIComponent(product.id)}`;

          return (
            <article
              className="g-card"
              key={product.id}
              role="button"
              tabIndex={0}
              onClick={() => router.push(href)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  router.push(href);
                }
              }}
              aria-label={`View ${product.name}`}
            >
              <span className="g-no">{String(index + 1).padStart(2, "0")}</span>
              <div className="g-pic" style={{ background: "#efeee9" }}>
                <Image
                  src={product.imageUrl}
                  alt={product.name}
                  fill
                  sizes="(max-width: 760px) 70vw, 28vw"
                  unoptimized
                />
                <CardHeartButton
                  slug={product.id}
                  name={product.name}
                  price={product.price}
                  image={product.imageUrl}
                />
              </div>
              {product.code ? <p className="p-code">{product.code}</p> : null}
              <div className="g-meta">
                <b>{product.name}</b>
                <span className="price-stack">
                  {product.discountPercentage > 0 && product.mrp !== undefined && (
                    <s className="price-mrp">{formatStorePrice(product.mrp)}</s>
                  )}
                  <span>{formatStorePrice(product.price)}</span>
                </span>
              </div>
              <p className="g-sub">
                {product.category}
                {product.colourName ? ` · ${product.colourName}` : ""}
              </p>
            </article>
          );
        })}
        <div className="g-end">
          <p className="eyebrow">Your turn</p>
          <a className="btn" href="#shop">Shop the drop <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </section>
  );
}

const PAGE_SIZE = 16;

function ShopSection() {
  const [activeType, setActiveType] = useState("All");
  const [categoryNames, setCategoryNames] = useState<string[]>([]);
  const [apiProducts, setApiProducts] = useState<StoreProduct[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [apiLoading, setApiLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const { add, openProduct } = useStore();
  const router = useRouter();
  const types = useMemo(
    () => (categoryNames.length
      ? ["All", ...categoryNames]
      : ["All", ...new Set(apiProducts.map((product) => product.category).filter(Boolean))]),
    [apiProducts, categoryNames],
  );

  useEffect(() => {
    let active = true;
    void loadCategoryNames().then((names) => {
      if (active && names.length) setCategoryNames(names);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    void loadStoreProducts(PAGE_SIZE, 0, activeType)
      .then((page) => {
        if (!active) return;
        setApiProducts(page.items);
        setTotalCount(page.count);
        setHasMore(page.hasMore);
      })
      .catch((error) => {
        console.error("Unable to load homepage products:", error);
      })
      .finally(() => {
        if (active) setApiLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeType]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const page = await loadStoreProducts(PAGE_SIZE, apiProducts.length, activeType);
      setApiProducts((current) => {
        const seen = new Set(current.map((p) => p.id));
        return [...current, ...page.items.filter((p) => !seen.has(p.id))];
      });
      setTotalCount(page.count);
      setHasMore(page.hasMore);
    } catch (error) {
      console.error("Unable to load more homepage products:", error);
    } finally {
      setLoadingMore(false);
    }
  };

  const items = useMemo<ShopItem[]>(
    () => apiProducts.length
      ? apiProducts
        .map((item) => ({
          key: item.id,
          product: item.id,
          name: item.name,
          price: item.price,
          mrp: item.mrp,
          discountPercentage: item.discountPercentage,
          isNewArrival: item.isNewArrival,
          type: item.category,
          colourName: item.colourName,
          imageUrl: item.imageUrl,
          code: item.code,
        }))
      : PRODUCTS
        .flatMap((product) => product.colours.map((colour) => ({
          key: `${product.id}-${colour.id}`,
          product: product.id,
          name: product.name,
          price: product.price,
          type: product.type,
          colourName: colour.name,
          imageUrl: imageUrl(colour.img, true),
          colourId: colour.id,
          tint: product.tint,
        })))
        .filter((item) => activeType === "All" || item.type === activeType),
    [activeType, apiProducts],
  );

  return (
    <section className="shop" id="shop" aria-labelledby="shop-title">
      <header className="shop-head">
        <h2 id="shop-title">
          <span className="small">The good stuff</span>
          <span className="big">Shop the drop.</span>
        </h2>
        <CategoryFilter
          categories={apiProducts.length ? types : TYPES}
          active={activeType}
          onSelect={(type) => {
            setActiveType(type);
            setApiLoading(true);
          }}
          ariaLabel="Filter products"
        />
        <Link className="shop-catalog-link" href="/products">
          Browse full catalogue <span aria-hidden="true">↗</span>
        </Link>
      </header>
      {apiLoading && apiProducts.length === 0 && (
        <Spinner />
      )}
      <ul className="grid">
        {items.map((item) => {
          const staticProduct = item.colourId ? byId(item.product) : null;
          const staticColour = staticProduct?.colours.find((value) => value.id === item.colourId);

          return (
            <li className="item" key={item.key}>
              <article>
                <div className="pic" style={{ background: "tint" in item ? item.tint : "#efeee9" }}>
                  {item.imageUrl ? (
                    <Image
                      src={item.imageUrl}
                      alt={`${item.name}${item.colourName ? ` in ${item.colourName}` : ""}`}
                      fill
                      sizes="(max-width: 760px) 48vw, 24vw"
                      unoptimized
                    />
                  ) : (
                    <span className="shop-image-placeholder" aria-hidden="true">ONEVIBE</span>
                  )}
                  {(item.discountPercentage ?? 0) > 0 ? (
                    <span className="discount-badge">{item.discountPercentage}% OFF</span>
                  ) : item.isNewArrival ? (
                    <span className="new-in-badge">NEW IN</span>
                  ) : null}
                  <CardHeartButton
                    slug={item.product}
                    name={item.name}
                    price={item.price}
                    image={item.imageUrl}
                  />
                  <button
                    className="pic-open"
                    type="button"
                    aria-label={`View ${item.name}`}
                    onClick={(event) => {
                      if (staticProduct && staticColour) {
                        openProduct(
                          staticProduct.id,
                          staticColour.id,
                          event.currentTarget.closest<HTMLElement>(".pic"),
                        );
                      } else {
                        router.push(`/products/${encodeURIComponent(item.product)}`);
                      }
                    }}
                  />
                  <button
                    className="quick ms-sheen"
                    type="button"
                    onClick={(event) => {
                      event.stopPropagation();
                      if (staticProduct && staticColour) {
                        add(staticProduct.id, staticColour.id, "M", event.currentTarget.parentElement);
                      } else {
                        router.push(`/products/${encodeURIComponent(item.product)}`);
                      }
                    }}
                    aria-label={staticProduct ? `Add ${item.name} in ${item.colourName} to bag` : `View ${item.name}`}
                  >
                    <span aria-hidden="true">{staticProduct ? "+" : "↗"}</span> {staticProduct ? "Add to bag" : "View product"}
                  </button>
                </div>
                {"code" in item && item.code ? <p className="p-code">{item.code}</p> : null}
                <div className="meta">
                  <button
                    type="button"
                    aria-label={`View ${item.name}`}
                    onClick={(event) => {
                      const image = event.currentTarget.closest(".item")?.querySelector<HTMLElement>(".pic") ?? null;
                      if (staticProduct && staticColour) {
                        openProduct(staticProduct.id, staticColour.id, image);
                      } else {
                        router.push(`/products/${encodeURIComponent(item.product)}`);
                      }
                    }}
                  >
                    <b>{item.name}</b>
                  </button>
                  <span className="price-stack">
                    {(item.discountPercentage ?? 0) > 0 && item.mrp !== undefined && (
                      <s className="price-mrp">{formatStorePrice(item.mrp)}</s>
                    )}
                    <span>{staticProduct ? `${BRAND.currency}${item.price}` : formatStorePrice(item.price)}</span>
                  </span>
                </div>
                <p className="sub">{item.type}{item.colourName ? ` · ${item.colourName}` : ""}</p>
              </article>
            </li>
          );
        })}
      </ul>
      {hasMore && (
        <div className="load-more-wrap">
          <p className="load-more-count">
            Showing {apiProducts.length} of {totalCount} products
          </p>
          <button
            type="button"
            className="load-more-btn ms-sheen"
            disabled={loadingMore}
            onClick={() => void handleLoadMore()}
          >
            {loadingMore ? "Loading…" : "View more"}
          </button>
        </div>
      )}
    </section>
  );
}

type FeaturedReview = {
  id: number;
  reviewer_name: string;
  rating: number;
  title: string;
  body: string;
  product_slug: string;
  product_name: string;
  image_url: string;
  server_created_on: string;
};

const REVIEW_TINTS = ["#fde8e1", "#e6eef8", "#e8f2e8", "#f6efe2", "#efe9f7", "#f5eae6"];

function ReviewsSection() {
  const [liveReviews, setLiveReviews] = useState<FeaturedReview[]>([]);

  useEffect(() => {
    let active = true;
    fetch("/api/reviews", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: unknown) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setLiveReviews(data as FeaturedReview[]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Only genuine customer reviews from the database are shown - no placeholder copy.
  if (liveReviews.length === 0) return null;

  return (
    <section className="reviews" id="reviews" aria-labelledby="reviews-title">
      <header className="r-head">
        <p className="eyebrow">Worn out there</p>
        <h2 id="reviews-title">Good words.<br />Good people.</h2>
      </header>
      <div className="r-stack">
        {liveReviews.length > 0
          ? liveReviews.map((review, index) => {
              const tint = REVIEW_TINTS[index % REVIEW_TINTS.length];
              const stars = Math.max(1, Math.min(5, Math.round(review.rating || 5)));
              return (
                <article
                  className="r-card"
                  key={`live-rev-${review.id}`}
                  style={{ "--tint": tint, top: `${80 + index * 16}px` } as React.CSSProperties}
                >
                  <Link
                    href={`/products/${encodeURIComponent(review.product_slug)}`}
                    style={{ display: "block", flexShrink: 0 }}
                  >
                    {review.image_url ? (
                      <Image
                        src={review.image_url}
                        alt={review.product_name}
                        width={190}
                        height={230}
                        sizes="(max-width: 760px) 100vw, 190px"
                        unoptimized
                      />
                    ) : null}
                  </Link>
                  <div>
                    <p className="r-stars" aria-label={`${stars} out of 5 stars`}>
                      {"★".repeat(stars)}<span>{"★".repeat(5 - stars)}</span>
                    </p>
                    <blockquote>“{review.body}”</blockquote>
                    <p className="r-who">
                      <b>{review.reviewer_name}</b> · {review.title ? `${review.title} · ` : ""}
                      <Link
                        href={`/products/${encodeURIComponent(review.product_slug)}`}
                        style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}
                      >
                        {review.product_name}
                      </Link>
                    </p>
                  </div>
                </article>
              );
            })
          : null}
      </div>
    </section>
  );
}

type Countdown = { days: number; hours: number; minutes: number; seconds: number };

function nextDropDate(now: Date) {
  const next = new Date(now);
  const daysUntilFriday = (5 - now.getDay() + 7) % 7;
  next.setHours(18, 0, 0, 0);
  next.setDate(next.getDate() + (daysUntilFriday === 0 && now >= next ? 7 : daysUntilFriday));
  return next;
}

function DropCountdown({ dbProducts }: { dbProducts: StoreProduct[] }) {
  const [countdown, setCountdown] = useState<Countdown | null>(null);
  const bandTrack = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let target = nextDropDate(new Date());
    const update = () => {
      const now = new Date();
      if (now >= target) target = nextDropDate(now);
      const remaining = Math.max(0, target.getTime() - now.getTime());
      setCountdown({
        days: Math.floor(remaining / 86_400_000),
        hours: Math.floor((remaining / 3_600_000) % 24),
        minutes: Math.floor((remaining / 60_000) % 60),
        seconds: Math.floor((remaining / 1000) % 60),
      });
    };

    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const track = bandTrack.current;
    if (!track || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const animation = gsap.to(track, {
      xPercent: -50,
      duration: 24,
      ease: "none",
      repeat: -1,
    });

    return () => {
      animation.kill();
    };
  }, []);

  const values = countdown
    ? [countdown.days, countdown.hours, countdown.minutes, countdown.seconds]
    : null;
  const labels = ["Days", "Hours", "Minutes", "Seconds"];

  return (
    <section className="drop" aria-labelledby="drop-title">
      <div className="band" aria-hidden="true">
        <div className="band-track" ref={bandTrack}>
          {[0, 1].map((repeat) => (
            <div className="band-content" key={repeat}>
              <span className="band-word">NEW DROP</span>
              <Image
                src={dbProducts[0]?.imageUrl || imageUrl("hoodie-cobalt", true)}
                alt=""
                width={150}
                height={100}
                className="band-pic"
                unoptimized={Boolean(dbProducts[0]?.imageUrl)}
              />
              <span className="band-word">EVERY FRIDAY</span>
              <Image
                src={dbProducts[1]?.imageUrl || imageUrl("crew-white", true)}
                alt=""
                width={150}
                height={100}
                className="band-pic"
                unoptimized={Boolean(dbProducts[1]?.imageUrl)}
              />
              <span className="band-word">PACIFIC</span>
              <Image
                src={dbProducts[2]?.imageUrl || imageUrl("varsity-lilac", true)}
                alt=""
                width={150}
                height={100}
                className="band-pic"
                unoptimized={Boolean(dbProducts[2]?.imageUrl)}
              />
            </div>
          ))}
        </div>
      </div>
      <div className="drop-card">
        <p className="kick">The next drop lands Friday</p>
        <h2 id="drop-title">Don’t sleep on it.</h2>
        <div className="count" aria-label="Time until the next drop">
          {labels.map((label, index) => (
            <div key={label}>
              <b>{String(values?.[index] ?? 0).padStart(2, "0")}</b>
              <span>{label}</span>
            </div>
          ))}
        </div>
        <p className="line">Fresh pieces, small runs, no second chances.</p>
        <a className="btn" href="#shop">Explore what’s in stock</a>
      </div>
    </section>
  );
}

export function CollectionSections() {
  const [homeProducts, setHomeProducts] = useState<StoreProduct[]>([]);

  useEffect(() => {
    let active = true;
    void loadStoreProducts(16, 0)
      .then((page) => {
        if (!active) return;
        const clothingOnly = page.items.filter(
          (item) => Boolean(item.imageUrl) && !EXCLUDED_CATEGORY_NAMES.has(item.category.toLowerCase()),
        );
        setHomeProducts(clothingOnly);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <>
      <TryOnSection />
      <LookbookSection />
      <DropGallery />
      <ShopSection />
      <ReviewsSection />
      <DropCountdown dbProducts={homeProducts} />
    </>
  );
}
