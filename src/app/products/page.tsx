"use client";

import { Suspense } from "react";
import { ProductListing } from "@/components/ProductListing";
import { Spinner } from "@/components/Spinner";
import styles from "./products.module.css";

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className={styles.state}><Spinner size="lg" /></div>}>
      <ProductListing />
    </Suspense>
  );
}
