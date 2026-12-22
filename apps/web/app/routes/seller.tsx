import { useState } from "react";
import { Link } from "react-router";
import { SalesChart } from "~/components/sales-chart";
import { TaskRow } from "~/components/task-row";
import { ThemeToggle } from "~/components/theme-toggle";
import { Price } from "~/components/ui";
import { brand } from "~/lib/brand";
import { getSeller } from "~/lib/catalog";
import { rupees } from "~/lib/money";
import { sales, statement, tasks } from "~/lib/seller-day";
import type { Route } from "./+types/seller";

export const meta: Route.MetaFunction = () => [{ title: `Today | ${brand.name} for sellers` }, { name: "robots", content: "noindex" }];

const later = ["Orders", "Products", "Stock", "Accounts", "Insights"];
const numbers = ["Nothing", "One thing", "Two things", "Three things", "Four things", "Five things"];

const seller = getSeller("goodbones");
const money = statement(sales.reduce((n, d) => n + d.amount, 0), rupees(11200), 10);

export default function SellerToday() {
  const [open, setOpen] = useState<string | null>(tasks[0]!.id);
  const [done, setDone] = useState<{ id: string; result: string }[]>([]);
  const left = tasks.filter((t) => !done.some((d) => d.id === t.id));

  const finish = (id: string, result: string) => {
    setDone((d) => [{ id, result }, ...d]);
    setOpen(left.find((t) => t.id !== id)?.id ?? null);
  };

  return (
    <>
      <header className="bg-[#a8cdf8] pb-8 text-ink">
        <div className="wrap flex flex-wrap items-center gap-x-6 py-4">
          <Link to="/" className="wide text-[1.7rem] md:text-[2rem]">{brand.name}</Link>
          <nav aria-label="Seller" className="no-scrollbar order-last -mx-3 flex w-full items-center overflow-x-auto md:order-none md:mx-0 md:w-auto">
            <Link to="/seller" aria-current="page" className="flex min-h-11 items-center rounded-full bg-ink px-4 font-semibold text-white">Today</Link>
            {later.map((name) => <span key={name} className="relative flex min-h-11 items-center px-4 font-semibold text-ink/60">{name}<span className="sr-only"> (not built yet)</span></span>)}
          </nav>
          <p className="ml-auto hidden font-semibold md:block">{seller.name}, {seller.city}</p>
          <ThemeToggle className="-mr-3 ml-auto hover:bg-ink/10 md:ml-0" />
        </div>
        <h1 aria-live="polite" className="wide wrap mt-10 max-w-[17ch] text-[clamp(2.6rem,8.4vw,9.5rem)] md:mt-16">
          {left.length === 0 ? "Nothing left for today" : `${numbers[left.length]} to do today`}
        </h1>
      </header>

      <main className="wrap grid items-start gap-x-[6vw] gap-y-16 pb-24 pt-10 xl:grid-cols-[1.5fr_1fr]">
        <section aria-label="To do" className="min-w-0">
          {left.length > 0 ? (
            <ol className="divide-y divide-line">
              {left.map((t) => <TaskRow key={t.id} task={t} open={open === t.id} onToggle={() => setOpen(open === t.id ? null : t.id)} onDone={(r) => finish(t.id, r)} />)}
            </ol>
          ) : (
            <p className="py-8 text-xl">New orders and questions will appear here as they come in.</p>
          )}
          {done.length > 0 && (
            <div className="mt-10">
              <h2 className="font-semibold">Done</h2>
              <ul>
                {done.map((d) => (
                  <li key={d.id} className="flex min-h-11 items-center justify-between gap-4 text-muted">
                    {d.result}
                    <button type="button" onClick={() => { setDone((all) => all.filter((x) => x.id !== d.id)); setOpen(d.id); }} className="min-h-11 font-semibold text-text underline underline-offset-4">
                      Undo<span className="sr-only"> {d.result}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <div className="min-w-0 space-y-16 xl:pt-6">
          <section aria-labelledby="sales">
            <h2 id="sales" className="mb-1 text-muted">Sales over 14 days</h2>
            <SalesChart days={sales} />
          </section>
          <section aria-labelledby="statement">
            <h2 id="statement" className="text-muted">Yours after commission</h2>
            <p className="mt-1"><Price paisa={money.payout} className="tight text-[clamp(3.6rem,7vw,6.5rem)] text-good" /></p>
            <dl className="mt-5">
              <Row name="Sold" paisa={money.gross} />
              <Row name="Refunded" paisa={-money.refunds} />
              <Row name={`${brand.name} commission, 10%`} paisa={-money.commission} />
            </dl>
            <p className="mt-4 text-muted">Buyers pay you directly on delivery. The commission is what you owe {brand.name}.</p>
          </section>
        </div>
      </main>
      <p className="wrap border-t border-line py-5 text-sm text-muted">Preview with sample data. The other sections arrive in later phases.</p>
    </>
  );
}

const Row = ({ name, paisa }: { name: string; paisa: number }) => (
  <div className="flex items-baseline justify-between gap-4 border-t border-line py-2.5"><dt>{name}</dt><dd><Price paisa={paisa} className="font-semibold" /></dd></div>
);
