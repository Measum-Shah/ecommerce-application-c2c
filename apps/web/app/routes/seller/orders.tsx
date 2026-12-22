import { Link } from "react-router";
import { SellerHeader } from "~/components/seller-header";
import { Price } from "~/components/ui";
import { api, must, needSeller } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import { onDay, statusWords, type Part, type PartStatus } from "~/lib/orders";
import type { Route } from "./+types/orders";

export const meta: Route.MetaFunction = () => [{ title: `Orders | ${brand.name} for sellers` }];

const shown: PartStatus[] = ["placed", "packed", "shipped", "delivered", "refused", "cancelled"];

export async function loader({ request }: Route.LoaderArgs) {
  const shop = await needSeller(request);
  const asked = new URL(request.url).searchParams;
  const status = shown.find((s) => s === asked.get("status"));
  const page = Math.max(1, Number(asked.get("page")) || 1);
  return { shop, status, page, ...must(await api<{ orders: (Part & { to: string; city: string })[]; total: number; counts: Partial<Record<PartStatus, number>> }>(request, `/shop/desk/orders?page=${page}${status ? `&status=${status}` : ""}`)) };
}

export default function Orders({ loaderData: { shop, status, page, orders, total, counts } }: Route.ComponentProps) {
  const tab = (on: boolean) => `flex min-h-11 shrink-0 items-center rounded-full px-4 font-semibold ${on ? "bg-text text-page" : "hover:bg-quiet"}`;
  const all = shown.reduce((n, s) => n + (counts[s] ?? 0), 0);
  return (
    <>
      <SellerHeader shop={shop} here="orders" title="Orders" />
      <main className="wrap pb-24 pt-8">
        <nav aria-label="Filter orders" className="no-scrollbar -ml-4 flex overflow-x-auto">
          <Link to="?" aria-current={!status ? "page" : undefined} className={tab(!status)}>All <span className="figures ml-2 font-normal">{all}</span></Link>
          {shown.map((s) => <Link key={s} to={`?status=${s}`} aria-current={status === s ? "page" : undefined} className={tab(status === s)}>{statusWords[s]} <span className="figures ml-2 font-normal">{counts[s] ?? 0}</span></Link>)}
        </nav>
        {orders.length === 0 ? <p className="mt-10 text-xl">{all === 0 ? "Your first order will appear here." : "No orders like that."}</p> : (
          <ul className="mt-6">
            {orders.map((o) => (
              <li key={o.id} className="border-t border-line">
                <Link to={`/seller/orders/${o.id}`} className="group flex flex-wrap items-baseline gap-x-6 gap-y-1 py-4">
                  <span className="tight w-32 text-3xl group-hover:underline">{o.number}</span>
                  <span className="min-w-0 flex-1 basis-64 text-lg"><span className="font-semibold">{o.items[0]!.title}</span>{o.items.length > 1 && ` and ${o.items.length - 1} more`}<span className="block text-base text-muted">{o.to}, {o.city}. {onDay(o.createdAt)}</span></span>
                  <span className="w-28 font-semibold">{statusWords[o.status]}</span>
                  <span className="w-20 text-muted">{o.payment === "cash" ? "Cash" : "Online"}</span>
                  <Price paisa={o.goods + o.delivery} className="w-28 text-right text-lg" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {total > 50 && <nav aria-label="Pages" className="mt-10 flex gap-6 font-semibold">{page > 1 && <Link to={`?page=${page - 1}${status ? `&status=${status}` : ""}`} className="underline">Newer</Link>}{page * 50 < total && <Link to={`?page=${page + 1}${status ? `&status=${status}` : ""}`} className="underline">Older</Link>}</nav>}
      </main>
    </>
  );
}
