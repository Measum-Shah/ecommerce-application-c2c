import { useMemo, type ReactNode } from "react";
import { data, Form, Link, useActionData, useNavigation } from "react-router";
import { Field, FormNote, Submit } from "~/components/form";
import { ThemeToggle } from "~/components/theme-toggle";
import { Price } from "~/components/ui";
import { api, must, needAdmin, text, type Shop } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import type { Photo } from "~/lib/catalog";
import type { Return } from "~/lib/orders";
import { toPaisa, toRupees, type Balance } from "~/lib/seller";
import type { Route } from "./+types/admin";

export const meta: Route.MetaFunction = () => [{ title: `Admin | ${brand.name}` }, { name: "robots", content: "noindex" }];

const statuses = ["pending", "approved", "rejected", "suspended"] as const;
type Status = (typeof statuses)[number];
type Listed = Shop & { flag: string | null; owner: { name: string; email: string } | null };
type Entry = { id: string; who: string; action: string; target: string; note: string | null; at: string };

type Listing = { id: string; title: string; summary: string; wear: string | null; price: number; shop: string; flag: string | null; photo: Photo | null };
type Dispute = Return & { order: string; title: string; small: string | null; shop: string };
type Reported = { id: string; reason: string; productId: string; title: string; slug: string };
type Books = { cash: number; held: number; commission: number; difference: number; shops: ({ id: string; name: string } & Balance)[] };

const sections = { shops: "Shops", products: "Listings", disputes: "Disputes", reports: "Reports", money: "Money", log: "History", security: "Security" } as const;
type Section = keyof typeof sections;

export async function loader({ request, params }: Route.LoaderArgs) {
  const me = await needAdmin(request);
  const section = (params.section ?? "shops") as Section;
  if (!(section in sections)) throw data(null, { status: 404 });
  const asked = new URL(request.url).searchParams.get("show") ?? "pending";
  const status: Status = statuses.find((s) => s === asked) ?? "pending";
  const waiting = must(await api<{ shops: number; products: number; disputes: number; reports: number }>(request, "/admin/waiting"));
  const load = async () => {
    switch (section) {
      case "shops": return { section, ...must(await api<{ shops: Listed[]; counts: Record<Status, number> }>(request, `/admin/shops?status=${status}`)) };
      case "products": return { section, ...must(await api<{ products: Listing[] }>(request, "/admin/products")) };
      case "disputes": return { section, ...must(await api<{ disputes: Dispute[] }>(request, "/admin/disputes")) };
      case "reports": return { section, ...must(await api<{ reports: Reported[] }>(request, "/admin/reports")) };
      case "money": return { section, ...must(await api<Books>(request, "/admin/money")) };
      case "log": return { section, ...must(await api<{ entries: Entry[] }>(request, "/admin/log")) };
      case "security": return { section, ...must(await api<{ on: boolean; secret?: string; qr?: string }>(request, "/auth/two-step")) };
    }
  };
  return { status, waiting, me, view: await load() };
}

export async function action({ request }: Route.ActionArgs) {
  await needAdmin(request);
  const form = await request.formData();
  const id = text(form, "id");
  const [kind, choice] = text(form, "do").split(":");
  const at = encodeURIComponent(id);
  const reason = text(form, "reason") || undefined;
  const calls: Record<string, [string, object]> = {
    shop: [`/admin/shops/${at}/decision`, { decision: choice, reason }], product: [`/admin/products/${at}/decision`, { decision: choice, reason }],
    dispute: [`/admin/disputes/${at}/decision`, { accept: choice === "buyer", ruling: text(form, "ruling") }], report: [`/admin/reports/${at}/decision`, { remove: choice === "remove", reason }],
    settle: ["/admin/money/settle", { shopId: id, amount: toPaisa(text(form, "amount")), note: text(form, "note"), key: text(form, "key") }],
    twostep: [`/auth/two-step/${choice}`, { code: text(form, "code"), secret: text(form, "secret") || undefined }],
  };
  const call = calls[kind!];
  if (!call) throw data(null, { status: 400 });
  const reply = await api(request, call[0], { body: call[1] });
  const values: Record<string, string> = { reason: reason ?? "", ruling: text(form, "ruling"), amount: text(form, "amount"), note: text(form, "note") };
  return reply.ok ? data({ id, error: undefined, values: {} as Record<string, string> }) : data({ id, error: reply.error, values }, { status: reply.status });
}

