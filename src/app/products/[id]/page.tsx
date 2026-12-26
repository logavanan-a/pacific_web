"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { ZoomImage } from "@/components/ZoomImage";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Header } from "@/components/Header";
import { RecentlyViewedAndLiked } from "@/components/RecentlyViewedAndLiked";
import { ReviewsAndQuestions } from "@/components/ReviewsAndQuestions";
import { ShareModal } from "@/components/ShareModal";
import { SimilarProducts } from "@/components/SimilarProducts";
import { SizeChartModal, type SizeChartData } from "@/components/SizeChartModal";
import { Spinner } from "@/components/Spinner";
import { ensureValidAccessToken, getAuthHeaders } from "@/lib/clientSession";
import { StoreProvider, useStore } from "@/components/Store";
import styles from "./product.module.css";
import { API_BASE_URL } from "@/config/api";

type SizeOption = { name: string; available: boolean };
type ProductSpecification = { label: string; value: string };
type StorePolicy = {
  shippingPolicy: string[];
  returnExchangePolicy: string[];
  deliveryHighlights: string[];
  returnDisclaimer: string;
};
type PincodeCheckResult = {
  pincode: string;
  serviceable: boolean;
  deliveryMessage: string;
  codAvailable: boolean;
  expressAvailable: boolean;
};
type ProductVariant = {
  size: string;
  available: boolean;
  price?: string | number;
  mrp?: string | number;
  discountPercentage?: number;
};
type RelatedColor = {
  slug: string;
  productCode: string;
  name: string;
  price: string | number;
  imageUrl: string;
  isCurrent: boolean;
};
type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  description: string;
  specifications: ProductSpecification[];
  price: string | number;
  mrp?: string | number;
  discountPercentage?: number;
  rating?: string;
  reviews?: number;
  sku: string;
  sizes: SizeOption[];
  images: string[];
  sizeChartUrl: string;
  sizeChart: SizeChartData | null;
  modelNote: string;
  variants: ProductVariant[];
  relatedColors: RelatedColor[];
};

const DEFAULT_SIZES: SizeOption[] = [
  { name: "XS", available: true },
  { name: "S", available: true },
  { name: "M", available: true },
  { name: "L", available: true },
  { name: "XL", available: true },
  { name: "2XL", available: true },
  { name: "3XL", available: true },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readText(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value).trim();
  if (isRecord(value)) {
    const nested = value.name ?? value.title ?? value.label ?? value.value;
    return typeof nested === "string" || typeof nested === "number" ? String(nested).trim() : "";
  }
  return "";
}

function unwrapProduct(value: unknown): unknown {
  if (!isRecord(value)) return value;
  if (isRecord(value.data)) return unwrapProduct(value.data);
  if (isRecord(value.product)) return unwrapProduct(value.product);
  return value;
}

function resolveImageUrl(value: string): string {
  try {
    return new URL(value, `${API_BASE_URL}/`).toString();
  } catch {
    return value;
  }
}

function imageUrls(value: unknown): string[] {
  if (Array.isArray(value)) {
    const primary = value.find((item) => isRecord(item) && item.is_primary === true);
    const ordered = primary ? [primary, ...value.filter((item) => item !== primary)] : value;
    return ordered.flatMap(imageUrls);
  }
  if (isRecord(value)) {
    const raw = readText(value.url ?? value.image_url ?? value.image ?? value.src ?? value.path);
    return raw ? [resolveImageUrl(raw)] : [];
  }
  return typeof value === "string" && value.trim()
    ? [resolveImageUrl(value.trim())]
    : [];
}

function normalizeSizes(value: unknown): SizeOption[] {
  if (!Array.isArray(value)) return [];
  const options = value.flatMap((item) => {
    if (typeof item === "string" || typeof item === "number") {
      return [{ name: String(item), available: true }];
    }
    if (!isRecord(item)) return [];
    const name = readText(item.size ?? item.size_name ?? item.name ?? item.label);
    return name ? [{ name, available: item.available !== false && item.in_stock !== false }] : [];
  });
  return options.filter((option, index) =>
    options.findIndex((other) => other.name.toLowerCase() === option.name.toLowerCase()) === index,
  );
}

function policyLines(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map(readText).filter(Boolean);
  }
  if (typeof value !== "string") return [];
  return value
    .split(/\r?\n/)
    .map((line) => line.trim().replace(/^[-*•]\s*/, ""))
    .filter(Boolean);
}

