import { useViewTransitionState } from "react-router";
import type { Photo } from "~/lib/catalog";

type Props = { photo: Photo; alt?: string; className?: string; small?: boolean; eager?: boolean; sizes?: string };

/** A picture of something for sale. Empty alt text when the name is written beside it. */
export function Thing({ photo, alt = "", className = "", small, eager, sizes }: Props) {
  return (
    <img
      src={small ? photo.small : photo.src}
      srcSet={small ? undefined : `${photo.small} 420w, ${photo.src} 1000w`}
      sizes={small ? undefined : sizes ?? "50vw"}
      width={photo.width} height={photo.height} alt={alt} draggable={false} decoding="async"
      loading={eager ? "eager" : "lazy"}
      className={`${photo.cut ? "" : "rounded-[0.35em]"} ${className}`}
    />
  );
}

/** Gives a picture the shared name that lets it grow into the product page. */
export function useThingTransition(slug: string) {
  return useViewTransitionState(`/p/${slug}`) ? { viewTransitionName: "thing" } : undefined;
}
