"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { CardHeartButton } from "@/components/CardHeartButton";
import { FilterSidebar, type ActiveFilters, type ProductFacets } from "@/components/FilterSidebar";
import { Header } from "@/components/Header";
import { StoreProvider } from "@/components/Store";
import styles from "@/app/products/products.module.css";

const API_BASE_URL = "/api";
const PRODUCTS_API_URL = `${API_BASE_URL}/products`;

type StoreProduct = {
  id: string;
  slug: string;
  name: string;
  category: string;
  colourName: string;
  description: string;
  price: string | number;
  mrp?: string | number;
  discountPercentage: number;
  isNewArrival: boolean;
  imageUrl: string;
};

type CollectionInfo = { name: string; slug: string; description: string; image: string | null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function responseMessage(value: unknown, fallback: string): string {
  if (!isRecord(value)) return fallback;

  for (const key of ["message", "detail", "error"]) {
    const message = value[key];
    if (typeof message === "string") return message;
    if (Array.isArray(message) && message.every((item) => typeof item === "string")) {
      return message.join(" ");
    }
  }
  return fallback;
}

function unwrapProducts(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (!isRecord(value)) {
    throw new Error("The products service returned an unexpected response.");
  }
  if (value.success === false) {
    throw new Error(responseMessage(value, "Unable to load products."));
  }

  for (const key of ["results", "products", "items", "data"]) {
    const nested = value[key];
    if (Array.isArray(nested)) return nested;
    if (isRecord(nested)) return unwrapProducts(nested);
  }

  throw new Error("The products service did not return a product list.");
}

function readText(record: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number") return String(value);
    if (isRecord(value)) {
      const nested = value.name ?? value.title ?? value.label;
      if (typeof nested === "string" && nested.trim()) return nested.trim();
    }
  }
  return "";
}

function readImage(value: unknown): string {
  if (Array.isArray(value)) return value.length ? readImage(value[0]) : "";
  if (isRecord(value)) {
    return readText(value, ["url", "image_url", "image", "src", "path"]);
  }
  return typeof value === "string" ? value.trim() : "";
}

function productImage(value: Record<string, unknown>): string {
  const images = value.images;
  if (Array.isArray(images)) {
    const primaryImage = images.find((image) => isRecord(image) && image.is_primary === true);
    return readImage(primaryImage ?? images[0]);
  }
  return readImage(value.image ?? value.image_url ?? value.product_image);
}

function imageUrlForApi(value: string): string {
  if (!value) return "";
  try {
    return new URL(value, `${API_BASE_URL}/`).toString();
  } catch {
    return value;
  }
}

function normalizeProduct(value: unknown, index: number): StoreProduct {
  if (!isRecord(value)) {
    throw new Error(`Product ${index + 1} has an invalid format.`);
  }
  const name = readText(value, ["name", "product_name", "title", "product_title"]);
  const variants = Array.isArray(value.variants)
    ? value.variants.filter(isRecord)
    : [];
  const availableVariant = variants.find((variant) => variant.available !== false) ?? variants[0];
  const priceValue = value.price
    ?? value.selling_price
    ?? value.amount
    ?? value.unit_price
    ?? availableVariant?.price;
  if (!name || (typeof priceValue !== "number" && typeof priceValue !== "string")) {
    throw new Error(`Product ${index + 1} is missing its name or price.`);
  }

  const id = readText(value, ["id", "pk", "uuid", "slug"]) || `${name}-${index}`;
  const slug = readText(value, ["slug"]);
  if (!slug) {
    throw new Error(`Product ${index + 1} is missing its slug.`);
  }
  const category = readText(value, ["category", "category_name", "type", "product_type"]);
  const colourName = readText(availableVariant ?? value, ["color", "colour", "color_name"]);
  const description = readText(value, ["description", "short_description", "details"]);
  const mrpValue = value.mrp ?? availableVariant?.mrp;
  const priceNum = Number(priceValue);
  const mrpNum = Number(mrpValue);
  const rawDisc = Number(availableVariant?.discount_percentage ?? value.discount_percentage);
  const discountPercentage = Number.isFinite(rawDisc) && rawDisc > 0
    ? Math.round(rawDisc)
    : Number.isFinite(priceNum) && Number.isFinite(mrpNum) && mrpNum > priceNum
      ? Math.round(((mrpNum - priceNum) / mrpNum) * 100)
      : 0;
  const image = productImage(value);

  return {
    id,
    slug,
    name,
    category,
    colourName,
    description,
    price: priceValue,
    mrp: typeof mrpValue === "string" || typeof mrpValue === "number" ? mrpValue : undefined,
    discountPercentage,
    isNewArrival: value.is_new_arrival === true,
    imageUrl: imageUrlForApi(image),
  };
}