const said: Record<string, string> = { "shop.approve": "approved", "shop.reject": "sent back", "shop.suspend": "suspended", "listing.blocked": "was stopped from listing", "admin.made": "became admin:", "twostep.on": "turned on two-step login for", "twostep.off": "turned off two-step login for", "product.approve": "approved", "product.reject": "sent back", "dispute.buyer": "decided for the buyer in", "dispute.seller": "decided for the seller in", "report.removed": "took down", "report.kept": "kept", "money.paid": "paid", "money.received": "received commission from" };
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" });

export default function Admin({ loaderData: { status, waiting, view } }: Route.ComponentProps) {
  const total = waiting.shops + waiting.products + waiting.disputes + waiting.reports;
  const count = (s: string) => (s in waiting ? waiting[s as keyof typeof waiting] : 0);
  const tab = (on: boolean) => `flex min-h-11 shrink-0 items-center rounded-full px-5 font-semibold ${on ? "bg-white text-ink" : "hover:bg-white/15"}`;
  return (
    <>
      <header className="bg-ink pb-8 text-white">
        <div className="wrap flex items-center gap-6 py-4">
          <Link to="/" className="wide text-[1.7rem] md:text-[2rem]">{brand.name}</Link>
          <span className="font-semibold">Admin</span>
          <Link to="/account" className="ml-auto font-semibold underline-offset-4 hover:underline">Your account</Link>
          <ThemeToggle className="-mr-3 hover:bg-white/15" />
        </div>
        <h1 className="wide wrap mt-10 text-[clamp(2.6rem,7.5vw,8rem)]">{total === 0 ? "All decided" : total === 1 ? "One decision to make" : `${total} decisions to make`}</h1>
        <nav aria-label="Admin sections" className="no-scrollbar wrap mt-8 flex gap-1 overflow-x-auto">
          {Object.entries(sections).map(([s, name]) => <Link key={s} to={s === "shops" ? "/admin" : `/admin/${s}`} aria-current={view.section === s ? "page" : undefined} className={tab(view.section === s)}>{name}{count(s) > 0 && <span className="figures ml-2 font-normal">{count(s)}</span>}</Link>)}
        </nav>
      </header>
      <main className="wrap min-h-[50svh] max-w-[90rem] py-12">
        {view.section === "shops" && (
          <>
            <nav aria-label="Shop status" className="no-scrollbar -ml-4 mb-10 flex overflow-x-auto">
              {statuses.map((s) => <Link key={s} to={`?show=${s}`} preventScrollReset aria-current={s === status ? "page" : undefined} className={`flex min-h-11 items-center rounded-full px-4 font-semibold ${s === status ? "bg-text text-page" : "hover:bg-quiet"}`}>{s.charAt(0).toUpperCase() + s.slice(1)} <span className="figures ml-2 font-normal">{view.counts[s]}</span></Link>)}
            </nav>
            {view.shops.length === 0 ? <p className="text-xl">No {status} shops.</p> : <ul className="divide-y divide-line">{view.shops.map((s) => <Case key={s.id} shop={s} />)}</ul>}
          </>
        )}
        {view.section === "products" && <Queue empty="No listings need checking." items={view.products} render={(p) => (
          <Decide id={p.id} title={p.title} picture={p.photo?.small} buttons={[["product:approve", "Approve"], ["product:reject", "Send back"]]} fields={<Reason label="If you send it back, say why" id={p.id} />}>
            <p className="max-w-[60ch] text-lg">{p.summary}{p.wear && ` Wear: ${p.wear}`}</p><p className="mt-1 text-muted">{p.shop}, <Price paisa={p.price} /></p>
            {p.flag && <p className="mt-4 rounded-2xl bg-[#ffd21f] px-5 py-3 text-ink"><strong className="font-semibold">Read closely.</strong> Matched {p.flag}</p>}
          </Decide>)} />}
        {view.section === "disputes" && <Queue empty="No disputes. Buyers and sellers are getting along." items={view.disputes} render={(d) => (
          <Decide id={d.id} title={d.title} picture={d.small} buttons={[["dispute:buyer", "Refund the buyer"], ["dispute:seller", "Side with the seller"]]} fields={<Reason name="ruling" label="Your decision, in words both sides will read" id={d.id} />}>
            <p className="text-muted">Order {d.order} from {d.shop}, <Price paisa={d.refund} /></p>
            <dl className="mt-3 max-w-[60ch] space-y-2 text-lg"><div><dt className="font-semibold">Buyer asked</dt><dd>{d.reason}</dd></div><div><dt className="font-semibold">Seller said</dt><dd>{d.answer}</dd></div><div><dt className="font-semibold">Buyer replied</dt><dd>{d.dispute}</dd></div></dl>
          </Decide>)} />}
        {view.section === "reports" && <Queue empty="No reports." items={view.reports} render={(r) => (
          <Decide id={r.id} title={r.title} buttons={[["report:keep", "Nothing wrong"], ["report:remove", "Take it down"]]} fields={<Reason label="If you take it down, say why" id={r.id} />}>
            <p className="max-w-[60ch] text-lg">“{r.reason}”</p><p className="mt-1"><Link to={`/p/${r.slug}`} className="font-semibold underline underline-offset-4">Open the listing</Link></p>
          </Decide>)} />}
        {view.section === "money" && <MoneyView books={view} />}
        {view.section === "log" && (view.entries.length === 0 ? <p className="text-xl">Decisions and blocked listings are recorded here.</p> : (
          <ol className="max-w-4xl divide-y divide-line">{view.entries.map((e) => <li key={e.id} className="flex flex-wrap justify-between gap-x-8 py-3.5"><p className="min-w-0 break-words text-lg"><span className="font-semibold">{e.who}</span> {said[e.action] ?? e.action} {e.target}{e.note && <span className="block text-base text-muted">{e.note}</span>}</p><p className="text-muted">{when(e.at)}</p></li>)}</ol>
        ))}
        {view.section === "security" && <Security {...view} />}
      </main>
    </>
  );
}

