import type { Department } from "~/lib/catalog";
import { brand } from "~/lib/brand";
import type { FinishId } from "~/lib/finishes";
import { ItemArt, type ItemShape } from "./item-art";
import { Pattern } from "./pattern";
import { Skyline } from "./skyline";

type Shop = {
  department: Department;
  shape: ItemShape;
  finish: FinishId;
  tiles: FinishId;
  wall: string;
  sign: string;
  stripe: string;
  /** Upper-floor height in rem, so the roofline is uneven like a real street. */
  upper: number;
  windows: number;
  /** Share of the shopfront the item fills. */
  scale: string;
};

const shops: Shop[] = [
  { department: "Home", shape: "lamp", finish: "phulkariRose", tiles: "tileSky", wall: "#c81e3a", sign: "#17173a", stripe: "#0f8fa3", upper: 6.5, windows: 3, scale: "88%" },
  { department: "Electronics", shape: "headphones", finish: "black", tiles: "tileInk", wall: "#ffb21a", sign: "#c81e3a", stripe: "#2f55c8", upper: 9.5, windows: 3, scale: "52%" },
  { department: "Fashion", shape: "tote", finish: "phulkariInk", tiles: "tileLeaf", wall: "#f3e3c3", sign: "#0b6a4b", stripe: "#0b7a54", upper: 5, windows: 2, scale: "74%" },
  { department: "Books", shape: "books", finish: "khesInk", tiles: "tilePlum", wall: "#0f8fa3", sign: "#17173a", stripe: "#e8590c", upper: 8, windows: 3, scale: "42%" },
  { department: "Sports", shape: "bat", finish: "willow", tiles: "tileSun", wall: "#5b2a86", sign: "#17173a", stripe: "#c81e3a", upper: 11, windows: 2, scale: "90%" },
  { department: "Beauty", shape: "bottle", finish: "rose", tiles: "tileRuby", wall: "#f2a7b8", sign: "#8c1440", stripe: "#b81a45", upper: 6, windows: 2, scale: "56%" },
];

/** The square itself: one shopfront per department. Light mode is day, dark mode is night. */
export function Lanes({ onEnter }: { onEnter: (department: Department) => void }) {
  return (
    <section aria-label="Departments" className="sky relative overflow-hidden">
      <div aria-hidden="true" className="absolute right-[9%] top-10 size-20 rounded-full bg-[#fff6d8] shadow-[0_0_40px_6px_#fff6d8aa] md:size-28 dark:bg-[#f4ecff] dark:shadow-[0_0_40px_4px_#c9b6ff66]" />
      <div className="wrap relative pb-6 pt-5 md:pt-9">
        <h1 className="title max-w-[17ch] text-[clamp(2.2rem,5.6vw,5rem)] font-bold leading-[1.02]">{brand.tagline}</h1>
        <p className="mt-4 max-w-[44ch] text-lg font-medium md:text-xl">Walk into a shop, or put your own things out to sell.</p>
      </div>

      <Skyline className="absolute inset-x-0 bottom-[19rem] h-56 w-full md:bottom-[21rem]" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[19.1rem] bg-[var(--near)] md:h-[21.1rem]" />

      <div className="no-scrollbar relative overflow-x-auto">
        <div className="relative mx-auto w-max min-w-full max-w-[100rem] px-[clamp(1rem,4vw,3.5rem)] md:w-full">
          <ul className="relative flex items-end gap-0.5">
            {shops.map((shop) => (
              <li key={shop.department} className="w-[13.5rem] shrink-0 md:w-auto md:min-w-0 md:flex-1">
                <ShopFront shop={shop} onEnter={() => onEnter(shop.department)} />
              </li>
            ))}
          </ul>
          <Lights />
        </div>
      </div>
      <div aria-hidden="true" className="relative h-7 border-t-4 border-ink/25 bg-[var(--ground)]" />
    </section>
  );
}

function ShopFront({ shop, onEnter }: { shop: Shop; onEnter: () => void }) {
  return (
    <button type="button" onClick={onEnter} aria-label={`Walk into ${shop.department}`} className="shop block w-full text-left focus-visible:relative focus-visible:z-10">
      {/* Roof edge */}
      <svg aria-hidden="true" viewBox="0 0 120 10" preserveAspectRatio="none" className="block h-3.5 w-full" fill={shop.sign}>
        <path d={`M0 10V6${Array.from({ length: 8 }, (_, i) => `Q${i * 15 + 7.5} -5 ${i * 15 + 15} 6`).join("")}V10z`} />
      </svg>
      {/* Upper floor */}
      <span className="relative flex items-end justify-evenly overflow-hidden px-3" style={{ height: `${shop.upper}rem`, background: shop.wall }}>
        <span className="absolute inset-x-0 bottom-0 h-5 border-t-2 border-ink/30"><Pattern finish={shop.tiles} scale={0.32} /></span>
        {Array.from({ length: shop.windows }, (_, i) => (
          <span key={i} className="relative mb-8 block h-[4.2rem] max-h-[70%] w-[22%] bg-ink p-1 [clip-path:url(#arch)]">
            <span className="arch block size-full bg-[#9fd9ee] dark:bg-[#ffcb5e]" />
          </span>
        ))}
      </span>
      {/* Sign */}
      <span className="relative z-10 block px-2 py-2.5 text-center text-white" style={{ background: shop.sign }}>
        <span className="title text-[clamp(1rem,1.45vw,1.4rem)]">{shop.department}</span>
      </span>
      {/* Awning */}
      <svg aria-hidden="true" viewBox="0 0 160 34" preserveAspectRatio="none" className="relative z-10 -mb-3 block h-11 w-full drop-shadow-[0_6px_5px_#0004]">
        {Array.from({ length: 8 }, (_, i) => (
          <path key={i} d={`M${i * 20} 0h20v22q-10 16-20 0z`} fill={i % 2 ? "#fff8ea" : shop.stripe} />
        ))}
      </svg>
      {/* Shopfront */}
      <span className="relative block h-[15.5rem] px-[7%] pt-6" style={{ background: shop.wall }}>
        <span className="absolute inset-0"><Pattern finish={shop.tiles} scale={0.5} /></span>
        <span className="arch relative block h-full bg-ink px-1.5 pt-1.5">
          <span className="arch shop-light flex h-full items-end justify-center px-3 pb-6">
            <span className="shop-item flex w-full items-end justify-center" style={{ height: shop.scale }}>
              <ItemArt shape={shop.shape} finish={shop.finish} className="h-full w-auto max-w-full" />
            </span>
          </span>
          <span className="absolute inset-x-1.5 bottom-0 h-6 bg-wood" />
        </span>
      </span>
    </button>
  );
}

/** A string of bulbs across the street. */
function Lights() {
  const spans = 6;
  return (
    <svg aria-hidden="true" viewBox="0 0 1200 70" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-[19.5rem] hidden h-16 w-full md:block" style={{ overflow: "visible" }}>
      <path d={`M0 8${Array.from({ length: spans }, (_, i) => `Q${i * 200 + 100} 62 ${(i + 1) * 200} 8`).join("")}`} fill="none" stroke="#17173a" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      {Array.from({ length: spans * 5 }, (_, i) => {
        const t = ((i % 5) + 0.5) / 5;
        return <circle key={i} className="bulb" cx={Math.floor(i / 5) * 200 + t * 200} cy={8 * (1 - t) ** 2 + 124 * t * (1 - t) + 8 * t ** 2 + 6} r="6" />;
      })}
    </svg>
  );
}
