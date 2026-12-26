"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Dependency-free, AOS-style scroll reveal.
 *
 * Mark anything with `data-aos="fade-up"` (fade | fade-up | fade-down | fade-left | fade-right |
 * zoom-in | zoom-out | blur-in) and optionally `data-aos-delay="120"` (ms),
 * `data-aos-duration="900"` (ms), `data-aos-once="false"` to replay when scrolled back.
 * `data-aos-stagger="60"` on a parent staggers its direct children
 * (`data-aos-child="zoom-in"` picks their animation).
 *
 * A few site-wide patterns (product grids, footer, load-more) are tagged automatically so
 * client-fetched content animates in as it renders.
 *
 * Safety:
 * - the hidden state only applies once this component mounted (`html.aos-ready`), and never
 *   under prefers-reduced-motion, so content can never be stuck invisible;
 * - server-rendered nodes are only touched after React has hydrated them (otherwise React
 *   reports a hydration mismatch), detected through React's internal fiber key.
 */

type Rule = { selector: string; aos: string; stagger?: number; homeToo?: boolean };

const RULES: Rule[] = [
  { selector: ".grid > .item", aos: "fade-up", stagger: 60 },
  { selector: ".load-more-wrap", aos: "fade-up" },
  { selector: ".shop-head", aos: "fade-up", homeToo: true },
  { selector: ".r-head", aos: "fade-up", homeToo: true },
  { selector: ".lb-head > *", aos: "fade-up", stagger: 90, homeToo: true },
  { selector: ".lb-item", aos: "fade-up", homeToo: true },
  { selector: ".foot-cols > *", aos: "fade-up", stagger: 90, homeToo: true },
  { selector: ".foot-mark", aos: "blur-in", homeToo: true },
  { selector: ".foot-small", aos: "fade", homeToo: true },
];

const GROUP_STAGGER_CAP = 8;
const MAX_HYDRATION_RETRIES = 80; // x100ms

const isHydrated = (el: Element) =>
  Object.keys(el).some((key) => key.startsWith("__reactFiber$") || key.startsWith("__reactProps$"));

export function ScrollReveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    const isHome = !pathname || pathname === "/";

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          if (entry.isIntersecting) {
            el.classList.add("aos-animate");
            if (el.dataset.aosOnce !== "false") {
              io.unobserve(el);
              // hand the element back to its normal styles once revealed, so the reveal
              // delay/transition never slows hover effects afterwards
              const delay = parseFloat(el.style.getPropertyValue("--aos-delay")) || 0;
              const duration = parseFloat(el.style.getPropertyValue("--aos-duration")) || 800;
              window.setTimeout(() => {
                el.dataset.aosDone = "1";
                el.removeAttribute("data-aos");
                el.classList.remove("aos-animate");
                el.style.removeProperty("--aos-delay");
                el.style.removeProperty("--aos-duration");
              }, delay + duration + 120);
            }
          } else if (el.dataset.aosOnce === "false") {
            el.classList.remove("aos-animate");
          }
        }
      },
      { rootMargin: "0px", threshold: 0.12 },
    );

    const observed = new WeakSet<Element>();
    let retries = 0;
    let retryTimer = 0;

    const scan = () => {
      let pending = false;
      const ready = (el: Element) => {
        if (isHydrated(el)) return true;
        pending = true;
        return false;
      };

      for (const rule of RULES) {
        if (isHome && !rule.homeToo) continue;
        document.querySelectorAll<HTMLElement>(rule.selector).forEach((el, index) => {
          if (el.hasAttribute("data-aos") || el.dataset.aosDone || !ready(el)) return;
          el.setAttribute("data-aos", rule.aos);
          if (rule.stagger) {
            el.style.setProperty("--aos-delay", `${(index % GROUP_STAGGER_CAP) * rule.stagger}ms`);
          }
        });
      }

      document.querySelectorAll<HTMLElement>("[data-aos-stagger]").forEach((parent) => {
        const step = Number(parent.dataset.aosStagger) || 60;
        Array.from(parent.children).forEach((child, index) => {
          const el = child as HTMLElement;
          if (el.dataset.aosDone || !ready(el)) return;
          if (!el.hasAttribute("data-aos")) el.setAttribute("data-aos", parent.dataset.aosChild || "fade-up");
          if (!el.style.getPropertyValue("--aos-delay")) {
            el.style.setProperty("--aos-delay", `${(index % GROUP_STAGGER_CAP) * step}ms`);
          }
        });
      });

      document.querySelectorAll<HTMLElement>("[data-aos]").forEach((el) => {
        if (observed.has(el) || !ready(el)) return;
        const delay = el.dataset.aosDelay;
        const duration = el.dataset.aosDuration;
        if (delay && !el.style.getPropertyValue("--aos-delay")) el.style.setProperty("--aos-delay", `${delay}ms`);
        if (duration) el.style.setProperty("--aos-duration", `${duration}ms`);
        observed.add(el);
        io.observe(el);
      });

      if (pending && retries < MAX_HYDRATION_RETRIES) {
        retries += 1;
        window.clearTimeout(retryTimer);
        retryTimer = window.setTimeout(scan, 100);
      }
    };

    // `<html>` is React-rendered too: add the flag only after it is hydrated
    const flag = () => {
      if (isHydrated(root)) root.classList.add("aos-ready");
      else window.setTimeout(flag, 100);
    };
    flag();
    scan();

    // content that arrives after a fetch (product grids, reviews, load more)
    let frame = 0;
    const mutations = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(scan);
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(retryTimer);
      mutations.disconnect();
      io.disconnect();
    };
  }, [pathname]);

  return null;
}
