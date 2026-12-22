import { useState } from "react";
import { Link } from "react-router";
import { Lanes } from "~/components/lanes";
import { Pattern } from "~/components/pattern";
import { HangingRail, ProductArt, ProductCaption } from "~/components/product-link";
import { brand } from "~/lib/brand";
import { products, sellers, type Category } from "~/lib/catalog";
import { clearViewed, useViewed } from "~/lib/store";
import type { Route } from "./+types/home";

export const meta: Route.MetaFunction = () => [
  { title: `${brand.name}: ${brand.tagline}` },
  { name: "description", content: "Buy ajrak, phulkari, khes and khussa straight from the workshops in Pakistan that make them." },
];

const shelfGoods = products.filter((p) => p.shape === "khussa" || p.shape === "tote");
const railGoods = products.filter((p) => !shelfGoods.includes(p));
const railCategories = [...new Set(railGoods.map((p) => p.category))];

export default function Home() {
  return (
    <>
      <div className="wrap">
        <h1 className="title mb-7 mt-3 max-w-[20ch] text-[clamp(2.1rem,5.2vw,4.6rem)] font-bold leading-[1.04] md:mt-6">{brand.tagline}</h1>
      </div>
      <div className="md:wrap"><Lanes /></div>
      <OnTheRail />
      <OnTheShelf />
      <Shops />
      <CarryOn />
    </>
  );
}

function OnTheRail() {
  const [category, setCategory] = useState<Category | null>(null);
  const shown = category ? railGoods.filter((p) => p.category === category) : railGoods;
  const chip = (active: boolean) =>
    `min-h-11 rounded-[3px] px-4 font-semibold ${active ? "bg-text text-page" : "hover:bg-sunken"}`;
  return (
    <section aria-labelledby="rail" className="mt-24">
      <div className="wrap flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <h2 id="rail" className="title text-3xl md:text-4xl">On the rail this week</h2>
        <div role="group" aria-label="Filter by type" className="flex flex-wrap md:-mr-4">
          <button type="button" aria-pressed={!category} onClick={() => setCategory(null)} className={chip(!category)}>Everything</button>
          {railCategories.map((c) => (
            <button key={c} type="button" aria-pressed={c === category} onClick={() => setCategory(c)} className={chip(c === category)}>{c}</button>
          ))}
        </div>
      </div>
      <div className="mt-9 pl-[max(clamp(1rem,4vw,3.5rem),calc((100vw-88rem)/2+3.5rem))]">
        <HangingRail key={category} products={shown} label="Clothes on the rail" />
      </div>
    </section>
  );
}

function OnTheShelf() {
  return (
    <section aria-labelledby="shelf" className="wrap mt-24 grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,20rem)_1fr] lg:items-end">
      <div className="lg:pb-24">
        <h2 id="shelf" className="title text-3xl md:text-4xl">Leather and canvas</h2>
        <p className="mt-4 max-w-[36ch] text-muted">Khussa come in men's and women's sizes. They start snug and soften as you wear them.</p>
      </div>
      <ul className="no-scrollbar flex overflow-x-auto">
        {shelfGoods.map((p) => (
          <li key={p.slug} className="min-w-[13rem] flex-1">
            <Link to={`/p/${p.slug}`} viewTransition className="group flex h-full flex-col justify-end">
              <span className="flex flex-1 items-end px-5 transition-transform duration-300 group-hover:-translate-y-2">
                <span className="block w-full"><ProductArt product={p} className={p.shape === "tote" ? "mx-auto -mb-5 h-64 w-auto" : "-mb-4 h-auto w-full"} /></span>
              </span>
              <span aria-hidden="true" className="block h-3 bg-[#8d7a63]" />
              <span className="block min-h-24 px-5 pt-4"><ProductCaption product={p} /></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Shops() {
  return (
    <section aria-labelledby="shops" className="wrap mt-24">
      <h2 id="shops" className="title text-3xl md:text-4xl">Who you're buying from</h2>
      <ul className="mt-8 border-t border-line">
        {sellers.map((s) => (
          <li key={s.id} className="group/shop grid items-center gap-x-8 gap-y-3 border-b border-line py-6 md:grid-cols-[9rem_1.2fr_1fr]">
            <span className="h-14 w-24 overflow-hidden transition-[width] duration-300 md:h-20 md:group-hover/shop:w-36"><Pattern finish={s.cloth} scale={0.7} /></span>
            <span>
              <span className="title block text-xl md:text-2xl">{s.name}</span>
              <span className="mt-1 block text-muted">{s.city}, since {s.since}. {s.craft}</span>
            </span>
            <span className="flex flex-wrap gap-x-5 gap-y-1">
              {products.filter((p) => p.sellerId === s.id).slice(0, 3).map((p) => (
                <Link key={p.slug} to={`/p/${p.slug}`} viewTransition className="py-1 font-medium text-link underline decoration-1 underline-offset-4 hover:decoration-2">{p.name}</Link>
              ))}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Only appears once this browser has viewed something. */
function CarryOn() {
  const viewed = useViewed();
  if (!viewed.length) return null;
  return (
    <section aria-labelledby="viewed" className="wrap mt-24">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h2 id="viewed" className="title text-2xl">You were looking at</h2>
        <button type="button" onClick={clearViewed} className="min-h-11 font-medium underline underline-offset-4">Clear history</button>
      </div>
      <ul className="no-scrollbar mt-4 flex gap-6 overflow-x-auto">
        {viewed.map((p) => (
          <li key={p.slug} className="w-40 shrink-0">
            <Link to={`/p/${p.slug}`} className="group block">
              <ProductArt product={p} className="h-40 w-full" />
              <span className="mt-2 block"><ProductCaption product={p} /></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
