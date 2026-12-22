import { Link, Outlet } from "react-router";
import { Pattern } from "~/components/pattern";
import { CartButton, ParcelsProvider } from "~/components/parcels";
import { SearchBox } from "~/components/search-box";
import { ThemeToggle } from "~/components/theme-toggle";
import { buttonClass } from "~/components/ui";
import { brand } from "~/lib/brand";

export default function StoreLayout() {
  return (
    <ParcelsProvider>
      <a href="#main" className="sr-only z-50 bg-offer p-3 font-semibold text-ink focus:not-sr-only focus:absolute">Skip to products</a>
      <svg aria-hidden="true" className="absolute size-0">
        <clipPath id="arch" clipPathUnits="objectBoundingBox">
          <path d="M0 1V.36C0 .19 .32 .17 .5 0 .68 .17 1 .19 1 .36V1Z" />
        </clipPath>
      </svg>
      <div className="bg-sky">
      <header className="wrap flex flex-wrap items-center gap-x-3 gap-y-3 py-4 md:flex-nowrap md:gap-x-6">
        <Link to="/" className="title text-[1.6rem] font-bold">{brand.name}</Link>
        <SearchBox className="order-last w-full md:order-none md:mx-auto md:max-w-xl" />
        <nav aria-label="Main" className="ml-auto flex items-center gap-1 md:ml-0">
          <Link to="/seller" className="rounded-[3px] px-3 py-2.5 font-semibold hover:bg-black/10 dark:hover:bg-white/15">Sell</Link>
          <ThemeToggle />
          <CartButton />
        </nav>
      </header>
      </div>
      <main id="main"><Outlet /></main>
      <footer className="mt-24 bg-ink text-white">
        <div className="h-10 overflow-hidden"><Pattern finish="tileSky" scale={0.5} /></div>
        <div className="wrap flex flex-wrap items-end justify-between gap-8 py-14">
          <div>
            <h2 className="title max-w-xl text-3xl md:text-4xl">Have something to sell? Open a shop.</h2>
            <p className="mt-4 max-w-lg text-[#c9cce6]">Sell one used phone or a thousand new ones. You get stock and order tools, and a clear statement of every rupee.</p>
          </div>
          <Link to="/seller" className={buttonClass("offer")}>See the seller dashboard</Link>
        </div>
        <p className="wrap border-t border-white/15 py-5 text-sm text-[#c9cce6]">
          Preview build. The shops, products, prices and reviews are sample data.
        </p>
      </footer>
    </ParcelsProvider>
  );
}
