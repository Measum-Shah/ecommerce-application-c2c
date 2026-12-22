import { useState } from "react";
import { data, Form, Link, useActionData } from "react-router";
import { FormNote } from "~/components/form";
import { SellerHeader } from "~/components/seller-header";
import { input } from "~/components/task-row";
import { buttonClass, Price } from "~/components/ui";
import { api, must, needSeller, text } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import { productWords, type OwnProduct } from "~/lib/seller";
import type { Route } from "./+types/products";

export const meta: Route.MetaFunction = () => [{ title: `Products | ${brand.name} for sellers` }];

export async function loader({ request }: Route.LoaderArgs) {
  const shop = await needSeller(request);
  return { shop, ...must(await api<{ products: OwnProduct[] }>(request, "/shop/products")) };
}

export async function action({ request }: Route.ActionArgs) {
  const [status, id = ""] = text(await request.formData(), "do").split(":");
  const reply = await api(request, `/shop/products/${encodeURIComponent(id)}/status`, { body: { status } });
  return reply.ok ? data({ error: undefined, values: {} }) : data({ error: reply.error, values: {} }, { status: reply.status });
}

export default function Products({ loaderData: { shop, products } }: Route.ComponentProps) {
  const result = useActionData<typeof action>();
  const [word, setWord] = useState("");
  const list = products.filter((p) => p.title.toLowerCase().includes(word.trim().toLowerCase()));
  return (
    <>
      <SellerHeader shop={shop} here="products" title="Products">
        <div className="flex flex-wrap items-center gap-5"><Link to="/seller/products/new" className={buttonClass("ink")}>Add a product</Link><Link to="/seller/products/import" className="font-semibold underline underline-offset-4">Import a spreadsheet</Link></div>
      </SellerHeader>
      <main className="wrap pb-24 pt-8">
        <FormNote result={result} />
        {products.length === 0 ? <p className="mt-6 text-xl">Nothing here yet. Your first product takes about two minutes.</p> : (
          <>
            {products.length > 8 && <label className="block max-w-sm font-semibold">Find a product<input type="search" value={word} onChange={(e) => setWord(e.target.value)} className={`${input} mt-1 font-normal`} /></label>}
            <ul className="mt-6">
              {list.map((p) => {
                const count = (k: "available" | "reserved") => p.variants.reduce((n, v) => n + v[k], 0);
                const left = count("available");
                return (
                  <li key={p.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-line py-4">
                    <span className="grid size-20 shrink-0 place-items-center">{p.photos[0] ? <img src={p.photos[0].small} alt="" className="max-h-full w-auto object-contain" loading="lazy" /> : <span className="text-center text-sm text-muted">No picture</span>}</span>
                    <span className="min-w-0 flex-1 basis-64">
                      <Link to={`/seller/products/${p.id}`} className="tight block truncate pb-1 text-[clamp(1.7rem,2.8vw,2.7rem)] hover:underline">{p.title}</Link>
                      <span className={p.status === "live" ? "text-good" : "text-muted"}>{productWords[p.status]}</span><span className="text-muted">, {p.sold} sold</span>
                      {p.reason && <span className="block font-semibold text-link">{p.reason}</span>}
                    </span>
                    <span className={`w-40 ${left === 0 ? "font-semibold text-link" : ""}`}>{left === 0 ? "Sold out" : `${left} in stock`}{count("reserved") > 0 && <span className="block text-muted">{count("reserved")} in open orders</span>}</span>
                    <Price paisa={p.price} className="w-28 text-right text-lg font-semibold" />
                    <Form method="post" preventScrollReset className="flex gap-4 font-semibold">
                      <Link to={`/seller/products/${p.id}/stock`} className="flex min-h-11 items-center underline underline-offset-4">Stock</Link>
                      {p.status === "live" ? <button name="do" value={`paused:${p.id}`} className="min-h-11 underline underline-offset-4">Pause</button> : p.status !== "review" && <button name="do" value={`live:${p.id}`} className="min-h-11 underline underline-offset-4">Publish</button>}
                    </Form>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>
    </>
  );
}
