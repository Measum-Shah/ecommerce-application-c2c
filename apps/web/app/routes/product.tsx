import { useId, useState } from "react";
import { data, Form, Link, useActionData, useLocation } from "react-router";
import { Field, FormNote, Submit } from "~/components/form";
import { ModelView } from "~/components/model-view";
import { useOpenParcels } from "~/components/parcels";
import { Shelf } from "~/components/shelf";
import { Thing } from "~/components/thing";
import { Button, Price } from "~/components/ui";
import { brand } from "~/lib/brand";
import { api, text, whoIs } from "~/lib/api.server";
import { toItem } from "~/lib/cart";
import { backdrops, type Photo, type Product as ProductType } from "~/lib/catalog";
import { cities, deliveryDays } from "~/lib/delivery";
import { addToCart, useCart } from "~/lib/store";
import type { Route } from "./+types/product";

type Talk = { reviews: { id: string; by: string; rating: number; text: string; at: string }[]; questions: { id: string; text: string; answer: string }[]; themes?: { word: string; good: number; bad: number }[] };

export async function loader({ request, params }: Route.LoaderArgs) {
  const slug = encodeURIComponent(params.slug);
  const [found, talk, who] = await Promise.all([api<{ product: ProductType; similar: ProductType[]; together: ProductType[] }>(request, `/catalog/products/${slug}`), api<Talk>(request, `/catalog/products/${slug}/talk`), whoIs(request)]);
  if (!found.ok) throw data(null, { status: found.status === 404 ? 404 : 503 });
  return { ...found.data, talk: talk.ok ? talk.data : { reviews: [], questions: [] }, loggedIn: Boolean(who.user) };
}

export async function action({ request, params }: Route.ActionArgs) {
  const form = await request.formData();
  const task = text(form, "do") === "report" ? "report" : "question";
  const body = task === "report" ? { reason: text(form, "reason") } : { text: text(form, "text") };
  const reply = await api(request, `/catalog/products/${encodeURIComponent(params.slug)}/${task === "report" ? "report" : "questions"}`, { body });
  if (reply.ok) return data({ task, error: undefined, values: {} as Record<string, string>, message: task === "report" ? "Thank you. We'll look at this listing." : "Sent. The answer will appear here, for everyone." });
  return data({ task, error: reply.error, values: { reason: text(form, "reason"), text: text(form, "text") } as Record<string, string>, message: undefined }, { status: reply.status });
}

export const meta: Route.MetaFunction = ({ loaderData }) =>
  loaderData
    ? [{ title: `${loaderData.product.name} from ${loaderData.product.seller.name} | ${brand.name}` }, { name: "description", content: loaderData.product.summary }]
    : [{ title: `Not found | ${brand.name}` }];

export default function ProductPage({ loaderData }: Route.ComponentProps) {
  // The key resets the chosen option when moving from one product to another.
  return <Product key={loaderData.product.slug} {...loaderData} />;
}

