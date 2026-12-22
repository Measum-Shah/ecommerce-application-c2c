import { Link, Outlet, useLocation } from "react-router";
import { CartButton, ParcelsProvider } from "~/components/parcels";
import { SearchButton } from "~/components/search-box";
import { ThemeToggle } from "~/components/theme-toggle";
import { brand } from "~/lib/brand";

export default function StoreLayout() {
  // On wide product pages the menu sits over the buying panel, which follows the theme.
  const overPanel = useLocation().pathname.startsWith("/p/");
  const item = "flex min-h-11 items-center rounded-full px-2.5 font-semibold hover:bg-ink/10 md:px-4";
  return (
    <ParcelsProvider>
      <a href="#main" className="sr-only z-[60] bg-ink p-4 font-semibold text-white focus:not-sr-only focus:absolute">Skip to content</a>
      {/* Every store page opens on a coloured backdrop, so the header is always ink on colour. */}
      <header className="wrap absolute inset-x-0 top-0 z-30 flex items-center justify-between py-4 text-ink">
        <Link to="/" className="wide text-[1.7rem] md:text-[2rem]">{brand.name}</Link>
        <nav aria-label="Main" className={`-mr-3 flex items-center ${overPanel ? "lg:text-text" : ""}`}>
          <SearchButton className={item} />
          <Link to="/seller" className={item}>Sell</Link>
          <CartButton className={item} />
          <ThemeToggle className="hover:bg-ink/10" />
        </nav>
      </header>
      <main id="main"><Outlet /></main>
      <footer className="overflow-hidden bg-ink text-white">
        <Link to="/seller" className="group wrap block pb-6 pt-20">
          <span className="block max-w-[38ch] text-xl text-[#c4c4cf]">One spare chair or a thousand new drills. You set the price, and buyers' cash comes straight to you.</span>
          <span className="tight row-name mt-6 block text-[clamp(4rem,19.5vw,24rem)] group-hover:[font-stretch:78%]">Sell yours</span>
        </Link>
        <p className="wrap border-t border-white/20 py-5 text-sm text-[#c4c4cf]">Preview build. Sellers, products, prices and reviews are sample data. 3D scans from Poly Haven, CC0.</p>
      </footer>
    </ParcelsProvider>
  );
}
