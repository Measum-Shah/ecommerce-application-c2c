import type { ReactNode } from "react";
import { data, Form, useActionData } from "react-router";
import { Field, FormNote, Submit } from "~/components/form";
import { SellerHeader } from "~/components/seller-header";
import { Price } from "~/components/ui";
import { api, must, needSeller, text } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import { onDay } from "~/lib/orders";
import { toPaisa, type Balance, type Money } from "~/lib/seller";
import type { Route } from "./+types/accounts";

export const meta: Route.MetaFunction = () => [{ title: `Accounts | ${brand.name} for sellers` }];

type Accounts = { from: string; to: string; returnDays: number; money: Money; balance: Balance; expenses: { id: string; what: string; amount: number; at: string }[] };
const day = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" });

export async function loader({ request }: Route.LoaderArgs) {
  const shop = await needSeller(request);
  const asked = new URL(request.url).searchParams;
  const send = new URLSearchParams();
  for (const k of ["from", "to"]) if (/^\d{4}-\d{2}-\d{2}$/.test(asked.get(k) ?? "")) send.set(k, asked.get(k)!);
  let reply = await api<Accounts>(request, `/shop/desk/money?${send}`);
  const problem = !reply.ok && reply.status === 422 ? reply.error.message : null;
  if (problem) reply = await api<Accounts>(request, "/shop/desk/money");
  return { shop, problem, ...must(reply) };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const [task, id = ""] = text(form, "do").split(":");
  const values = { what: text(form, "what"), amount: text(form, "amount"), on: text(form, "on") };
  const reply = task === "remove" ? await api(request, `/shop/desk/expenses/${encodeURIComponent(id)}`, { method: "DELETE" }) : await api(request, "/shop/desk/expenses", { body: { what: values.what, amount: toPaisa(values.amount), on: values.on || undefined } });
  return reply.ok ? data({ at: Date.now(), error: undefined, values: {} as Record<string, string> }) : data({ at: 0, error: reply.error, values: values as Record<string, string> }, { status: reply.status });
}

const Line = ({ name, paisa, strong }: { name: string; paisa: number; strong?: boolean }) => (
  <div className={`flex items-baseline justify-between gap-6 border-t py-3 ${strong ? "border-t-4 border-text text-2xl font-semibold" : "border-line text-lg"}`}><dt>{name}</dt><dd><Price paisa={paisa} /></dd></div>
);

