"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import gsap from "gsap";

/**
 * Adds homepage-matched `expo.out` headline entrances across all subpages whenever the
 * route changes. Below-the-fold blocks are revealed by `ScrollReveal` (data-aos). Skips `/` because the homepage runs its own
 * dedicated hero choreography in `Show.tsx`.
 */
export function PageAnimator() {
  const pathname = usePathname();

  useEffect(() => {
    const isHome = !pathname || pathname === "/";
    document.documentElement.classList.toggle("fd-subpage", !isHome);
    if (isHome) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const main = document.querySelector("main");
    if (!main) return;

    const ctx = gsap.context(() => {
      const targets = main.querySelectorAll<HTMLElement>(
        "nav[aria-label='Breadcrumb'], header, h1, h2, .shop-head",
      );
      if (targets.length) {
        gsap.fromTo(
          targets,
          { y: 18, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.65,
            ease: "expo.out",
            stagger: 0.05,
            clearProps: "transform,opacity",
          },
        );
      }
    }, main);

    return () => ctx.revert();
  }, [pathname]);

  return null;
}
