"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CARDS, HERO_CARD, PRODUCTS, byId } from "@/data/products";
import { staticImage } from "@/lib/asset";
import { useStore } from "@/components/Store";
import { Details } from "@/components/Details";
import { Chevron } from "@/components/Chevron";
import { SizeChartModal, type SizeChartData } from "@/components/SizeChartModal";

/**
 * The opening, as one continuous piece of choreography with the same eight photographs:
 *   load    FIELD DAY fills the screen; each of its eight letters is a window onto a different look, rising
 *           out of its own mask. The photos drift inside the letters with the mouse and the letters lean toward it.
 *   scroll  the camera flies into the word: FIELD DAY zooms past, and the products rise out of the middle as cards
 *           and spread into a curved arc; the headline, two speech tags and the line come in
 *           the arc holds a while: every card lifts under the pointer and opens its piece in the product view
 *   scroll  the others drop away and the hoodie's card grows into the product page. There, ‹ › and the
 *           thumbnails switch piece: the photo turns away, the next one comes round and the stage takes its colour.
 * Every arrangement is worked out from the screen size (fan / detail below), so it holds at any width.
 */
type Box = { x: number; y: number; w: number; h: number; r: number };
const N_FAN = 6;
const HERO_I = CARDS.findIndex((c) => c.img === HERO_CARD);

function unit() { return Math.min(innerWidth / 1440, innerHeight / 900); }
function phone() { return innerWidth < 760; }

const WORD = ["P", "A", "C", "I", "F", "I", "C"];
/** every photo, for the looks that wipe through the letters */
const POOL = ["tee-mustard", "hoodie-cobalt", "crew-white", "fleece-sky", "hoodie-black", "varsity-lilac", "hoodie-sky", "hoodie-black-2", "crew-red", "crew-blue"];
/** letter k's looks: its own card first (the one that escapes), then three others, different for every letter */
const looks = (k: number) => [CARDS[k].img, ...[3, 6, 8].map((o) => POOL[(POOL.indexOf(CARDS[k].img) + o) % POOL.length])];
/** on phones the arc would hang off both edges (and squash on tablets), so the six cards sit in a tilted 3 × 2 grid, each easy to tap */
const GRID_TILT = [-3, 2, -2, 2.5, -2.5, 3];
function fan(i: number): Box {
  const u = unit(), ph = phone();
  if (i >= N_FAN) return { ...fan(N_FAN - 1), x: innerWidth, r: 10 }; // the extras wait off screen
  if (innerWidth <= 1050) {
    // phones and tablets: a 3 × 2 grid, capped so it stays clear of the headline and button
    const gap = ph ? 10 : 18, w = Math.min((innerWidth - 40 - 2 * gap) / 3, ph ? Infinity : innerHeight * 0.19), h = w * 1.25, row = Math.floor(i / 3), col = i % 3;
    return { x: (col - 1) * (w + gap), y: innerHeight * 0.02 + (row - 0.5) * (h + gap * 1.6), w, h, r: GRID_TILT[i] };
  }
  const t = i - (N_FAN - 1) / 2, step = ph ? 64 * (innerWidth / 390) : 168 * u;
  const w = (ph ? 118 * (innerWidth / 390) : 200 * u), h = w * 1.25;
  return { x: t * step, y: (ph ? 70 : 95) * u + t * t * (ph ? 6 : 9) * u, w, h, r: t * (ph ? 6 : 4.6) };
}
/** the product page: the photograph on the left on desktop, full-width above the stack on tablet/mobile */
function detail(): Box {
  const u = unit();
  if (phone()) {
    const w = Math.min(innerWidth - 28, 360);
    const h = Math.max(220, Math.min(innerHeight * 0.42, 380));
    return { w, h, x: 0, y: -innerHeight / 2 + 72 + h / 2, r: 0 };
  }
  if (innerWidth <= 1050) {
    const w = Math.min(innerWidth - 32, 720);
    const h = Math.max(280, Math.min(innerHeight - 450, 520));
    return { w, h, x: 0, y: -innerHeight / 2 + 76 + h / 2, r: 0 };
  }
  const h = Math.min(innerHeight * 0.78, 760), w = h * 0.8;
  return { w, h, x: -innerWidth / 2 + innerWidth * 0.1 + w / 2, y: 26 * u, r: 0 };
}