export default function AccountsPage({ loaderData: { shop, problem, from, to, returnDays, money: m, balance: b, expenses } }: Route.ComponentProps) {
  const result = useActionData<typeof action>();
  const date = "h-11 rounded-xl border-2 border-line bg-page px-3";
  return (
    <>
      <SellerHeader shop={shop} here="accounts" title="Accounts">
        <p className="max-w-[26ch] text-2xl leading-snug">
          {b.owes > 0 ? <>You owe {brand.name} <Price paisa={b.owes} className="font-semibold" />.</> : b.balance > 0 ? <>{brand.name} owes you <Price paisa={b.balance} className="font-semibold" />.{b.waiting > 0 && <span className="mt-1 block text-lg"><Price paisa={b.ready} /> can be paid out now. The rest waits {returnDays} days after delivery, in case of returns.</span>}</> : "You and we are even."}
        </p>
      </SellerHeader>
      <main className="wrap pb-24 pt-8">
        <Form className="flex flex-wrap items-end gap-4" key={from + to}>
          <label className="font-semibold">From<input type="date" name="from" defaultValue={day(from)} className={`${date} mt-1 block font-normal`} /></label>
          <label className="font-semibold">To<input type="date" name="to" defaultValue={day(to)} className={`${date} mt-1 block font-normal`} /></label>
          <button type="submit" className="min-h-11 rounded-full bg-text px-6 font-semibold text-page">Show</button>
          <a href={`/seller/accounts.csv?from=${day(from)}&to=${day(to)}`} className="flex min-h-11 items-center font-semibold underline underline-offset-4">Download as a spreadsheet</a>
        </Form>
        {problem && <p role="alert" className="mt-3 font-semibold text-link">{problem}</p>}

        <div className="mt-12 grid gap-x-[7vw] gap-y-16 lg:grid-cols-2">
          <section aria-labelledby="sum">
            <h2 id="sum" className="tight text-[clamp(2.2rem,4vw,3.6rem)]">What you made</h2>
            <dl className="mt-5">
              <Line name={`Sold, in ${m.orders} ${m.orders === 1 ? "order" : "orders"}`} paisa={m.sold} /><Line name="Refunded" paisa={-m.refunded} /><Line name={`${brand.name} commission`} paisa={-m.commission} />
              <Line name="What the goods cost you" paisa={-m.cost} /><Line name="Other expenses" paisa={-m.expenses} /><Line name="Profit" paisa={m.profit} strong />
            </dl>
            <p className="mt-3 text-muted">Buyers also paid you <Price paisa={m.delivery} /> for delivery. We take no commission on that.</p>
          </section>
          <section aria-labelledby="spent">
            <h2 id="spent" className="tight text-[clamp(2.2rem,4vw,3.6rem)]">Other expenses</h2>
            {expenses.length === 0 ? <p className="mt-4 text-lg text-muted">Boxes, rent, fuel. Add them here to see your real profit.</p> : (
              <Form method="post" preventScrollReset><ul className="mt-5">{expenses.map((e) => <li key={e.id} className="flex items-center gap-4 border-t border-line py-1.5"><span className="flex-1">{e.what} <span className="text-muted">{onDay(e.at)}</span></span><Price paisa={e.amount} /><button name="do" value={`remove:${e.id}`} aria-label={`Remove ${e.what}`} className="min-h-11 font-semibold underline underline-offset-4">Remove</button></li>)}</ul></Form>
            )}
            <Form method="post" preventScrollReset key={result?.at} className="mt-7 space-y-5">
              <FormNote result={result} />
              <div className="grid gap-5 sm:grid-cols-2"><Field label="What for?" name="what" required maxLength={80} result={result} /><Field label="Amount in Rs" name="amount" inputMode="decimal" required result={result} /></div>
              <Submit tone="line" value="add">Add expense</Submit>
            </Form>
          </section>
        </div>

        <Table title="By product" head={["Product", "Sold", "Sales", "Cost", "Profit"]} empty="Nothing was delivered in these dates." rows={(m.products ?? []).map((p) => [p.title, p.units, <Price paisa={p.sales - p.refunds} />, <Price paisa={p.cost} />, <Price paisa={p.profit} className="font-semibold" />])} />
        <Table title={`Between you and ${brand.name}`} head={["Date", "What", "Added", "Taken", "Balance"]} empty="No entries in these dates." rows={[...(m.entries ?? [])].reverse().map((e) => [onDay(e.at), `${e.what}${e.order ? ` ${e.order}` : ""}`, e.credit ? <Price paisa={e.credit} /> : "", e.debit ? <Price paisa={e.debit} /> : "", <Price paisa={e.balance} className="font-semibold" />])} />
      </main>
    </>
  );
}

function Table({ title, head, rows, empty }: { title: string; head: string[]; rows: ReactNode[][]; empty: string }) {
  const side = (i: number) => (i > (head[1] === "What" ? 1 : 0) ? "text-right" : "text-left");
  return (
    <section className="mt-16">
      <h2 className="tight text-[clamp(2.2rem,4vw,3.6rem)]">{title}</h2>
      {rows.length === 0 ? <p className="mt-4 text-lg text-muted">{empty}</p> : (
        <div className="mt-4 max-h-[36rem] overflow-auto" tabIndex={0} role="region" aria-label={title}>
          <table className="w-full min-w-[40rem]">
            <thead className="sticky top-0 bg-page"><tr>{head.map((h, i) => <th key={h} scope="col" className={`border-b-2 border-text py-2 pr-4 font-semibold ${side(i)}`}>{h}</th>)}</tr></thead>
            <tbody>{rows.map((r, n) => <tr key={n}>{r.map((c, i) => <td key={i} className={`border-b border-line py-2.5 pr-4 ${side(i)}`}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
