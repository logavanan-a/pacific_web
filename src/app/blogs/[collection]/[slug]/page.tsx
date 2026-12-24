"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { PageShell, RichText, StatusMessage, useFetched } from "@/components/InfoPage";
import styles from "@/components/InfoPage.module.css";

type Post = { slug: string; title: string; excerpt: string; body: string; image: string | null; published_on: string };

export default function BlogPostPage() {
  const params = useParams<{ slug: string }>();
  const slug = decodeURIComponent(params.slug ?? "");
  const { data, state } = useFetched<Post>(`/api/blogs/${encodeURIComponent(slug)}`);

  if (!data) {
    return (
      <PageShell crumbs={[{ label: "blogs", href: "/blogs/blogs" }]} title={state === "missing" ? "Post not found" : " "}>
        <StatusMessage state={state === "ready" ? "loading" : state} />
      </PageShell>
    );
  }

  return (
    <PageShell
      crumbs={[{ label: "blogs", href: "/blogs/blogs" }, { label: data.title.toLowerCase() }]}
      eyebrow={new Date(data.published_on).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }).toUpperCase()}
      title={data.title}
      intro={data.excerpt}
    >
      {data.image ? (
        <div className={styles.hero} data-aos="blur-in" data-aos-duration="1000">
          <Image src={data.image} alt={data.title} fill sizes="760px" unoptimized />
        </div>
      ) : null}
      <article className={styles.card} data-aos="fade-up" data-aos-delay="120">
        <RichText text={data.body} />
      </article>
    </PageShell>
  );
}