function normalizeSizeChart(value: unknown): SizeChartData | null {
  if (!isRecord(value)) return null;
  const columns = Array.isArray(value.columns)
    ? value.columns.map(readText).filter(Boolean)
    : [];
  const rows = Array.isArray(value.rows)
    ? value.rows.flatMap((rawRow, index) => {
      if (!isRecord(rawRow)) return [];
      const sizeLabel = readText(rawRow.size_label ?? rawRow.size);
      if (!sizeLabel) return [];
      const toMap = (input: unknown): Record<string, string | number> => {
        if (!isRecord(input)) return {};
        const out: Record<string, string | number> = {};
        for (const [key, val] of Object.entries(input)) {
          if (typeof val === "number" || typeof val === "string") {
            out[key] = val;
          }
        }
        return out;
      };
      return [{
        id: typeof rawRow.id === "number" || typeof rawRow.id === "string" ? rawRow.id : `${sizeLabel}-${index}`,
        sizeLabel,
        order: typeof rawRow.order === "number" ? rawRow.order : index,
        measurementsCm: toMap(rawRow.measurements_cm),
        measurementsIn: toMap(rawRow.measurements_in),
      }];
    })
    : [];
  const howToMeasure = Array.isArray(value.how_to_measure)
    ? value.how_to_measure.flatMap((note) => {
      if (!isRecord(note)) return [];
      const description = readText(note.description);
      if (!description) return [];
      return [{ label: readText(note.label), description }];
    })
    : [];
  const rawDiagram = readText(value.diagram_image);
  const rawUnit = readText(value.default_unit).toLowerCase();
  return {
    id: typeof value.id === "number" || typeof value.id === "string" ? value.id : "chart",
    name: readText(value.name) || "Size Chart",
    slug: readText(value.slug),
    garmentType: readText(value.garment_type) || "shirt",
    toleranceNote: readText(value.tolerance_note),
    diagramImage: rawDiagram ? resolveImageUrl(rawDiagram) : null,
    defaultUnit: rawUnit === "in" ? "in" : "cm",
    columns,
    notesHeading: readText(value.notes_heading) || "NOTE:",
    howToMeasure,
    rows,
  };
}

function normalizeStorePolicy(value: unknown): StorePolicy {
  if (!isRecord(value)) throw new Error("The store policy service returned an invalid response.");
  return {
    shippingPolicy: policyLines(value.shipping_policy ?? value.shipping_information),
    returnExchangePolicy: policyLines(value.return_exchange_policy ?? value.return_policy),
    deliveryHighlights: policyLines(value.delivery_highlights),
    returnDisclaimer: readText(value.return_disclaimer),
  };
}

async function loadJson(url: string, fallbackMessage: string): Promise<unknown> {
  const response = await fetch(url);
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new Error("The service returned an unreadable response.");
  }
  if (!response.ok) {
    const message = isRecord(data) ? readText(data.detail ?? data.message ?? data.error) : "";
    throw new Error(message || fallbackMessage);
  }
  return data;
}

