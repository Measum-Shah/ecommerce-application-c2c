import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { backdrops, departments, type Department, type Product, type ShopCard } from "~/lib/catalog";
import { Thing, useThingTransition } from "./thing";
import { Price } from "./ui";

export type Filter = { department?: Department; condition?: Product["condition"]; seller?: string };

/** Everything for sale as one typographic list. The picture follows the pointer. */
export function IndexList({ products, sellers, total, filter, setFilter }: { products: Product[]; sellers: ShopCard[]; total: number; filter: Filter; setFilter: (f: Filter) => void }) {
  const [shown, setShown] = useState<Product | null>(null);
  const follower = useRef<HTMLDivElement>(null);
  const seller = sellers.find((s) => s.id === filter.seller);
  const list = products.filter((p) =>
    (!filter.department || p.department === filter.department) && (!filter.condition || p.condition === filter.condition) && (!filter.seller || p.seller.id === filter.seller));

  useEffect(() => {
    const at = { x: innerWidth / 2, y: innerHeight / 2 };
    const eased = { ...at };
    let frame = 0;
    const step = () => {
      eased.x += (at.x - eased.x) * 0.16;
      eased.y += (at.y - eased.y) * 0.16;
      const tilt = Math.max(-14, Math.min(14, (at.x - eased.x) * 0.08));
      if (follower.current) follower.current.style.transform = `translate(${innerWidth * 0.56 + eased.x * 0.26}px, ${eased.y}px) translate(-50%, -50%) rotate(${tilt}deg)`;
      frame = Math.abs(at.x - eased.x) + Math.abs(at.y - eased.y) > 0.5 ? requestAnimationFrame(step) : 0;
    };
    const move = (e: PointerEvent) => {
      at.x = e.clientX;
      at.y = e.clientY;
      frame ||= requestAnimationFrame(step);
    };
    addEventListener("pointermove", move, { passive: true });
    return () => {
      removeEventListener("pointermove", move);
      cancelAnimationFrame(frame);
    };
  }, []);

  const tab = (on: boolean) => `min-h-11 rounded-full px-4 font-semibold ${on ? "bg-text text-page" : "hover:bg-quiet"}`;
  return (
    <section id="index" aria-labelledby="index-title" className="relative scroll-mt-4 pb-28 pt-24">
      <div className="wrap flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
        <h2 id="index-title" className="wide text-[clamp(2.2rem,5vw,5.5rem)]">
          {seller ? seller.name : "The whole lot"}
        </h2>
        <div role="group" aria-label="Filter the list" className="-ml-4 flex flex-wrap">
          <button type="button" aria-pressed={!filter.department && !filter.condition && !filter.seller} onClick={() => setFilter({})} className={tab(!filter.department && !filter.condition && !filter.seller)}>Everything</button>
          {(["New", "Used"] as const).map((c) => (
            <button key={c} type="button" aria-pressed={filter.condition === c} onClick={() => setFilter({ condition: c })} className={tab(filter.condition === c)}>{c}</button>
          ))}
          {departments.filter((d) => products.some((p) => p.department === d)).map((d) => (
            <button key={d} type="button" aria-pressed={filter.department === d} onClick={() => setFilter({ department: d })} className={tab(filter.department === d)}>{d}</button>
          ))}
        </div>
      </div>
      {seller && <p className="wrap mt-4 text-lg text-muted">{seller.city}. {seller.about}</p>}

      <ul className="index relative z-10 mt-12 border-t border-line" aria-label="Products" onPointerLeave={() => setShown(null)}>
        {list.map((p) => <Row key={p.slug} product={p} onPoint={() => setShown(p)} />)}
      </ul>

      <p className="wrap relative z-10 mt-8">
        <Link to={`/find${filter.department ? `?department=${filter.department}` : filter.condition ? `?condition=${filter.condition}` : filter.seller ? `?shop=${filter.seller}` : ""}`} className="text-lg font-semibold underline underline-offset-4">
          {total > products.length ? `See all ${total.toLocaleString("en-US")} things` : "Search and filter by price"}
        </Link>
      </p>

      <div ref={follower} aria-hidden="true" className="pointer-events-none fixed left-0 top-0 z-0 hidden [@media(hover:hover)]:block">
        {shown?.photos[0] && (
          <div key={shown.slug} className="pop size-[min(30vw,27rem)] rounded-full p-[12%]" style={{ background: backdrops[shown.department] }}>
            <Thing photo={shown.photos[0]} eager className="lift size-full scale-[1.32] object-contain" sizes="30vw" />
          </div>
        )}
      </div>
    </section>
  );
}

function Row({ product: p, onPoint }: { product: Product; onPoint: () => void }) {
  const transition = useThingTransition(p.slug);
  return (
    <li className="border-b border-line">
      <Link to={`/p/${p.slug}`} viewTransition onPointerEnter={onPoint} className="row wrap flex items-center gap-x-6 py-3 md:py-2">
        <span className="min-w-0 flex-1">
          <span className="tight row-name block text-[clamp(2.3rem,6.4vw,6.6rem)] md:truncate md:pb-[0.08em]">{p.name}</span>
          <span className="mt-1.5 block text-muted md:hidden">{p.condition}, <Price paisa={p.price} className="font-semibold text-text" /></span>
        </span>
        <span className="hidden w-24 text-muted md:block">{p.condition}</span>
        <Price paisa={p.price} className="hidden w-32 text-right text-lg font-semibold md:block" />
        <span className="block size-20 shrink-0 [@media(hover:hover)]:hidden" style={transition}>{p.photos[0] && <Thing photo={p.photos[0]} small className="size-full object-contain" />}</span>
      </Link>
    </li>
  );
}
