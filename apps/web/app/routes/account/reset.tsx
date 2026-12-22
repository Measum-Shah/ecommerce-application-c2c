import { Form, Link, redirect, useActionData } from "react-router";
import { Field, FormNote, Room, Submit } from "~/components/form";
import { useLinkToken } from "~/components/link-token";
import { api, failed, text } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import type { Route } from "./+types/reset";

export const meta: Route.MetaFunction = () => [{ title: `New password | ${brand.name}` }, { name: "referrer", content: "no-referrer" }];

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const reply = await api(request, "/auth/reset", { body: { token: text(form, "token"), password: text(form, "password") } });
  if (!reply.ok) return failed(reply);
  throw redirect("/account", { headers: reply.headers });
}

export default function Reset() {
  const result = useActionData<typeof action>();
  const token = useLinkToken();
  return (
    <Room colour="#ab9dff" thing="drill" title="Fix it">
      {token === "" ? (
        <p className="text-xl">This page only works from the link in our email. <Link to="/forgot" className="font-semibold underline underline-offset-4">Ask for a new link</Link></p>
      ) : (
        <Form method="post" className="space-y-7">
          <FormNote result={result} />
          <input type="hidden" name="token" value={token ?? ""} />
          <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={10} required result={result} hint="At least 10 characters. Every other device will be logged out." />
          <Submit>Save and log in</Submit>
          {result?.error?.code === "old_link" && <p><Link to="/forgot" className="font-semibold underline underline-offset-4">Ask for a new link</Link></p>}
        </Form>
      )}
    </Room>
  );
}
