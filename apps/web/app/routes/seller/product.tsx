import { Plus, X } from "lucide-react";
import { useRef, useState } from "react";
import { data, Form, Link, redirect, useActionData, useNavigation } from "react-router";
import { Field, FormNote } from "~/components/form";
import { SellerHeader } from "~/components/seller-header";
import { Button, Price } from "~/components/ui";
import { api, must, needSeller, text, type Problem } from "~/lib/api.server";
import { brand } from "~/lib/brand";
import { backdrops, departments, type Department, type Photo } from "~/lib/catalog";
import { toPaisa, toRupees, type OwnProduct } from "~/lib/seller";
import type { Route } from "./+types/product";

export const meta: Route.MetaFunction = ({ loaderData }) => [{ title: `${loaderData?.product?.title ?? "New product"} | ${brand.name} for sellers` }];

export async function loader({ request, params }: Route.LoaderArgs) {
  const shop = await needSeller(request);
  if (!params.id) return { shop, product: null };
  return { shop, ...must(await api<{ product: OwnProduct }>(request, `/shop/products/${encodeURIComponent(params.id)}`)) };
}

export async function action({ request, params }: Route.ActionArgs) {
  const form = await request.formData();
  const task = text(form, "do");
  if (task === "archived") {
    const gone = await api(request, `/shop/products/${encodeURIComponent(params.id ?? "")}/status`, { body: { status: "archived" } });
    if (gone.ok) throw redirect("/seller/products");
    return data({ error: gone.error, saved: undefined }, { status: gone.status });
  }
  let sent: object = {};
  try { sent = JSON.parse(text(form, "product")) as object; } catch { /* The API lists what is missing. */ }
  const reply = await api<{ product: OwnProduct }>(request, params.id ? `/shop/products/${encodeURIComponent(params.id)}` : "/shop/products", { method: params.id ? "PUT" : "POST", body: { ...sent, publish: task === "publish" } });
  if (!reply.ok) return data<{ error?: Problem; saved?: string }>({ error: reply.error }, { status: reply.status });
  if (!params.id) throw redirect("/seller/products");
  return data<{ error?: Problem; saved?: string }>({ saved: { live: "Saved and for sale.", review: "Saved. Someone will check it before it goes on sale.", draft: "Draft saved.", paused: "Saved. It's still paused." }[reply.data.product.status] });
}

type OptionRow = { id?: string; label: string; stock: string; cost: string; have?: number };
type Suggestion = { departments: { name: Department; sure: number }[]; tags: string[]; price: { low: number; middle: number; high: number; count: number } | null };
type Shot = Pick<Photo, "src" | "small" | "cut"> & { file: string };

async function ask<T>(url: string, body: object | FormData): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const form = body instanceof FormData;
  const response = await fetch(url, { method: "POST", headers: form ? undefined : { "content-type": "application/json" }, body: form ? body : JSON.stringify(body) }).catch(() => null);
  const reply = (await response?.json().catch(() => null)) as (T & { error?: Problem }) | null;
  return response?.ok && reply ? { ok: true, data: reply } : { ok: false, error: reply?.error?.message ?? "That didn't work. Try again." };
}

export default function Editor({ loaderData }: Route.ComponentProps) {
  return <Edit key={loaderData.product?.id ?? "new"} {...loaderData} />;
}