function normalizeProduct(value: unknown): Product {
  const record = unwrapProduct(value);
  if (!isRecord(record)) throw new Error("The product service returned an invalid response.");

  const variants = Array.isArray(record.variants)
    ? record.variants.filter(isRecord)
    : [];
  const availableVariant = variants.find((variant) => variant.available !== false) ?? variants[0];
  const price = record.price
    ?? record.selling_price
    ?? record.sale_price
    ?? record.amount
    ?? availableVariant?.price
    ?? "0";
  const name = readText(record.name ?? record.product_name ?? record.title);
  if (!name) throw new Error("The product name is unavailable.");
  const slug = readText(record.slug)
    || name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

  const normalizedVariants = variants.flatMap((variant) => {
    const size = readText(variant.size ?? variant.size_name);
    if (!size) return [];
    const variantPrice = variant.price ?? variant.selling_price;
    const variantMrp = variant.mrp;
    const vPriceNum = Number(variantPrice);
    const vMrpNum = Number(variantMrp);
    const vRawDisc = Number(variant.discount_percentage);
    const vDisc = Number.isFinite(vRawDisc) && vRawDisc > 0
      ? Math.round(vRawDisc)
      : Number.isFinite(vPriceNum) && Number.isFinite(vMrpNum) && vMrpNum > vPriceNum
        ? Math.round(((vMrpNum - vPriceNum) / vMrpNum) * 100)
        : 0;
    return [{
      size,
      available: variant.available !== false && variant.in_stock !== false,
      ...(typeof variantPrice === "string" || typeof variantPrice === "number"
        ? { price: variantPrice }
        : {}),
      ...(typeof variantMrp === "string" || typeof variantMrp === "number"
        ? { mrp: variantMrp }
        : {}),
      discountPercentage: vDisc,
    }];
  });
  const sizes = normalizeSizes(record.sizes ?? record.available_sizes ?? record.size_options);
  const variantSizes = normalizedVariants.map((variant) => ({
    name: variant.size,
    available: variant.available,
  }));
  const allSizes = sizes.length ? sizes : normalizeSizes(variantSizes);

  const images = [
    ...imageUrls(record.images ?? record.product_images ?? record.gallery_images ?? record.gallery),
    ...imageUrls(record.main_image ?? record.product_image ?? record.image ?? record.image_url),
    ...variants.flatMap((variant) => imageUrls(variant.image ?? variant.image_url)),
  ].filter((url, index, list) => list.indexOf(url) === index);

  const directSpecifications: ProductSpecification[] = [
    { label: "Product Type", value: readText(record.category ?? record.product_type ?? record.type) },
    { label: "Fabric", value: readText(record.material ?? record.fabric) },
    { label: "Fit", value: readText(record.fit) },
    { label: "Pattern", value: readText(record.pattern) },
    { label: "Collar", value: readText(record.collar) },
    { label: "Pocket", value: readText(record.pocket) },
    { label: "Sleeves", value: readText(record.sleeves) },
    { label: "Hem", value: readText(record.hem) },
    { label: "Design", value: readText(record.design) },
    { label: "Wash Care", value: readText(record.wash_care ?? record.washCare) },
    { label: "Occasion", value: readText(record.occasion) },
  ].filter((field) => field.value);
  const rawSpecifications = record.specifications ?? record.product_details ?? record.attributes;
  const additionalSpecifications: ProductSpecification[] = Array.isArray(rawSpecifications)
    ? rawSpecifications.flatMap((item) => {
      if (isRecord(item)) {
        const label = readText(item.label ?? item.name ?? item.key);
        const value = readText(item.value ?? item.description);
        return label && value ? [{ label, value }] : [];
      }
      const line = readText(item);
      const separator = line.indexOf(":");
      return separator > 0
        ? [{ label: line.slice(0, separator).trim(), value: line.slice(separator + 1).trim() }]
        : [];
    })
    : isRecord(rawSpecifications)
      ? Object.entries(rawSpecifications)
        .map(([label, detail]) => ({ label, value: readText(detail) }))
        .filter((field) => field.value)
      : [];
  const knownSpecificationLabels = new Set(directSpecifications.map((field) => field.label.toLowerCase()));
  const specifications = [
    ...directSpecifications,
    ...additionalSpecifications.filter((field) => {
      const label = field.label.trim().toLowerCase();
      return !["color", "colour"].includes(label) && !knownSpecificationLabels.has(label);
    }),
  ];
  const rawReviews = record.reviews_count ?? record.review_count ?? record.reviews;
  const rawRating = record.rating ?? record.average_rating ?? record.avg_rating;

  const rawMrp = record.mrp ?? availableVariant?.mrp;
  const pNum = Number(price);
  const mNum = Number(rawMrp);
  const pRawDisc = Number(availableVariant?.discount_percentage ?? record.discount_percentage);
  const productDiscount = Number.isFinite(pRawDisc) && pRawDisc > 0
    ? Math.round(pRawDisc)
    : Number.isFinite(pNum) && Number.isFinite(mNum) && mNum > pNum
      ? Math.round(((mNum - pNum) / mNum) * 100)
      : 0;

  return {
    id: readText(record.id ?? record.pk ?? record.slug) || name,
    slug,
    name,
    category: readText(record.category ?? record.category_name ?? record.type ?? record.product_type) || "Clothing",
    description: readText(record.description ?? record.short_description ?? record.product_description),
    specifications,
    price: typeof price === "string" || typeof price === "number" ? price : "0",
    mrp: typeof rawMrp === "string" || typeof rawMrp === "number" ? rawMrp : undefined,
    discountPercentage: productDiscount,
    rating: rawRating === undefined || rawRating === null ? undefined : String(rawRating),
    reviews: typeof rawReviews === "number" ? rawReviews : undefined,
    sku: readText(record.sku ?? record.product_code ?? record.code),
    sizes: allSizes.length ? allSizes : DEFAULT_SIZES,
    images,
    sizeChartUrl: readText(record.size_chart_url),
    sizeChart: normalizeSizeChart(record.size_chart),
    modelNote: readText(record.model_info ?? record.model_note),
    variants: normalizedVariants,
    relatedColors: Array.isArray(record.related_colors)
      ? record.related_colors
        .filter(isRecord)
        .map((item) => ({
          slug: readText(item.slug),
          productCode: readText(item.product_code),
          name: readText(item.name),
          price: typeof item.price === "number" || typeof item.price === "string" ? item.price : "0",
          imageUrl: readText(item.image_url),
          isCurrent: item.is_current === true,
        }))
        .filter((item) => Boolean(item.slug))
      : [],
  };
}

function formatPrice(price: string | number): string {
  const numericPrice = typeof price === "number" ? price : Number(price);
  if (!Number.isFinite(numericPrice)) return String(price);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(numericPrice).replace(/\.00$/, "");
}

