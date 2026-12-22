import { useEffect, useState } from "react";
import { Form, Link, redirect, useActionData } from "react-router";
import { Field, FormNote } from "~/components/form";
import { Thing } from "~/components/thing";
import { buttonClass, Price } from "~/components/ui";
import { api, failed, needUser, text } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import { toParcels, totals } from "~/lib/cart";
import { cities } from "~/lib/delivery";
import type { Address } from "~/lib/orders";
import { refreshCart, useCart } from "~/lib/store";
import type { Route } from "./+types/checkout";

/** The page opens on dark green, so the menu above it is white. */
export const handle = { deep: true };

export const meta: Route.MetaFunction = () => [{ title: `Check out | ${brand.name}` }];

export async function loader({ request }: Route.LoaderArgs) {
  const { user } = await needUser(request);
  const past = await api<{ address: Address | null; testPayments: boolean }>(request, "/orders");
  return { user, address: past.ok ? past.data.address : null, testPayments: past.ok && past.data.testPayments };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const address = { name: text(form, "name"), phone: text(form, "phone"), city: text(form, "city"), street: text(form, "street") };
  const values = { ...address, note: text(form, "note"), payment: text(form, "payment") };
  let items: unknown = [];
  try { items = JSON.parse(text(form, "items")); } catch { /* The API explains an empty cart. */ }
  const reply = await api<{ order: { number: number } }>(request, "/orders", { body: { key: text(form, "key"), items, address, note: values.note || undefined, payment: values.payment, expected: Number(text(form, "expected")) } });
  if (!reply.ok) return failed(reply, values);
  throw redirect(`/orders/${reply.data.order.number}?new=1`);
}

export default function Checkout({ loaderData: { user, address, testPayments } }: Route.ComponentProps) {
  const result = useActionData<typeof action>();
  const cart = useCart();
  const parcels = toParcels(cart);
  const sum = totals(parcels);
  const [news, setNews] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  // One key for this visit, so pressing the button twice can't order twice.
  const [key, setKey] = useState("");
  const code = result?.error?.code;
  useEffect(() => {
    setKey((k) => k || crypto.getRandomValues(new Uint32Array(4)).join("-"));
    void refreshCart().then((n) => { setNews(n); setReady(true); });
  }, [code, result]);

  if (ready && cart.length === 0)
    return (
      <div className="wrap deep min-h-svh pb-20 pt-32">
        <h1 className="wide text-[clamp(3rem,10vw,10rem)]">Nothing to pay</h1>
        {news.map((n) => <p key={n} className="mt-5 text-xl">{n}</p>)}
        <p className="mt-8"><Link to="/find" className={buttonClass("ink")}>Find something</Link></p>
      </div>
    );

  return (
    <div className="lg:grid lg:min-h-svh lg:grid-cols-[1.25fr_1fr]">
      <div className="deep px-[clamp(1rem,3.2vw,3.5rem)] pb-16 pt-28">
        <h1 className="wide text-[clamp(2.8rem,8vw,7.5rem)]">Where to?</h1>
        {!user.verified ? (
          <div className="mt-10 max-w-lg text-xl"><p>First, confirm your email address. We sent a link to {user.email}.</p><p className="mt-6"><Link to="/account" className={buttonClass("ink")}>Send the link again</Link></p></div>
        ) : (
          <Form method="post" id="checkout" className="mt-10 max-w-2xl space-y-7">
            <FormNote result={result} />
            <input type="hidden" name="key" value={key} />
            <input type="hidden" name="items" value={JSON.stringify(cart.map(({ productId, optionId, qty }) => ({ productId, optionId, qty })))} />
            <input type="hidden" name="expected" value={sum.total} />
            <Field label="Who will receive it?" name="name" autoComplete="name" required maxLength={80} defaultValue={address?.name ?? user.name} result={result} />
            <Field label="Mobile number" name="phone" type="tel" autoComplete="tel" required placeholder="0300 1234567" defaultValue={address?.phone} result={result} hint="The courier calls this number." />
            <Field label="City" name="city" list="cities" autoComplete="address-level2" required maxLength={60} defaultValue={address?.city} result={result} />
            <datalist id="cities">{cities.map((c) => <option key={c} value={c} />)}</datalist>
            <Field label="Address" name="street" area autoComplete="street-address" required minLength={8} maxLength={300} placeholder="House, street and area" defaultValue={address?.street} result={result} />
            <Field label="Note for the seller, if you have one" name="note" maxLength={300} result={result} />
            <fieldset>
              <legend className="font-semibold">How will you pay?</legend>
              <label className="mt-3 flex cursor-pointer items-start gap-3 text-xl"><input type="radio" name="payment" value="cash" defaultChecked={result?.values?.payment !== "online"} className="mt-1.5 size-5 accent-marigold" /><span>Cash to the seller, when it arrives</span></label>
              {testPayments && <label className="mt-3 flex cursor-pointer items-start gap-3 text-xl"><input type="radio" name="payment" value="online" defaultChecked={result?.values?.payment === "online"} className="mt-1.5 size-5 accent-marigold" /><span>Online now<span className="block text-base">Test mode. No real money moves.</span></span></label>}
            </fieldset>
          </Form>
        )}
      </div>

      <aside aria-label="Your order" className="px-6 pb-16 pt-10 md:px-10 lg:pt-28">
        {news.length > 0 && <ul role="status" className="mb-6 rounded-2xl bg-quiet px-5 py-3">{news.map((n) => <li key={n}>{n}</li>)}</ul>}
        <div className="space-y-9">
          {parcels.map(({ seller, lines }) => (
            <section key={seller.id} aria-label={`Parcel from ${seller.name}`}>
              <h2 className="flex justify-between gap-4 border-b-2 border-text pb-2"><span><span className="font-semibold">{seller.name}</span> <span className="text-muted">from {seller.city}</span></span><span className="text-muted">delivery <Price paisa={seller.delivery} /></span></h2>
              <ul>
                {lines.map((l) => (
                  <li key={l.optionId} className="flex items-center gap-4 py-3">
                    <span className="block size-16 shrink-0">{l.photo && <Thing photo={l.photo} small className="size-full object-contain" />}</span>
                    <span className="flex-1"><span className="font-semibold">{l.name}</span><span className="block text-muted">{[l.option, `${l.qty} ${l.qty === 1 ? "piece" : "pieces"}`].filter(Boolean).join(", ")}</span></span>
                    <Price paisa={l.price * l.qty} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <dl className="mt-8 border-t-2 border-text pt-4">
          <div className="flex justify-between py-1"><dt>Goods</dt><dd><Price paisa={sum.goods} /></dd></div>
          <div className="flex justify-between py-1"><dt>Delivery</dt><dd><Price paisa={sum.delivery} /></dd></div>
          <div className="flex items-baseline justify-between pt-3 text-3xl font-semibold"><dt>Total</dt><dd><Price paisa={sum.total} /></dd></div>
        </dl>
        {user.verified && <button type="submit" form="checkout" disabled={!ready || !key} className={buttonClass("solid", "mt-6 min-h-14 w-full text-lg")}>Place order</button>}
        <p className="mt-4 text-muted">You can cancel until the seller has packed it, and ask for a return within 7 days of delivery.</p>
      </aside>
    </div>
  );
}
