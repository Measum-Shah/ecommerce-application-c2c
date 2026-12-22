import { useViewTransitionState } from "react-router";
import type { Product, Shot } from "~/lib/catalog";
import shots from "~/lib/shots.json";

type Props = { slug: Shot; alt?: string; className?: string; small?: boolean; eager?: boolean; sizes?: string };

/** A cut-out studio shot. Empty alt text when the name is written beside it. */
export function Thing({ slug, alt = "", className = "", small, eager, sizes }: Props) {
  const [width, height] = shots[slug] as [number, number];
  return (
    <img
      src={`/things/${slug}${small ? "-s" : ""}.webp`}
      srcSet={small ? undefined : `/things/${slug}-s.webp 420w, /things/${slug}.webp 1000w`}
      sizes={small ? undefined : sizes ?? "50vw"}
      width={width} height={height} alt={alt} draggable={false} decoding="async"
      loading={eager ? "eager" : "lazy"}
      className={className}
    />
  );
}

/** Gives a picture the shared name that lets it grow into the product page. */
export function useThingTransition(product: Product) {
  return useViewTransitionState(`/p/${product.slug}`) ? { viewTransitionName: "thing" } : undefined;
}
