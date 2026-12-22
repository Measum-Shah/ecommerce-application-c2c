import { useEffect, useState } from "react";
import { data, Form, Link, useActionData, useNavigation } from "react-router";
import { FormNote, Submit } from "~/components/form";
import { Shelf } from "~/components/shelf";
import { api, type Problem } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import { backdrops, type Product } from "~/lib/catalog";
import type { Route } from "./+types/photo";

export const meta: Route.MetaFunction = () => [{ title: `Search with a photo | ${brand.name}` }];

type Result = { products?: Product[]; error?: Problem };

export async function action({ request }: Route.ActionArgs) {
  const photo = (await request.formData()).get("photo");
  if (!(photo instanceof File) || photo.size === 0) return data<Result>({ error: { code: "bad_upload", message: "Choose a photo first." } }, { status: 422 });
  const body = new FormData();
  body.set("photo", photo);
  const reply = await api<{ products: Product[] }>(request, "/catalog/by-photo", { method: "POST", body });
  return reply.ok ? data<Result>(reply.data) : data<Result>({ error: reply.error }, { status: reply.status });
}

export default function ByPhoto() {
  const result = useActionData<typeof action>() as Result | undefined;
  const busy = useNavigation().state !== "idle";
  const [seen, setSeen] = useState<string | null>(null);
  useEffect(() => () => { if (seen) URL.revokeObjectURL(seen); }, [seen]);
  const first = result?.products?.[0];
  return (
    <>
      <header className="pb-14 pt-28 text-ink transition-colors duration-500 md:pt-32" style={{ background: first ? backdrops[first.department] : backdrops.Play }}>
        <div className="wrap grid items-end gap-10 md:grid-cols-[1.4fr_1fr]">
          <div>
            <h1 className="wide text-[clamp(2.8rem,8vw,8rem)]">Seen something?</h1>
            <p className="mt-5 max-w-[44ch] text-xl">Take a photo of it and we'll look for things like it here. Your photo isn't kept.</p>
            <Form method="post" encType="multipart/form-data" className="mt-8 space-y-5">
              <FormNote result={result} />
              <label className="block font-semibold">Your photo
                <input type="file" name="photo" accept="image/*" required onChange={(e) => setSeen(e.target.files?.[0] ? URL.createObjectURL(e.target.files[0]) : null)} className="mt-2 block w-full text-base font-normal file:mr-4 file:min-h-12 file:cursor-pointer file:rounded-full file:border-0 file:bg-white file:px-6 file:font-semibold file:text-ink" />
              </label>
              <Submit>Find it</Submit>
            </Form>
          </div>
          {seen && <img src={seen} alt="The photo you chose" className="max-h-[42svh] w-auto rotate-2 justify-self-center rounded-xl border-[10px] border-white shadow-2xl" />}
        </div>
      </header>
      <section aria-label="Results" className={`wrap min-h-[30svh] pb-24 pt-10 ${busy ? "opacity-50" : ""}`}>
        {result?.products && (result.products.length ? <Shelf products={result.products} /> : <p role="status" className="text-2xl">Nothing here looks like that. <Link to="/find" className="font-semibold underline underline-offset-4">Look through everything</Link></p>)}
      </section>
    </>
  );
}
