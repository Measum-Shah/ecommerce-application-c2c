import { useState } from "react";
import { Link } from "react-router";
import { Lanes } from "~/components/lanes";
import { Pattern } from "~/components/pattern";
import { ProductArt, ProductCaption, Stall } from "~/components/product-link";
import { brand } from "~/lib/brand";
import { departments, products, sellers, type Department } from "~/lib/catalog";
import { clearViewed, useViewed } from "~/lib/store";
import type { Route } from "./+types/home";

export const meta: Route.MetaFunction = () => [
  { title: `${brand.name}: ${brand.tagline}` },
  { name: "description", content: "Buy and sell anything, new or used: electronics, home, fashion, books, sports and more from shops across Pakistan." },
];

/** Lines a scrolling row up with the page margin but lets it run off the right edge. */
const bleed = "pl-[max(clamp(1rem,4vw,3.5rem),calc((100vw-88rem)/2+3.5rem))]";

export default function Home() {
  return (
    <>
      <div className="wrap">
        <h1 className="title mb-7 mt-3 max-w-[20ch] text-[clamp(2.1rem,5.2vw,4.6rem)] font-bold leading-[1.04] md:mt-6">{brand.tagline}</h1>
      </div>
      <div className="md:wrap"><Lanes /></div>
      <OutToday />
      <SecondHand />
      <Shops />
      <CarryOn />
    </>
  );
}

function OutToday() {
  const [department, setDepartment] = useState<Department | null>(null);
  const shown = department ? products.filter((p) => p.department === department) : products.filter((p) => p.condition === "New");
  const chip = (active: boolean) => `min-h-11 rounded-[3px] px-4 font-semibold ${active ? "bg-text text-page" : "hover:bg-sunken"}`;
  return (
    <section aria-labelledby="today" className="mt-24">
      <div className="wrap flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
        <h2 id="today" className="title text-3xl md:text-4xl">Out on the stall today</h2>
        <div role="group" aria-label="Filter by department" className="flex flex-wrap md:-mr-4">
          <button type="button" aria-pressed={!department} onClick={() => setDepartment(null)} className={chip(!department)}>Everything new</button>
          {departments.map((d) => (
            <button key={d} type="button" aria-pressed={d === department} onClick={() => setDepartment(d)} className={chip(d === department)}>{d}</button>
          ))}
        </div>
      </div>
      <div className={`mt-9 ${bleed}`}><Stall key={department} products={shown} label="Products on the stall" /></div>
    </section>
  );
}

function SecondHand() {
  const used = products.filter((p) => p.condition === "Used");
  return (
    <section aria-labelledby="used" className="wrap mt-24 grid gap-x-12 gap-y-7 lg:grid-cols-[minmax(0,21rem)_1fr] lg:items-end">
      <div className="lg:pb-32">
        <h2 id="used" className="title text-3xl md:text-4xl">Still plenty of life left</h2>
        <p className="mt-4 max-w-[36ch] text-muted">Second-hand things from shops and people. Sellers have to describe the wear before they can list anything as used.</p>
      </div>
      <Stall products={used} label="Used products" />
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
            <span className="h-14 w-24 overflow-hidden transition-[width] duration-300 md:h-20 md:group-hover/shop:w-36"><Pattern finish={s.pattern} scale={0.7} /></span>
            <span>
              <span className="title block text-xl md:text-2xl">{s.name}</span>
              <span className="mt-1 block text-muted">{s.city}, since {s.since}. {s.about}</span>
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
              <span className="block h-40"><ProductArt product={p} className="h-full w-full" /></span>
              <span className="mt-2 block"><ProductCaption product={p} /></span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
