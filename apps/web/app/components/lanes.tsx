import { useState } from "react";
import { Link } from "react-router";
import { getProduct, getSeller } from "~/lib/catalog";
import type { FinishId } from "~/lib/finishes";
import { Pattern } from "./pattern";
import { ProductArt } from "./product-link";
import { buttonClass, Price } from "./ui";

const lanes: { slug: string; pattern: FinishId; tab: string; heading: string; noun: string; panel: string }[] = [
  { slug: "phulkari-table-lamp", pattern: "phulkariRose", tab: "Home", heading: "Small things that change a room", noun: "lamp", panel: "#6d1238" },
  { slug: "over-ear-headphones", pattern: "susiSky", tab: "Electronics", heading: "Tested before it's shipped", noun: "headphones", panel: "#17173a" },
  { slug: "indigo-ajrak-kurta", pattern: "ajrakIndigo", tab: "Fashion", heading: "Printed in Hala, block by block", noun: "kurta", panel: "#17173a" },
  { slug: "novel-bundle", pattern: "khesLeaf", tab: "Books", heading: "Five stories for the price of one", noun: "bundle", panel: "#073d2c" },
  { slug: "willow-cricket-bat", pattern: "ajrakMadder", tab: "Sports", heading: "Shaped and pressed in Sialkot", noun: "bat", panel: "#4f0b18" },
];

/** Bazaar lanes, each with its own print. Walk into one to see what it sells. */
export function Lanes() {
  const [open, setOpen] = useState(0);
  return (
    <div className="flex h-[46rem] flex-col gap-1.5 md:h-[clamp(30rem,68vh,42rem)] md:flex-row">
      {lanes.map((lane, i) => {
        const product = getProduct(lane.slug)!;
        const active = i === open;
        return (
          <section
            key={lane.slug}
            aria-label={lane.tab}
            style={{ flexGrow: active ? 14 : 1, background: lane.panel }}
            className="relative min-h-0 min-w-0 basis-0 overflow-hidden text-white transition-[flex-grow] duration-500 ease-[cubic-bezier(.2,.8,.2,1)]"
          >
            <div className="absolute inset-0"><Pattern finish={lane.pattern} scale={1.15} /></div>
            {active ? (
              <div className="bolt-open absolute inset-0 flex flex-col justify-end md:flex-row md:items-end md:justify-between">
                <div className="relative z-10 order-2 w-full p-6 md:order-none md:max-w-[25rem] md:p-9" style={{ background: lane.panel }}>
                  <h2 className="title text-[1.65rem] md:text-[2.1rem]">{lane.heading}</h2>
                  <p className="mt-3 text-white/85">{product.name} by {getSeller(product.sellerId).name}</p>
                  <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                    <Link to={`/p/${product.slug}`} viewTransition className={buttonClass("offer")}>See the {lane.noun}</Link>
                    <Price paisa={product.price} className="text-lg" />
                  </div>
                </div>
                <div className="flex min-h-0 flex-1 items-center justify-center self-stretch p-3 md:p-6">
                  <div className="flex h-full max-h-[36rem] w-full max-w-[30rem] items-center justify-center bg-[#edf0f7] p-4 ">
                    <ProductArt product={product} className="h-full w-auto max-w-full" />
                  </div>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setOpen(i)} aria-label={`Open ${lane.tab}`} className="group absolute inset-0 flex items-center justify-start focus-visible:-outline-offset-4 md:items-end md:justify-center">
                <span className="title px-4 py-2 text-base transition-[padding] group-hover:pl-7 md:px-2.5 md:py-5 md:[writing-mode:vertical-rl] md:rotate-180 md:group-hover:pb-9 md:group-hover:pl-2.5" style={{ background: lane.panel }}>
                  {lane.tab}
                </span>
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}
