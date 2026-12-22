import { data, Form, redirect, useActionData } from "react-router";
import { Field, FormNote, Submit } from "~/components/form";
import { SellerHeader } from "~/components/seller-desk";
import { api, needUser, text, type Problem } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import type { Route } from "./+types/shop";

export const meta: Route.MetaFunction = () => [{ title: `Your shop | ${brand.name} for sellers` }];

export async function loader({ request }: Route.LoaderArgs) {
  const { shop } = await needUser(request);
  if (!shop) throw redirect("/seller/open");
  return { shop };
}

const answer = (task: string, message?: string, error?: Problem, values: Record<string, string> = {}, status = 200) => data({ task, message, error, values }, { status });

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  if (text(form, "do") === "logo") {
    const photo = form.get("photo");
    if (!(photo instanceof File) || photo.size === 0) return answer("logo", undefined, { code: "bad_upload", message: "Choose a picture first." }, {}, 422);
    const body = new FormData();
    body.set("photo", photo);
    const sent = await api<{ photo: { file: string } }>(request, "/photos", { method: "POST", body });
    if (!sent.ok) return answer("logo", undefined, sent.error, {}, sent.status);
    const saved = await api(request, "/shop", { method: "PATCH", body: { logo: sent.data.photo.file } });
    return saved.ok ? answer("logo", "Picture saved.") : answer("logo", undefined, saved.error, {}, saved.status);
  }
  const values = { name: text(form, "name"), city: text(form, "city"), about: text(form, "about") };
  const reply = await api(request, "/shop", { method: "PATCH", body: values });
  return reply.ok ? answer("details", "Saved.") : answer("details", undefined, reply.error, values, reply.status);
}

export default function ShopSettings({ loaderData: { shop } }: Route.ComponentProps) {
  const result = useActionData<typeof action>();
  const of = (task: string) => (result?.task === task ? result : undefined);
  const locked = shop.status === "suspended";
  return (
    <>
      <SellerHeader shop={shop} here="shop" title={shop.name} />
      <main className="wrap grid gap-x-[8vw] gap-y-16 py-16 lg:grid-cols-[1.3fr_1fr]">
        <Form method="post" className="space-y-8">
          <FormNote result={of("details")} />
          <fieldset disabled={locked} className="space-y-8">
            <Field label="Shop name" name="name" big required minLength={2} maxLength={40} defaultValue={shop.name} result={of("details")} />
            <Field label="City" name="city" required maxLength={60} defaultValue={shop.city} result={of("details")} />
            <Field label="What you sell" name="about" area required maxLength={300} defaultValue={shop.about} result={of("details")} />
          </fieldset>
          {locked ? <p className="text-lg">This shop is suspended, so it can't be changed. Reason: {shop.reason}</p> : (
            <div className="flex flex-wrap items-center gap-5">
              <Submit tone="solid" value="details">{shop.status === "rejected" ? "Save and send again" : "Save"}</Submit>
              {of("details")?.message && <p role="status" className="font-semibold text-good">{of("details")!.message}</p>}
            </div>
          )}
        </Form>
        <Form method="post" encType="multipart/form-data" className="space-y-6">
          <h2 className="tight text-4xl">Shop picture</h2>
          {shop.logo ? <img src={`/files/${shop.logo}`} alt={`Picture of ${shop.name}`} className="size-56 rounded-full object-cover" /> : <div className="grid size-56 place-items-center rounded-full bg-quiet"><span className="wide text-8xl">{shop.name.charAt(0)}</span></div>}
          <FormNote result={of("logo")} />
          {!locked && (
            <>
              <label className="block font-semibold">Choose a JPG, PNG or WebP
                <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" required className="mt-3 block w-full text-base font-normal file:mr-4 file:min-h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-quiet file:px-5 file:font-semibold file:text-text" />
              </label>
              <div className="flex flex-wrap items-center gap-5">
                <Submit tone="line" value="logo">Upload picture</Submit>
                {of("logo")?.message && <p role="status" className="font-semibold text-good">{of("logo")!.message}</p>}
              </div>
            </>
          )}
        </Form>
      </main>
    </>
  );
}
