import type { ReactNode } from "react";
import { Link, useViewTransitionState } from "react-router";
import { getSeller, type Product } from "~/lib/catalog";
import { canHang, ItemArt } from "./item-art";
import { Price } from "./ui";

/** The picture grows into the product page when this product is opened. */
export function ProductArt({ product, hanging, className }: { product: Product; hanging?: boolean; className?: string }) {
  const opening = useViewTransitionState(`/p/${product.slug}`);
  return (
    <div className="h-full" style={{ viewTransitionName: opening ? "product-art" : undefined }}>
      <ItemArt shape={product.shape} finish={product.colours[0]!} hanging={hanging} className={className} />
    </div>
  );
}

export function ProductCaption({ product, children }: { product: Product; children?: ReactNode }) {
  return (
    <>
      <span className="block font-semibold leading-snug group-hover:underline underline-offset-4">{product.name}</span>
      <span className="block text-[0.95rem] text-muted">{product.condition === "Used" && "Used, from "}{getSeller(product.sellerId).name}</span>
      <Price paisa={product.price} was={product.was} className="mt-1 block text-[0.9rem] font-medium" />
      {children}
    </>
  );
}

/** One bazaar stall: clothes hang from the rail, everything else stands on the shelf. */
export function Stall({ products, label }: { products: Product[]; label: string }) {
  const rail = products.some((p) => canHang(p.shape));
  return (
    <ul aria-label={label} className="no-scrollbar relative flex snap-x snap-proximity overflow-x-auto">
      {products.map((p) => {
        const hanging = canHang(p.shape);
        return (
          <li key={p.slug} className="min-w-[12.5rem] shrink-0 grow snap-start">
            <Link to={`/p/${p.slug}`} viewTransition className="group block h-full">
              <div className={`flex justify-center border-b-[12px] ${rail ? "h-[23.5rem] border-t-[9px]" : "h-[21.5rem]"} border-[#8d7a63] px-5 ${hanging ? "items-start" : "items-end"}`}>
                <div className={hanging ? "swing -mt-1.5" : "transition-transform duration-300 group-hover:-translate-y-2"} style={{ height: `${hanging ? 21 : standing[p.shape]}rem` }}>
                  <ProductArt product={p} hanging={hanging} className="h-full w-auto" />
                </div>
              </div>
              <div className="px-5 pt-4"><ProductCaption product={p} /></div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Heights on the shelf in rem, so a chair looks bigger than a phone. */
const standing: Partial<Record<Product["shape"], number>> = {
  chair: 20, bat: 20.5, lamp: 17.5, tote: 14, headphones: 11, pot: 11, phone: 10.5, bottle: 11, books: 8, khussa: 7,
};
