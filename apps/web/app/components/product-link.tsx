import type { ReactNode } from "react";
import { Link, useViewTransitionState } from "react-router";
import { getSeller, type Product } from "~/lib/catalog";
import { ItemArt } from "./item-art";
import { Price } from "./ui";

/** The picture grows into the product page when this product is opened. */
export function ProductArt({ product, hanging, className }: { product: Product; hanging?: boolean; className?: string }) {
  const opening = useViewTransitionState(`/p/${product.slug}`);
  return (
    <div style={{ viewTransitionName: opening ? "product-art" : undefined }}>
      <ItemArt shape={product.shape} finish={product.colours[0]!} hanging={hanging} className={className} />
    </div>
  );
}

export function ProductCaption({ product, children }: { product: Product; children?: ReactNode }) {
  return (
    <>
      <span className="block font-semibold leading-snug group-hover:underline underline-offset-4">{product.name}</span>
      <span className="block text-[0.95rem] text-muted">{getSeller(product.sellerId).name}</span>
      <Price paisa={product.price} was={product.was} className="mt-1 block text-[0.9rem] font-medium" />
      {children}
    </>
  );
}

/** Clothes hang from a rail at their own lengths. */
export function HangingRail({ products, label }: { products: Product[]; label: string }) {
  return (
    <div className="relative">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-2.5 rounded-full bg-[#8d7a63]" />
      <ul aria-label={label} className="rail no-scrollbar relative flex snap-x snap-proximity items-start overflow-x-auto pb-4 pt-[3px]">
        {products.map((p) => (
          <li key={p.slug} className="shrink-0 snap-start" style={{ width: hangingWidth[p.shape] }}>
            <Link to={`/p/${p.slug}`} viewTransition className="group block pr-4">
              <div className="swing">
                <ProductArt product={p} hanging className="h-auto w-full" />
              </div>
              <div className="px-3 pt-3">
                <ProductCaption product={p} />
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

const hangingWidth: Record<Product["shape"], string> = {
  angrakha: "19.5rem",
  kurta: "17rem",
  shawl: "18rem",
  shalwar: "15.5rem",
  waistcoat: "14rem",
  tote: "13rem",
  khussa: "17rem",
};
