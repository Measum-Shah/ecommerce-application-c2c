import { useEffect, useId, useState } from "react";
import { data, Link } from "react-router";
import { ModelView } from "~/components/model-view";
import { useOpenParcels } from "~/components/parcels";
import { Thing } from "~/components/thing";
import { Button, Price } from "~/components/ui";
import { brand } from "~/lib/brand";
import { backdrops, getProduct, getSeller, similarTo } from "~/lib/catalog";
import { cities, deliveryDays } from "~/lib/delivery";
import { sampleReviews } from "~/lib/reviews";
import { addToCart, rememberViewed, useCart } from "~/lib/store";
import type { Route } from "./+types/product";

export function loader({ params }: Route.LoaderArgs) {
  const product = getProduct(params.slug);
  if (!product) throw data(null, { status: 404 });
  return { product, seller: getSeller(product.sellerId), similar: similarTo(product) };
}

export const meta: Route.MetaFunction = ({ loaderData }) =>
  loaderData
    ? [{ title: `${loaderData.product.name} from ${loaderData.seller.name} | ${brand.name}` }, { name: "description", content: loaderData.product.summary }]
    : [{ title: `Not found | ${brand.name}` }];

export default function ProductPage({ loaderData }: Route.ComponentProps) {
  // The key resets the chosen option when moving from one product to another.
  return <Product key={loaderData.product.slug} {...loaderData} />;
}

