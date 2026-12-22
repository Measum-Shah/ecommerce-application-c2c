import { useEffect } from "react";
import { data, Form, Link, useActionData, useSearchParams } from "react-router";
import { Field, FormNote, Submit, type FormResult } from "~/components/form";
import { Progress } from "~/components/progress";
import { Price } from "~/components/ui";
import { api, needUser, text } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import { returnWords, type BuyerPart, type Order, type OrderItem } from "~/lib/orders";
import { emptyCart } from "~/lib/store";
import type { Route } from "./+types/order";

/** The page opens on dark green, so the menu above it is white. */
export const handle = { deep: true };

export const meta: Route.MetaFunction = ({ params }) => [{ title: `Order ${params.number} | ${brand.name}` }];

export async function loader({ request, params }: Route.LoaderArgs) {
  await needUser(request);
  const reply = await api<{ order: Order }>(request, `/orders/${encodeURIComponent(params.number)}`);
  if (!reply.ok) throw data(null, { status: reply.status === 404 ? 404 : 503 });
  return reply.data;
}

export async function action({ request, params }: Route.ActionArgs) {
  const form = await request.formData();
  const [task, id = ""] = text(form, "do").split(":");
  const at = encodeURIComponent(id);
  const values = { reason: text(form, "reason"), text: text(form, "text") };
  const calls: Record<string, [string, object?]> = {
    pay: [`/orders/${encodeURIComponent(params.number)}/test-payment`], cancel: [`/orders/parts/${at}/cancel`], received: [`/orders/parts/${at}/received`],
    return: [`/orders/parts/${encodeURIComponent(text(form, "part"))}/returns`, { itemId: id, qty: Number(text(form, "qty") || 1), reason: values.reason }],
    dispute: [`/orders/returns/${at}/dispute`, { reason: values.reason }], review: ["/orders/reviews", { productId: id, rating: Number(text(form, "rating")), text: values.text }],
  };
  const call = calls[task!];
  if (!call) throw data(null, { status: 400 });
  const reply = await api(request, call[0], { method: "POST", body: call[1] });
  return reply.ok ? data({ task: text(form, "do"), error: undefined, values: {} as Record<string, string> }) : data({ task: text(form, "do"), error: reply.error, values: values as Record<string, string> }, { status: reply.status });
}

const summary = "inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4";

export default function OrderPage({ loaderData: { order: o } }: Route.ComponentProps) {
  const result = useActionData<typeof action>();
  const fresh = useSearchParams()[0].has("new");
  const of = (task: string): FormResult => (result?.task === task ? result : undefined);
  useEffect(() => { if (fresh) emptyCart(); }, [fresh]);
  const unpaid = o.parts.some((p) => p.status === "unpaid");
  return (
    <>
      <header className="deep pb-12 pt-28">
        <div className="wrap">
          <h1 className="wide text-[clamp(2.8rem,9vw,9.5rem)]">{unpaid ? "Nearly yours" : fresh ? "It's ordered" : `Order ${o.number}`}</h1>
          <p className="mt-6 max-w-[60ch] text-xl">
            {fresh && !unpaid && `This is order ${o.number}. We've told ${o.parts.length === 1 ? o.parts[0]!.shop : "the sellers"}. `}
            {o.payment === "cash" ? <>Have <Price paisa={o.total} className="font-semibold" /> ready in cash. </> : o.paid ? <><Price paisa={o.total} className="font-semibold" /> paid online. </> : null}
            Going to {o.address.name}, {o.address.street}, {o.address.city}.
          </p>
          {unpaid && (
            <Form method="post" className="mt-7">
              <FormNote result={of("pay")} />
              <p className="mb-4 text-lg">We're holding everything for 30 minutes while you pay <Price paisa={o.total} className="font-semibold" />.</p>
              {o.testPayments && <Submit value="pay">Pay with test money</Submit>}
            </Form>
          )}
        </div>
      </header>
      <div className="wrap divide-y-4 divide-text pb-24">{o.parts.map((p) => <Parcel key={p.id} part={p} order={o} of={of} />)}</div>
    </>
  );
}