function Edit({ shop, product: p }: Route.ComponentProps["loaderData"]) {
  const result = useActionData<typeof action>() as { error?: Problem; saved?: string } | undefined;
  const busy = useNavigation().state !== "idle";
  const fields = result?.error?.fields ?? {};
  const [v, setV] = useState({ title: p?.title ?? "", department: (p?.department ?? "") as Department | "", condition: p?.condition ?? "New", wear: p?.wear ?? "", summary: p?.summary ?? "", price: toRupees(p?.price), was: toRupees(p?.was), optionName: p?.optionName ?? "", tags: p?.tags.join(", ") ?? "" });
  const [photos, setPhotos] = useState<Shot[]>((p?.photos ?? []).map((x) => ({ ...x, file: x.file ?? "" })));
  const [options, setOptions] = useState<OptionRow[]>(p ? p.variants.map((x) => ({ id: x.id, label: x.label, stock: "", cost: "", have: x.available })) : [{ label: "Standard", stock: "1", cost: "" }]);
  const [facts, setFacts] = useState(p?.facts.length ? p.facts : [{ name: "", value: "" }]);
  const [working, setWorking] = useState("");
  const [trouble, setTrouble] = useState("");
  const [ideas, setIdeas] = useState<Suggestion | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const many = options.length > 1 || v.optionName !== "";
  const set = (name: keyof typeof v) => (e: { target: { value: string } }) => setV((old) => ({ ...old, [name]: e.target.value }));
  const tags = v.tags.split(",").map((t) => t.trim()).filter(Boolean);
  const lower = toPaisa(v.price);

  const add = async (files: FileList | null) => {
    setTrouble("");
    for (const file of [...(files ?? [])].slice(0, 8 - photos.length)) {
      setWorking("Uploading");
      const body = new FormData();
      body.set("photo", file);
      const sent = await ask<{ photo: { file: string } }>("/seller/photos", body);
      if (!sent.ok) { setTrouble(sent.error); break; }
      const name = sent.data.photo.file;
      setPhotos((all) => [...all, { file: name, src: `/files/${name}`, small: `/files/${name.replace(".webp", "-s.webp")}`, cut: false }]);
    }
    setWorking("");
    if (picker.current) picker.current.value = "";
  };
  const cut = async (shot: Shot) => {
    setTrouble("");
    setWorking(shot.cut ? "Putting it back" : "Removing the background. This can take half a minute");
    const done = await ask<{ photo: Shot }>("/seller/assist", { task: "cut", file: shot.file, undo: shot.cut });
    setWorking("");
    if (done.ok) setPhotos((all) => all.map((x) => (x.file === shot.file ? done.data.photo : x)));
    else setTrouble(done.error);
  };
  const suggest = async () => {
    setTrouble("");
    setWorking("Looking at your words and picture");
    const done = await ask<Suggestion>("/seller/assist", { task: "suggest", title: v.title, summary: v.summary, file: photos[0]?.file || undefined, condition: v.condition, department: v.department || undefined });
    setWorking("");
    if (!done.ok) return setTrouble(done.error);
    setIdeas(done.data);
    if (!v.department && done.data.departments[0]) setV((old) => ({ ...old, department: done.data.departments[0]!.name }));
  };

  const body = {
    ...v, tags, photos: photos.map((x) => x.file), price: toPaisa(v.price), was: v.was ? toPaisa(v.was) : null, optionName: many ? v.optionName : "", wear: v.condition === "Used" ? v.wear : "",
    facts: facts.filter((f) => f.name.trim() && f.value.trim()), options: options.map((o) => ({ id: o.id, label: o.label || "Standard", stock: Number(o.stock || 0), cost: toPaisa(o.cost) })),
  };
  const formResult = result?.error ? { error: result.error } : undefined;
  const chip = "min-h-11 rounded-full border-2 border-line px-4 font-semibold hover:border-text";
  const small = "w-full border-b-2 border-line bg-transparent py-2 text-lg outline-none focus-visible:border-accent focus-visible:shadow-none focus-visible:outline-none";
  const note = (name: string) => fields[name] && <p className="mt-1.5 font-semibold"><span aria-hidden="true">✕ </span>{fields[name]}</p>;

  return (
    <>
      <SellerHeader shop={shop} here="products" title={p ? "Edit product" : "Sell something"}>{p && <p className="flex gap-6 text-lg font-semibold"><Link to={`/seller/products/${p.id}/stock`} className="underline underline-offset-4">Stock</Link>{p.status === "live" && <Link to={`/p/${p.slug}`} className="underline underline-offset-4">See it in the shop</Link>}</p>}</SellerHeader>
      <Form method="post" className="wrap grid gap-x-[7vw] gap-y-14 pb-24 pt-12 lg:grid-cols-[1fr_1.1fr]">
        <input type="hidden" name="product" value={JSON.stringify(body)} />
        <div>
          <FormNote result={formResult} />
          <h2 className="tight mb-4 text-4xl">Pictures</h2>
          <div className="grid min-h-72 place-items-center rounded-[2rem] p-8" style={{ background: v.department ? backdrops[v.department] : "var(--quiet)" }}>
            {photos[0] ? <img src={photos[0].src} alt="First picture" className={`max-h-96 w-auto max-w-full object-contain ${photos[0].cut ? "lift" : "rounded-xl"}`} /> : <p className="max-w-[22ch] text-center text-xl text-muted">Buyers look at the first picture before anything else.</p>}
          </div>
          <ul className="mt-4 flex flex-wrap gap-4">
            {photos.map((shot, i) => (
              <li key={shot.file || shot.src} className="w-28 text-sm">
                <span className="grid h-24 place-items-center rounded-xl bg-quiet p-1"><img src={shot.small} alt={`Picture ${i + 1}`} className="max-h-full w-auto object-contain" /></span>
                <span className="flex flex-col items-start font-semibold">
                  {shot.file && <button type="button" onClick={() => void cut(shot)} disabled={Boolean(working)} className="min-h-8 underline underline-offset-2 disabled:opacity-40">{shot.cut ? "Bring back background" : "Remove background"}</button>}
                  {i > 0 && <button type="button" onClick={() => setPhotos((all) => [shot, ...all.filter((x) => x !== shot)])} className="min-h-8 underline underline-offset-2">Make it first</button>}
                  <button type="button" onClick={() => setPhotos((all) => all.filter((x) => x !== shot))} className="min-h-8 underline underline-offset-2">Remove<span className="sr-only"> picture {i + 1}</span></button>
                </span>
              </li>
            ))}
          </ul>
          <label className="mt-4 block font-semibold">Add pictures, up to 8
            <input ref={picker} type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={Boolean(working) || photos.length >= 8} onChange={(e) => void add(e.target.files)} className="mt-2 block w-full text-base font-normal file:mr-4 file:min-h-11 file:cursor-pointer file:rounded-full file:border-0 file:bg-quiet file:px-5 file:font-semibold file:text-text" />
          </label>
          {note("photos")}

          <div className="mt-10 rounded-[2rem] bg-quiet p-7">
            <h2 className="tight text-4xl">Need a hand?</h2>
            <p className="mt-2">We can read your name, description and first picture, then suggest a department, search words and a price.</p>
            <Button tone="line" className="mt-4" disabled={Boolean(working) || v.title.trim().length < 3} onClick={() => void suggest()}>Suggest</Button>
            {v.title.trim().length < 3 && <p className="mt-2 text-muted">Name the product first.</p>}
            {ideas && (
              <div role="status" className="mt-6 space-y-5">
                {ideas.departments.length > 0 && <div><p className="font-semibold">Department</p><div className="mt-2 flex flex-wrap gap-2">{ideas.departments.map((d) => <button key={d.name} type="button" aria-pressed={v.department === d.name} onClick={() => setV((o) => ({ ...o, department: d.name }))} className={`${chip} ${v.department === d.name ? "!border-text bg-text text-page" : ""}`}>{d.name}</button>)}</div></div>}
                {ideas.tags.filter((t) => !tags.includes(t)).length > 0 && <div><p className="font-semibold">Search words</p><div className="mt-2 flex flex-wrap gap-2">{ideas.tags.filter((t) => !tags.includes(t)).map((t) => <button key={t} type="button" onClick={() => setV((o) => ({ ...o, tags: [...tags, t].join(", ") }))} className={chip}>+ {t}</button>)}</div></div>}
                <p>{ideas.price ? <>Similar things here cost <Price paisa={ideas.price.low} className="font-semibold" /> to <Price paisa={ideas.price.high} className="font-semibold" />. The middle of {ideas.price.count} is <Price paisa={ideas.price.middle} className="font-semibold" />.</> : "There aren't enough similar things here yet to suggest a price."}</p>
              </div>
            )}
          </div>
          <p role="status" aria-live="polite" className="mt-4 min-h-6 font-semibold">{working ? `${working}…` : trouble && <span className="text-link">{trouble}</span>}</p>
        </div>

        <div className="space-y-9">
          <Field label="Name" name="title" big required minLength={3} maxLength={80} value={v.title} onChange={set("title")} result={formResult} />
          <fieldset><legend className="font-semibold">Department</legend>
            <div className="mt-2 flex flex-wrap gap-2">{departments.map((d) => <label key={d} className="flex min-h-11 cursor-pointer items-center rounded-full border-2 border-line px-4 font-semibold hover:border-text has-checked:border-text has-checked:text-ink has-focus-visible:outline-3 has-focus-visible:outline-accent" style={v.department === d ? { background: backdrops[d] } : undefined}><input type="radio" name="department" value={d} checked={v.department === d} onChange={set("department")} className="sr-only" />{d}</label>)}</div>{note("department")}
          </fieldset>
          <fieldset><legend className="font-semibold">Condition</legend>
            <div className="mt-2 flex gap-2">{(["New", "Used"] as const).map((c) => <label key={c} className="flex min-h-11 cursor-pointer items-center rounded-full border-2 border-line px-5 font-semibold hover:border-text has-checked:border-text has-checked:bg-text has-checked:text-page has-focus-visible:outline-3 has-focus-visible:outline-accent"><input type="radio" name="condition" value={c} checked={v.condition === c} onChange={set("condition")} className="sr-only" />{c}</label>)}</div>
          </fieldset>
          {v.condition === "Used" && <Field label="How worn is it?" name="wear" required maxLength={300} value={v.wear} onChange={set("wear")} result={formResult} hint="Be honest about marks and faults. It saves you returns." />}
          <Field label="Description" name="summary" area required maxLength={1000} value={v.summary} onChange={set("summary")} result={formResult} />
          <div className="grid gap-8 sm:grid-cols-2">
            <Field label="Price in Rs" name="price" inputMode="decimal" required value={v.price} onChange={set("price")} result={formResult} hint={lower ? `You keep Rs ${Math.round(lower * 0.9 / 100).toLocaleString("en-US")} after our 10%.` : undefined} />
            <Field label="Old price, if it's reduced" name="was" inputMode="decimal" value={v.was} onChange={set("was")} result={formResult} />
          </div>

          <fieldset>
            <legend className="tight text-4xl">{many ? "Options and stock" : "Stock"}</legend>
            {many && <div className="mt-4"><Field label="What do buyers choose?" name="optionName" maxLength={20} placeholder="Size" value={v.optionName} onChange={set("optionName")} result={formResult} /></div>}
            <ul className="mt-4 space-y-3">
              {options.map((o, i) => {
                const change = (k: "label" | "stock" | "cost") => (e: { target: { value: string } }) => setOptions((all) => all.map((x, n) => (n === i ? { ...x, [k]: e.target.value } : x)));
                return (
                  <li key={o.id ?? i} className="flex items-end gap-4">
                    {many && <label className="flex-1 text-sm font-semibold">{v.optionName || "Option"}<input value={o.label} maxLength={30} required onChange={change("label")} className={small} /></label>}
                    {o.id ? <p className="flex-1 pb-2">{o.have} in stock</p> : (
                      <><label className="w-28 text-sm font-semibold">How many<input type="number" min={0} max={999999} value={o.stock} onChange={change("stock")} className={small} /></label><label className="w-36 text-sm font-semibold">Cost you, Rs each<input inputMode="decimal" value={o.cost} onChange={change("cost")} className={small} /></label></>
                    )}
                    {many && options.length > 1 && <button type="button" aria-label={`Remove option ${o.label}`} onClick={() => setOptions((all) => all.filter((_, n) => n !== i))} className="grid size-11 place-items-center rounded-full hover:bg-quiet"><X className="size-4" /></button>}
                  </li>
                );
              })}
            </ul>
            {note("options")}
            {p && <p className="mt-2 text-muted">Counts change on the <Link to={`/seller/products/${p.id}/stock`} className="underline underline-offset-4">stock page</Link>, so every change is recorded.</p>}
            <button type="button" onClick={() => { if (!many) { setV((o) => ({ ...o, optionName: "Size" })); setOptions((all) => all.map((x) => ({ ...x, label: x.label === "Standard" ? "" : x.label }))); } setOptions((all) => [...all, { label: "", stock: "1", cost: all[0]?.cost ?? "" }]); }} className="mt-3 flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4"><Plus className="size-4" />{many ? "Add an option" : "It comes in sizes, colours or other options"}</button>
          </fieldset>

          <fieldset>
            <legend className="tight text-4xl">Details</legend>
            <ul className="mt-3 space-y-2">
              {facts.map((f, i) => {
                const change = (k: "name" | "value") => (e: { target: { value: string } }) => setFacts((all) => all.map((x, n) => (n === i ? { ...x, [k]: e.target.value } : x)));
                return <li key={i} className="grid grid-cols-[1fr_1.6fr] gap-4"><input aria-label={`Detail ${i + 1} name`} placeholder="Weight" maxLength={40} value={f.name} onChange={change("name")} className={small} /><input aria-label={`Detail ${i + 1} value`} placeholder="1.4 kg" maxLength={120} value={f.value} onChange={change("value")} className={small} /></li>;
              })}
            </ul>
            {facts.length < 12 && <button type="button" onClick={() => setFacts((all) => [...all, { name: "", value: "" }])} className="mt-3 flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4"><Plus className="size-4" />Add a detail</button>}
          </fieldset>
          <Field label="Search words, with commas between them" name="tags" value={v.tags} onChange={set("tags")} result={formResult} hint="Other names for it, in English or Roman Urdu." />

          <div className="sticky bottom-0 z-10 -mx-3 flex flex-wrap items-center gap-3 bg-page px-3 py-4">
            <Button type="submit" name="do" value="publish" disabled={busy || Boolean(working)}>{p?.status === "live" ? "Save changes" : "Publish"}</Button>
            {p?.status !== "live" && <Button type="submit" tone="line" name="do" value="draft" disabled={busy || Boolean(working)}>{p?.status === "paused" ? "Save, keep paused" : "Save as draft"}</Button>}
            {result?.saved && !busy && <p role="status" className="font-semibold text-good">{result.saved}</p>}
          </div>
          {p && <details><summary className="inline-flex min-h-11 cursor-pointer items-center text-muted underline underline-offset-4">Delete this product</summary><p className="mb-3 mt-1">It disappears from your shop. Past orders keep their records. This can't be undone.</p><Button type="submit" formNoValidate tone="line" name="do" value="archived">Delete it</Button></details>}
        </div>
      </Form>
    </>
  );
}
