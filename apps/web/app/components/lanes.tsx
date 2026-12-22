import { useState } from "react";
import { Link } from "react-router";
import { getProduct, getSeller } from "~/lib/catalog";
import type { FinishId } from "~/lib/finishes";
import { Pattern } from "./pattern";
import { ProductArt } from "./product-link";
import { buttonClass, Price } from "./ui";

const stories: { slug: string; cloth: FinishId; tab: string; heading: string; panel: string }[] = [
  { slug: "indigo-ajrak-kurta", cloth: "ajrakIndigo", tab: "Ajrak", heading: "Printed in Hala, block by block", panel: "#17173a" },
  { slug: "rose-phulkari-angrakha", cloth: "phulkariRose", tab: "Phulkari", heading: "Flowers counted thread by thread", panel: "#6d1238" },
  { slug: "green-khes-waistcoat", cloth: "khesLeaf", tab: "Khes", heading: "Woven twice, for cold mornings", panel: "#073d2c" },
  { slug: "sky-susi-kurta", cloth: "susiSky", tab: "Susi", heading: "Stripes that run shoulder to hem", panel: "#17173a" },
  { slug: "madder-ajrak-shawl", cloth: "ajrakMadder", tab: "Shawls", heading: "One shawl, two printed sides", panel: "#4f0b18" },
];

/** Lanes of cloth on a shop shelf. Pull one open to see what it became. */
export function Lanes() {
  const [open, setOpen] = useState(0);
  return (
    <div className="flex h-[46rem] flex-col gap-1.5 md:h-[clamp(30rem,68vh,42rem)] md:flex-row">
      {stories.map((story, i) => {
        const product = getProduct(story.slug)!;
        const active = i === open;
        return (
          <section
            key={story.slug}
            aria-label={story.tab}
            style={{ flexGrow: active ? 14 : 1, background: story.panel }}
            className="relative min-h-0 min-w-0 basis-0 overflow-hidden text-white transition-[flex-grow] duration-500 ease-[cubic-bezier(.2,.8,.2,1)]"
          >
            <div className="absolute inset-0"><Pattern finish={story.cloth} scale={1.15} /></div>
            {active ? (
              <div className="bolt-open absolute inset-0 flex flex-col justify-end md:flex-row md:items-end md:justify-between">
                <div className="relative z-10 order-2 w-full p-6 md:order-none md:max-w-[25rem] md:p-9" style={{ background: story.panel }}>
                  <h2 className="title text-[1.65rem] md:text-[2.1rem]">{story.heading}</h2>
                  <p className="mt-3 text-white/85">{product.name} by {getSeller(product.sellerId).name}</p>
                  <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
                    <Link to={`/p/${product.slug}`} viewTransition className={buttonClass("offer")}>See the {product.shape}</Link>
                    <Price paisa={product.price} className="text-lg" />
                  </div>
                </div>
                <div className="flex min-h-0 flex-1 items-center justify-center self-stretch p-3 md:p-6">
                  <div className="flex h-full max-h-[36rem] w-full max-w-[30rem] items-center justify-center bg-[#edf0f7] p-4 [&>div]:h-full">
                    <ProductArt product={product} className="h-full w-auto max-w-full" />
                  </div>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setOpen(i)} aria-label={`Open ${story.tab}`} className="group absolute inset-0 flex items-center justify-start focus-visible:-outline-offset-4 md:items-end md:justify-center">
                <span className="title px-4 py-2 text-base transition-[padding] group-hover:pl-7 md:px-2.5 md:py-5 md:[writing-mode:vertical-rl] md:rotate-180 md:group-hover:pb-9 md:group-hover:pl-2.5" style={{ background: story.panel }}>
                  {story.tab}
                </span>
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}