function ProductDetailPageInner() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [policy, setPolicy] = useState<StorePolicy | null>(null);
  const [policyError, setPolicyError] = useState("");
  const [activeImage, setActiveImage] = useState(0);
  const [selectedSize, setSelectedSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [openSections, setOpenSections] = useState<string[]>([]);
  const [pincode, setPincode] = useState("");
  const [pincodeResult, setPincodeResult] = useState<PincodeCheckResult | null>(null);
  const [pincodeError, setPincodeError] = useState("");
  const [checkingPincode, setCheckingPincode] = useState(false);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [sizeChartData, setSizeChartData] = useState<SizeChartData | null>(null);
  const [sizeChartLoading, setSizeChartLoading] = useState(false);
  const [sizeChartError, setSizeChartError] = useState("");
  const thumbsRef = useRef<HTMLDivElement | null>(null);
  const thumbWrapRef = useRef<HTMLDivElement | null>(null);
  const mainImageWrapRef = useRef<HTMLDivElement | null>(null);
  const mainImageRef = useRef<HTMLImageElement | null>(null);
  const [canScrollUp, setCanScrollUp] = useState(false);
  const [canScrollDown, setCanScrollDown] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [notifiedSizes, setNotifiedSizes] = useState<string[]>([]);
  const [notifying, setNotifying] = useState(false);
  const [notifyMessage, setNotifyMessage] = useState("");
  const [notifyError, setNotifyError] = useState("");
  const shareTimerRef = useRef<number | null>(null);
  const { addItem, isWishlisted, toggleWishlist, openCheckout } = useStore();
  const currentSlug = product?.slug ?? String(params.id ?? "");
  const liked = isWishlisted(currentSlug);

  useEffect(() => {
    if (!product?.slug) return;
    let active = true;
    void (async () => {
      const token = await ensureValidAccessToken();
      if (!active || !token) return;
      try {
        const res = await fetch(
          `/api/stock-notifications?product_slug=${encodeURIComponent(product.slug)}`,
          { cache: "no-store", headers: { Authorization: `Bearer ${token}` } },
        );
        if (!res.ok) return;
        const data: unknown = await res.json();
        if (!active || !Array.isArray(data)) return;
        setNotifiedSizes(
          data
            .map((item) =>
              typeof item === "object" && item !== null && "size" in item
                ? String((item as Record<string, unknown>).size ?? "").toUpperCase()
                : "",
            ),
        );
      } catch {
        // Ignore notification fetch errors.
      }
    })();
    return () => {
      active = false;
    };
  }, [product?.slug]);

  const handleNotifyMe = async () => {
    if (!product) return;
    setNotifyError("");
    setNotifyMessage("");
    const token = await ensureValidAccessToken();
    if (!token) {
      router.push(`/login?next=${encodeURIComponent(`/products/${product.slug}`)}`);
      return;
    }
    const sizeKey = (selectedSizeOption?.name ?? "").toUpperCase();
    setNotifying(true);
    try {
      const res = await fetch("/api/stock-notifications", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          product_slug: product.slug,
          size: sizeKey,
        }),
      });
      const data: unknown = await res.json();
      if (!res.ok) {
        const msg =
          typeof data === "object" && data !== null && "detail" in data
            ? String((data as Record<string, unknown>).detail ?? "Unable to save notification.")
            : "Unable to save notification.";
        setNotifyError(msg);
        return;
      }
      setNotifiedSizes((prev) => (prev.includes(sizeKey) ? prev : [...prev, sizeKey]));
      const detail =
        typeof data === "object" && data !== null && "detail" in data
          ? String((data as Record<string, unknown>).detail ?? "")
          : "We'll notify you when this product is back in stock.";
      setNotifyMessage(detail);
    } catch {
      setNotifyError("Unable to save notification right now.");
    } finally {
      setNotifying(false);
    }
  };

  useEffect(() => () => {
    if (shareTimerRef.current !== null) {
      window.clearTimeout(shareTimerRef.current);
    }
  }, []);

  const toggleLike = () => {
    const numericPrice = Number(String(displayedPrice).replace(/[^0-9.]/g, ""));
    const sizeLabel = selectedSizeOption?.name ?? "";
    const skuLabel = product?.sku ?? "";
    toggleWishlist(currentSlug, {
      name: product?.name,
      price: Number.isFinite(numericPrice) && numericPrice > 0 ? numericPrice : undefined,
      size: sizeLabel || undefined,
      sku: skuLabel || undefined,
      image: images[activeImage] ?? images[0] ?? fallbackImage,
      subtitle: [sizeLabel, skuLabel].filter(Boolean).join(" · ") || undefined,
    });
  };

  const copyToClipboard = async (text: string): Promise<boolean> => {
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to execCommand fallback.
      }
    }
    try {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      textarea.remove();
      return copied;
    } catch {
      return false;
    }
  };

  const [shareOpen, setShareOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const handleShare = () => {
    setShareUrl(window.location.href);
    setShareOpen(true);
  };

  const updateThumbScroll = useCallback(() => {
    const el = thumbsRef.current;
    if (!el) return;
    setCanScrollUp(el.scrollTop > 2);
    setCanScrollDown(el.scrollTop + el.clientHeight < el.scrollHeight - 2);
  }, []);

  const scrollThumbs = (direction: -1 | 1) => {
    const el = thumbsRef.current;
    if (!el) return;
    el.scrollBy({ top: direction * 172, behavior: "smooth" });
  };

  useEffect(() => {
    let active = true;
    const id = String(params.id ?? "");

    const productRequest = loadJson(
      `/api/products/${encodeURIComponent(id)}`,
      "Unable to load this product.",
    ).then(normalizeProduct);
    const policyRequest = loadJson(
      "/api/store-policy",
      "Unable to load shipping and return policies.",
    ).then(normalizeStorePolicy);

    void Promise.allSettled([productRequest, policyRequest]).then(([productResult, policyResult]) => {
      if (!active) return;

      if (productResult.status === "fulfilled") {
        setProduct(productResult.value);
        setActiveImage(0);
      } else {
        setError(productResult.reason instanceof Error
          ? productResult.reason.message
          : "Unable to load this product.");
      }

      if (policyResult.status === "fulfilled") {
        setPolicy(policyResult.value);
      } else {
        setPolicyError(policyResult.reason instanceof Error
          ? policyResult.reason.message
          : "Unable to load shipping and return policies.");
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [params.id]);

  useEffect(() => {
    if (!product?.slug) return;
    const headers = getAuthHeaders();
    if (!headers.Authorization && !headers["X-Session-Key"]) return;
    void fetch("/api/recently-viewed", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ product_slug: product.slug }),
    }).catch(() => {});
  }, [product?.slug]);

  const fallbackImage = "https://smartduke.studio/demo/fieldday/img/hoodie-cobalt.webp";
  const images = product?.images.length ? product.images : [fallbackImage];

  useEffect(() => {
    const el = thumbsRef.current;
    const wrap = thumbWrapRef.current;
    const mainWrap = mainImageWrapRef.current;
    if (!el) return;

    const syncHeights = () => {
      if (wrap && mainWrap) {
        if (window.matchMedia("(max-width: 760px)").matches) {
          wrap.style.maxHeight = "";
        } else {
          const mainHeight = Math.round(mainWrap.getBoundingClientRect().height);
          wrap.style.maxHeight = mainHeight > 0 ? `${mainHeight}px` : "";
        }
      }
      updateThumbScroll();
    };

    syncHeights();
    const observer = new ResizeObserver(syncHeights);
    observer.observe(el);
    if (mainWrap) observer.observe(mainWrap);
    return () => observer.disconnect();
  }, [images.length, product?.slug, updateThumbScroll]);
  const selectedSizeOption = product?.sizes.find((option) => option.name === selectedSize)
    ?? product?.sizes.find((option) => option.available)
    ?? product?.sizes[0];
  const currentVariant = product?.variants.find((variant) => variant.size === selectedSizeOption?.name);
  const displayedPrice = currentVariant?.price ?? product?.price ?? "0";
  const displayedMrp = currentVariant?.mrp ?? product?.mrp;
  const displayedDiscount = currentVariant?.discountPercentage ?? product?.discountPercentage ?? 0;
  const handleOpenSizeChart = async () => {
    setSizeChartOpen(true);
    setSizeChartError("");
    if (product?.sizeChart) {
      setSizeChartData(product.sizeChart);
      setSizeChartLoading(false);
      return;
    }
    if (!currentSlug) {
      setSizeChartData(null);
      return;
    }
    setSizeChartLoading(true);
    try {
      const data = await loadJson(
        `/api/products/${encodeURIComponent(currentSlug)}/size-chart`,
        "Unable to load size chart.",
      );
      setSizeChartData(normalizeSizeChart(data));
    } catch (err) {
      setSizeChartData(null);
      setSizeChartError(
        err instanceof Error ? err.message : "Unable to load size chart.",
      );
    } finally {
      setSizeChartLoading(false);
    }
  };

  const toggleSection = (section: string) => {
    setOpenSections((current) => current.includes(section)
      ? current.filter((item) => item !== section)
      : [...current, section]);
  };
  const handlePincodeSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = pincode.trim();
    if (!/^[1-9]\d{5}$/.test(cleaned)) {
      setPincodeResult(null);
      setPincodeError("Please enter a valid 6-digit PIN code.");
      return;
    }

    setCheckingPincode(true);
    setPincodeError("");
    try {
      const data = await loadJson(
        `/api/check-pincode?pincode=${encodeURIComponent(cleaned)}`,
        "Unable to check delivery availability.",
      );
      if (!isRecord(data)) {
        throw new Error("Unable to check delivery availability.");
      }
      setPincodeResult({
        pincode: readText(data.pincode) || cleaned,
        serviceable: data.serviceable !== false,
        deliveryMessage: readText(data.delivery_message),
        codAvailable: Boolean(data.cod_available),
        expressAvailable: Boolean(data.express_available),
      });
    } catch (err) {
      setPincodeResult(null);
      setPincodeError(
        err instanceof Error ? err.message : "Unable to check delivery availability.",
      );
    } finally {
      setCheckingPincode(false);
    }
  };

  const handleAddToBag = () => {
    if (!product || selectedSizeOption?.available === false) return;
    const numericPrice = Number(String(displayedPrice).replace(/[^0-9.]/g, ""));
    const numericMrp = displayedMrp !== undefined
      ? Number(String(displayedMrp).replace(/[^0-9.]/g, ""))
      : undefined;
    const sizeLabel = selectedSizeOption?.name ?? "";
    const subtitleParts = [sizeLabel, product.sku].filter(Boolean);
    addItem(
      {
        product: product.slug,
        colour: "default",
        size: sizeLabel,
        name: product.name,
        price: Number.isFinite(numericPrice) ? numericPrice : 0,
        mrp: numericMrp !== undefined && Number.isFinite(numericMrp) ? numericMrp : undefined,
        image: images[activeImage] ?? images[0] ?? fallbackImage,
        subtitle: subtitleParts.join(" · "),
        tint: "#f0f0f0",
        slug: product.slug,
      },
      quantity,
      mainImageRef.current,
    );
  };

  const handleBuyNow = () => {
    if (!product || selectedSizeOption?.available === false) return;
    const numericPrice = Number(String(displayedPrice).replace(/[^0-9.]/g, ""));
    const numericMrp = displayedMrp !== undefined
      ? Number(String(displayedMrp).replace(/[^0-9.]/g, ""))
      : undefined;
    openCheckout(
      [
        {
          id: product.slug,
          slug: product.slug,
          name: product.name,
          size: selectedSizeOption?.name ?? "",
          sku: product.sku,
          price: Number.isFinite(numericPrice) ? numericPrice : 0,
          mrp: numericMrp !== undefined && Number.isFinite(numericMrp) ? numericMrp : undefined,
          qty: quantity,
          image: images[activeImage] ?? images[0] ?? fallbackImage,
        },
      ],
      "buy-now",
    );
  };

  return (
    <>
      <Header />
      <main className={styles.page}>
        {loading ? (
          <div className={styles.state}><Spinner size="lg" /></div>
        ) : error ? (
          <section className={styles.stateCard}>
            <p role="alert">{error}</p>
            <Link href="/products">Back to all products</Link>
          </section>
        ) : product ? (
          <article className={styles.layout}>
            <Breadcrumb
              className={styles.breadcrumb}
              items={[
                { label: "Home", href: "/" },
                { label: product.slug },
              ]}
            />
            <div className={styles.gallery}>
              <div ref={thumbWrapRef} className={styles.thumbnailWrap}>
                {canScrollUp && (
                  <button
                    type="button"
                    className={`${styles.thumbScrollBtn} ${styles.thumbScrollUp}`}
                    aria-label="Scroll thumbnails up"
                    onClick={() => scrollThumbs(-1)}
                  >
                    <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none">
                      <path d="M4 10l4-4 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                )}
                <div
                  ref={thumbsRef}
                  className={styles.thumbnails}
                  role="tablist"
                  aria-label="Product images"
                  onScroll={updateThumbScroll}
                >
                  {images.map((image, index) => (
                    <button
                      className={index === activeImage ? styles.activeThumb : ""}
                      type="button"
                      role="tab"
                      aria-selected={index === activeImage}
                      key={`${image}-${index}`}
                      onClick={() => setActiveImage(index)}
                      aria-label={`View image ${index + 1}`}
                    >
                      <Image src={image} alt="" fill sizes="76px" unoptimized />
                    </button>
                  ))}
                </div>
                {canScrollDown && (
                  <button
                    type="button"
                    className={`${styles.thumbScrollBtn} ${styles.thumbScrollDown}`}
                    aria-label="Scroll thumbnails down"
                    onClick={() => scrollThumbs(1)}
                  >
                    <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14" fill="none">
                      <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                )}
              </div>
              <div ref={mainImageWrapRef} className={styles.mainImage}>
                <ZoomImage key={images[activeImage] ?? fallbackImage}>
                  <Image
                    ref={mainImageRef}
                    src={images[activeImage] ?? fallbackImage}
                    alt={product.name}
                    fill
                    sizes="(max-width: 760px) 92vw, 42vw"
                    priority
                    unoptimized
                  />
                </ZoomImage>
                {displayedDiscount > 0 && (
                  <span className={styles.discountBadge}>{displayedDiscount}% OFF</span>
                )}
                <div className={styles.imageActions}>
                  <button
                    type="button"
                    className={`${styles.imageActionBtn} ${liked ? styles.likedBtn : ""}`}
                    aria-label={liked ? "Remove from wishlist" : "Add to wishlist"}
                    aria-pressed={liked}
                    onClick={toggleLike}
                  >
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
                      <path
                        d="M12 20.5s-7.5-4.6-9.5-9.2C1.2 8.2 3.1 4.5 6.8 4.5c2.1 0 3.7 1.1 5.2 2.9 1.5-1.8 3.1-2.9 5.2-2.9 3.7 0 5.6 3.7 4.3 6.8-2 4.6-9.5 9.2-9.5 9.2Z"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                  <div className={styles.shareActionWrap}>
                    {shareCopied && (
                      <span className={styles.shareToast} role="status">Link copied</span>
                    )}
                    <button
                      type="button"
                      className={styles.imageActionBtn}
                      aria-label="Share product"
                      onClick={() => void handleShare()}
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
                        <circle cx="18" cy="5.5" r="2.5" stroke="currentColor" strokeWidth="1.7" />
                        <circle cx="6" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.7" />
                        <circle cx="18" cy="18.5" r="2.5" stroke="currentColor" strokeWidth="1.7" />
                        <path d="M8.2 10.7 15.8 6.8M8.2 13.3l7.6 3.9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.details}>
              <p className={styles.eyebrow}>{product.category} · New this week</p>
              <h1>{product.name}</h1>
              <div className={styles.priceRow}>
                {displayedDiscount > 0 && displayedMrp !== undefined && (
                  <s className={styles.mrpPrice}>{formatPrice(displayedMrp)}</s>
                )}
                <p className={styles.price}>{formatPrice(displayedPrice)}</p>
                {displayedDiscount > 0 && (
                  <span className={styles.discountTag}>{displayedDiscount}% OFF</span>
                )}
                <small>Incl. of all taxes</small>
                {product.rating && (
                  <p className={styles.rating}>
                    <span aria-hidden="true">★</span> {product.rating}
                    {product.reviews !== undefined && ` · ${product.reviews} reviews`}
                  </p>
                )}
              </div>
              {product.sku && <p className={styles.sku}>SKU: {product.sku}</p>}

              {product.relatedColors.length > 1 && (
                <div className={styles.relatedColors} aria-label="Related colors">
                  {product.relatedColors.map((item) => (
                    <Link
                      key={item.slug}
                      href={`/products/${encodeURIComponent(item.slug)}`}
                      className={`${styles.colorCard} ${item.isCurrent ? styles.colorCardActive : ""}`}
                      aria-current={item.isCurrent ? "page" : undefined}
                      title={item.name}
                    >
                      <div className={styles.colorThumb}>
                        {item.imageUrl ? (
                          <Image src={item.imageUrl} alt={item.name} fill sizes="96px" unoptimized />
                        ) : null}
                      </div>
                      <div className={styles.colorMeta}>
                        <span className={styles.colorCode}>{item.productCode || item.name}</span>
                        <span className={styles.colorPrice}>
                          Rs. {Number(item.price).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              <div className={styles.purchaseOptions}>
                <div className={styles.sizeHeading}>
                  <p>SIZE</p>
                  {product.sizeChartUrl ? (
                    <a href={product.sizeChartUrl} target="_blank" rel="noreferrer">Size Chart</a>
                  ) : (
                    <button
                      type="button"
                      className={styles.sizeChartButton}
                      onClick={() => void handleOpenSizeChart()}
                    >
                      Size Chart
                    </button>
                  )}
                </div>
                <div className={styles.sizes} role="radiogroup" aria-label="Size">
                  {product.sizes.map((option) => (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selectedSizeOption?.name === option.name}
                      aria-label={`${option.name}${option.available ? "" : " - out of stock"}`}
                      className={`${selectedSizeOption?.name === option.name ? styles.selectedSize : ""} ${!option.available ? styles.unavailableSize : ""}`}
                      onClick={() => {
                        setSelectedSize(option.name);
                        setNotifyMessage("");
                        setNotifyError("");
                      }}
                      key={option.name}
                    >
                      {option.name}
                    </button>
                  ))}
                </div>
                {selectedSizeOption?.available === false && (
                  <p className={styles.outOfStock}>
                    <span aria-hidden="true" />
                    Out of Stock
                  </p>
                )}
                {product.modelNote && <p className={styles.modelNote}>{product.modelNote}</p>}

                {selectedSizeOption?.available !== false ? (
                  <>
                    <div className={styles.quantity}>
                      <button
                        type="button"
                        onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                        aria-label="Decrease quantity"
                      >
                        −
                      </button>
                      <span aria-live="polite">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => setQuantity((value) => value + 1)}
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>

                    <div className={styles.actions}>
                      <button
                        type="button"
                        className={styles.addButton}
                        onClick={handleAddToBag}
                      >
                        <span>ADD TO BAG</span>
                        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
                          <path d="M5 8h14l-1 13H6L5 8Z" stroke="currentColor" strokeWidth="1.7" />
                          <path d="M9 8V6a3 3 0 0 1 6 0v2" stroke="currentColor" strokeWidth="1.7" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        className={styles.buyButton}
                        onClick={handleBuyNow}
                      >
                        BUY NOW
                      </button>
                    </div>
                  </>
                ) : (() => {
                  const sizeKey = (selectedSizeOption?.name ?? "").toUpperCase();
                  const alreadyNotified = notifiedSizes.includes(sizeKey);
                  return (
                    <div className={styles.notifyWrap}>
                      <button
                        type="button"
                        className={`${styles.notifyButton} ${alreadyNotified ? styles.notifyButtonDone : ""}`}
                        disabled={notifying || alreadyNotified}
                        onClick={() => void handleNotifyMe()}
                      >
                        <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none">
                          {alreadyNotified ? (
                            <path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                          ) : (
                            <>
                              <path d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                              <path d="M10.3 21a2 2 0 0 0 3.4 0" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                            </>
                          )}
                        </svg>
                        <span>
                          {notifying
                            ? "SAVING…"
                            : alreadyNotified
                              ? "WE'LL NOTIFY YOU"
                              : "NOTIFY ME"}
                        </span>
                      </button>
                      {notifyMessage && (
                        <p className={styles.notifyNote} role="status">{notifyMessage}</p>
                      )}
                      {notifyError && (
                        <p className={styles.notifyError} role="alert">{notifyError}</p>
                      )}
                    </div>
                  );
                })()}
              </div>

              <section className={styles.deliverySection} aria-label="Delivery availability and policies">
                <form className={styles.pincodeForm} onSubmit={handlePincodeSubmit} noValidate>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pincode}
                    onChange={(event) => {
                      const next = event.target.value.replace(/\D/g, "").slice(0, 6);
                      setPincode(next);
                      if (pincodeError) setPincodeError("");
                    }}
                    placeholder="Enter PIN code to check delivery date"
                    aria-label="Enter PIN code to check delivery date"
                  />
                  <button type="submit" disabled={checkingPincode}>
                    {checkingPincode ? "CHECKING" : "CHECK"}
                  </button>
                </form>
                {pincodeError && (
                  <p className={styles.pincodeError} role="alert">{pincodeError}</p>
                )}
                {pincodeResult && !pincodeError && (
                  <div className={styles.pincodeResult} role="status">
                    <p>{pincodeResult.deliveryMessage || `Delivery available to ${pincodeResult.pincode}`}</p>
                    {(pincodeResult.codAvailable || pincodeResult.expressAvailable) && (
                      <span>
                        {[
                          pincodeResult.codAvailable ? "COD available" : "",
                          pincodeResult.expressAvailable ? "Express delivery available" : "",
                        ].filter(Boolean).join(" · ")}
                      </span>
                    )}
                  </div>
                )}

                {policy?.deliveryHighlights.length ? (
                  <ul
                    className={styles.deliveryHighlights}
                    style={{
                      gridTemplateColumns: `repeat(${Math.min(policy.deliveryHighlights.length, 3)}, minmax(0, 1fr))`,
                    }}
                  >
                    {policy.deliveryHighlights.map((highlight, index) => (
                      <li key={`${index}-${highlight}`}>{highlight}</li>
                    ))}
                  </ul>
                ) : null}

                {policy?.returnDisclaimer && (
                  <p className={styles.returnDisclaimer}>{policy.returnDisclaimer}</p>
                )}
              </section>

              <section className={styles.accordion}>
                <button
                  type="button"
                  aria-expanded={openSections.includes("description")}
                  onClick={() => toggleSection("description")}
                >
                  <span>DESCRIPTION</span>
                  <span aria-hidden="true">{openSections.includes("description") ? "−" : "+"}</span>
                </button>
                {openSections.includes("description") && (
                  <div className={styles.accordionBody}>
                    {product.description && <p>{product.description}</p>}
                    {product.specifications.length > 0 ? (
                      <ul className={styles.specificationList}>
                        {product.specifications.map((field) => (
                          <li key={field.label}>
                            <strong>{field.label} :</strong> <em>{field.value}</em>
                          </li>
                        ))}
                      </ul>
                    ) : !product.description ? (
                      <p>Product description is not available.</p>
                    ) : null}
                  </div>
                )}
              </section>

              <section className={styles.accordion}>
                <button
                  type="button"
                  aria-expanded={openSections.includes("shipping")}
                  onClick={() => toggleSection("shipping")}
                >
                  <span>SHIPPING INFORMATION</span>
                  <span aria-hidden="true">{openSections.includes("shipping") ? "−" : "+"}</span>
                </button>
                {openSections.includes("shipping") && (
                  <div className={styles.accordionBody}>
                    {policyError ? (
                      <p role="status">{policyError}</p>
                    ) : (
                      <>
                        <h3>Shipping Policy</h3>
                        {policy?.shippingPolicy.length ? (
                          <ul>
                            {policy.shippingPolicy.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
                          </ul>
                        ) : (
                          <p>Shipping information is not available.</p>
                        )}
                        <h3>Return &amp; Exchange Policy</h3>
                        {policy?.returnExchangePolicy.length ? (
                          <ul>
                            {policy.returnExchangePolicy.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
                          </ul>
                        ) : (
                          <p>Return and exchange information is not available.</p>
                        )}
                      </>
                    )}
                  </div>
                )}
              </section>
            </div>
          </article>
        ) : null}
        {product && <SimilarProducts category={product.category} currentSlug={product.slug} />}
        {product && <RecentlyViewedAndLiked currentSlug={product.slug} />}
        {product && <ReviewsAndQuestions slug={product.slug} />}
      </main>
      {sizeChartOpen && product && (
        <SizeChartModal
          productName={product.name}
          selectedSize={selectedSizeOption?.name}
          chart={sizeChartData ?? product.sizeChart}
          loading={sizeChartLoading}
          error={sizeChartError}
          onClose={() => setSizeChartOpen(false)}
        />
      )}
      {shareOpen && product && (
        <ShareModal
          title={product.name}
          priceLabel={formatPrice(displayedPrice)}
          imageUrl={images[0]}
          url={shareUrl}
          onClose={() => setShareOpen(false)}
        />
      )}
    </>
  );
}

export default function ProductDetailPage() {
  return (
    <StoreProvider>
      <Suspense fallback={<div className={styles.state}><Spinner size="lg" /></div>}>
        <ProductDetailPageInner />
      </Suspense>
    </StoreProvider>
  );
}
