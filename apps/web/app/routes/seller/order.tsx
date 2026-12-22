import { data, Form, Link, useActionData } from "react-router";
import { Field, FormNote, Submit } from "~/components/form";
import { Progress } from "~/components/progress";
import { SellerHeader } from "~/components/seller-header";
import { Price } from "~/components/ui";
import { api, failed, must, needSeller, text } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import { atTime, returnWords, type Address, type Part, type Return } from "~/lib/orders";
import type { Route } from "./+types/order";

export const meta: Route.MetaFunction = ({ loaderData }) => [{ title: `Order ${loaderData?.order.number ?? ""} | ${brand.name} for sellers` }];

export async function loader({ request, params }: Route.LoaderArgs) {
  const shop = await needSeller(request);
  return { shop, ...must(await api<{ order: Part & { address: Address; note: string | null; returns: Return[]; caution: string | null } }>(request, `/shop/desk/orders/${encodeURIComponent(params.id)}`)) };
}

export async function action({ request, params }: Route.ActionArgs) {
  const form = await request.formData();
  const values = { courier: text(form, "courier"), tracking: text(form, "tracking"), note: text(form, "note") };
  const reply = await api(request, `/shop/desk/orders/${encodeURIComponent(params.id)}/move`, { body: { to: text(form, "do"), courier: values.courier || undefined, tracking: values.tracking || undefined, note: values.note || undefined } });
  return reply.ok ? data({ error: undefined, values: {} as Record<string, string> }) : failed(reply, values);
}

export default function SellerOrder({ loaderData: { shop, order: o } }: Route.ComponentProps) {
  const result = useActionData<typeof action>();
  const total = o.goods + o.delivery;
  return (
    <>
      <SellerHeader shop={shop} here="orders" title={`Order ${o.number}`} />
      <main className="wrap grid gap-x-[7vw] gap-y-14 pb-24 pt-12 xl:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0">
          {o.caution && <p className="mb-8 rounded-2xl bg-[#ffd21f] px-5 py-3.5 text-lg text-ink">{o.caution}</p>}
          <Progress part={o} />
          {o.courier && <p className="mt-4 text-lg">With {o.courier}{o.tracking && `, tracking number ${o.tracking}`}.</p>}
          <Form method="post" className="mt-8 max-w-2xl space-y-5" key={o.status}>
            <FormNote result={result} />
            {o.status === "placed" && <Submit tone="solid" value="packed">Mark as packed</Submit>}
            {o.status === "packed" && (
              <><div className="grid gap-5 sm:grid-cols-2"><Field label="Courier" name="courier" maxLength={40} result={result} /><Field label="Tracking number" name="tracking" maxLength={60} result={result} /></div><Submit tone="solid" value="shipped">It's on its way</Submit></>
            )}
            {o.status === "shipped" && <div className="flex flex-wrap gap-3"><Submit tone="solid" value="delivered">Delivered{o.payment === "cash" ? ", cash received" : ""}</Submit><Submit tone="line" value="refused">The buyer refused it</Submit></div>}
            {(o.status === "placed" || o.status === "packed") && (
              <details><summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">I can't send this order</summary>
                <div className="space-y-4 pt-2"><Field label="Why? The buyer will read this" name="note" maxLength={300} result={result} /><Submit tone="line" value="cancelled">Cancel the order</Submit></div>
              </details>
            )}
          </Form>
          <h2 className="tight mt-14 text-4xl">In the parcel</h2>
          <ul className="mt-4">
            {o.items.map((i) => (
              <li key={i.id} className="flex items-center gap-4 border-t border-line py-3">
                {i.small && <img src={i.small} alt="" className="size-16 object-contain" />}
                <span className="flex-1 text-lg"><span className="font-semibold">{i.qty} × {i.title}</span>{i.option && <span className="block text-muted">{i.option}</span>}{i.returned > 0 && <span className="block text-muted">{i.returned} returned</span>}</span>
                <Price paisa={i.price * i.qty} />
              </li>
            ))}
          </ul>
          {o.returns.map((r) => <p key={r.id} className="mt-3 rounded-2xl bg-quiet px-5 py-4"><span className="font-semibold">Return of {r.qty}. {returnWords[r.status]}.</span> “{r.reason}”{r.ruling && ` Our decision: ${r.ruling}`}</p>)}
        </div>
        <div className="space-y-12">
          <section aria-labelledby="to"><h2 id="to" className="tight text-4xl">Send it to</h2>
            <address className="mt-4 text-xl not-italic leading-relaxed">{o.address.name}<br />{o.address.street}<br />{o.address.city}<br /><a href={`tel:${o.address.phone}`} className="font-semibold underline underline-offset-4">{o.address.phone}</a></address>
            {o.note && <p className="mt-4 text-lg">Note: “{o.note}”</p>}
          </section>
          <section aria-labelledby="pay"><h2 id="pay" className="tight text-4xl">Money</h2>
            <p className="mt-4 text-xl">{o.payment === "cash" ? <>Collect <Price paisa={total} className="font-semibold" /> in cash.</> : <>Paid online. Send it without collecting anything.</>}</p>
            <dl className="mt-4"><div className="flex justify-between border-t border-line py-2"><dt>Goods</dt><dd><Price paisa={o.goods} /></dd></div><div className="flex justify-between border-t border-line py-2"><dt>Delivery</dt><dd><Price paisa={o.delivery} /></dd></div>{o.refunded > 0 && <div className="flex justify-between border-t border-line py-2"><dt>Refunded</dt><dd><Price paisa={-o.refunded} /></dd></div>}</dl>
          </section>
          <p className="text-muted">Ordered {atTime(o.createdAt)}. <Link to="/seller/orders" className="font-semibold text-text underline underline-offset-4">All orders</Link></p>
        </div>
      </main>
    </>
  );
}
