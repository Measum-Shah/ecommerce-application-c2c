import { Link, Outlet, useLocation } from "react-router";
import { CartButton, ParcelsProvider } from "~/components/parcels";
import { SearchButton } from "~/components/search-box";
import { ThemeToggle } from "~/components/theme-toggle";
import { whoIs } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import type { Route } from "./+types/store-layout";

export async function loader({ request }: Route.LoaderArgs) {
  const { user } = await whoIs(request);
  return { name: user?.name.split(" ")[0] ?? null };
}

export default function StoreLayout({ loaderData: { name } }: Route.ComponentProps) {
  // On wide product pages the menu sits over the buying panel, which follows the theme.
  const overPanel = useLocation().pathname.startsWith("/p/");
  const item = "flex min-h-11 items-center whitespace-nowrap rounded-full px-2 text-[0.95rem] font-semibold md:text-[1.0625rem] hover:bg-ink/10 md:px-4";
  return (
    <ParcelsProvider>
      <a href="#main" className="sr-only z-[60] bg-ink p-4 font-semibold text-white focus:not-sr-only focus:absolute">Skip to content</a>
      {/* Every store page opens on a coloured backdrop, so the header is always ink on colour. */}
      <header className="wrap absolute inset-x-0 top-0 z-30 flex items-center justify-between py-4 text-ink">
        <Link to="/" className="wide text-[1.4rem] md:text-[2rem]">{brand.name}</Link>
        <nav aria-label="Main" className={`-mr-3 flex items-center ${overPanel ? "lg:text-text" : ""}`}>
          <SearchButton className={item} />
          <Link to="/seller" className={item}>Sell</Link>
          <CartButton className={item} />
          <Link to={name ? "/account" : "/login"} className={item}>{name ? <><span className="sr-only">Your account, </span><span className="block max-w-16 truncate md:max-w-28">{name}</span></> : "Log in"}</Link>
          <ThemeToggle className="hover:bg-ink/10 max-md:hidden" />
        </nav>
      </header>
      <main id="main"><Outlet /></main>
      <footer className="overflow-hidden bg-ink text-white">
        <Link to="/seller" className="group wrap block pb-6 pt-20">
          <span className="block max-w-[38ch] text-xl text-[#c4c4cf]">One spare chair or a thousand new drills. You set the price, and buyers' cash comes straight to you.</span>
          <span className="tight row-name mt-6 block text-[clamp(4rem,19.5vw,24rem)] group-hover:[font-stretch:78%]">Sell yours</span>
        </Link>
        <div className="wrap flex items-center justify-between gap-6 border-t border-white/20 py-4">
          <p className="text-sm text-[#c4c4cf]">Preview build. Sellers, products, prices and reviews are sample data. 3D scans from Poly Haven, CC0.</p>
          <ThemeToggle className="-mr-3 shrink-0 hover:bg-white/15 md:hidden" />
        </div>
      </footer>
    </ParcelsProvider>
  );
}
