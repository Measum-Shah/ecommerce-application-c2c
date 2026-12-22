import { useState } from "react";
import { Flight } from "~/components/flight";
import { IndexList, type Filter } from "~/components/index-list";
import { Rummage } from "~/components/rummage";
import { brand } from "~/lib/brand";
import { sellers } from "~/lib/catalog";
import type { Route } from "./+types/home";

export const meta: Route.MetaFunction = () => [
  { title: `${brand.name}: ${brand.tagline.toLowerCase()}` },
  { name: "description", content: "Buy and sell anything, new or used. Cameras, chairs, boots, drills, books and whatever you have at home." },
];

export default function Home() {
  const [filter, setFilter] = useState<Filter>({});
  const visit = (seller: string) => {
    setFilter({ seller });
    document.getElementById("index")?.scrollIntoView({ block: "start" });
  };
  return (
    <>
      <Flight />
      <IndexList filter={filter} setFilter={setFilter} />
      <Rummage />
      <section aria-labelledby="people" className="wrap py-28">
        <h2 id="people" className="sr-only">Who sells here</h2>
        <p className="max-w-[26ch] text-[clamp(1.9rem,4.4vw,4.4rem)] font-medium leading-[1.12] tracking-[-0.03em]">
          {sellers.map((s, i) => (
            <span key={s.id}>
              <button type="button" onClick={() => visit(s.id)} className="text-left font-semibold underline decoration-[0.06em] underline-offset-[0.14em] hover:text-link">{s.name}</button>
              {i === 0 ? ` in ${s.city} sells ${s.about}. ` : ` in ${s.city} has ${s.about}. `}
            </span>
          ))}
          And next, you.
        </p>
      </section>
    </>
  );
}
