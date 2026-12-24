"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Header } from "@/components/Header";
import { StoreProvider } from "@/components/Store";
import styles from "./InfoPage.module.css";

export type PageSection = { heading?: string; body?: string };
export type SitePageData = {
  slug: string;
  title: string;
  eyebrow: string;
  intro: string;
  layout: "text" | "faq";
  sections: PageSection[];
  policy: { heading: string; items: string[] } | null;
};

export function useFetched<T>(url: string) {
  const [result, setResult] = useState<{
    url: string;
    data: T | null;
    state: "ready" | "missing" | "error";
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch(url, { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 404) return { url, data: null, state: "missing" as const };
        if (!response.ok) throw new Error(String(response.status));
        return { url, data: (await response.json()) as T, state: "ready" as const };
      })
      .catch(() => ({ url, data: null, state: "error" as const }))
      .then((next) => {
        if (active) setResult(next);
      });
    return () => {
      active = false;
    };
  }, [url]);

  const current = result && result.url === url ? result : null;
  return {
    data: current?.data ?? null,
    state: (current?.state ?? "loading") as "loading" | "ready" | "missing" | "error",
  };
}

/** Blank line = paragraph, lines starting with "- " = bullet list. */
export function RichText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean);
  return (
    <>
      {blocks.map((block, index) => {
        const lines = block.split("\n");
        if (lines.every((line) => line.trim().startsWith("- "))) {
          return (
            <ul key={index}>
              {lines.map((line, i) => <li key={i}>{line.trim().slice(2)}</li>)}
            </ul>
          );
        }
        return <p key={index}>{block}</p>;
      })}
    </>
  );
}

export function PageShell({
  crumbs, eyebrow, title, intro, children,
}: {
  crumbs: { label: string; href?: string }[];
  eyebrow?: string;
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <StoreProvider>
      <Header />
      <main className={styles.page}>
        <div className={styles.wrap}>
          <Breadcrumb items={[{ label: "Home", href: "/" }, ...crumbs]} />
          <header className={styles.head} data-aos="fade-up" data-aos-duration="900">
            {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
            <h1>{title}</h1>
            {intro ? <p className={styles.intro}>{intro}</p> : null}
          </header>
          {children}
          <Link className={styles.backLink} href="/">Back to the store</Link>
        </div>
      </main>
    </StoreProvider>
  );
}

export function StatusMessage({ state }: { state: "loading" | "missing" | "error" }) {
  const text = state === "loading"
    ? "Loading…"
    : state === "missing"
      ? "This page could not be found."
      : "We could not load this page. Please try again in a moment.";
  return <p className={styles.state} role="status">{text}</p>;
}

export function SitePageView({ slug }: { slug: string }) {
  const { data, state } = useFetched<SitePageData>(`/api/pages/${encodeURIComponent(slug)}`);

  if (!data) {
    return (
      <PageShell crumbs={[{ label: slug.replace(/-/g, " ") }]} title={state === "missing" ? "Page not found" : " "}>
        <StatusMessage state={state === "ready" ? "loading" : state} />
      </PageShell>
    );
  }

  return (
    <PageShell
      crumbs={[{ label: data.title.toLowerCase() }]}
      eyebrow={data.eyebrow}
      title={data.title}
      intro={data.intro}
    >
      {data.sections.map((section, index) =>
        data.layout === "faq" ? (
          <details className={styles.faq} key={index} data-aos="fade-up" data-aos-delay={Math.min(index, 6) * 60}>
            <summary>{section.heading}</summary>
            <div className={styles.answer}><RichText text={section.body ?? ""} /></div>
          </details>
        ) : (
          <section className={styles.card} key={index} data-aos="fade-up" data-aos-delay={Math.min(index, 4) * 80}>
            {section.heading ? <h2>{section.heading}</h2> : null}
            <RichText text={section.body ?? ""} />
          </section>
        ),
      )}
      {data.policy && data.policy.items.length > 0 ? (
        <section className={styles.card} data-aos="fade-up">
          <h2>{data.policy.heading}</h2>
          <ul>
            {data.policy.items.map((item, index) => <li key={index}>{item}</li>)}
          </ul>
        </section>
      ) : null}
    </PageShell>
  );
}