async function loadCollection(slug: string): Promise<CollectionInfo | null> {
  const response = await fetch(`${API_BASE_URL}/categories/${encodeURIComponent(slug)}`);
  if (!response.ok) return null;
  const data: unknown = await response.json();
  if (!isRecord(data)) return null;
  return {
    name: readText(data, ["name"]) || slug,
    slug,
    description: readText(data, ["description"]),
    image: readText(data, ["image"]) || null,
  };
}

type PaginatedProducts = {
  items: StoreProduct[];
  count: number;
  hasMore: boolean;
};

async function loadProductsPage(options: {
  limit: number;
  offset: number;
  category?: string;
  saleOnly?: boolean;
  newArrivalOnly?: boolean;
  search?: string;
  ordering?: string;
  filters?: ActiveFilters;
}): Promise<PaginatedProducts> {
  const params = new URLSearchParams({
    limit: String(options.limit),
    offset: String(options.offset),
  });
  if (options.category && options.category !== "All") {
    params.set("category", options.category);
  }
  if (options.saleOnly || options.filters?.sale) {
    params.set("sale", "true");
  }
  if (options.newArrivalOnly || options.filters?.newArrival) {
    params.set("new_arrival", "true");
  }
  if (options.search?.trim()) {
    params.set("q", options.search.trim());
  }
  if (options.ordering && options.ordering !== "featured") {
    params.set("ordering", options.ordering);
  }
  if (options.filters) {
    if (options.filters.minPrice) params.set("min_price", options.filters.minPrice);
    if (options.filters.maxPrice) params.set("max_price", options.filters.maxPrice);
    if (options.filters.minDiscount) params.set("min_discount", options.filters.minDiscount);
    if (options.filters.includeOutOfStock) params.set("include_out_of_stock", "true");
    for (const key of ["brand", "gender", "color", "size", "fit", "pattern", "material", "occasion", "sleeves"] as const) {
      if (options.filters[key].length > 0) {
        params.set(key, options.filters[key].join(","));
      }
    }
  }
  const response = await fetch(`${PRODUCTS_API_URL}?${params.toString()}`);
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new Error("The products service returned an unreadable response.");
  }
  if (!response.ok) {
    throw new Error(responseMessage(data, "Unable to load products. Please try again."));
  }
  const items = unwrapProducts(data).map(normalizeProduct);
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
    const response = await fetch(`${API_BASE_URL}/categories`);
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

function formatPrice(price: string | number): string {
  const numericPrice = typeof price === "number" ? price : Number(price);
  return Number.isFinite(numericPrice)
    ? new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(numericPrice).replace(/\.00$/, "")
    : String(price);
}

const EMPTY_FACETS: ProductFacets = {
  brands: [],
  genders: [],
  colors: [],
  sizes: [],
  fits: [],
  patterns: [],
  materials: [],
  occasions: [],
  sleeves: [],
};

const EMPTY_FILTERS: ActiveFilters = {
  minPrice: "",
  maxPrice: "",
  minDiscount: "",
  newArrival: false,
  includeOutOfStock: false,
  sale: false,
  brand: [],
  gender: [],
  color: [],
  size: [],
  fit: [],
  pattern: [],
  material: [],
  occasion: [],
  sleeves: [],
};

const PAGE_SIZE = 16;

