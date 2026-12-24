"use client";

import Image from "next/image";
import Link from "next/link";
import { PageShell, StatusMessage, useFetched } from "@/components/InfoPage";
import styles from "@/components/InfoPage.module.css";

type Post = { slug: string; title: string; excerpt: string; image: string | null; published_on: string };


export default function BlogIndexPage() {
  const { data, state } = useFetched<Post[]>("/api/blogs");
  return (
    <PageShell
      crumbs={[{ label: "blogs" }]}
      eyebrow="THE JOURNAL"
      title="Blogs"
      intro="Fit guides, fabric care and styling ideas."
    >
      {!data || state !== "ready" ? (
        <StatusMessage state={state === "ready" ? "loading" : state} />
      ) : data.length === 0 ? (
        <p className={styles.state}>No posts yet - check back soon.</p>
      ) : (
        <div className={styles.posts}>
          {data.map((post, index) => (
            <article className={styles.post} key={post.slug} data-aos="zoom-in" data-aos-delay={(index % 6) * 70}>
              <Link className={styles.postLink} href={`/blogs/blogs/${encodeURIComponent(post.slug)}`}>
                <div className={styles.postImg}>
                  {post.image ? (
                    <Image src={post.image} alt={post.title} fill sizes="(max-width: 760px) 100vw, 260px" unoptimized />
                  ) : null}
                </div>
                <div className={styles.postBody}>
                  <time dateTime={post.published_on}>{new Date(post.published_on).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</time>
                  <h2>{post.title}</h2>
                  {post.excerpt ? <p>{post.excerpt}</p> : null}
                </div>
              </Link>
            </article>
          ))}
        </div>
      )}
    </PageShell>
  );
}
