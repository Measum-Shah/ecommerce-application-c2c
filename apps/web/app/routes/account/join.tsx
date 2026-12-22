import { Form, Link, redirect, useActionData, useSearchParams } from "react-router";
import { Field, FormNote, Room, Submit } from "~/components/form";
import { api, failed, safeNext, text, whoIs } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import type { Route } from "./+types/join";

export const meta: Route.MetaFunction = () => [{ title: `Join | ${brand.name}` }];

export async function loader({ request }: Route.LoaderArgs) {
  if ((await whoIs(request)).user) throw redirect(safeNext(new URL(request.url).searchParams.get("next")));
  return null;
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const values = { name: text(form, "name"), email: text(form, "email") };
  const reply = await api(request, "/auth/join", { body: { ...values, password: text(form, "password") } });
  if (!reply.ok) return failed(reply, values);
  throw redirect(safeNext(form.get("next")), { headers: reply.headers });
}

export default function Join() {
  const result = useActionData<typeof action>();
  const [search] = useSearchParams();
  const next = search.get("next") ?? "";
  return (
    <Room colour="#f5a9bf" thing="suitcase" title="Come on in">
      <Form method="post" className="space-y-7">
        <FormNote result={result} />
        <input type="hidden" name="next" value={next} />
        <Field label="Your name" name="name" autoComplete="name" maxLength={80} required result={result} />
        <Field label="Email" name="email" type="email" autoComplete="email" required result={result} />
        <Field label="Password" name="password" type="password" autoComplete="new-password" minLength={10} required result={result} hint="At least 10 characters. A few random words work well." />
        <Submit>Join</Submit>
      </Form>
      <p className="mt-10 text-lg">One account is enough to buy and sell. Have one already? <Link to={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-semibold underline underline-offset-4">Log in</Link></p>
    </Room>
  );
}
