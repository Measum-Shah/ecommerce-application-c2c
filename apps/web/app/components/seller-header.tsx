import type { ReactNode } from "react";
import { Link } from "react-router";
import type { Shop } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import { ThemeToggle } from "./theme-toggle";

const pages = { today: ["Today", "/seller"], orders: ["Orders", "/seller/orders"], products: ["Products", "/seller/products"], accounts: ["Accounts", "/seller/accounts"], shop: ["Shop", "/seller/shop"] } as const;

type Props = { shop: Shop; title: string; here: keyof typeof pages; children?: ReactNode };

export function SellerHeader({ shop, title, here, children }: Props) {
  const notice = {
    approved: null,
    pending: "We're looking at your shop. You'll get an email as soon as there's a decision. You can prepare your products in the meantime.",
    rejected: `Your shop needs a change before it can open: ${shop.reason}`,
    suspended: `Your shop is suspended: ${shop.reason}`,
  }[shop.status];
  return (
    <>
      <header className="bg-desk pb-8 text-ink">
        <div className="wrap flex flex-wrap items-center gap-x-6 py-4">
          <Link to="/" className="wide text-[1.7rem] md:text-[2rem]">{brand.name}</Link>
          <nav aria-label="Seller" className="no-scrollbar order-last -mx-3 flex w-full items-center overflow-x-auto md:order-none md:mx-0 md:w-auto">
            {Object.entries(pages).map(([key, [name, to]]) => (
              <Link key={key} to={to} aria-current={here === key ? "page" : undefined} className={`flex min-h-11 shrink-0 items-center rounded-full px-4 font-semibold ${here === key ? "bg-ink text-white" : "hover:bg-ink/10"}`}>{name}</Link>
            ))}
          </nav>
          <Link to="/account" className="ml-auto hidden min-h-11 items-center font-semibold underline-offset-4 hover:underline lg:flex">{shop.name}</Link>
          <ThemeToggle className="-mr-3 ml-auto hover:bg-ink/10 lg:ml-0" />
        </div>
        <div className="wrap mt-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-6 md:mt-14">
          <h1 aria-live="polite" className="wide max-w-[17ch] break-words text-[clamp(2.6rem,7vw,7.5rem)]">{title}</h1>
          {children}
        </div>
      </header>
      {notice && (
        <p role="status" className={`text-ink ${shop.status === "pending" ? "bg-[#ffd21f]" : "bg-[#ff6a2b]"}`}>
          <span className="wrap flex flex-wrap gap-x-6 py-4 text-lg">{notice}{shop.status === "rejected" && <Link to="/seller/shop" className="font-semibold underline underline-offset-4">Change my shop</Link>}</span>
        </p>
      )}
    </>
  );
}
