import { data, Form, Link, useNavigation, useSearchParams, useSubmit } from "react-router";
import { Shelf } from "~/components/shelf";
import { api } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import { backdrops, departments, type Department, type Product } from "~/lib/catalog";
import type { Route } from "./+types/find";

export const meta: Route.MetaFunction = ({ loaderData }) => [{ title: `${loaderData?.q || loaderData?.department || "Everything"} | ${brand.name}` }];

const SIZE = 36;
const whole = (v: string | null) => (v && /^\d{1,9}$/.test(v) ? v : "");

export async function loader({ request }: Route.LoaderArgs) {
  const asked = new URL(request.url).searchParams;
  const page = Math.max(1, Math.min(100, Number(asked.get("page")) || 1));
  const q = (asked.get("q") ?? "").trim().slice(0, 100);
  const department = departments.find((d) => d === asked.get("department")) ?? "";
  const condition = ["New", "Used"].find((c) => c === asked.get("condition")) ?? "";
  const shop = /^[0-9a-f]{24}$/.test(asked.get("shop") ?? "") ? asked.get("shop")! : "";
  const sort = ["newest", "cheapest", "dearest", "rated"].find((s) => s === asked.get("sort")) ?? "";
  const max = whole(asked.get("max"));
  const send = new URLSearchParams({ page: String(page), size: String(SIZE) });
  for (const [k, v] of Object.entries({ q, department, condition, shop, sort, max: max && `${max}00`, inStock: asked.get("stock") ? "1" : "" })) if (v) send.set(k, v);
  const found = await api<{ products: Product[]; total: number; guess?: boolean }>(request, `/catalog/products?${send}`);
  if (!found.ok) throw data(null, { status: 503 });
  return { ...found.data, q, department: department as Department | "", condition, shop, sort, max, stock: Boolean(asked.get("stock")), page };
}

const pick = "tight h-[1.2em] max-w-full cursor-pointer appearance-none border-b-4 border-current bg-transparent pr-1 [text-align-last:center]";

/** Filters read as a sentence, and the sentence is the heading. */
export default function Find({ loaderData: f }: Route.ComponentProps) {
  const submit = useSubmit();
  const busy = useNavigation().state === "loading";
  const [search] = useSearchParams();
  const pages = Math.ceil(f.total / SIZE);
  const to = (page: number) => {
    const next = new URLSearchParams(search);
    next.set("page", String(page));
    return `?${next}`;
  };
  const sellerName = f.shop ? f.products[0]?.seller.name : undefined;
  return (
    <>
      <header className="pb-12 pt-28 text-ink transition-colors duration-500 md:pt-32" style={{ background: f.department ? backdrops[f.department] : f.products[0] ? backdrops[f.products[0].department] : backdrops.Other }}>
        <h1 className="sr-only">{f.q ? `Results for ${f.q}` : "Everything for sale"}</h1>
        <Form role="search" aria-label="Filters" className="wrap" key={search.toString()} onChange={(e) => {
          const changed = e.target as unknown as HTMLInputElement;
          if (changed.tagName === "SELECT" || changed.type === "checkbox") void submit(e.currentTarget, { preventScrollReset: true });
        }}>
          {f.shop && <input type="hidden" name="shop" value={f.shop} />}
          <div className="tight flex flex-wrap items-baseline gap-x-[0.28em] gap-y-3 text-[clamp(2rem,5.4vw,5.6rem)]">
            <span>Show me</span>
            <select name="condition" aria-label="Condition" defaultValue={f.condition} className={pick}><option value="">new or used</option><option value="New">new</option><option value="Used">used</option></select>
            <input type="search" name="q" aria-label="Search for" defaultValue={f.q} placeholder="anything" autoComplete="off" className="h-[1.2em] min-w-0 border-b-4 border-current bg-transparent outline-none placeholder:text-current placeholder:opacity-60 focus-visible:border-white focus-visible:shadow-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden" style={{ width: `${Math.max(7, Math.min(22, f.q.length + 1)) * 0.46}em` }} />
            <span>in</span>
            <select name="department" aria-label="Department" defaultValue={f.department} className={pick}><option value="">every department</option>{departments.map((d) => <option key={d}>{d}</option>)}</select>
            <label className="flex items-baseline gap-[0.2em] whitespace-nowrap">under Rs<input name="max" inputMode="numeric" pattern="[0-9]*" aria-label="Highest price in rupees" defaultValue={f.max} placeholder="any" className="h-[1.2em] w-[3.4em] border-b-4 border-current bg-transparent outline-none placeholder:text-current placeholder:opacity-60 focus-visible:border-white focus-visible:shadow-none focus-visible:outline-none" /></label>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3 text-lg">
            <label className="flex min-h-11 cursor-pointer items-center gap-2.5"><input type="checkbox" name="stock" value="1" defaultChecked={f.stock} className="size-5 accent-black" />In stock only</label>
            <label className="flex min-h-11 items-center gap-2">Sort by
              <select name="sort" defaultValue={f.sort} className="h-10 cursor-pointer border-b-2 border-current bg-transparent font-semibold"><option value="">best match</option><option value="newest">newest</option><option value="cheapest">lowest price</option><option value="dearest">highest price</option><option value="rated">best rated</option></select>
            </label>
            <button type="submit" className="min-h-11 rounded-full bg-ink px-6 font-semibold text-white">Show</button>
            <Link to="/find/photo" className="font-semibold underline underline-offset-4">Search with a photo</Link>
          </div>
        </Form>
      </header>
      <section aria-label="Results" aria-busy={busy} className={`wrap pb-28 pt-8 transition-opacity ${busy ? "opacity-50" : ""}`}>
        <p role="status" className="text-lg text-muted">
          {f.guess && f.total > 0 ? `Nothing has the words “${f.q}”. This is the closest we have: ` : ""}{f.total === 0 ? "Nothing fits." : f.total === 1 ? "One thing" : `${f.total.toLocaleString("en-US")} things`}{sellerName && ` from ${sellerName}`}
        </p>
        {f.total === 0 ? (
          <p className="mt-6 max-w-[34ch] text-2xl">Try one simple word, a higher price, or <Link to="/find" className="font-semibold underline underline-offset-4">start again with everything</Link>.</p>
        ) : <Shelf products={f.products} className="mt-8" />}
        {pages > 1 && (
          <nav aria-label="Pages" className="mt-16 flex items-center gap-6 text-lg font-semibold">
            {f.page > 1 && <Link to={to(f.page - 1)} className="underline underline-offset-4">Previous</Link>}
            <span className="font-normal text-muted">Page {f.page} of {pages}</span>
            {f.page < pages && <Link to={to(f.page + 1)} className="underline underline-offset-4">Next</Link>}
          </nav>
        )}
      </section>
    </>
  );
}
