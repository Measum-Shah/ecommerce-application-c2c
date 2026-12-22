import { useState } from "react";
import { data, Link } from "react-router";
import { SalesChart } from "~/components/sales-chart";
import { SellerHeader } from "~/components/seller-header";
import { TaskRow, type TaskResult } from "~/components/task-row";
import { buttonClass, Price } from "~/components/ui";
import { api, must, needSeller, text } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import { toPaisa, type Balance, type Money, type Task } from "~/lib/seller";
import type { Route } from "./+types/today";

export const meta: Route.MetaFunction = () => [{ title: `Today | ${brand.name} for sellers` }];

type Desk = { tasks: Task[]; sales: { date: string; amount: number }[]; money: Money; balance: Balance };

export async function loader({ request }: Route.LoaderArgs) {
  const shop = await needSeller(request);
  return { shop, ...must(await api<Desk>(request, "/shop/desk/today")) };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const id = encodeURIComponent(text(form, "id"));
  const order = text(form, "order");
  const yes = text(form, "accept") === "yes";
  const units = Number(text(form, "units"));
  const jobs: Record<string, [string, object, string]> = {
    pack: [`/shop/desk/orders/${id}/move`, { to: "packed" }, `Order ${order} packed`],
    ship: [`/shop/desk/orders/${id}/move`, { to: "shipped", courier: text(form, "courier"), tracking: text(form, "tracking") || undefined }, `Order ${order} is on its way`],
    inspect: [`/shop/desk/orders/${id}/inspect`, { damaged: form.getAll("damaged").map(String) }, `Order ${order} put away`],
    return: [`/shop/desk/returns/${id}/answer`, { accept: yes, answer: text(form, "answer") || undefined }, yes ? "Return accepted" : "Return declined"],
    receive: [`/shop/desk/returns/${id}/received`, { damaged: text(form, "damaged") === "yes" }, "Return finished"],
    question: [`/shop/desk/questions/${id}/answer`, { answer: text(form, "answer") }, "Answer published"],
    stock: [`/shop/products/${id}/stock`, { variantId: text(form, "variant"), kind: "bought", units, unitCost: text(form, "cost") ? toPaisa(text(form, "cost")) : undefined }, `${units} added to stock`],
  };
  const job = jobs[text(form, "kind")];
  if (!job) throw data(null, { status: 400 });
  const reply = await api(request, job[0], { body: job[1] });
  const result: TaskResult = reply.ok ? { ok: true, said: job[2] } : { ok: false, error: reply.error };
  return data(result, { status: reply.ok ? 200 : reply.status });
}

const numbers = ["Nothing", "One thing", "Two things", "Three things", "Four things", "Five things", "Six things", "Seven things", "Eight things", "Nine things"];

export default function Today({ loaderData: { shop, tasks, sales, money, balance } }: Route.ComponentProps) {
  const [open, setOpen] = useState<string | null>(tasks[0]?.id ?? null);
  const [done, setDone] = useState<string[]>([]);
  const title = tasks.length === 0 ? "Nothing left for today" : `${numbers[tasks.length] ?? `${tasks.length} things`} to do today`;
  return (
    <>
      <SellerHeader shop={shop} here="today" title={title} />
      <main className="wrap grid items-start gap-x-[6vw] gap-y-16 pb-24 pt-10 xl:grid-cols-[1.5fr_1fr]">
        <section aria-label="To do" className="min-w-0">
          {tasks.length > 0 ? (
            <ol className="divide-y divide-line">{tasks.map((t) => <TaskRow key={t.id} task={t} open={open === t.id} onToggle={() => setOpen(open === t.id ? null : t.id)} onDone={(r) => { setDone((d) => [r, ...d]); setOpen(null); }} />)}</ol>
          ) : (
            <div className="py-6 text-xl"><p>New orders and questions will appear here as they come in.</p><p className="mt-6"><Link to="/seller/products/new" className={buttonClass()}>Add a product</Link></p></div>
          )}
          <div role="status">{done.length > 0 && <><h2 className="mt-10 font-semibold">Done</h2><ul className="mt-2 space-y-1.5 text-muted">{done.map((d, i) => <li key={done.length - i}>{d}</li>)}</ul></>}</div>
        </section>

        <div className="min-w-0 space-y-14 xl:pt-4">
          <section aria-labelledby="sales">
            <h2 id="sales" className="mb-1 text-muted">Delivered over 14 days</h2>
            {sales.some((s) => s.amount > 0) ? <SalesChart days={sales} /> : <p className="mt-1 text-xl">Your first sale will show up here.</p>}
          </section>
          <section aria-labelledby="earned">
            <h2 id="earned" className="text-muted">Earned in those 14 days, after every cost</h2>
            <p className="mt-2"><Price paisa={money.profit} className={`tight text-[clamp(3rem,5.6vw,5.4rem)] ${money.profit < 0 ? "text-link" : "text-good"}`} /></p>
            <p className="mt-5 text-lg">{balance.owes > 0 ? <>You owe {brand.name} <Price paisa={balance.owes} className="font-semibold" /> in commission.</> : balance.balance > 0 ? <>{brand.name} owes you <Price paisa={balance.balance} className="font-semibold" />{balance.waiting > 0 && <>, and <Price paisa={balance.waiting} /> of it waits for the return window to close</>}.</> : "You and we are even."} <Link to="/seller/accounts" className="font-semibold underline underline-offset-4">See accounts</Link></p>
          </section>
        </div>
      </main>
    </>
  );
}