function Queue<T extends { id: string }>({ items, empty, render }: { items: T[]; empty: string; render: (item: T) => ReactNode }) {
  return items.length === 0 ? <p className="text-xl">{empty}</p> : <ul className="divide-y divide-line">{items.map((i) => <li key={i.id} className="py-9 first:pt-0">{render(i)}</li>)}</ul>;
}

const useMine = (id: string) => {
  const result = useActionData<typeof action>();
  return result?.id === id && result.error ? result : undefined;
};

function Reason({ id, label, name = "reason" }: { id: string; label: string; name?: string }) {
  return <Field label={label} name={name} maxLength={300} result={useMine(id)} />;
}

function Decide({ id, title, picture, children, fields, buttons }: { id: string; title: string; picture?: string | null; children: ReactNode; fields: ReactNode; buttons: [string, string][] }) {
  return (
    <div className="flex flex-wrap gap-8">
      {picture && <img src={picture} alt="" className="size-40 object-contain" />}
      <div className="min-w-0 flex-1 basis-96">
        <h2 className="tight mb-3 break-words text-[clamp(2rem,4vw,3.6rem)]">{title}</h2>
        {children}
        <Form method="post" className="mt-6 max-w-2xl space-y-5" aria-label={`Decide about ${title}`}>
          <FormNote result={useMine(id)} /><input type="hidden" name="id" value={id} />{fields}
          <div className="flex flex-wrap gap-3">{buttons.map(([value, name], i) => <Submit key={value} tone={i ? "line" : "solid"} value={value}>{name}</Submit>)}</div>
        </Form>
      </div>
    </div>
  );
}

function MoneyView({ books: b }: { books: Books }) {
  return (
    <>
      <dl className="grid gap-x-12 gap-y-8 sm:grid-cols-3">
        {([["Commission earned", b.commission], ["Money in hand", b.cash], ["Held until delivery", b.held]] as const).map(([name, n]) => <div key={name}><dt className="text-lg text-muted">{name}</dt><dd className="tight mt-1 text-[clamp(2.4rem,4.6vw,4.4rem)]"><Price paisa={n} /></dd></div>)}
      </dl>
      <p className={`mt-6 text-lg ${b.difference === 0 ? "text-good" : "font-semibold text-link"}`}>{b.difference === 0 ? "The books balance." : "The books don't balance. Stop paying out and check the entries."}</p>
      <h2 className="tight mt-14 text-4xl">Every shop</h2>
      {b.shops.length === 0 ? <p className="mt-3 text-lg">No shop has sold anything yet.</p> : <ul className="mt-4">{b.shops.map((s) => <Settle key={s.id} shop={s} />)}</ul>}
    </>
  );
}

function Settle({ shop: s }: { shop: { id: string; name: string } & Balance }) {
  const mine = useMine(s.id);
  // A new key after each saved payment, so sending one form twice records it once.
  const key = useMemo(() => `${s.id}-${s.balance}-${s.owes}-${s.ready}`, [s]);
  const most = s.balance > 0 ? s.ready : s.owes;
  return (
    <li className="border-t border-line py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8"><h3 className="tight text-3xl">{s.name}</h3><p className="text-lg">{s.owes > 0 ? <>Owes us <Price paisa={s.owes} className="font-semibold" /></> : s.balance > 0 ? <>We owe them <Price paisa={s.balance} className="font-semibold" />{s.waiting > 0 && <>, <Price paisa={s.ready} /> now</>}</> : "Settled"}</p></div>
      {most > 0 && (
        <details open={Boolean(mine)}><summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">{s.balance > 0 ? "Record a payment to them" : "Record a payment from them"}</summary>
          <Form method="post" className="max-w-2xl space-y-5 pb-3 pt-2"><FormNote result={mine} /><input type="hidden" name="id" value={s.id} /><input type="hidden" name="key" value={key} />
            <div className="grid gap-5 sm:grid-cols-2"><Field label="Amount in Rs" name="amount" inputMode="decimal" required defaultValue={toRupees(most)} result={mine} /><Field label="Bank reference" name="note" required maxLength={120} result={mine} /></div>
            <Submit tone="line" value="settle">Record it</Submit>
          </Form>
        </details>
      )}
    </li>
  );
}

