import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Archivo_Black, Outfit } from "next/font/google";
import { BRAND } from "@/data/products";
import { Footer } from "@/components/Footer";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SocialLinks } from "@/components/SocialLinks";
import "./globals.css";

const sans = Outfit({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
/** the hero word: heavy, wide letters that show the most of each photo */
const hero = Archivo_Black({ subsets: ["latin"], weight: "400", variable: "--font-hero", display: "swap" });

export const metadata: Metadata = { title: BRAND.title, description: BRAND.description };
export const viewport: Viewport = { themeColor: "#f4f3f1" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${hero.variable}`}>
      <body>
        {children}
        <Footer />
        <SocialLinks />
        <Suspense fallback={null}>
          <ScrollReveal />
        </Suspense>
      </body>
    </html>
  );
}
