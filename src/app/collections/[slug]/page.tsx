"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { ProductListing } from "@/components/ProductListing";
import { Spinner } from "@/components/Spinner";
import styles from "@/app/products/products.module.css";

function CollectionPageInner() {
  const params = useParams<{ slug: string }>();
  const slug = decodeURIComponent(params.slug ?? "");
  return <ProductListing collection={slug} />;
}

export default function CollectionPage() {
  return (
    <Suspense fallback={<div className={styles.state}><Spinner size="lg" /></div>}>
      <CollectionPageInner />
    </Suspense>
  );
}
