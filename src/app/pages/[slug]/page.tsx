"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { SitePageView } from "@/components/InfoPage";

function SitePageInner() {
  const params = useParams<{ slug: string }>();
  return <SitePageView slug={decodeURIComponent(params.slug ?? "")} />;
}

export default function SitePage() {
  return (
    <Suspense fallback={null}>
      <SitePageInner />
    </Suspense>
  );
}