function Product({ product, similar, together, talk, loggedIn }: Route.ComponentProps["loaderData"]) {
  const { seller } = product;
  const [option, setOption] = useState<string | null>(product.optionName ? null : product.options[0]!.id);
  const [view, setView] = useState(0);
  const [reminded, setReminded] = useState(false);
  const [city, setCity] = useState("Lahore");
  const openParcels = useOpenParcels();
  const cart = useCart();
  const ids = useId();

  const stock = product.options.find((o) => o.id === option)?.stock ?? 0;
  const inCart = cart.find((i) => i.optionId === option)?.qty ?? 0;
  const soldOut = product.options.every((o) => o.stock === 0);
  const allTaken = option !== null && inCart >= stock;
  const words = product.name.split(" ");
  // Anybody at full stretch is about 0.95em per letter, so the longest word decides the size.
  const letters = Math.max(...words.map((w) => w.length));
  const short = words.length <= 3 && letters <= 14;
  const photo = product.photos[view] ?? product.photos[0];

  const add = () => {
    if (!option) {
      setReminded(true);
      document.getElementById(`${ids}options`)?.scrollIntoView({ block: "center" });
      return;
    }
    addToCart(toItem(product, option));
    openParcels();
  };

  return (
    <>
      <div className="text-ink lg:grid lg:grid-cols-[1fr_27rem]" style={{ background: backdrops[product.department] }}>
        <div className="relative flex h-[82svh] items-center justify-center overflow-hidden lg:sticky lg:top-0 lg:h-svh">
          <h1 className={`wide absolute inset-x-0 top-[5.5rem] px-[clamp(1rem,3.2vw,3.5rem)] lg:top-24 ${short ? "text-[length:var(--m)] lg:text-[length:var(--d)]" : "text-[clamp(1.9rem,4.4vw,4.6rem)]"}`}
            style={!short ? undefined : { ["--m" as string]: `min(${98 / letters}vw, 20vw)`, ["--d" as string]: `min(calc((100vw - 34rem) / ${letters * 0.95}), 17vw, ${70 / words.length}svh)` }}>
            {short ? words.map((w, i) => <span key={i} className="block">{w}{" "}</span>) : product.name}
          </h1>
          {product.model && view === 0 ? <ModelView product={product} model={product.model} /> : photo && (
            <div className="mt-24 grid h-[62%] w-[88%] place-items-center" style={{ viewTransitionName: "thing" }}><Thing photo={photo} alt={product.name} eager sizes="60vw" className={`max-h-full w-auto max-w-full object-contain ${photo.cut ? "lift" : ""}`} /></div>
          )}
          {product.photos.length > 1 && <Pictures photos={product.photos} name={product.name} view={view} setView={setView} />}
        </div>

        <div className="bg-page px-6 pb-10 pt-8 text-text md:px-10 lg:flex lg:min-h-svh lg:flex-col lg:justify-center lg:px-9 lg:pt-24">
          <Price paisa={product.price} was={product.was} className="text-3xl font-semibold" />
          <p className="mt-1 text-muted">Sold by <Link to={`/find?shop=${seller.id}`} className="font-semibold text-text underline underline-offset-4">{seller.name}</Link>, {seller.city}{product.rating !== null && <>. <a href="#reviews" className="underline underline-offset-4">{product.rating} out of 5 from {product.ratings} {product.ratings === 1 ? "buyer" : "buyers"}</a></>}</p>
          <p className="mt-6 text-xl leading-snug">{product.summary}</p>
          {product.wear && <p className="mt-5"><strong className="font-semibold">Used.</strong> {product.wear}</p>}

          {product.optionName && (
            <fieldset id={`${ids}options`} className="mt-7" aria-describedby={`${ids}hint`}>
              <legend className="font-semibold">{product.optionName}</legend>
              <div className="-ml-3 mt-1 flex flex-wrap">
                {product.options.map((o) => (
                  <label key={o.id} className="tight relative cursor-pointer rounded-full px-3 pb-2 pt-1 text-5xl transition-[font-stretch] duration-300 hover:[font-stretch:80%] has-checked:[font-stretch:120%] has-checked:font-extrabold has-disabled:cursor-not-allowed has-disabled:text-muted has-disabled:line-through has-disabled:opacity-60 has-disabled:[font-stretch:62%] has-focus-visible:outline-3 has-focus-visible:outline-[#2b50ff]">
                    <input type="radio" name="option" disabled={o.stock === 0} checked={o.id === option} className="sr-only" onChange={() => { setOption(o.id); setReminded(false); }} />
                    {o.label}{o.stock === 0 && <span className="sr-only"> sold out</span>}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <p id={`${ids}hint`} role="status" className={`mt-4 min-h-6 ${reminded ? "font-semibold text-link" : "text-muted"}`}>
            {reminded ? `Choose a ${product.optionName?.toLowerCase()} first.` : soldOut ? "Sold out for now." : !option ? "Crossed-out options are sold out." : stock === 1 ? "Only one left." : stock <= 3 ? `Only ${stock} left` : "In stock"}
          </p>
          <div className="sticky bottom-3 z-20 mt-3 lg:static">
            <Button onClick={add} disabled={allTaken || soldOut} className="min-h-14 w-full text-lg">{soldOut ? "Sold out" : allTaken ? "It's in your cart" : "Add to cart"}</Button>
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

      <div className="wrap grid gap-x-[7vw] gap-y-20 py-24 lg:grid-cols-[1.35fr_1fr]">
        <Reviews talk={talk} product={product} />
        <Questions talk={talk} product={product} loggedIn={loggedIn} />
      </div>

      {together.length > 0 && (
        <section aria-labelledby="together" className="wrap pb-24">
          <h2 id="together" className="wide text-[clamp(2.2rem,5vw,5.5rem)]">Bought together</h2>
          <Shelf products={together} className="mt-10" />
        </section>
      )}
      {similar.length > 0 && (
        <section aria-labelledby="similar" className="overflow-hidden bg-quiet pb-24 pt-20">
          <div className="wrap">
            <h2 id="similar" className="wide text-[clamp(2.2rem,5vw,5.5rem)]">More like this</h2>
            <Shelf products={similar} className="mt-10" />
          </div>
        </section>
      )}
    </>
  );
}

function Pictures({ photos, name, view, setView }: { photos: Photo[]; name: string; view: number; setView: (n: number) => void }) {
  return (
    <ul aria-label="Pictures" className="absolute inset-x-0 bottom-4 flex justify-center gap-2">
      {photos.map((p, i) => (
        <li key={p.small}>
          <button type="button" aria-label={`Picture ${i + 1} of ${name}`} aria-pressed={i === view} onClick={() => setView(i)} className={`grid size-16 place-items-center rounded-xl border-[3px] p-1 ${i === view ? "border-ink" : "border-transparent hover:border-ink/40"}`}>
            <Thing photo={p} small className="max-h-full w-auto object-contain" />
          </button>
        </li>
      ))}
    </ul>
  );
}

function Reviews({ talk, product }: { talk: Talk; product: ProductType }) {
  const [first, ...rest] = talk.reviews;
  return (
    <section id="reviews" aria-labelledby="reviews-title" className="scroll-mt-8">
      <h2 id="reviews-title" className="tight text-[clamp(2.4rem,5vw,4.6rem)]">What buyers say</h2>
      {!first ? <p className="mt-5 text-lg text-muted">No reviews yet. Only people who have received it can write one.</p> : (
        <>
          <p className="mt-3 text-lg text-muted">{product.rating} out of 5 from {product.ratings} {product.ratings === 1 ? "buyer" : "buyers"}. Everyone here received the product.</p>
          {talk.themes && talk.themes.length > 0 && (
            <dl className="mt-6 max-w-md">
              {talk.themes.map((t) => (
                <div key={t.word} className="flex items-center gap-4 border-t border-line py-2">
                  <dt className="w-32 font-semibold capitalize">{t.word}</dt>
                  <dd className="text-muted">{[t.good && `${t.good} happy`, t.bad && `${t.bad} not`].filter(Boolean).join(", ")}</dd>
                </div>
              ))}
            </dl>
          )}
          <blockquote className="mt-10">
            <p className="text-[clamp(1.6rem,3vw,3rem)] font-medium leading-[1.14] tracking-[-0.025em]">{first.text || "No words, just a rating."}</p>
            <footer className="mt-3 text-muted">{first.by}, {first.rating} out of 5</footer>
          </blockquote>
          <ul className="mt-10">
            {rest.map((r) => <li key={r.id} className="border-t border-line py-5"><p className="text-lg">{r.text || "No words, just a rating."}</p><p className="mt-1 text-muted">{r.by}, {r.rating} out of 5</p></li>)}
          </ul>
        </>
      )}
    </section>
  );
}

function Questions({ talk, product, loggedIn }: { talk: Talk; product: ProductType; loggedIn: boolean }) {
  const result = useActionData<typeof action>();
  const { pathname } = useLocation();
  const of = (task: string) => (result?.task === task ? result : undefined);
  return (
    <section aria-labelledby="questions">
      <h2 id="questions" className="tight text-[clamp(2.4rem,5vw,4.6rem)]">Questions</h2>
      {talk.questions.length > 0 && (
        <dl className="mt-5">{talk.questions.map((q) => <div key={q.id} className="border-t border-line py-4"><dt className="text-lg font-semibold">{q.text}</dt><dd className="mt-1">{q.answer}</dd></div>)}</dl>
      )}
      {of("question")?.message ? <p role="status" className="mt-6 text-lg font-semibold text-good">{of("question")!.message}</p> : loggedIn ? (
        <Form method="post" preventScrollReset className="mt-6 space-y-5">
          <FormNote result={of("question")} />
          <Field label={`Ask ${product.seller.name}`} name="text" area required maxLength={300} result={of("question")} hint="Answers are public, so leave out phone numbers and addresses." />
          <Submit tone="line" value="question">Send question</Submit>
        </Form>
      ) : <p className="mt-5 text-lg"><Link to={`/login?next=${encodeURIComponent(pathname)}`} className="font-semibold underline underline-offset-4">Log in</Link> to ask the seller something.</p>}
      {loggedIn && (
        <details className="mt-14 text-muted">
          <summary className="inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4">Something is wrong with this listing</summary>
          {of("report")?.message ? <p role="status" className="mt-3 font-semibold text-good">{of("report")!.message}</p> : (
            <Form method="post" preventScrollReset className="mt-3 space-y-4 text-text">
              <FormNote result={of("report")} />
              <Field label="What is wrong?" name="reason" required minLength={5} maxLength={300} result={of("report")} />
              <Submit tone="line" value="report">Report it</Submit>
            </Form>
          )}
        </details>
      )}
    </section>
  );
}
