import { useEffect, useRef } from "react";
import { data, Form, Link, useActionData, useSubmit } from "react-router";
import { Room, Submit } from "~/components/form";
import { useLinkToken } from "~/components/link-token";
import { buttonClass } from "~/components/ui";
import { api, failed, text } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import type { Route } from "./+types/verify";

export const meta: Route.MetaFunction = () => [{ title: `Confirm your email | ${brand.name}` }, { name: "referrer", content: "no-referrer" }];

export async function action({ request }: Route.ActionArgs) {
  const reply = await api(request, "/auth/verify", { body: { token: text(await request.formData(), "token") } });
  return reply.ok ? data({ done: true, error: undefined }) : failed(reply);
}

export default function Verify() {
  const result = useActionData<typeof action>();
  const token = useLinkToken();
  const submit = useSubmit();
  const sent = useRef(false);
  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    void submit({ token }, { method: "post", replace: true });
  }, [token, submit]);

  if (result && "done" in result) {
    return (
      <Room colour="#8fdcb9" thing="camera" title="That's you">
        <p role="status" className="text-xl">Your email address is confirmed.</p>
        <p className="mt-7 flex flex-wrap gap-3"><Link to="/seller" className={buttonClass("ink")}>Open a shop</Link><Link to="/" className={buttonClass("line")}>Look around</Link></p>
      </Room>
    );
  }
  if (result?.error || token === "") {
    return (
      <Room colour="#ffd21f" thing="pocket-watch" title="Too late">
        <p role="alert" className="text-xl">{result?.error?.message ?? "This page only works from the link in our email."}</p>
        <p className="mt-7"><Link to="/account" className={buttonClass("ink")}>Send a new link from my account</Link></p>
      </Room>
    );
  }
  return (
    <Room colour="#8fdcb9" thing="camera" title="One second">
      <p role="status" className="text-xl">Confirming your email address.</p>
      <Form method="post" className="mt-7"><input type="hidden" name="token" value={token ?? ""} /><Submit>Confirm</Submit></Form>
    </Room>
  );
}