export function ProductListing({ collection }: { collection?: string }) {
  const searchParams = useSearchParams();
  const categoryParam = (searchParams.get("category") ?? "").trim();
  const qParam = (searchParams.get("q") ?? "").trim();
  const saleOnly = ["1", "true"].includes((searchParams.get("sale") ?? "").toLowerCase());
  const newArrivalOnly = ["1", "true"].includes((searchParams.get("new_arrival") ?? "").toLowerCase());
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [categoryNames, setCategoryNames] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [collectionInfo, setCollectionInfo] = useState<CollectionInfo | null>(null);
  const [facets, setFacets] = useState<ProductFacets>(EMPTY_FACETS);
  const [filters, setFilters] = useState<ActiveFilters>(() => ({ ...EMPTY_FILTERS, sale: saleOnly }));
  const [ordering, setOrdering] = useState("featured");

  const categories = useMemo(
    () => (categoryNames.length
      ? ["All", ...categoryNames]
      : ["All", ...new Set(products.map((product) => product.category).filter(Boolean))]),
    [categoryNames, products],
  );
  const collectionName = collection ? (collectionInfo?.name ?? collection.replace(/[-_]+/g, " ")) : "";
  const activeCategory = useMemo(() => {
    if (collection) return "All";
    if (selectedCategory !== null) return selectedCategory;
    if (!categoryParam) return "All";
    const matched = categories.find(
      (category) => category.toLowerCase() === categoryParam.toLowerCase(),
    );
    return matched ?? categoryParam;
  }, [categories, categoryParam, collection, selectedCategory]);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/products/facets${collection ? `?category=${encodeURIComponent(collection)}` : ""}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (active && isRecord(data)) {
          setFacets({
            brands: Array.isArray(data.brands) ? (data.brands as string[]) : [],
            genders: Array.isArray(data.genders) ? (data.genders as string[]) : [],
            colors: Array.isArray(data.colors) ? (data.colors as string[]) : [],
            sizes: Array.isArray(data.sizes) ? (data.sizes as string[]) : [],
            fits: Array.isArray(data.fits) ? (data.fits as string[]) : [],
            patterns: Array.isArray(data.patterns) ? (data.patterns as string[]) : [],
            materials: Array.isArray(data.materials) ? (data.materials as string[]) : [],
            occasions: Array.isArray(data.occasions) ? (data.occasions as string[]) : [],
            sleeves: Array.isArray(data.sleeves) ? (data.sleeves as string[]) : [],
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [collection]);

  useEffect(() => {
    if (collection) return;
    let active = true;
    void loadCategoryNames().then((names) => {
      if (active && names.length) setCategoryNames(names);
    });
    return () => {
      active = false;
    };
  }, [collection]);

  useEffect(() => {
    let active = true;

    if (collection) {
      void loadCollection(collection)
        .then((info) => {
          if (active) setCollectionInfo(info);
        })
        .catch(() => {});
    }

    const queryCategory = collection || (activeCategory !== "All" ? activeCategory : undefined);
    void loadProductsPage({
      limit: PAGE_SIZE,
      offset: 0,
      category: queryCategory,
      saleOnly,
      newArrivalOnly,
      search: qParam,
      ordering,
      filters,
    })
      .then((page) => {
        if (!active) return;
        setProducts(page.items);
        setTotalCount(page.count);
        setHasMore(page.hasMore);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error
            ? requestError.message
            : "Unable to load products. Please try again.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeCategory, collection, filters, newArrivalOnly, ordering, qParam, retryCount, saleOnly]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const queryCategory = collection || (activeCategory !== "All" ? activeCategory : undefined);
      const page = await loadProductsPage({
        limit: PAGE_SIZE,
        offset: products.length,
        category: queryCategory,
        saleOnly,
        newArrivalOnly,
        search: qParam,
        ordering,
        filters,
      });
      setProducts((current) => {
        const seen = new Set(current.map((p) => p.id));
        return [...current, ...page.items.filter((p) => !seen.has(p.id))];
      });
      setTotalCount(page.count);
      setHasMore(page.hasMore);
    } catch (requestError) {
      setError(requestError instanceof Error
        ? requestError.message
        : "Unable to load more products.");
    } finally {
      setLoadingMore(false);
    }
  };

  const visibleProducts = useMemo(
    () => products.filter((product) =>
      (!saleOnly || product.discountPercentage > 0)
      && (!newArrivalOnly || (product.isNewArrival && product.discountPercentage === 0))),
    [newArrivalOnly, products, saleOnly],
  );

  function retryLoading() {
    setLoading(true);
    setError("");
    setRetryCount((count) => count + 1);
  }

  return (
    <StoreProvider>
      <Header />
      <main className={`shop ${styles.page}`}>
        <Breadcrumb
          className={styles.breadcrumb}
          items={
            collection
              ? [
                { label: "Home", href: "/" },
                { label: "collections" },
                { label: collectionName.toLowerCase() },
              ]
              : newArrivalOnly
              ? [
                { label: "Home", href: "/" },
                { label: "products", href: "/products" },
                { label: "new arrivals" },
              ]
              : activeCategory !== "All"
                ? [
                  { label: "Home", href: "/" },
                  { label: "products", href: "/products" },
                  { label: activeCategory.toLowerCase() },
                ]
                : [
                  { label: "Home", href: "/" },
                  { label: "products" },
                ]
          }
        />
        <header className="shop-head">
          <h2>
            <span className="small">
              {collection
                ? "The collection"
                : newArrivalOnly
                ? "Just dropped"
                : activeCategory === "All"
                  ? "The good stuff"
                  : `The collection / ${activeCategory}`}
            </span>
            <span>
              {collection
                ? `${collectionName}.`
                : saleOnly
                ? "Sale."
                : newArrivalOnly
                  ? "New Arrivals."
                  : activeCategory === "All"
                    ? "Shop the drop."
                    : `All ${activeCategory}.`}
            </span>
          </h2>
          {!collection && !loading && !error && products.length > 0 && (
            <span style={{ fontSize: 13, color: "#6b7280", fontWeight: 500 }}>
              {totalCount} result{totalCount === 1 ? "" : "s"}
              {qParam ? ` for “${qParam}”` : ""}
            </span>
          )}
          <Link className="shop-catalog-link" href="/">
            Back to store <span aria-hidden="true">↗</span>
          </Link>
        </header>

        <div className={styles.layout}>
          <FilterSidebar
            categories={categories}
            activeCategory={activeCategory}
            onCategoryChange={(category) => {
              setSelectedCategory(category);
              setLoading(true);
              setError("");
            }}
            facets={facets}
            filters={filters}
            onChange={(next) => {
              setFilters(next);
              setLoading(true);
            }}
            onClearAll={() => {
              setSelectedCategory("All");
              setFilters(EMPTY_FILTERS);
              setOrdering("featured");
              setLoading(true);
            }}
            showCategories={!collection}
          />

          <div className={styles.results}>
            <div className={styles.sortBar}>
              <span className={styles.sortLabel}>
                Sort By
              </span>
              <div className={styles.sortOptions} role="group" aria-label="Sort products">
                {[
                  { key: "featured", label: "Featured" },
                  { key: "price_asc", label: "Price -- Low to High" },
                  { key: "price_desc", label: "Price -- High to Low" },
                  { key: "newest", label: "Newest First" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={ordering === opt.key}
                    onClick={() => {
                      setOrdering(opt.key);
                      setLoading(true);
                    }}
                    className={`${styles.sortBtn} ${ordering === opt.key ? styles.sortBtnActive : ""}`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

        {loading ? (
          <>
            <p className="sr-only" role="status">Loading the collection…</p>
            <ul className="grid" aria-hidden="true">
              {Array.from({ length: 8 }, (_, index) => (
                <li className="item" key={index}>
                  <div className="sk-pic" />
                  <div className="sk-line" />
                  <div className="sk-line short" />
                </li>
              ))}
            </ul>
          </>
        ) : error ? (
          <section className={styles.stateCard} aria-live="polite">
            <p className={styles.error} role="alert">{error}</p>
            <button className={styles.retryButton} onClick={retryLoading} type="button">
              Try again
            </button>
          </section>
        ) : visibleProducts.length ? (
          <>
          <ul className="grid">
            {visibleProducts.map((product, index) => {
              const href = `/products/${encodeURIComponent(product.slug)}`;
              return (
                <li className="item" key={product.id}>
                  <article>
                    <div className="pic" style={{ background: "#efeee9" }}>
                      {product.imageUrl ? (
                        <Image
                          alt={`${product.name}${product.colourName ? ` in ${product.colourName}` : ""}`}
                          src={product.imageUrl}
                          fill
                          loading={index < 4 ? "eager" : "lazy"}
                          sizes="(max-width: 760px) 48vw, 24vw"
                          unoptimized
                        />
                      ) : (
                        <span className="shop-image-placeholder" aria-hidden="true">ONEVIBE</span>
                      )}
                      {product.discountPercentage > 0 ? (
                        <span className="discount-badge">{product.discountPercentage}% OFF</span>
                      ) : product.isNewArrival ? (
                        <span className="new-in-badge">NEW IN</span>
                      ) : null}
                      <CardHeartButton
                        slug={product.slug}
                        name={product.name}
                        price={product.price}
                        image={product.imageUrl}
                      />
                      <Link
                        className="pic-open"
                        href={href}
                        aria-label={`View ${product.name}`}
                      />
                      <Link
                        className="quick ms-sheen"
                        href={href}
                        aria-label={`View ${product.name}`}
                      >
                        <span aria-hidden="true">↗</span> View product
                      </Link>
                    </div>
                    <div className="meta">
                      <Link href={href}>
                        <b>{product.name}</b>
                      </Link>
                      <span className="price-stack">
                        {product.discountPercentage > 0 && product.mrp !== undefined && (
                          <s className="price-mrp">{formatPrice(product.mrp)}</s>
                        )}
                        <span>{formatPrice(product.price)}</span>
                      </span>
                    </div>
                    <p className="sub">
                      {product.category}
                      {product.colourName ? ` · ${product.colourName}` : ""}
                    </p>
                  </article>
                </li>
              );
            })}
          </ul>
          {hasMore && (
            <div className="load-more-wrap">
              <p className="load-more-count">
                Showing {products.length} of {totalCount} products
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
          </>
        ) : (
          <p className={styles.state}>{collection ? "No products in this collection yet." : "No products are available right now."}</p>
        )}
          </div>
        </div>
      </main>
    </StoreProvider>
  );
}
