"use client";

import Image from "next/image";
import Link from "next/link";
import { PRODUCTS, BRAND } from "@/data/products";
import { asset } from "@/lib/asset";
import { useStore } from "@/components/Store";

function formatMoney(amount: number, currency = BRAND.currency): string {
  return `${currency}${amount.toLocaleString("en-IN")}`;
}

/** The bag drawer: lines with quantities, a free-shipping meter and checkout. Connect checkout to your shop. */
export function Bag() {
  const { lines, setQty, bagOpen, setBagOpen, openCheckout } = useStore();
  const hasStorefrontItem = lines.some((l) => Boolean(l.slug));
  const totalCurrency = hasStorefrontItem ? "₹" : BRAND.currency;
  const resolveLine = (l: (typeof lines)[number]) => {
    const demo = PRODUCTS.find((p) => p.id === l.product);
    const colour = demo?.colours.find((x) => x.id === l.colour);
    const name = l.name ?? demo?.name ?? l.product;
    const unitPrice = typeof l.price === "number" && Number.isFinite(l.price)
      ? l.price
      : (demo?.price ?? 0);
    const currency = l.slug ? "₹" : BRAND.currency;
    const image = l.image
      ?? (colour ? asset(`https://smartduke.studio/demo/fieldday/img/${colour.img}-sm.webp`) : "");
    const subtitle = l.subtitle
      ?? (colour ? `${colour.name} · ${l.size}` : l.size);
    const tint = l.tint ?? demo?.tint ?? "#f0f0f0";
    const href = l.slug ? `/products/${encodeURIComponent(l.slug)}` : undefined;
    return { name, unitPrice, currency, image, subtitle, tint, href };
  };

  const total = lines.reduce((n, l) => n + l.qty * resolveLine(l).unitPrice, 0);
  const left = Math.max(0, BRAND.freeShipping - total);
  const checkout = () => {
    const checkoutItems = lines.map((l) => {
      const item = resolveLine(l);
      return {
        id: l.product,
        slug: l.slug,
        name: item.name,
        size: l.size,
        sku: item.subtitle,
        price: item.unitPrice,
        mrp: l.mrp,
        qty: l.qty,
        image: item.image,
      };
    });
    openCheckout(checkoutItems, "bag");
  };

  return (
    <div className={`bagbox${bagOpen ? " open" : ""}`} aria-hidden={!bagOpen}>
      <div className="bag-veil" onClick={() => setBagOpen(false)} />
      <aside className="drawer" role="dialog" aria-label="Your bag">
        <header>
          <h2>Your bag <span>({lines.reduce((n, l) => n + l.qty, 0)})</span></h2>
          <button type="button" onClick={() => setBagOpen(false)} aria-label="Close">×</button>
        </header>
        <div className="ship">
          <p>{left > 0 ? <>You&apos;re <b>{formatMoney(left, totalCurrency)}</b> away from free shipping</> : <b>Free shipping unlocked</b>}</p>
          <span><i style={{ width: `${Math.min(100, (total / BRAND.freeShipping) * 100)}%` }} /></span>
        </div>
        <ul>
          {lines.map((l, i) => {
            const item = resolveLine(l);
            const thumb = item.image ? (
              <Image
                src={item.image}
                alt={item.name}
                width={76}
                height={92}
                sizes="76px"
                unoptimized
                style={{ background: item.tint, objectFit: "cover" }}
              />
            ) : (
              <span
                style={{ display: "block", width: 76, height: 92, background: item.tint, borderRadius: 12 }}
                aria-hidden="true"
              />
            );
            return (
              <li key={`${l.product}-${l.colour}-${l.size}`}>
                {item.href ? (
                  <Link href={item.href} onClick={() => setBagOpen(false)}>{thumb}</Link>
                ) : (
                  thumb
                )}
                <div>
                  <p className="ln">
                    {item.href ? (
                      <Link href={item.href} onClick={() => setBagOpen(false)}>{item.name}</Link>
                    ) : (
                      item.name
                    )}
                  </p>
                  {item.subtitle && <p className="lsub">{item.subtitle}</p>}
                  <div className="qty">
                    <button type="button" onClick={() => setQty(i, l.qty - 1)} aria-label="One less">−</button>
                    <span>{l.qty}</span>
                    <button type="button" onClick={() => setQty(i, l.qty + 1)} aria-label="One more">+</button>
                  </div>
                </div>
                <b>{formatMoney(item.unitPrice * l.qty, item.currency)}</b>
              </li>
            );
          })}
          {lines.length === 0 ? <li className="empty">Your bag is empty.</li> : null}
        </ul>
        <footer>
          <p><span>Subtotal</span><b>{formatMoney(total, totalCurrency)}</b></p>
          <button type="button" className="btn" onClick={checkout} disabled={!lines.length}>Checkout</button>
        </footer>
      </aside>
    </div>
  );
}
