import { Form, Link, redirect, useActionData } from "react-router";
import { Field, FormNote, Room, Submit } from "~/components/form";
import { buttonClass } from "~/components/ui";
import { api, failed, needUser, text } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import type { Route } from "./+types/open";

export const meta: Route.MetaFunction = () => [{ title: `Open a shop | ${brand.name}` }];

export async function loader({ request }: Route.LoaderArgs) {
  const { user, shop } = await needUser(request);
  if (user.role === "admin") throw redirect("/admin");
  if (shop) throw redirect("/seller");
  return { user };
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const values = { name: text(form, "name"), city: text(form, "city"), about: text(form, "about") };
  const reply = await api(request, "/shop", { body: values });
  if (!reply.ok) return failed(reply, values);
  throw redirect("/seller");
}

export default function OpenShop({ loaderData: { user } }: Route.ComponentProps) {
  const result = useActionData<typeof action>();
  return (
    <Room colour="#ffd21f" thing="desk-lamp" title="Open your shop">
      {user.verified ? (
        <Form method="post" className="space-y-8">
          <FormNote result={result} />
          <Field label="Shop name" name="name" big required minLength={2} maxLength={40} autoComplete="organization" result={result} />
          <Field label="City" name="city" required maxLength={60} autoComplete="address-level2" result={result} />
          <Field label="What do you sell?" name="about" area required maxLength={300} result={result} hint="One or two sentences. Buyers will read this." />
          <Submit>Send for approval</Submit>
        </Form>
      ) : (
        <>
          <p className="text-xl">First, confirm your email address. We sent a link to {user.email}.</p>
          <p className="mt-7"><Link to="/account" className={buttonClass("ink")}>Send the link again</Link></p>
        </>
      )}
      <p className="mt-10 text-lg"><Link to="/seller/example" className="font-semibold underline underline-offset-4">See what a selling day looks like</Link></p>
    </Room>
  );
}