const EXCLUDED_HERO_CATEGORIES = new Set([
  "accessories", "footwear", "sneakers", "shoes", "loafers", "slides", "sandals",
  "espadrilles", "sunglasses", "socks", "bags", "card holder", "cufflinks",
  "belt", "caps", "cap", "perfume", "bracelet & chain", "shop all",
]);

type DbHeroProduct = {
  slug: string;
  name: string;
  category: string;
  description: string;
  sku: string;
  price: number;
  mrp: number;
  imageUrl: string;
  discountPercentage: number;
  sizes: string[];
};

function readDbHeroProducts(payload: unknown): DbHeroProduct[] {
  const rec = typeof payload === "object" && payload !== null ? (payload as Record<string, unknown>) : null;
  const rawList = Array.isArray(payload)
    ? payload
    : rec && Array.isArray(rec.results)
      ? rec.results
      : [];
  const out: DbHeroProduct[] = [];
  for (const item of rawList) {
    if (typeof item !== "object" || item === null) continue;
    const row = item as Record<string, unknown>;
    const slug = typeof row.slug === "string" ? row.slug.trim() : "";
    const name = typeof row.name === "string" ? row.name.trim() : "";
    const catObj = typeof row.category === "object" && row.category !== null ? (row.category as Record<string, unknown>) : null;
    const catName = typeof catObj?.name === "string" ? catObj.name.trim() : "";
    if (!slug || !name || EXCLUDED_HERO_CATEGORIES.has(catName.toLowerCase())) continue;

    const images = Array.isArray(row.images) ? row.images : [];
    const primary = images.find((img) => typeof img === "object" && img !== null && (img as Record<string, unknown>).is_primary === true) ?? images[0];
    const imgUrl = typeof primary === "object" && primary !== null && typeof (primary as Record<string, unknown>).image === "string"
      ? String((primary as Record<string, unknown>).image).trim()
      : "";
    if (!imgUrl) continue;

    const variants = Array.isArray(row.variants) ? row.variants : [];
    const firstVar = variants[0] && typeof variants[0] === "object" ? (variants[0] as Record<string, unknown>) : null;
    const price = Number(firstVar?.price ?? 0);
    const mrp = Number(firstVar?.mrp ?? price);
    const discountPercentage = mrp > price && mrp > 0 ? Math.round(((mrp - price) / mrp) * 100) : 0;
    const description = typeof row.description === "string"
      ? row.description.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 180)
      : "";
    const sku = typeof row.product_code === "string" ? row.product_code.trim() : "";
    const sizes = Array.from(
      new Set(
        variants
          .map((v) => {
            if (typeof v !== "object" || v === null) return "";
            const s = (v as Record<string, unknown>).size;
            return typeof s === "object" && s !== null && typeof (s as Record<string, unknown>).name === "string"
              ? String((s as Record<string, unknown>).name).trim()
              : typeof s === "string"
                ? s.trim()
                : "";
          })
          .filter(Boolean),
      ),
    );

    out.push({
      slug,
      name,
      category: catName || "Apparel",
      description: description || "Crafted for everyday comfort with clean tailoring and breathable fabric.",
      sku,
      price,
      mrp,
      imageUrl: imgUrl,
      discountPercentage,
      sizes: sizes.length ? sizes : ["S", "M", "L", "XL"],
    });
    if (out.length >= 8) break;
  }
  return out;
}

function formatInrHero(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount).replace(/\.00$/, "");
}