function Security({ on, secret, qr }: { on: boolean; secret?: string; qr?: string }) {
  const mine = useMine("two-step");
  return (
    <div className="max-w-2xl">
      <h2 className="tight text-[clamp(2.2rem,4vw,3.6rem)]">{on ? "Two-step login is on" : "Turn on two-step login"}</h2>
      <p className="mt-4 text-lg">{on ? "Logging in needs your password and a code from your phone. To turn it off, enter a code." : "An admin can move money and close shops, so a password alone isn't enough. Scan this with an authenticator app such as Google Authenticator, then enter the code it shows."}</p>
      {!on && qr && <div className="mt-6 flex flex-wrap items-center gap-6"><img src={qr} alt="Code to scan with an authenticator app" className="size-48 rounded-2xl bg-white p-2" /><p>Can't scan it? Type this key:<br /><span className="figures break-all text-lg font-semibold">{secret}</span></p></div>}
      <Form method="post" className="mt-8 space-y-5"><FormNote result={mine} /><input type="hidden" name="id" value="two-step" />{!on && <input type="hidden" name="secret" value={secret} />}
        <Field label="Six-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" required maxLength={7} result={mine} />
        <Submit tone="solid" value={on ? "twostep:off" : "twostep:on"}>{on ? "Turn it off" : "Turn it on"}</Submit>
      </Form>
    </div>
  );
}

function Case({ shop }: { shop: Listed }) {
  const result = useActionData<typeof action>();
  const busy = useNavigation().state !== "idle";
  const mine = result?.id === shop.id && result.error ? result : undefined;
  const needsReason = shop.status === "pending" || shop.status === "approved";
  return (
    <li className="py-8 first:pt-0">
      <h2 className="tight break-words text-[clamp(2.4rem,5vw,4.6rem)]">{shop.name}</h2>
      <p className="mt-3 max-w-[60ch] text-xl">{shop.about}</p>
      <p className="mt-2 text-muted">{shop.city}. {shop.owner ? `${shop.owner.name}, ${shop.owner.email}` : "Owner deleted"}. Since {when(shop.createdAt)}</p>
      {shop.flag && <p className="mt-4 rounded-2xl bg-[#ffd21f] px-5 py-3 text-ink"><strong className="font-semibold">Read closely.</strong> Matched {shop.flag}</p>}
      {shop.reason && <p className="mt-3"><strong className="font-semibold">Reason given.</strong> {shop.reason}</p>}
      <Form method="post" className="mt-5 max-w-2xl space-y-4" aria-label={`Decide about ${shop.name}`}>
        <FormNote result={mine} />
        <input type="hidden" name="id" value={shop.id} />
        {needsReason && (
          <label className="block font-semibold">{shop.status === "pending" ? "If you send it back, say why" : "If you suspend it, say why"}
            <input name="reason" maxLength={300} defaultValue={mine?.values?.reason} aria-invalid={mine?.error?.fields?.reason ? true : undefined} aria-describedby={mine ? `r-${shop.id}` : undefined} className="mt-1 block w-full border-b-[3px] border-current bg-transparent py-1.5 text-xl font-normal outline-none focus-visible:border-[#2b50ff] focus-visible:shadow-none focus-visible:outline-none" />
            {mine?.error?.fields?.reason && <span id={`r-${shop.id}`} className="mt-1 block">{mine.error.fields.reason}</span>}
          </label>
        )}
        <div className="flex flex-wrap gap-3" inert={busy}>
          {shop.status !== "approved" && <Submit tone="solid" value="shop:approve">{shop.status === "suspended" ? "Reopen" : "Approve"}</Submit>}
          {shop.status === "pending" && <Submit tone="line" value="shop:reject">Send back</Submit>}
          {shop.status === "approved" && <Submit tone="line" value="shop:suspend">Suspend</Submit>}
        </div>
      </Form>
    </li>
  );
}
