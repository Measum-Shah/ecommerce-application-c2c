import { data, Form, Link, useActionData } from "react-router";
import { FormNote, Submit } from "~/components/form";
import { SellerHeader } from "~/components/seller-header";
import { api, needSeller, type Problem } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import type { Route } from "./+types/import";

export const meta: Route.MetaFunction = () => [{ title: `Import products | ${brand.name} for sellers` }];
export const loader = async ({ request }: Route.LoaderArgs) => ({ shop: await needSeller(request) });

type Result = { made?: number; problems?: { row: number; message: string }[]; error?: Problem };

export async function action({ request }: Route.ActionArgs) {
  const file = (await request.formData()).get("file");
  if (!(file instanceof File) || file.size === 0) return data<Result>({ error: { code: "bad_file", message: "Choose a CSV file first." } }, { status: 422 });
  if (file.size > 1_000_000) return data<Result>({ error: { code: "bad_file", message: "Use a file smaller than 1 MB." } }, { status: 422 });
  const reply = await api<{ made: number; problems: { row: number; message: string }[] }>(request, "/shop/products/import", { method: "POST", csv: await file.text() });
  return reply.ok ? data<Result>(reply.data) : data<Result>({ error: reply.error }, { status: reply.status });
}

const example = `title,department,condition,wear,summary,price,stock,cost,tags
Steel water bottle,Home,New,,Keeps drinks cold for a day. Holds 750 ml.,1850,40,1100,bottle;flask
Cricket bat,Play,Used,A few ball marks on the face.,Full size English willow bat. Well knocked in.,9500,1,6000,cricket;bat`;

export default function Import({ loaderData: { shop } }: Route.ComponentProps) {
  const result = useActionData<typeof action>() as Result | undefined;
  return (
    <>
      <SellerHeader shop={shop} here="products" title="Import a spreadsheet" />
      <main className="wrap max-w-5xl pb-24 pt-10">
        <Form method="post" encType="multipart/form-data" className="space-y-6">
          <FormNote result={result} />
          {result?.made !== undefined && (
            <div role="status" className="rounded-2xl bg-quiet px-6 py-5 text-lg">
              <p><strong className="font-semibold">{result.made} {result.made === 1 ? "product" : "products"} added as drafts.</strong> Add pictures, then publish them. <Link to="/seller/products" className="font-semibold underline underline-offset-4">See products</Link></p>
              {result.problems!.length > 0 && <><p className="mt-3 font-semibold">These rows were skipped:</p><ul>{result.problems!.map((p) => <li key={p.row}>Row {p.row}. {p.message}</li>)}</ul></>}
            </div>
          )}
          <label className="block text-lg font-semibold">Choose a CSV file, up to 500 products
            <input type="file" name="file" accept=".csv,text/csv" required className="mt-3 block w-full text-base font-normal file:mr-4 file:min-h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-quiet file:px-5 file:font-semibold file:text-text" />
          </label>
          <Submit tone="solid">Import</Submit>
        </Form>
        <h2 className="tight mt-16 text-4xl">How to set it out</h2>
        <p className="mt-4 text-lg">Name the columns in the first row, as in this example. Excel and Google Sheets can both save as CSV. Used things need a few words about their wear.</p>
        <pre tabIndex={0} className="mt-5 overflow-x-auto rounded-2xl bg-quiet p-5 text-sm">{example}</pre>
        <p className="mt-4"><a href={`data:text/csv;charset=utf-8,${encodeURIComponent(example)}`} download="allkind-example.csv" className="font-semibold underline underline-offset-4">Download this example</a></p>
      </main>
    </>
  );
}