export function Show() {
  const root = useRef<HTMLElement>(null), heroPic = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [idx, setIdx] = useState(PRODUCTS.findIndex((p) => p.id === CARDS[HERO_I].product));
  const [dbIdx, setDbIdx] = useState(HERO_I);
  const [colour, setColour] = useState(PRODUCTS[idx].colours[0].id);
  const [size, setSize] = useState("M");
  const [qty, setQty] = useState(1);
  const [dbItems, setDbItems] = useState<DbHeroProduct[]>([]);
  const [sizeChartOpen, setSizeChartOpen] = useState(false);
  const [sizeChartData, setSizeChartData] = useState<SizeChartData | null>(null);
  const [sizeChartLoading, setSizeChartLoading] = useState(false);
  const [sizeChartError, setSizeChartError] = useState("");
  const busy = useRef(false);
  const { add, addItem, openCheckout, openProduct } = useStore();
  const p = PRODUCTS[idx];
  const activeDb = dbItems.length ? dbItems[dbIdx % dbItems.length] : null;
  const maxDiscount = dbItems.reduce((max, item) => Math.max(max, item.discountPercentage), 0);

  useEffect(() => {
    let active = true;
    fetch("/api/products?limit=16&offset=0")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (!active || !data) return;
        const parsed = readDbHeroProducts(data);
        if (parsed.length) setDbItems(parsed);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>(".card");
      const at = (fn: (i: number) => Box, k: keyof Box) => (i: number) => fn(i)[k];

      // start: the stack
      gsap.set(".head .w > span", { yPercent: 115 });
      gsap.set(".chip", { opacity: 0 }); // the chips wait until the cards are full size
      gsap.set(cards, { xPercent: -50, yPercent: -50, x: 0, y: () => 40 * unit(), width: at(fan, "w"), height: at(fan, "h"), rotation: 0, scale: 0.35, opacity: 0 });

      /* ---------- load: the letters rise out of their masks with a look inside each (after Loader.tsx) ---------- */
      const load = gsap.timeline({ defaults: { ease: "expo.out" }, delay: 1.45 })
        .from(".lt", { yPercent: 105, rotation: (i) => (i % 2 ? 6 : -6), duration: 1.5, stagger: 0.075 }, 0)
        .fromTo(".lt", { "--zoom": 1.5 }, { "--zoom": 1, duration: 2.4, stagger: 0.075, ease: "power3.out" }, 0)
        .from(".hero-ui > *", { y: 20, opacity: 0, duration: 1.1, stagger: 0.08 }, 0.8)
        .from(".scroll-hint", { opacity: 0, y: 10, duration: 1 }, 1.3);

      /* ---------- scroll ---------- */
      const tl = gsap.timeline({ defaults: { ease: "power3.inOut" }, scrollTrigger: { trigger: root.current, start: "top top", end: "bottom bottom", scrub: 1, invalidateOnRefresh: true } });
      // 1 · the camera flies into FIELD DAY: the word zooms past (through the space between the words) and the
      //     products come up out of the middle, spreading into the arc
      tl.to(".scroll-hint, .hero-ui", { opacity: 0, duration: 0.2 }, 0)
        .fromTo(".letters", { "--zw": 1 }, { "--zw": () => (phone() ? 9 : 14), duration: 1, ease: "power3.in" }, 0)
        .to(".letters", { opacity: 0, duration: 0.3, ease: "power1.in" }, 0.7)
        .to(cards, { opacity: 1, duration: 0.25, stagger: { each: 0.03, from: "center" }, ease: "none" }, 0.55)
        .to(cards, { scale: 1, x: at(fan, "x"), y: at(fan, "y"), rotation: at(fan, "r"), duration: 0.9, stagger: { each: 0.04, from: "center" }, ease: "expo.out" }, 0.6)
        .to(".head-a .w > span", { yPercent: 0, duration: 0.6, stagger: 0.06, ease: "power3.out" }, 1.25) // once the cards have landed, so no word rises behind them
        .fromTo(".tag", { scale: 0, rotation: (i) => (i ? 30 : -30) }, { scale: 1, rotation: (i) => (i ? 12 : -12), duration: 0.45, stagger: 0.12, ease: "back.out(2.4)" }, 1.45)
        .fromTo(".copy-a > *", { y: 30, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.08, ease: "power3.out" }, 1.5)
        .to(".chip", { opacity: 1, duration: 0.3 }, 1.4)
        .to({}, { duration: 1.1 }) // the arc holds, so the cards can be browsed and opened
      // 2 · the others drop away; the hoodie's card grows into the product page, the stage takes its colour
        .addLabel("open")
        .to(".card:not(.hero-card)", { y: () => `+=${innerHeight * 0.35}`, opacity: 0, duration: 0.7, stagger: 0.03, ease: "power3.in" }, "open")
        .to(".chip", { opacity: 0, duration: 0.3 }, "open")
        .to(".head-a .w > span", { yPercent: -115, duration: 0.45, stagger: 0.03, ease: "power3.in" }, "open")
        .to(".copy-a > *", { y: -20, opacity: 0, duration: 0.35, stagger: 0.05, ease: "power2.in" }, "open")
        .set(".card:not(.hero-card)", { pointerEvents: "none" }, "open+=0.4")
        .to(".tag", { scale: 0, duration: 0.35, ease: "back.in(2)" }, "open")
        .fromTo(".wash", { opacity: 0 }, { opacity: 1, duration: 0.9, ease: "power2.out" }, "open+=0.2")
        .to(".hero-card", { x: () => detail().x, y: () => detail().y, width: () => detail().w, height: () => detail().h, rotation: 0, duration: 1.1, ease: "power3.inOut" }, "open+=0.2")
        .fromTo(".product", { x: 60, opacity: 0 }, { x: 0, opacity: 1, duration: 0.7, ease: "power3.out" }, "open+=0.8")
        .fromTo(".switch", { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, ease: "power3.out" }, "open+=1")
        .set(".product, .switch", { pointerEvents: "auto" }, "open+=1.1")
        .to({}, { duration: 0.8 }); // stay on the product page a while before the page moves on
    }, root);
    return () => ctx.revert();
  }, []);

  // the looks wipe through the letters one after another, a wave travelling across the word; they settle on
  // each letter's own look the moment the page scrolls, so the escape always starts from the same pictures
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const letters = [...document.querySelectorAll<HTMLElement>(".lt")];
    const at = letters.map(() => 0);
    let running = true;
    const show = (el: HTMLElement, from: number, to: number) => {
      const layers = el.querySelectorAll<HTMLElement>(".lt-layer"), next = layers[to], prev = layers[from];
      gsap.set(next, { zIndex: 3, clipPath: "inset(100% 0% 0% 0%)", opacity: 1 }); gsap.set(prev, { zIndex: 2 });
      gsap.to(next, { clipPath: "inset(0% 0% 0% 0%)", duration: 0.95, ease: "power3.inOut", onComplete: () => { gsap.set(prev, { opacity: 0, zIndex: 1 }); gsap.set(next, { zIndex: 2 }); } });
    };
    // one wave: each letter wipes to its next look, a beat after the letter before it
    const wave = () => letters.forEach((el, i) => gsap.delayedCall(i * 0.11, () => {
      if (!running) return;
      const from = at[i], to = (from + 1) % 4; at[i] = to; show(el, from, to);
    }));
    let timer: gsap.core.Tween | null = null;
    const tick = () => { if (!running) return; wave(); timer = gsap.delayedCall(2.9, tick); };
    timer = gsap.delayedCall(4.6, tick); // after the letters have risen
    const settle = () => {
      const top = scrollY < 8;
      if (top && !running) { running = true; timer = gsap.delayedCall(1.2, tick); }
      if (!top && running) {
        running = false; timer?.kill();
        letters.forEach((el, i) => {
          const layers = el.querySelectorAll<HTMLElement>(".lt-layer");
          gsap.killTweensOf(layers);
          gsap.set(layers, { opacity: (n: number) => (n === 0 ? 1 : 0), clipPath: "inset(0% 0% 0% 0%)", zIndex: (n: number) => (n === 0 ? 2 : 1) });
          at[i] = 0;
        });
      }
    };
    addEventListener("scroll", settle, { passive: true });
    return () => { removeEventListener("scroll", settle); timer?.kill(); running = false; };
  }, []);

  // the mouse: the photos drift inside the letters (each at its own depth) and the word leans toward the pointer
  useEffect(() => {
    if (!matchMedia("(pointer: fine)").matches || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const word = document.querySelector<HTMLElement>(".letters"), lts = [...document.querySelectorAll<HTMLElement>(".lt")];
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const move = (e: PointerEvent) => { tx = e.clientX / innerWidth - 0.5; ty = e.clientY / innerHeight - 0.5; };
    const frame = (now: number) => {
      x += (tx - x) * 0.07; y += (ty - y) * 0.07;
      if (word) word.style.setProperty("--lean", `rotateY(${x * 10}deg) rotateX(${-y * 7}deg)`);
      lts.forEach((el, i) => {
        const depth = 18 + (i % 3) * 14, drift = Math.sin(now / 2200 + i) * 6;
        el.style.setProperty("--px", `${(-x * depth).toFixed(1)}px`); el.style.setProperty("--py", `${(-y * depth + drift).toFixed(1)}px`);
      });
      raf = requestAnimationFrame(frame);
    };
    addEventListener("pointermove", move); raf = requestAnimationFrame(frame);
    return () => { removeEventListener("pointermove", move); cancelAnimationFrame(raf); };
  }, []);

  // switch piece on the product page: the photo turns away, the next one comes round
  const go = (next: number) => {
    if (busy.current || next === idx) return; busy.current = true;
    const dir = next > idx ? 1 : -1, el = heroPic.current!;
    gsap.to(el, { xPercent: -dir * 40, rotationY: -dir * 45, rotation: -dir * 7, opacity: 0, duration: 0.42, ease: "power3.in", onComplete: () => {
      setIdx(next); setColour(PRODUCTS[next].colours[0].id);
      requestAnimationFrame(() => gsap.fromTo(el, { xPercent: dir * 40, rotationY: dir * 45, rotation: dir * 7, opacity: 0 }, { xPercent: 0, rotationY: 0, rotation: 0, opacity: 1, duration: 0.85, ease: "expo.out", onComplete: () => { busy.current = false; } }));
    } });
  };
  const step = (d: number) => go((idx + d + PRODUCTS.length) % PRODUCTS.length);

  const words = (s: string) => s.split(" ").map((w, i) => <span className="w" key={i}><span>{w}</span></span>);
  return (
    <section className="show" ref={root} aria-label="The collection" style={{ "--tint": p.tint } as React.CSSProperties}>
      <div className="stage">
        <div className="wash" aria-hidden="true" />
        {/* PACIFIC, each letter a window onto a different look */}
        <p className="letters" aria-label="Pacific">
          {(() => { let k = -1; return WORD.map((ch, j) => {
            if (ch === " ") return <span className="gap" key={j} aria-hidden="true" />;
            k++;
            return (
              <span className="lt-mask" key={j} aria-hidden="true">
                <span className="lt" data-i={k}>
                  {looks(k).map((img, n) => {
                    const dbLook = dbItems[(k + n) % Math.max(1, dbItems.length)];
                    const bgUrl = dbLook?.imageUrl ?? staticImage(`${img}-sm.webp`);
                    return (
                      <span
                        key={`${img}-${n}`}
                        className={`lt-layer${n === 0 ? " on" : ""}`}
                        style={{ backgroundImage: `url(${bgUrl})`, animationDelay: `${-(k * 1.7 + n * 3.1)}s` } as React.CSSProperties}
                      >
                        {ch}
                      </span>
                    );
                  })}
                </span>
              </span>
            );
          }); })()}
        </p>
        <div className="hero-ui">
          <p className="hu-l">Drop 42 · Out this Friday</p>
          <p className="hu-m">Heavyweight clothes for days off</p>
          <p className="hu-r">8 pieces · Small runs</p>
        </div>
        <h1 className="head head-a"><span className="small">{words("Made for")}</span><span className="big">{words("OFF DAYS")}</span></h1>

        <span className="tag tag-a">{maxDiscount > 0 ? `Up to ${maxDiscount}% off` : "Fresh drop"}</span>
        <span className="tag tag-b">New arrivals</span>

        <div className="rail">
          {CARDS.map((c, i) => {
            const cp = byId(c.product), hero = i === HERO_I;
            const dbCard = dbItems.length
              ? hero
                ? dbItems[dbIdx % dbItems.length]
                : dbItems[i % dbItems.length]
              : null;
            return (
              <article
                className={`card${hero ? " hero-card" : ""}`}
                key={c.img}
                data-cursor="View"
                style={{ zIndex: hero ? 20 : 10 - Math.abs(i - 2) }}
                onClick={(e) => {
                  if (dbCard) {
                    router.push(`/products/${encodeURIComponent(dbCard.slug)}`);
                    return;
                  }
                  const el = e.currentTarget.querySelector<HTMLElement>(".card-in");
                  if (hero) openProduct(p.id, colour, el);
                  else openProduct(cp.id, cp.colours.find((x) => x.img === c.img)!.id, el);
                }}
              >
                <div className="card-in" ref={hero ? heroPic : undefined} style={{ background: dbCard ? "#efeee9" : hero ? p.tint : cp.tint }}>
                  {dbCard ? (
                    <Image
                      src={dbCard.imageUrl}
                      alt={dbCard.name}
                      fill
                      sizes="(max-width: 760px) 33vw, 200px"
                      draggable={false}
                      unoptimized
                    />
                  ) : hero ? (
                    p.colours.map((x) => (
                      <Image
                        key={`${p.id}-${x.id}`}
                        className={`tone${x.id === colour ? " on" : ""}`}
                        src={staticImage(`${x.img}.webp`)}
                        alt={x.id === colour ? `${p.name} in ${x.name}` : ""}
                        fill
                        sizes="(max-width: 760px) 33vw, 200px"
                        draggable={false}
                      />
                    ))
                  ) : (
                    <Image
                      src={staticImage(`${c.img}-sm.webp`)}
                      alt={cp.name}
                      fill
                      sizes="(max-width: 760px) 33vw, 200px"
                      draggable={false}
                    />
                  )}
                  <span className="chip">Buy now</span>
                </div>
              </article>
            );
          })}
        </div>

        <div className="copy copy-a">
          <p>No seasons. New pieces every Friday,<br />in small runs, until they&apos;re gone.</p>
          <a className="btn" href="#shop">Explore the drop</a>
        </div>
        <p className="scroll-hint">Scroll</p>

        {/* the product page the hero card opens into, synced with real DB product */}
        <div className="hero-panel-stack">
        <div className="product">
          {activeDb ? (
            <div className="det w-full max-w-full min-w-0 xl:max-w-lg">
              <p className="d-no text-[13px] tracking-normal text-neutral-500">
                {activeDb.category} · New this week
              </p>
              <h2 className="my-2 line-clamp-2 text-[clamp(1.25rem,2.4vw,2.25rem)] font-bold uppercase leading-[1.12] tracking-[-0.02em]">
                {activeDb.name}
              </h2>
              <p className="d-price mb-1.5 flex flex-wrap items-baseline gap-2.5">
                {activeDb.discountPercentage > 0 && (
                  <s className="text-[15px] font-normal text-[#8c8780]">
                    {formatInrHero(activeDb.mrp)}
                  </s>
                )}
                <span className="text-xl font-bold text-neutral-900">
                  {formatInrHero(activeDb.price)}
                </span>
                {activeDb.discountPercentage > 0 && (
                  <span className="rounded bg-red-100 px-1.5 py-0.5 text-[11px] font-bold text-red-700">
                    {activeDb.discountPercentage}% OFF
                  </span>
                )}
                <span className="text-xs font-normal text-neutral-500">
                  Incl. of all taxes
                </span>
              </p>
              {activeDb.sku && (
                <p className="mb-4 text-[11.5px] uppercase tracking-[0.04em] text-neutral-500">
                  SKU: {activeDb.sku}
                </p>
              )}

              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="text-[13px] font-bold uppercase tracking-[0.04em] text-neutral-900">
                  SIZE
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSizeChartOpen(true);
                    setSizeChartData(null);
                    setSizeChartError("");
                    setSizeChartLoading(true);
                    void fetch(`/api/products/${encodeURIComponent(activeDb.slug)}/size-chart`)
                      .then(async (res) => {
                        const data: unknown = await res.json();
                        if (!res.ok) {
                          throw new Error(
                            typeof data === "object" && data !== null && "detail" in data
                              ? String((data as Record<string, unknown>).detail ?? "Size chart unavailable.")
                              : "Size chart unavailable.",
                          );
                        }
                        return data as SizeChartData;
                      })
                      .then((chart) => setSizeChartData(chart))
                      .catch((err: unknown) => setSizeChartError(err instanceof Error ? err.message : "Size chart unavailable."))
                      .finally(() => setSizeChartLoading(false));
                  }}
                  className="cursor-pointer border-0 bg-transparent p-0 font-sans text-[13.5px] font-semibold text-neutral-900 underline underline-offset-4"
                >
                  Size Chart
                </button>
              </div>

              <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Size">
                  {activeDb.sizes.slice(0, 6).map((s) => {
                    const selected = (activeDb.sizes.includes(size) ? size : activeDb.sizes[0]) === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setSize(s)}
                        className={`min-h-10 min-w-10 cursor-pointer rounded-lg border-[1.5px] px-2.5 font-sans text-[13px] font-semibold transition-colors ${
                          selected
                            ? "border-neutral-900 bg-neutral-900 text-white"
                            : "border-[#d8d5cf] bg-white text-neutral-900 hover:border-neutral-900"
                        }`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>

                <div className="inline-flex shrink-0 items-center gap-3 rounded-full bg-[#f3f1ed] px-1.5 py-1">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQty((n) => Math.max(1, n - 1))}
                    className="flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-white text-base text-neutral-900"
                  >
                    −
                  </button>
                  <span className="min-w-5 text-center text-sm font-semibold">{qty}</span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQty((n) => Math.min(10, n + 1))}
                    className="flex min-h-8 min-w-8 cursor-pointer items-center justify-center rounded-full border-0 bg-white text-base text-neutral-900"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="hero-actions">
                <button
                  type="button"
                  onClick={() => addItem(
                    {
                      product: activeDb.slug,
                      slug: activeDb.slug,
                      colour: "default",
                      size: activeDb.sizes.includes(size) ? size : activeDb.sizes[0],
                      name: activeDb.name,
                      price: activeDb.price,
                      mrp: activeDb.mrp,
                      image: activeDb.imageUrl,
                      subtitle: activeDb.category,
                    },
                    qty,
                    heroPic.current,
                  )}
                  className="inline-flex min-h-12 w-full min-w-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border-0 bg-neutral-900 px-4 font-sans text-[13px] font-bold uppercase tracking-[0.04em] text-white transition-transform active:scale-[0.985]"
                >
                  ADD TO BAG
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M6 8h12l-1 12H7L6 8z" />
                    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => openCheckout(
                    [{
                      id: activeDb.slug,
                      slug: activeDb.slug,
                      name: activeDb.name,
                      size: activeDb.sizes.includes(size) ? size : activeDb.sizes[0],
                      sku: activeDb.sku,
                      price: activeDb.price,
                      mrp: activeDb.mrp,
                      qty,
                      image: activeDb.imageUrl,
                    }],
                    "buy-now",
                  )}
                  className="inline-flex min-h-12 w-full min-w-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-full border-[1.5px] border-neutral-900 bg-white px-4 font-sans text-[13px] font-bold uppercase tracking-[0.04em] text-neutral-900 transition-transform active:scale-[0.985]"
                >
                  BUY NOW
                </button>
              </div>
            </div>
          ) : (
            <Details product={p} colour={colour} size={size} k={p.id} index={idx} total={PRODUCTS.length}
              onColour={setColour} onSize={setSize} onAdd={() => add(p.id, colour, size, heroPic.current)} />
          )}
        </div>
        <div className="switch">
          <button
            type="button"
            className="arrow"
            onClick={() => {
              if (dbItems.length) {
                const next = (dbIdx - 1 + dbItems.length) % dbItems.length;
                setDbIdx(next);
                setSize(dbItems[next].sizes[0] ?? "M");
              } else {
                step(-1);
              }
            }}
            aria-label="Previous piece"
          >
            <Chevron dir="left" />
          </button>
          <div className="thumbs" role="tablist" aria-label="All pieces">
            {dbItems.length
              ? dbItems.map((item, i) => (
                  <button
                    key={item.slug}
                    type="button"
                    role="tab"
                    aria-selected={i === (dbIdx % dbItems.length)}
                    aria-label={item.name}
                    onClick={() => {
                      setDbIdx(i);
                      setSize(item.sizes[0] ?? "M");
                    }}
                    style={{ "--tint": "#efeee9" } as React.CSSProperties}
                  >
                    <Image
                      src={item.imageUrl}
                      alt=""
                      fill
                      sizes="(max-width: 760px) 30px, 44px"
                      unoptimized
                    />
                  </button>
                ))
              : PRODUCTS.map((x, i) => (
                  <button key={x.id} type="button" role="tab" aria-selected={i === idx} aria-label={x.name} onClick={() => go(i)} style={{ "--tint": x.tint } as React.CSSProperties}>
                    <Image
                      src={staticImage(`${x.colours[0].img}-sm.webp`)}
                      alt=""
                      fill
                      sizes="(max-width: 760px) 30px, 44px"
                    />
                  </button>
                ))}
          </div>
          <button
            type="button"
            className="arrow"
            onClick={() => {
              if (dbItems.length) {
                const next = (dbIdx + 1) % dbItems.length;
                setDbIdx(next);
                setSize(dbItems[next].sizes[0] ?? "M");
              } else {
                step(1);
              }
            }}
            aria-label="Next piece"
          >
            <Chevron dir="right" />
          </button>
        </div>
        </div>
      </div>
      {sizeChartOpen && activeDb && (
        <SizeChartModal
          productName={activeDb.name}
          selectedSize={size}
          chart={sizeChartData}
          loading={sizeChartLoading}
          error={sizeChartError}
          onClose={() => setSizeChartOpen(false)}
        />
      )}
    </section>
  );
}
