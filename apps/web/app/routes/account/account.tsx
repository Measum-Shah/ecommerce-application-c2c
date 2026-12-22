import { data, Form, Link, useActionData } from "react-router";
import { Field, FormNote, Submit } from "~/components/form";
import { Thing } from "~/components/thing";
import type { Photo } from "~/lib/catalog";
import { api, needUser, text, type Problem } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import type { Route } from "./+types/account";

/** The page opens on dark green, so the menu above it is white. */
export const handle = { deep: true };

export const meta: Route.MetaFunction = () => [{ title: `Your account | ${brand.name}` }];

type History = { viewed: { slug: string; name: string; photo: Photo | null }[]; searches: string[] };

export async function loader({ request }: Route.LoaderArgs) {
  const who = await needUser(request);
  const history = await api<History>(request, "/auth/history");
  return { ...who, history: history.ok ? history.data : { viewed: [], searches: [] } };
}

export async function action({ request }: Route.ActionArgs) {
  await needUser(request);
  const form = await request.formData();
  const task = text(form, "do");
  const done = (message: string) => data({ task, message, error: undefined, values: {} });
  const fail = (reply: { status: number; error: Problem }) => data({ task, message: undefined, error: reply.error, values: {} }, { status: reply.status });

  if (task === "name") {
    const reply = await api(request, "/auth/me", { method: "PATCH", body: { name: text(form, "name") } });
    return reply.ok ? done("Name saved.") : fail(reply);
  }
  if (task === "password") {
    const reply = await api(request, "/auth/password", { body: { current: text(form, "current"), password: text(form, "password") } });
    return reply.ok ? done("Password changed. Your other devices are logged out.") : fail(reply);
  }
  if (task === "forget") {
    const reply = await api(request, "/auth/history", { method: "DELETE" });
    return reply.ok ? done("Your history is gone.") : fail(reply);
  }
  if (task === "resend") {
    const reply = await api(request, "/auth/verify/resend", { method: "POST" });
    return reply.ok ? done("Sent. Check your inbox.") : fail(reply);
  }
  throw data(null, { status: 400 });
}

export default function Account({ loaderData: { user, shop, history } }: Route.ComponentProps) {
  const result = useActionData<typeof action>();
  const { viewed, searches } = history;
  const of = (task: string) => (result?.task === task ? result : undefined);
  const Said = ({ task }: { task: string }) => (of(task)?.message ? <p role="status" className="font-semibold text-good">{of(task)!.message}</p> : null);

  return (
    <>
      <header className="deep pb-12 pt-28">
        <h1 className="wide wrap text-[clamp(2.8rem,10vw,11rem)] break-words">{user.name.split(" ")[0]}</h1>
        <div className="wrap mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-lg">
          <p>{user.email}</p>
          <Link to="/orders" className="font-semibold underline underline-offset-4">Your orders</Link>
          {user.role === "admin" && <Link to="/admin" className="font-semibold underline underline-offset-4">Admin area</Link>}
          {user.role !== "admin" && <Link to="/seller" className="font-semibold underline underline-offset-4">{shop ? shop.name : "Open a shop"}</Link>}
          <Form method="post" action="/logout"><button type="submit" className="min-h-11 font-semibold underline underline-offset-4">Log out</button></Form>
        </div>
        {!user.verified && (
          <Form method="post" className="wrap mt-6">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-3xl bg-[#0a382d] px-6 py-5">
              <p className="flex-1 basis-64 text-lg">{of("resend")?.message ?? of("resend")?.error?.message ?? `Confirm your email to buy and sell. We sent a link to ${user.email}.`}</p>
              <button type="submit" name="do" value="resend" className="min-h-11 rounded-full bg-white px-6 font-semibold text-ink hover:bg-marigold">Send it again</button>
            </div>
          </Form>
        )}
      </header>

      <div className="wrap grid gap-x-[8vw] gap-y-20 py-20 lg:grid-cols-[1.2fr_1fr]">
        <section aria-labelledby="seen">
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <h2 id="seen" className="tight text-[clamp(2.4rem,5vw,4.8rem)]">You looked at</h2>
            {viewed.length + searches.length > 0 ? <Form method="post"><button type="submit" name="do" value="forget" className="min-h-11 font-semibold underline underline-offset-4">Clear history</button></Form> : <Said task="forget" />}
          </div>
          {viewed.length > 0 ? (
            <ul className="mt-6 flex flex-wrap items-end gap-x-6 gap-y-10">
              {viewed.map((p, i) => (
                <li key={p.slug} style={{ width: `${[13, 9, 11, 8][i % 4]}rem` }}>
                  <Link to={`/p/${p.slug}`} className="group block">
                    {p.photo && <Thing photo={p.photo} small className="glow lift max-h-52 w-auto max-w-full transition-transform group-hover:-rotate-3" />}
                    <span className="mt-4 block font-semibold leading-tight group-hover:underline">{p.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-lg text-muted">Nothing yet. Things you open while logged in will show up here. Only you can see them. <Link to="/" className="font-semibold text-text underline underline-offset-4">Look around</Link></p>
          )}
          {searches.length > 0 && (
            <>
              <h3 className="mt-14 text-lg font-semibold">You searched for</h3>
              <ul className="-ml-3 mt-2 flex flex-wrap">
                {searches.map((q) => <li key={q}><Link to={`/find?q=${encodeURIComponent(q)}`} className="tight block rounded-full px-3 pb-2 pt-1 text-3xl hover:bg-quiet">{q}</Link></li>)}
              </ul>
            </>
          )}
        </section>

        <div className="space-y-16">
          <Form method="post" className="space-y-5">
            <h2 className="tight text-4xl">Your name</h2>
            <FormNote result={of("name")} />
            <Field label="Name" name="name" autoComplete="name" maxLength={80} required defaultValue={user.name} result={of("name")} />
            <div className="flex flex-wrap items-center gap-5"><Submit tone="line" value="name">Save name</Submit><Said task="name" /></div>
          </Form>
          <Form method="post" className="space-y-5" key={of("password")?.message ? "done" : "form"}>
            <h2 className="tight text-4xl">Your password</h2>
            <FormNote result={of("password")} />
            <Field label="Current password" name="current" type="password" autoComplete="current-password" required result={of("password")} />
            <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={10} required result={of("password")} hint="At least 10 characters." />
            <div className="flex flex-wrap items-center gap-5"><Submit tone="line" value="password">Change password</Submit><Said task="password" /></div>
          </Form>
        </div>
      </div>
    </>
  );
}
