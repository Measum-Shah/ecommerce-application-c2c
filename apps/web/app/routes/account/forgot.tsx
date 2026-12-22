import { data, Form, useActionData } from "react-router";
import { Field, FormNote, Room, Submit } from "~/components/form";
import { api, failed, text } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import type { Route } from "./+types/forgot";

export const meta: Route.MetaFunction = () => [{ title: `Forgotten password | ${brand.name}` }];

export async function action({ request }: Route.ActionArgs) {
  const email = text(await request.formData(), "email");
  const reply = await api(request, "/auth/forgot", { body: { email } });
  return reply.ok ? data({ sent: email, error: undefined, values: {} }) : failed(reply, { email });
}

export default function Forgot() {
  const result = useActionData<typeof action>();
  if (result && "sent" in result) {
    return (
      <Room colour="#ab9dff" thing="spectacles" title="Check your email">
        <p role="status" className="text-xl">If {result.sent} has an account, a link to choose a new password is on its way. It works for one hour.</p>
      </Room>
    );
  }
  return (
    <Room colour="#ab9dff" thing="spectacles" title="It happens">
      <Form method="post" className="space-y-7">
        <FormNote result={result} />
        <Field label="Email" name="email" type="email" autoComplete="email" required result={result} />
        <Submit>Send me a link</Submit>
      </Form>
    </Room>
  );
}
