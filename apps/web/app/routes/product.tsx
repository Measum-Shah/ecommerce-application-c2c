import { Star } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { data } from "react-router";
import { Pattern } from "~/components/pattern";
import { ItemArt } from "~/components/item-art";
import { useOpenParcels } from "~/components/parcels";
import { Stall } from "~/components/product-link";
import { Button, Price } from "~/components/ui";
import { brand } from "~/lib/brand";
import { getProduct, getSeller, similarTo } from "~/lib/catalog";
import { cities, deliveryDays } from "~/lib/delivery";
import { finishes } from "~/lib/finishes";
import { sampleFit, sampleReviews } from "~/lib/reviews";
import { addToCart, rememberViewed, useCart } from "~/lib/store";
import type { Route } from "./+types/product";

export function loader({ params }: Route.LoaderArgs) {
  const product = getProduct(params.slug);
  if (!product) throw data(null, { status: 404 });
  return { product, seller: getSeller(product.sellerId), similar: similarTo(product) };
}

export const meta: Route.MetaFunction = ({ loaderData }) =>
  loaderData
    ? [{ title: `${loaderData.product.name} by ${loaderData.seller.name} | ${brand.name}` }, { name: "description", content: loaderData.product.summary }]
    : [{ title: `Not found | ${brand.name}` }];

export default function ProductPage({ loaderData }: Route.ComponentProps) {
  // The key resets colour and size when moving from one product to another.
  return <Product key={loaderData.product.slug} {...loaderData} />;
}

