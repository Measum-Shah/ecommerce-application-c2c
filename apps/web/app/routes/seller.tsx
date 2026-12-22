import { BookOpenText, ChartNoAxesColumn, House, Layers, Package, Store, Tag } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Pattern } from "~/components/pattern";
import { SalesChart } from "~/components/sales-chart";
import { TaskRow } from "~/components/task-row";
import { Skyline } from "~/components/skyline";
import { ThemeToggle } from "~/components/theme-toggle";
import { Price } from "~/components/ui";
import { brand } from "~/lib/brand";
import { getSeller } from "~/lib/catalog";
import { rupees } from "~/lib/money";
import { sales, statement, tasks } from "~/lib/seller-day";
import type { Route } from "./+types/seller";

export const meta: Route.MetaFunction = () => [{ title: `Today | ${brand.name} for sellers` }, { name: "robots", content: "noindex" }];

const later = [
  { name: "Orders", icon: Package },
  { name: "Products", icon: Tag },
  { name: "Stock", icon: Layers },
  { name: "Accounts", icon: BookOpenText },
  { name: "Insights", icon: ChartNoAxesColumn },
];

const seller = getSeller("nayaghar");
const gross = sales.reduce((n, d) => n + d.amount, 0);
const refunds = rupees(5200);
const money = statement(gross, refunds, 10);

export default function SellerToday() {
  const [open, setOpen] = useState<string | null>(tasks[0]!.id);
  const [done, setDone] = useState<{ id: string; result: string }[]>([]);
  const left = tasks.filter((t) => !done.some((d) => d.id === t.id));

  const finish = (id: string, result: string) => {
    setDone((d) => [{ id, result }, ...d]);
    setOpen(left.find((t) => t.id !== id)?.id ?? null);
  };

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="flex flex-col bg-ink text-white lg:sticky lg:top-0 lg:h-screen">
        <div className="hidden h-24 overflow-hidden lg:block"><Pattern finish={seller.pattern} scale={0.8} /></div>
        <div className="flex items-center gap-3 px-5 py-4 lg:block lg:pt-6">
          <p className="title text-lg leading-snug">{seller.name}</p>
          <p className="hidden text-[0.95rem] text-[#c9cce6] lg:mt-1 lg:block">{seller.city}</p>
          <Link to="/" className="ml-auto flex min-h-11 items-center gap-2 text-[0.95rem] underline-offset-4 hover:underline lg:ml-0 lg:mt-2"><Store className="size-4" /> View the shop</Link>
        </div>
        <nav aria-label="Seller" className="no-scrollbar overflow-x-auto lg:mt-3">
          <ul className="flex lg:block">
            <li><Link to="/seller" aria-current="page" className="flex min-h-12 items-center gap-3 bg-white px-5 font-semibold text-ink"><House className="size-5" /> Today</Link></li>
            {later.map(({ name, icon: Icon }) => (
              <li key={name} className="relative flex min-h-12 shrink-0 items-center gap-3 px-5 text-[#a5a9cf]">
                <Icon className="size-5" /> {name}<span className="sr-only"> (not built yet)</span>
              </li>
            ))}
          </ul>
        </nav>
        <p className="mt-auto hidden p-5 text-sm text-[#c9cce6] lg:block">Preview with sample data. The greyed-out sections come in later phases.</p>
      </aside>

      <main className="min-w-0 pb-20">
        <header className="sky relative flex h-52 items-start justify-between gap-4 overflow-hidden px-[clamp(1rem,3.5vw,3.5rem)] pt-7 md:h-60">
          <Skyline className="absolute inset-x-0 bottom-0 h-24 w-full md:h-28" />
          <h1 className="title relative text-3xl md:text-[2.75rem]" aria-live="polite">
            {left.length === 0 ? "Nothing left for today" : `${left.length} ${left.length === 1 ? "thing needs" : "things need"} you today`}
          </h1>
          <ThemeToggle className="relative" />
        </header>

        <div className="mt-9 grid items-start gap-x-14 px-[clamp(1rem,3.5vw,3.5rem)] gap-y-14 xl:grid-cols-[1.25fr_1fr]">
          <section aria-label="To do" className="min-w-0">
            {left.length > 0 ? (
              <ol className="divide-y divide-line border-y border-line">
                {left.map((t) => (
                  <TaskRow key={t.id} task={t} open={open === t.id} onToggle={() => setOpen(open === t.id ? null : t.id)} onDone={(r) => finish(t.id, r)} />
                ))}
              </ol>
            ) : (
              <p className="border-y border-line py-8 text-lg">New orders and questions will appear here as they come in.</p>
            )}
            {done.length > 0 && (
              <div className="mt-8">
                <h2 className="font-semibold">Done</h2>
                <ul className="mt-1">
                  {done.map((d) => (
                    <li key={d.id} className="flex min-h-11 items-center justify-between gap-4 text-muted">
                      {d.result}
                      <button type="button" onClick={() => { setDone((all) => all.filter((x) => x.id !== d.id)); setOpen(d.id); }} className="min-h-11 font-medium text-text underline underline-offset-4">
                        Undo<span className="sr-only"> {d.result}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <div className="min-w-0 space-y-14">
            <section aria-labelledby="sales">
              <h2 id="sales" className="title mb-4 text-xl">Sales, last 14 days</h2>
              <SalesChart days={sales} />
            </section>

            <section aria-labelledby="statement" className="bg-surface">
              <div className="h-4 overflow-hidden"><Pattern finish={seller.pattern} scale={0.4} /></div>
              <div className="p-5 md:p-7">
                <h2 id="statement" className="title text-xl">What you're owed</h2>
                <dl className="mt-5 space-y-2.5">
                  <Row name="Sales in the last 14 days" paisa={money.gross} />
                  <Row name="Refunds" paisa={-money.refunds} />
                  <Row name={`${brand.name} commission, 10%`} paisa={-money.commission} />
                  <div className="flex items-baseline justify-between gap-4 border-t-2 border-text pt-4 text-lg font-semibold">
                    <dt>Your payout</dt><dd><Price paisa={money.payout} className="text-xl text-good" /></dd>
                  </div>
                </dl>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

const Row = ({ name, paisa }: { name: string; paisa: number }) => (
  <div className="flex items-baseline justify-between gap-4"><dt>{name}</dt><dd><Price paisa={paisa} className="text-[0.95rem]" /></dd></div>
);