function Parcel({ part: p, order, of }: { part: BuyerPart; order: Order; of: (task: string) => FormResult }) {
  return (
    <section aria-label={`Parcel from ${p.shop}`} className="grid gap-x-[6vw] gap-y-8 py-12 xl:grid-cols-[1.4fr_1fr]">
      <div>
        <p className="mb-5 text-lg text-muted">From {p.shop}, parcel {p.number}</p>
        <Progress part={p} />
        {p.courier && <p className="mt-5 text-lg">With {p.courier}{p.tracking && <>, tracking number <span className="figures font-semibold">{p.tracking}</span></>}.</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          {(p.status === "placed" || p.status === "unpaid") && <Form method="post" preventScrollReset><FormNote result={of(`cancel:${p.id}`)} /><Submit tone="line" value={`cancel:${p.id}`}>Cancel this parcel</Submit></Form>}
          {p.status === "shipped" && <Form method="post" preventScrollReset><FormNote result={of(`received:${p.id}`)} /><Submit tone="solid" value={`received:${p.id}`}>It arrived</Submit></Form>}
        </div>
      </div>
      <div>
        <ul>{p.items.map((i) => <Item key={i.id} item={i} part={p} reviewed={order.reviewed.includes(i.productId)} of={of} />)}</ul>
        <p className="flex justify-between border-t border-line pt-3 text-muted"><span>Delivery</span><Price paisa={p.delivery} /></p>
        {p.refunded > 0 && <p className="flex justify-between pt-2 font-semibold"><span>Refunded</span><Price paisa={-p.refunded} /></p>}
      </div>
    </section>
  );
}

function Item({ item: i, part: p, reviewed, of }: { item: OrderItem; part: BuyerPart; reviewed: boolean; of: (task: string) => FormResult }) {
  const returns = p.returns.filter((r) => r.itemId === i.id);
  const left = i.qty - returns.filter((r) => !["declined", "closed"].includes(r.status)).reduce((n, r) => n + r.qty, 0);
  const review = `review:${i.productId}`;
  const back = `return:${i.id}`;
  return (
    <li className="border-t border-line py-4">
      <div className="flex items-center gap-4">
        {i.small && <img src={i.small} alt="" className="size-20 object-contain" />}
        <div className="flex-1"><Link to={`/p/${i.slug}`} className="text-lg font-semibold underline-offset-4 hover:underline">{i.title}</Link><p className="text-muted">{[i.option, `${i.qty} ${i.qty === 1 ? "piece" : "pieces"}`].filter(Boolean).join(", ")}</p></div>
        <Price paisa={i.price * i.qty} />
      </div>
      {returns.map((r) => (
        <div key={r.id} className="mt-3 rounded-2xl bg-quiet px-5 py-4">
          <p><span className="font-semibold">Return of {r.qty}. {returnWords[r.status]}</span>{r.status === "accepted" && p.payment === "cash" ? `. ${p.shop} pays back` : "."} {["accepted", "refunded"].includes(r.status) && <Price paisa={r.refund} />}</p>
          {r.answer && <p className="mt-1">Seller: {r.answer}</p>}
          {r.ruling && <p className="mt-1">Our decision: {r.ruling}</p>}
          {r.status === "declined" && (
            <details className="mt-1"><summary className={summary}>I don't agree</summary>
              <Form method="post" preventScrollReset className="space-y-4 pb-2 pt-2"><FormNote result={of(`dispute:${r.id}`)} /><Field label="What happened?" name="reason" area required minLength={10} maxLength={600} result={of(`dispute:${r.id}`)} hint="We'll read both sides and decide." /><Submit tone="line" value={`dispute:${r.id}`}>Ask {brand.name} to decide</Submit></Form>
            </details>
          )}
        </div>
      ))}
      {p.status === "delivered" && (
        <div className="flex flex-wrap gap-x-7">
          {reviewed ? <p className="flex min-h-11 items-center text-muted">You've reviewed this. Thank you.</p> : (
            <details className="open:w-full"><summary className={summary}>Write a review</summary>
              <Form method="post" preventScrollReset className="space-y-4 py-3">
                <FormNote result={of(review)} />
                <fieldset><legend className="font-semibold">How is it, out of 5?</legend>
                  <div className="-ml-3 mt-1 flex">{[1, 2, 3, 4, 5].map((n) => <label key={n} className="tight cursor-pointer rounded-full px-3.5 pb-2 pt-1 text-4xl has-checked:bg-text has-checked:text-page has-focus-visible:outline-3 has-focus-visible:outline-accent"><input type="radio" name="rating" value={n} required className="sr-only" />{n}</label>)}</div>
                </fieldset>
                <Field label="Your words" name="text" area maxLength={1000} result={of(review)} />
                <Submit tone="line" value={review}>Publish review</Submit>
              </Form>
            </details>
          )}
          {p.canReturn && left > 0 && (
            <details className="open:w-full"><summary className={summary}>Return it</summary>
              <Form method="post" preventScrollReset className="space-y-4 py-3">
                <FormNote result={of(back)} />
                <input type="hidden" name="part" value={p.id} />
                {left > 1 ? <Field label="How many?" name="qty" type="number" min={1} max={left} defaultValue="1" required /> : <input type="hidden" name="qty" value="1" />}
                <Field label="What is wrong with it?" name="reason" area required minLength={5} maxLength={300} result={of(back)} />
                <Submit tone="line" value={back}>Ask for a return</Submit>
              </Form>
            </details>
          )}
        </div>
      )}
    </li>
  );
}
