import { Form, Link, redirect, useActionData, useSearchParams } from "react-router";
import { Field, FormNote, Room, Submit } from "~/components/form";
import { api, failed, safeNext, text, whoIs } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import type { Route } from "./+types/login";

/** The page opens on dark green, so the menu above it is white. */
export const handle = { deep: true };

export const meta: Route.MetaFunction = () => [{ title: `Log in | ${brand.name}` }];

export async function loader({ request }: Route.LoaderArgs) {
  if ((await whoIs(request)).user) throw redirect(safeNext(new URL(request.url).searchParams.get("next")));
  // Sample accounts are only offered while running on someone's own computer.
  return { demo: process.env.NODE_ENV === "development" };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const email = text(form, "email");
  const reply = await api(request, "/auth/login", { body: { email, password: text(form, "password"), code: text(form, "code") || undefined } });
  if (!reply.ok) return failed(reply, { email });
  throw redirect(safeNext(form.get("next")), { headers: reply.headers });
}

export default function Login({ loaderData: { demo } }: Route.ComponentProps) {
  const result = useActionData<typeof action>();
  const [search] = useSearchParams();
  const next = search.get("next") ?? "";
  const needsCode = result?.error.code.startsWith("code_");
  return (
    <Room thing="desk-lamp" title="Good to see you">
      <Form method="post" className="space-y-7">
        <FormNote result={result} />
        <input type="hidden" name="next" value={next} />
        <Field label="Email" name="email" type="email" autoComplete="email" required result={result} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required result={result} />
        {needsCode && <Field label="Six-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" autoFocus required maxLength={7} result={result} />}
        <div className="flex flex-wrap items-center gap-x-7 gap-y-4">
          <Submit>Log in</Submit>
          <Link to="/forgot" className="font-semibold underline underline-offset-4">I forgot my password</Link>
        </div>
      </Form>
      <p className="mt-10 text-lg">New here? <Link to={next ? `/join?next=${encodeURIComponent(next)}` : "/join"} className="font-semibold underline underline-offset-4">Join {brand.name}</Link></p>
      {demo && (
        <Form method="post" className="mt-12 border-t border-line pt-5">
          <input type="hidden" name="password" value="allkind-demo" /><input type="hidden" name="next" value={next} />
          <p className="text-muted">Trying it out? Log in as a sample</p>
          <div className="mt-2 flex flex-wrap gap-x-6">
            {["buyer", "seller", "admin"].map((who) => <button key={who} name="email" value={`${who}@allkind.test`} className="min-h-11 text-lg font-semibold underline underline-offset-4">{who}</button>)}
          </div>
        </Form>
      )}
    </Room>
  );
}
