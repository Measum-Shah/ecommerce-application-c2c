import { data, Form, Link, useActionData, useNavigation } from "react-router";
import { FormNote, Submit } from "~/components/form";
import { ThemeToggle } from "~/components/theme-toggle";
import { api, needAdmin, text, type Shop } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import type { Route } from "./+types/admin";

export const meta: Route.MetaFunction = () => [{ title: `Admin | ${brand.name}` }, { name: "robots", content: "noindex" }];

const statuses = ["pending", "approved", "rejected", "suspended"] as const;
type Status = (typeof statuses)[number];
type Listed = Shop & { flag: string | null; owner: { name: string; email: string } | null };
type Entry = { id: string; who: string; action: string; target: string; note: string | null; at: string };

export async function loader({ request }: Route.LoaderArgs) {
  await needAdmin(request);
  const asked = new URL(request.url).searchParams.get("show") ?? "pending";
  const status: Status = statuses.find((s) => s === asked) ?? "pending";
  const [shops, log] = await Promise.all([
    api<{ shops: Listed[]; counts: Record<Status, number> }>(request, `/admin/shops?status=${status}`),
    api<{ entries: Entry[] }>(request, "/admin/log"),
  ]);
  if (!shops.ok || !log.ok) throw data(null, { status: 503 });
  return { status, ...shops.data, entries: log.data.entries };
}

export async function action({ request }: Route.ActionArgs) {
  await needAdmin(request);
  const form = await request.formData();
  const id = text(form, "id");
  const reply = await api(request, `/admin/shops/${encodeURIComponent(id)}/decision`, { body: { decision: text(form, "do"), reason: text(form, "reason") || undefined } });
  return reply.ok ? data({ id, error: undefined, values: {} }) : data({ id, error: reply.error, values: { reason: text(form, "reason") } }, { status: reply.status });
}

const said: Record<string, string> = { "shop.approve": "approved", "shop.reject": "sent back", "shop.suspend": "suspended", "listing.blocked": "was stopped from listing", "admin.made": "became admin:" };
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" });

export default function Admin({ loaderData: { status, shops, counts, entries } }: Route.ComponentProps) {
  const waiting = counts.pending;
  return (
    <>
      <header className="bg-ink pb-8 text-white">
        <div className="wrap flex items-center gap-6 py-4">
          <Link to="/" className="wide text-[1.7rem] md:text-[2rem]">{brand.name}</Link>
          <span className="font-semibold">Admin</span>
          <Link to="/account" className="ml-auto flex min-h-11 items-center font-semibold underline-offset-4 hover:underline">Account</Link>
          <ThemeToggle className="-mr-3 hover:bg-white/15" />
        </div>
        <h1 className="wide wrap mt-10 text-[clamp(2.6rem,8.4vw,9.5rem)] md:mt-16">{waiting === 0 ? "All caught up" : waiting === 1 ? "One shop is waiting" : `${waiting} shops are waiting`}</h1>
        <nav aria-label="Shops by status" className="no-scrollbar wrap mt-8 flex overflow-x-auto">
          {statuses.map((s) => (
            <Link key={s} to={`?show=${s}`} preventScrollReset aria-current={s === status ? "page" : undefined} className={`flex min-h-11 shrink-0 items-center rounded-full px-5 font-semibold ${s === status ? "bg-white text-ink" : "hover:bg-white/15"}`}>
              {s.charAt(0).toUpperCase() + s.slice(1)} <span className="figures ml-2 font-normal">{counts[s]}</span>
            </Link>
          ))}
        </nav>
      </header>

      <main className="wrap grid items-start gap-x-[6vw] gap-y-20 py-14 xl:grid-cols-[1.7fr_1fr]">
        <section aria-label={`${status} shops`} className="min-w-0">
          {shops.length === 0 ? <p className="text-xl">No {status} shops.</p> : (
            <ul className="divide-y divide-line">{shops.map((s) => <Case key={s.id} shop={s} />)}</ul>
          )}
        </section>
        <section aria-labelledby="log" className="min-w-0">
          <h2 id="log" className="tight text-4xl">What happened</h2>
          {entries.length === 0 ? <p className="mt-4 text-muted">Decisions and blocked listings are recorded here.</p> : (
            <ol className="mt-5 divide-y divide-line">
              {entries.map((e) => (
                <li key={e.id} className="py-3">
                  <p className="break-words"><span className="font-semibold">{e.who}</span> {said[e.action] ?? e.action} {e.target}</p>
                  <p className="text-[0.95rem] text-muted">{when(e.at)}{e.note && `. ${e.note}`}</p>
                </li>
              ))}
            </ol>
          )}
        </section>
      </main>
    </>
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
          {shop.status !== "approved" && <Submit tone="solid" value="approve">{shop.status === "suspended" ? "Reopen" : "Approve"}</Submit>}
          {shop.status === "pending" && <Submit tone="line" value="reject">Send back</Submit>}
          {shop.status === "approved" && <Submit tone="line" value="suspend">Suspend</Submit>}
        </div>
      </Form>
    </li>
  );
}
