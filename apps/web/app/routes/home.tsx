import { useState } from "react";
import { data } from "react-router";
import { Flight } from "~/components/flight";
import { IndexList, type Filter } from "~/components/index-list";
import { Rummage } from "~/components/rummage";
import { Shelf } from "~/components/shelf";
import { api } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import type { Product, ShopCard } from "~/lib/catalog";
import type { Route } from "./+types/home";

export const meta: Route.MetaFunction = () => [
  { title: `${brand.name}: ${brand.tagline.toLowerCase()}` },
  { name: "description", content: "Buy and sell anything, new or used. Cameras, chairs, boots, drills, books and whatever you have at home." },
];

export async function loader({ request }: Route.LoaderArgs) {
  const [things, shops, picked] = await Promise.all([
    api<{ products: Product[]; total: number }>(request, "/catalog/products?size=60"), api<{ shops: ShopCard[] }>(request, "/catalog/shops"), api<{ products: Product[] }>(request, "/catalog/picked"),
  ]);
  if (!things.ok || !shops.ok) throw data(null, { status: 503 });
  return { ...things.data, shops: shops.data.shops, picked: picked.ok ? picked.data.products : [] };
}

export default function Home({ loaderData: { products, total, shops, picked } }: Route.ComponentProps) {
  const [filter, setFilter] = useState<Filter>({});
  const visit = (seller: string) => {
    setFilter({ seller });
    document.getElementById("index")?.scrollIntoView({ block: "start" });
  };
  return (
    <>
      <Flight products={products} />
      {picked.length > 2 && (
        <section aria-labelledby="picked" className="wrap pt-24">
          <h2 id="picked" className="wide text-[clamp(2.2rem,5vw,5.5rem)]">Picked for you</h2>
          <p className="mt-4 text-lg text-muted">From what you've looked at and bought.</p>
          <Shelf products={picked} className="mt-10" />
        </section>
      )}
      <IndexList products={products} sellers={shops} total={total} filter={filter} setFilter={setFilter} />
      <Rummage products={products} />
      {shops.length > 0 && (
        <section aria-labelledby="people" className="wrap py-28">
          <h2 id="people" className="sr-only">Who sells here</h2>
          <p className="max-w-[26ch] text-[clamp(1.9rem,4.4vw,4.4rem)] font-medium leading-[1.12] tracking-[-0.03em]">
            {shops.slice(0, 6).map((s) => (
              <span key={s.id}><button type="button" onClick={() => visit(s.id)} className="text-left font-semibold underline decoration-[0.06em] underline-offset-[0.14em] hover:text-link">{s.name}</button>{` in ${s.city}. `}</span>
            ))}
            And next, you.
          </p>
        </section>
      )}
    </>
  );
}
