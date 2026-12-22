import { Link } from "react-router";
import type { Product } from "~/lib/catalog";
import { Thing, useThingTransition } from "./thing";
import { Price } from "./ui";

/** Things standing on shelves. Each takes the room its own shape needs, so rows never line up into a grid. */
export function Shelf({ products, className = "" }: { products: Product[]; className?: string }) {
  return (
    <ul className={`flex flex-wrap items-start gap-x-[2.6vw] gap-y-14 after:grow-[99] ${className}`}>
      {products.map((p) => <Standing key={p.id} product={p} />)}
    </ul>
  );
}

function Standing({ product: p }: { product: Product }) {
  const transition = useThingTransition(p.slug);
  const photo = p.photos[0];
  const shape = photo ? Math.min(2, Math.max(0.55, photo.width / photo.height)) : 1;
  const out = p.options.every((o) => o.stock === 0);
  return (
    <li className="min-w-0" style={{ flex: `${shape} 1 calc(${shape} * clamp(8rem, 15vw, 15rem))`, maxWidth: `min(100%, calc(${shape} * clamp(13rem, 24vw, 23rem)))` }}>
      <Link to={`/p/${p.slug}`} viewTransition className="group block">
        <span className="flex h-[clamp(9rem,17vw,17rem)] items-end justify-center glow border-b-4 border-text px-1" style={transition}>
          {photo && <Thing photo={photo} sizes="24vw" className={`max-h-full w-auto max-w-full origin-bottom object-contain transition-transform duration-300 group-hover:scale-[1.04] ${out ? "opacity-40" : ""}`} />}
        </span>
        <span className="mt-3 block font-semibold leading-tight group-hover:underline">{p.name}</span>
        <span className="mt-1 block"><Price paisa={p.price} was={p.was} className="!whitespace-normal" /></span>
        <span className="block text-[0.95rem] text-muted">{out ? "Sold out" : p.condition}{p.rating !== null && `, ${p.rating} out of 5`}</span>
      </Link>
    </li>
  );
}