function Product({ product, seller, similar }: Route.ComponentProps["loaderData"]) {
  const [colour, setColour] = useState(product.colours[0]!);
  const onlyOption = product.optionName ? null : product.options[0]!.label;
  const [option, setOption] = useState<string | null>(onlyOption);
  const [needsOption, setNeedsOption] = useState(false);
  const [city, setCity] = useState("Lahore");
  const openParcels = useOpenParcels();
  const cart = useCart();
  const ids = useId();

  useEffect(() => rememberViewed(product.slug), [product.slug]);

  const stock = product.options.find((s) => s.label === option)?.stock ?? 0;
  const inCart = cart.filter((i) => i.slug === product.slug && i.option === option).reduce((n, i) => n + i.qty, 0);
  const allTaken = option !== null && inCart >= stock;

  const add = () => {
    if (!option) {
      setNeedsOption(true);
      document.getElementById(`${ids}sizes`)?.scrollIntoView({ block: "center" });
      return;
    }
    addToCart({ slug: product.slug, colour, option: option, qty: 1 });
    openParcels();
  };
  const wall = product.department === "Home" || product.department === "Books" || product.department === "Beauty" ? "wall-sun" : "wall-sea";

  return (
    <>
      <div className="wrap grid gap-x-14 gap-y-8 pt-8 lg:grid-cols-[1.35fr_1fr]">
        <div className="grid grid-cols-5 content-start gap-3">
          <div className={`${wall} col-span-5 flex h-[min(62vh,30rem)] justify-center px-6 pt-8 md:h-[min(80vh,48rem)]`}>
            <div className="arch shop-light flex h-full w-full max-w-[38rem] items-end justify-center px-6 pb-5 pt-[16%]">
            <div className="flex h-full min-h-0 w-full items-end justify-center" style={{ viewTransitionName: "product-art" }}>
            <ItemArt shape={product.shape} finish={colour} label={`${product.name} in ${finishes[colour].name}, front`} className="max-h-full w-auto max-w-full" />
            </div>
            </div>
          </div>
          <div className="col-span-3 h-72 overflow-hidden bg-lamp md:h-[26rem]">
            <ItemArt shape={product.shape} finish={colour} view="detail" label="Close-up" className="size-full" />
          </div>
          <div className="col-span-2 grid h-60 place-items-center p-4 md:h-80 bg-lamp">
            <ItemArt shape={product.shape} finish={colour} view="back" label="Back" className="size-full" />
          </div>
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <h1 className="title text-3xl md:text-[2.6rem]">{product.name}</h1>
          <p className="mt-3 text-muted">Sold by {seller.name} in {seller.city}</p>
          <Price paisa={product.price} was={product.was} className="mt-5 block text-2xl font-semibold" />
          <p className="mt-5 max-w-[60ch]">{product.summary}</p>
          {product.wear && <p className="mt-4 border-l-4 border-offer pl-4"><strong className="font-semibold">Used.</strong> {product.wear}</p>}

          {product.colours.length > 1 && (
            <fieldset className="mt-7">
              <legend className="font-semibold">Colour: <span className="font-normal">{finishes[colour].name}</span></legend>
              <div className="mt-3 flex gap-3">
                {product.colours.map((c) => (
                  <label key={c} className="relative block h-16 w-24 cursor-pointer overflow-hidden border-2 border-transparent has-checked:border-text has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-offer">
                    <input type="radio" name="colour" checked={c === colour} onChange={() => setColour(c)} className="sr-only" />
                    <span className="sr-only">{finishes[c].name}</span>
                    <Pattern finish={c} scale={0.7} />
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          {!onlyOption && (
            <fieldset id={`${ids}sizes`} className="mt-7" aria-describedby={`${ids}hint`}>
              <legend className="font-semibold">{product.optionName}</legend>
              <div className="mt-3 flex flex-wrap gap-2">
                {product.options.map((s) => (
                  <label key={s.label} className="relative grid h-12 min-w-14 cursor-pointer place-items-center rounded-[3px] border border-muted px-3 font-semibold has-checked:border-text has-checked:bg-text has-checked:text-page has-disabled:cursor-not-allowed has-disabled:border-line has-disabled:text-muted has-disabled:line-through has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-offer">
                    <input
                      type="radio" name="option" disabled={s.stock === 0} checked={s.label === option} className="sr-only"
                      onChange={() => { setOption(s.label); setNeedsOption(false); }}
                    />
                    {s.label}
                    {s.stock === 0 && <span className="sr-only"> sold out</span>}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <p id={`${ids}hint`} role="status" className={`mt-3 min-h-7 ${needsOption ? "font-semibold text-link" : "text-muted"}`}>
            {needsOption ? `Choose ${product.optionName?.toLowerCase()} first.` : option ? (stock <= 3 ? `Only ${stock} left` : "In stock") : product.options.some((o) => o.stock === 0) ? "Crossed-out choices are sold out." : ""}
          </p>

          <div className="sticky bottom-0 z-20 -mx-4 mt-4 bg-page px-4 py-3 lg:static lg:m-0 lg:mt-4 lg:p-0">
            <Button onClick={add} disabled={allTaken} className="w-full text-lg">
              {allTaken ? "All of these are in your cart" : "Add to cart"}
            </Button>
          </div>

          <div className="mt-7 border-t border-line pt-5">
            <label htmlFor={`${ids}city`} className="font-semibold">Deliver to</label>{" "}
            <select id={`${ids}city`} value={city} onChange={(e) => setCity(e.target.value)} className="ml-2 h-11 rounded-[3px] border border-line bg-surface px-3">
              {cities.map((c) => <option key={c}>{c}</option>)}
            </select>
            <p className="mt-3">Arrives in {deliveryDays(seller, city)}. Delivery costs <Price paisa={seller.delivery} className="text-[0.95rem]" />, and you can pay cash on delivery.</p>
          </div>

          <dl className="mt-6 divide-y divide-line border-y border-line">
            {product.facts.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[6rem_1fr] gap-4 py-3"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </div>
      </div>

      <section aria-labelledby="reviews" className="wrap mt-24 grid gap-12 lg:grid-cols-[1fr_1.35fr]">
        <div>
          <h2 id="reviews" className="title text-3xl">What buyers say</h2>
          <p className="mt-3 text-muted">These are sample reviews. Real ones appear only after a delivered order.</p>
          {product.shape === "kurta" || product.shape === "khussa" ? (
            <dl className="mt-7 max-w-sm space-y-3">
              {sampleFit.map((f) => (
                <div key={f.label}>
                  <div className="flex items-baseline justify-between"><dt>{f.label}</dt><dd className="figures text-sm">{f.share}%</dd></div>
                  <div aria-hidden="true" className="mt-1 h-2 bg-sunken"><div className="h-full bg-text" style={{ width: `${f.share}%` }} /></div>
                </div>
              ))}
            </dl>
          ) : null}
        </div>
        <ul className="divide-y divide-line border-y border-line">
          {sampleReviews.map((r) => (
            <li key={r.by} className="py-6">
              <span className="flex gap-0.5" role="img" aria-label={`${r.rating} out of 5`}>
                {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={`size-4 ${n <= r.rating ? "fill-offer text-[#b57700]" : "text-line"}`} />)}
              </span>
              <p className="mt-2 max-w-[60ch] text-lg">{r.text}</p>
              <p className="mt-1 text-[0.95rem] text-muted">{r.by}</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="similar" className="wrap mt-24">
        <h2 id="similar" className="title mb-9 text-3xl">Close to this one</h2>
        <Stall products={similar} label="Similar products" />
      </section>
    </>
  );
}
