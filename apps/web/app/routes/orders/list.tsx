import { data, Link } from "react-router";
import { Price } from "~/components/ui";
import { api, needUser } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import { onDay, statusWords, type Part } from "~/lib/orders";
import type { Route } from "./+types/list";

/** The page opens on dark green, so the menu above it is white. */
export const handle = { deep: true };

export const meta: Route.MetaFunction = () => [{ title: `Your orders | ${brand.name}` }];

export async function loader({ request }: Route.LoaderArgs) {
  await needUser(request);
  const reply = await api<{ orders: { number: number; total: number; createdAt: string; parts: Part[] }[] }>(request, "/orders");
  if (!reply.ok) throw data(null, { status: 503 });
  return reply.data;
}

export default function Orders({ loaderData: { orders } }: Route.ComponentProps) {
  return (
    <>
      <header className="deep pb-12 pt-28"><h1 className="wide wrap text-[clamp(2.8rem,9vw,9.5rem)]">Your orders</h1></header>
      <div className="wrap min-h-[40svh] pb-24 pt-6">
        {orders.length === 0 ? <p className="py-10 text-2xl">Nothing yet. <Link to="/find" className="font-semibold underline underline-offset-4">Find something</Link></p> : (
          <ul>
            {orders.map((o) => {
              const items = o.parts.flatMap((p) => p.items);
              return (
                <li key={o.number} className="border-b border-line">
                  <Link to={`/orders/${o.number}`} className="group flex flex-wrap items-center gap-x-8 gap-y-3 py-6">
                    <span className="min-w-0 flex-1 basis-72">
                      <span className="tight block text-[clamp(1.9rem,3.6vw,3.4rem)] group-hover:underline">{items[0]?.title}{items.length > 1 && ` and ${items.length - 1} more`}</span>
                      <span className="mt-1 block text-muted">Order {o.number}, {onDay(o.createdAt)}</span>
                    </span>
                    <span className="flex -space-x-4">{items.slice(0, 4).map((i) => i.small && <img key={i.id} src={i.small} alt="" className="size-16 object-contain" loading="lazy" />)}</span>
                    <span className="w-44 font-semibold">{[...new Set(o.parts.map((p) => statusWords[p.status]))].join(", ")}</span>
                    <Price paisa={o.total} className="w-32 text-right text-lg" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
