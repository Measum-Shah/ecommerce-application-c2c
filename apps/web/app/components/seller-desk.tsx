import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { SalesChart } from "./sales-chart";
import { TaskRow } from "./task-row";
import { ThemeToggle } from "./theme-toggle";
import { Price } from "./ui";
import { brand } from "~/lib/brand";
import { statement, type Task } from "~/lib/seller-day";

const later = ["Orders", "Products", "Stock", "Accounts"];
const numbers = ["Nothing", "One thing", "Two things", "Three things", "Four things", "Five things"];

type HeaderProps = { shop: { name: string; city: string }; title: string; here: "today" | "shop"; demo?: boolean };

export function SellerHeader({ shop, title, here, demo }: HeaderProps) {
  const link = (on: boolean) => `flex min-h-11 shrink-0 items-center rounded-full px-4 font-semibold ${on ? "bg-ink text-white" : "hover:bg-ink/10"}`;
  return (
    <header className="bg-[#a8cdf8] pb-8 text-ink">
      <div className="wrap flex flex-wrap items-center gap-x-6 py-4">
        <Link to="/" className="wide text-[1.7rem] md:text-[2rem]">{brand.name}</Link>
        <nav aria-label="Seller" className="no-scrollbar order-last -mx-3 flex w-full items-center overflow-x-auto md:order-none md:mx-0 md:w-auto">
          <Link to={demo ? "/seller/example" : "/seller"} aria-current={here === "today" ? "page" : undefined} className={link(here === "today")}>Today</Link>
          {!demo && <Link to="/seller/shop" aria-current={here === "shop" ? "page" : undefined} className={link(here === "shop")}>Shop</Link>}
          {later.map((name) => <span key={name} className="relative flex min-h-11 items-center px-4 font-semibold text-ink/60">{name}<span className="sr-only"> (not built yet)</span></span>)}
        </nav>
        {demo ? <p className="ml-auto hidden font-semibold md:block">{shop.name}, {shop.city}</p> : <Link to="/account" className="ml-auto hidden min-h-11 items-center font-semibold underline-offset-4 hover:underline md:flex">{shop.name}</Link>}
        <ThemeToggle className="-mr-3 ml-auto hover:bg-ink/10 md:ml-0" />
      </div>
      <h1 aria-live="polite" className="wide wrap mt-10 max-w-[17ch] text-[clamp(2.6rem,8.4vw,9.5rem)] md:mt-16">{title}</h1>
    </header>
  );
}

type Day = { label: string; short: string; amount: number };
type DeskProps = { shop: { name: string; city: string }; tasks: Task[]; sales: Day[]; refunds: number; demo?: boolean; notice?: ReactNode; emptyTitle?: string };

export function SellerDesk({ shop, tasks, sales, refunds, demo, notice, emptyTitle = "Nothing left for today" }: DeskProps) {
  const money = statement(sales.reduce((n, d) => n + d.amount, 0), refunds, 10);
  const [open, setOpen] = useState<string | null>(tasks[0]?.id ?? null);
  const [done, setDone] = useState<{ id: string; result: string }[]>([]);
  const left = tasks.filter((t) => !done.some((d) => d.id === t.id));

  const finish = (id: string, result: string) => {
    setDone((d) => [{ id, result }, ...d]);
    setOpen(left.find((t) => t.id !== id)?.id ?? null);
  };

  return (
    <>
      <SellerHeader shop={shop} here="today" demo={demo} title={left.length === 0 ? emptyTitle : `${numbers[left.length]} to do today`} />
      {notice}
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
            {sales.length > 0 ? <SalesChart days={sales} /> : <p className="mt-1 text-xl">Your first sale will show up here.</p>}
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
      <p className="wrap border-t border-line py-5 text-sm text-muted">{demo ? "This is an example day with sample data." : "Orders, products, stock and accounts open in the next phases."}</p>
    </>
  );
}

const Row = ({ name, paisa }: { name: string; paisa: number }) => (
  <div className="flex items-baseline justify-between gap-4 border-t border-line py-2.5"><dt>{name}</dt><dd><Price paisa={paisa} className="font-semibold" /></dd></div>
);