function Product({ product, seller, similar }: Route.ComponentProps["loaderData"]) {
  const [option, setOption] = useState<string | null>(product.optionName ? null : product.options[0]!.label);
  const [reminded, setReminded] = useState(false);
  const [city, setCity] = useState("Lahore");
  const openParcels = useOpenParcels();
  const cart = useCart();
  const ids = useId();

  useEffect(() => rememberViewed(product.slug), [product.slug]);

  const stock = product.options.find((o) => o.label === option)?.stock ?? 0;
  const inCart = cart.find((i) => i.slug === product.slug && i.option === option)?.qty ?? 0;
  const allTaken = option !== null && inCart >= stock;
  const words = product.name.split(" ");
  // Anybody at full stretch is about 0.95em per letter, so the longest word decides the size.
  const letters = Math.max(...words.map((w) => w.length));

  const add = () => {
    if (!option) {
      setReminded(true);
      document.getElementById(`${ids}options`)?.scrollIntoView({ block: "center" });
      return;
    }
    addToCart({ slug: product.slug, option, qty: 1 });
    openParcels();
  };

  return (
    <>
      <div className="text-ink lg:grid lg:grid-cols-[1fr_27rem]" style={{ background: backdrops[product.department] }}>
        <div className="relative flex h-[82svh] items-center justify-center overflow-hidden lg:sticky lg:top-0 lg:h-svh">
          <h1 className="wide absolute inset-x-0 top-[5.5rem] px-[clamp(1rem,3.2vw,3.5rem)] text-[length:var(--m)] lg:top-24 lg:text-[length:var(--d)]"
            style={{ ["--m" as string]: `min(${98 / letters}vw, 20vw)`, ["--d" as string]: `min(calc((100vw - 34rem) / ${letters * 0.95}), 17vw, ${70 / words.length}svh)` }}>
            {words.map((w) => <span key={w} className="block">{w}{" "}</span>)}
          </h1>
          <ModelView product={product} />
        </div>

        <div className="bg-page px-6 pb-10 pt-8 text-text md:px-10 lg:flex lg:min-h-svh lg:flex-col lg:justify-center lg:px-9 lg:pt-24">
          <Price paisa={product.price} was={product.was} className="text-3xl font-semibold" />
          <p className="mt-1 text-muted">Sold by {seller.name}, {seller.city}</p>
          <p className="mt-6 text-xl leading-snug">{product.summary}</p>
          {product.wear && <p className="mt-5"><strong className="font-semibold">Used.</strong> {product.wear}</p>}

          {product.optionName && (
            <fieldset id={`${ids}options`} className="mt-7" aria-describedby={`${ids}hint`}>
              <legend className="font-semibold">{product.optionName}</legend>
              <div className="-ml-3 mt-1 flex flex-wrap">
                {product.options.map((o) => (
                  <label key={o.label} className="tight relative cursor-pointer rounded-full px-3 pb-2 pt-1 text-5xl transition-[font-stretch] duration-300 hover:[font-stretch:80%] has-checked:[font-stretch:120%] has-checked:font-extrabold has-disabled:cursor-not-allowed has-disabled:text-muted has-disabled:line-through has-disabled:opacity-60 has-disabled:[font-stretch:62%] has-focus-visible:outline-3 has-focus-visible:outline-[#2b50ff]">
                    <input type="radio" name="option" disabled={o.stock === 0} checked={o.label === option} className="sr-only" onChange={() => { setOption(o.label); setReminded(false); }} />
                    {o.label}{o.stock === 0 && <span className="sr-only"> sold out</span>}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <p id={`${ids}hint`} role="status" className={`mt-4 min-h-6 ${reminded ? "font-semibold text-link" : "text-muted"}`}>
            {reminded ? `Choose a ${product.optionName?.toLowerCase()} first.` : !option ? "Crossed-out sizes are sold out." : stock === 1 ? "Only one of these exists here." : stock <= 3 ? `Only ${stock} left` : "In stock"}
          </p>
          <div className="sticky bottom-3 z-20 mt-3 lg:static">
            <Button onClick={add} disabled={allTaken} className="min-h-14 w-full text-lg">{allTaken ? "It's in your cart" : "Add to cart"}</Button>
          </div>

          <p className="mt-7">
            <label htmlFor={`${ids}city`}>Arrives in</label>{" "}
            <select id={`${ids}city`} value={city} onChange={(e) => setCity(e.target.value)} className="h-10 cursor-pointer border-b-2 border-text bg-page font-semibold">
              {cities.map((c) => <option key={c}>{c}</option>)}
            </select>{" "}
            in {deliveryDays(seller, city)}. Delivery is <Price paisa={seller.delivery} />, and you can pay {seller.name} in cash when it comes.
          </p>
          <dl className="mt-7">
            {product.facts.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[7rem_1fr] gap-4 border-t border-line py-2.5"><dt className="text-muted">{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </div>
      </div>

      <section aria-labelledby="reviews" className="wrap py-28">
        <h2 id="reviews" className="text-muted">What buyers say. These are samples, and real reviews will only come from delivered orders.</h2>
        <ul>
          {sampleReviews.map((r, i) => (
            <li key={r.text} className={`mt-14 max-w-[min(100%,54rem)] ${["", "ml-auto md:text-right", "md:ml-[12vw]"][i]}`}>
              <p className="text-[clamp(1.7rem,3.6vw,3.6rem)] font-medium leading-[1.1] tracking-[-0.03em]">“{r.text}”</p>
              <p className="mt-3 text-muted">{r.rating} out of 5</p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="similar" className="overflow-hidden bg-quiet pb-24 pt-20">
        <h2 id="similar" className="wide wrap text-[clamp(2.2rem,6.4vw,7rem)]">Goes well with it</h2>
        <ul className="wrap mt-[-1vw] flex flex-wrap items-end justify-center gap-y-12">
          {similar.map((p, i) => (
            <li key={p.slug} className="-mx-[1.5vw]" style={{ width: `max(${[27, 20, 24, 18, 21][i]}vw, 9.5rem)`, marginBottom: `${[0, 7, 1, 9, 3][i]}vw` }}>
              <Link to={`/p/${p.slug}`} viewTransition className="group block text-center">
                <Thing slug={p.slug} sizes="27vw" className="lift mx-auto max-h-[34vw] w-auto max-w-[92%] transition-transform duration-500 group-hover:-rotate-3 group-hover:scale-105" />
                <span className="mt-5 block font-semibold group-hover:underline">{p.name}</span>
                <Price paisa={p.price} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
