import { data, Form, Link, useActionData } from "react-router";
import { useState } from "react";
import { Field, FormNote, Submit } from "~/components/form";
import { SellerHeader } from "~/components/seller-header";
import { Price } from "~/components/ui";
import { api, must, needSeller, text } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import { atTime } from "~/lib/orders";
import { toPaisa, type OwnProduct } from "~/lib/seller";
import type { Route } from "./+types/stock";

export const meta: Route.MetaFunction = ({ loaderData }) => [{ title: `Stock of ${loaderData?.product.title ?? ""} | ${brand.name} for sellers` }];

type Move = { id: string; option: string; kind: string; available: number; reserved: number; damaged: number; unitCost: number | null; order: string | null; note: string | null; at: string };

export async function loader({ request, params }: Route.LoaderArgs) {
  const shop = await needSeller(request);
  const at = `/shop/products/${encodeURIComponent(params.id)}`;
  const [product, moves] = await Promise.all([api<{ product: OwnProduct }>(request, at), api<{ moves: Move[] }>(request, `${at}/stock`)]);
  return { shop, ...must(product), ...must(moves) };
}

export async function action({ request, params }: Route.ActionArgs) {
  const form = await request.formData();
  const values = { variant: text(form, "variant"), kind: text(form, "kind"), units: text(form, "units"), unitCost: text(form, "unitCost"), note: text(form, "note") };
  const reply = await api(request, `/shop/products/${encodeURIComponent(params.id)}/stock`, { body: { variantId: values.variant, kind: values.kind, units: Number(values.units), unitCost: values.kind === "bought" && values.unitCost ? toPaisa(values.unitCost) : undefined, note: values.note || undefined } });
  return reply.ok ? data({ at: Date.now(), error: undefined, values: {} as Record<string, string> }) : data({ at: 0, error: reply.error, values: values as Record<string, string> }, { status: reply.status });
}

const words: Record<string, string> = { bought: "Bought", corrected: "Corrected", damaged: "Damaged", reserved: "Ordered", released: "Order cancelled", shipped: "Sent", returned: "Came back", "returned damaged": "Came back damaged" };
const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

export default function Stock({ loaderData: { shop, product: p, moves } }: Route.ComponentProps) {
  const result = useActionData<typeof action>();
  const [kind, setKind] = useState("bought");
  const pick = "mt-1 block w-full border-b-[3px] border-current bg-transparent pb-2 pt-1 text-2xl";
  return (
    <>
      <SellerHeader shop={shop} here="products" title="Stock"><p className="text-2xl"><Link to={`/seller/products/${p.id}`} className="font-semibold underline underline-offset-4">{p.title}</Link></p></SellerHeader>
      <main className="wrap grid gap-x-[7vw] gap-y-16 pb-24 pt-10 lg:grid-cols-[1fr_1.2fr]">
        <div>
          <table className="w-full text-lg">
            <thead><tr>{[p.optionName || "Option", "Ready", "In orders", "Damaged", "Cost"].map((h, i) => <th key={h} scope="col" className={`border-b-2 border-text py-2 font-semibold ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
            <tbody>{p.variants.map((v) => <tr key={v.id}><th scope="row" className="tight border-b border-line py-2.5 text-left text-3xl">{v.label}</th>{[v.available, v.reserved, v.damaged].map((n, i) => <td key={i} className={`figures border-b border-line text-right ${i === 0 ? "font-semibold" : ""}`}>{n}</td>)}<td className="border-b border-line text-right"><Price paisa={v.cost} /></td></tr>)}</tbody>
          </table>
          <Form method="post" preventScrollReset key={result?.at} className="mt-12 space-y-6">
            <h2 className="tight text-4xl">Change the count</h2>
            <FormNote result={result} />
            {p.variants.length > 1 ? <label className="block font-semibold">{p.optionName}<select name="variant" defaultValue={result?.values?.variant} className={`${pick} font-normal`}>{p.variants.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select></label> : <input type="hidden" name="variant" value={p.variants[0]!.id} />}
            <label className="block font-semibold">What happened?<select name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={`${pick} font-normal`}><option value="bought">I bought more</option><option value="damaged">Some are damaged</option><option value="corrected">The count was wrong</option></select></label>
            <Field label={kind === "corrected" ? "Difference, such as 2 or -2" : "How many?"} name="units" type="number" required result={result} />
            {kind === "bought" && <Field label="Paid for each, in Rs" name="unitCost" inputMode="decimal" result={result} hint="Used to work out your profit." />}
            <Field label={kind === "corrected" ? "Why?" : "Note, if you like"} name="note" maxLength={200} required={kind === "corrected"} result={result} />
            <Submit tone="solid">Save</Submit>
          </Form>
        </div>
        <section aria-labelledby="past">
          <h2 id="past" className="tight text-4xl">Every change</h2>
          <ol className="mt-4 max-h-[52rem] overflow-y-auto" tabIndex={0}>
            {moves.map((m) => (
              <li key={m.id} className="flex items-baseline gap-4 border-t border-line py-3">
                <span className="figures w-14 text-right text-xl font-semibold">{m.available ? signed(m.available) : m.kind === "shipped" ? signed(m.reserved) : signed(m.damaged)}</span>
                <span className="flex-1">{words[m.kind] ?? m.kind}{p.variants.length > 1 && `, ${m.option}`}{m.order && `, order ${m.order}`}{m.unitCost ? <>, <Price paisa={m.unitCost} /> each</> : null}{m.note && <span className="block text-muted">{m.note}</span>}</span>
                <span className="text-right text-[0.95rem] text-muted">{atTime(m.at)}</span>
              </li>
            ))}
            {moves.length === 0 && <li className="py-3 text-lg text-muted">Changes to your stock are listed here and can't be edited.</li>}
          </ol>
        </section>
      </main>
    </>
  );
}
