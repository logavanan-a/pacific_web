"use client";

import { useSyncExternalStore } from "react";
import { useStore } from "@/components/Store";

type Props = {
  slug: string;
  name: string;
  price?: number | string;
  image?: string;
  sku?: string;
};

export function CardHeartButton({ slug, name, price, image, sku }: Props) {
  const { isWishlisted, toggleWishlist } = useStore();
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const liked = hydrated && isWishlisted(slug);

  return (
    <button
      type="button"
      className={`card-heart-btn${liked ? " is-liked" : ""}`}
      aria-label={liked ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`}
      aria-pressed={liked}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        toggleWishlist(slug, {
          name,
          price: typeof price === "number" ? price : Number(price) || undefined,
          image,
          sku,
        });
      }}
    >
      <svg
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill={liked ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.9"
        aria-hidden="true"
      >
        <path d="M12 20.5 4.8 13.6a4.7 4.7 0 0 1 6.7-6.6L12 7.5l.5-.5a4.7 4.7 0 0 1 6.7 6.6L12 20.5z" />
      </svg>
    </button>
  );
}
