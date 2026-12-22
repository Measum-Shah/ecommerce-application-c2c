import sharp from "sharp";
import { afterAll, beforeAll, expect, test } from "vitest";
import { connect, disconnect } from "../src/db.ts";
import { wordScore, queryGroups } from "../src/lib/search.ts";
import { Product } from "../src/models/product.ts";
import { StockMove } from "../src/models/stock.ts";
import { parseCsv, toCsv } from "../src/services/csv.ts";
import { adminUser, browser, seller, type Browser } from "./help.ts";

beforeAll(async () => { await connect(); });
afterAll(async () => { await disconnect(); });

let admin: Browser;
export async function openSeller(name: string) {
  const s = await seller(name);
  admin ??= (await adminUser()).b;
  await admin.post(`/admin/shops/${s.shop.id}/decision`).send({ decision: "approve" }).expect(200);
  return s;
}
const jpg = (await sharp({ create: { width: 300, height: 300, channels: 3, background: "#456" } }).jpeg().toBuffer());
const upload = async (b: Browser) => (await b.post("/photos").attach("photo", jpg, "a.jpg")).body.photo.file as string;
const lamp = { title: "Brass reading lamp", department: "Home", condition: "New", summary: "A heavy lamp for reading in bed.", price: 450000, options: [{ label: "Standard", stock: 5, cost: 200000 }] };
/** Adds up a product's history and compares it with its counts. */
async function agrees(id: string) {
  const p = (await Product.findById(id))!;
  for (const v of p.variants) {
    const moves = await StockMove.find({ variantId: v._id });
    for (const k of ["available", "reserved", "damaged"] as const) expect(moves.reduce((n, m) => n + m[k], 0)).toBe(v[k]);
  }
}

test("a seller drafts, publishes and pauses, and buyers only see what is live", async () => {
  const s = await openSeller("Lamp Room");
  const none = await s.b.post("/shop/products").send({ ...lamp, publish: true });
  expect(none.body.error.fields.photos).toBeTruthy();
  const made = await s.b.post("/shop/products").send(lamp);
  expect([made.status, made.body.product.status, made.body.product.variants[0].available]).toEqual([201, "draft", 5]);
  const { id, slug } = made.body.product;
  await browser().get(`/catalog/products/${slug}`).expect(404);
  const live = await s.b.put(`/shop/products/${id}`).send({ ...lamp, options: [{ id: made.body.product.variants[0].id, label: "Standard" }], photos: [await upload(s.b)], publish: true });
  expect([live.status, live.body.product.status, live.body.product.variants[0].available]).toEqual([200, "live", 5]);
  const seen = await browser().get(`/catalog/products/${slug}`).expect(200);
  expect(seen.body.product).toMatchObject({ name: "Brass reading lamp", price: 450000, options: [{ stock: 5 }] });
  expect(JSON.stringify(seen.body.product)).not.toMatch(/cost|200000|reserved/);
  await s.b.post(`/shop/products/${id}/status`).send({ status: "paused" }).expect(200);
  await browser().get(`/catalog/products/${slug}`).expect(404);
  await agrees(id);
});

test("banned products are stopped, unclear ones wait for an admin", async () => {
  const s = await openSeller("Odd Things");
  const photos = [await upload(s.b)];
  expect((await s.b.post("/shop/products").send({ ...lamp, title: "9mm p1stol", photos, publish: true })).body.error.message).toBe("This can't be sold on Allkind.");
  expect((await s.b.post("/shop/products").send({ ...lamp, tags: ["dildo"], photos })).status).toBe(422);
  const held = await s.b.post("/shop/products").send({ ...lamp, title: "Decorative sword", photos, publish: true });
  expect(held.body.product.status).toBe("review");
  const { id, slug } = held.body.product;
  expect((await admin.get("/admin/products")).body.products.map((p: { id: string }) => p.id)).toContain(id);
  await admin.post(`/admin/products/${id}/decision`).send({ decision: "approve" }).expect(200);
  await browser().get(`/catalog/products/${slug}`).expect(200);
  // Editing a live product into something banned doesn't work either.
  await s.b.put(`/shop/products/${id}`).send({ ...lamp, title: "Loaded rifle", options: [{ id: held.body.product.variants[0].id, label: "Standard" }], photos }).expect(422);
});

test("suspending a shop hides its products, reopening brings them back", async () => {
  const s = await openSeller("Now You See");
  const { slug } = (await s.b.post("/shop/products").send({ ...lamp, photos: [await upload(s.b)], publish: true })).body.product;
  await admin.post(`/admin/shops/${s.shop.id}/decision`).send({ decision: "suspend", reason: "Test" });
  await browser().get(`/catalog/products/${slug}`).expect(404);
  await s.b.post("/shop/products").send(lamp).expect(403);
  await admin.post(`/admin/shops/${s.shop.id}/decision`).send({ decision: "approve" });
  await browser().get(`/catalog/products/${slug}`).expect(200);
});

test("stock keeps a full history and an average cost", async () => {
  const s = await openSeller("Counting House");
  const p = (await s.b.post("/shop/products").send(lamp)).body.product;
  const move = (body: object) => s.b.post(`/shop/products/${p.id}/stock`).send({ variantId: p.variants[0].id, ...body });
  await move({ kind: "bought", units: 15, unitCost: 240000 }).expect(200);
  await move({ kind: "damaged", units: 2 }).expect(200);
  expect((await move({ kind: "corrected", units: -1 })).body.error.fields.note).toBeTruthy();
  const after = await move({ kind: "corrected", units: -1, note: "Counted again" });
  expect(after.body.product.variants[0]).toMatchObject({ available: 17, damaged: 2, cost: 230000 }); // (5 x 2,000 + 15 x 2,400) / 20
  await move({ kind: "damaged", units: 99 }).expect(409);
  const { moves } = (await s.b.get(`/shop/products/${p.id}/stock`)).body;
  expect(moves.map((m: { kind: string }) => m.kind)).toEqual(["corrected", "damaged", "bought", "bought"]);
  await agrees(p.id);
  await expect(StockMove.deleteMany({})).rejects.toThrow();
});

test("nobody can see or change another shop's products", async () => {
  const mine = await openSeller("Mine");
  const other = await openSeller("Theirs");
  const p = (await mine.b.post("/shop/products").send(lamp)).body.product;
  await other.b.get(`/shop/products/${p.id}`).expect(404);
  await other.b.put(`/shop/products/${p.id}`).send(lamp).expect(404);
  await other.b.post(`/shop/products/${p.id}/stock`).send({ variantId: p.variants[0].id, kind: "bought", units: 5 }).expect(404);
  await other.b.post("/shop/products").send({ ...lamp, photos: [await upload(mine.b)] }).expect(422);
  expect((await other.b.get("/shop/products")).body.products).toEqual([]);
});

test("mistakes are pointed out", async () => {
  const s = await openSeller("Fussy");
  const bad = await s.b.post("/shop/products").send({ ...lamp, condition: "Used", was: 100, options: [{ label: "S" }, { label: "s" }] });
  expect(Object.keys(bad.body.error.fields).sort()).toEqual(["optionName", "options", "was", "wear"]);
  const p = (await s.b.post("/shop/products").send({ ...lamp, optionName: "Size", options: [{ label: "S", stock: 2 }, { label: "M" }] })).body.product;
  const drop = await s.b.put(`/shop/products/${p.id}`).send({ ...lamp, optionName: "Size", options: [{ id: p.variants[1].id, label: "M" }] });
  expect(drop.body.error.fields.options).toMatch(/still has stock/);
});

test("a spreadsheet becomes drafts, and bad rows are explained", async () => {
  const s = await openSeller("Bulk");
  const csv = 'Title,Department,Condition,Wear,Summary,Price,Stock,Cost\n"Kettle, steel",home,New,,"Boils water, quickly.","Rs 2,500",4,1500\nOld kettle,Home,used,,A kettle that has been used.,900,1,\nRevolver,Tools,New,,A nice shiny revolver.,900,1,\n';
  const res = await s.b.post("/shop/products/import").set("content-type", "text/csv").send(csv);
  expect(res.body.made).toBe(1);
  expect(res.body.problems.map((p: { row: number }) => p.row)).toEqual([3, 4]);
  expect((await s.b.get("/shop/products")).body.products[0]).toMatchObject({ title: "Kettle, steel", price: 250000, status: "draft", variants: [{ available: 4, cost: 150000 }] });
});

test("csv survives quotes and line breaks, and can't smuggle formulas", () => {
  const rows = [["a", 'say "hi"'], ["two\nlines", "c,d"]];
  expect(parseCsv(toCsv(rows))).toEqual(rows);
  expect(toCsv([["=1+1", -5]])).toContain("'=1+1,-5");
});

test("search handles typos and Roman Urdu, and needs every word", () => {
  const s = (q: string) => wordScore(queryGroups(q), "Rubber boots", "Rubber boots Wear New shoes footwear rain green");
  for (const q of ["boots", "joota", "ruber boots", "bootz", "hara joota", "rub"]) expect(s(q), q).toBeGreaterThan(0);
  for (const q of ["camera", "red boots", "kitab", "robot"]) expect(s(q), q).toBe(0);
});

test("the catalog searches, filters and sorts", async () => {
  const s = await openSeller("Findable");
  const photos = [await upload(s.b)];
  for (const [title, price] of [["Zebrano stool", 300000], ["Zebrano bench", 900000]] as const) await s.b.post("/shop/products").send({ ...lamp, title, price, photos, publish: true }).expect(201);
  const names = async (q: string) => (await browser().get(`/catalog/products?${q}`)).body.products.map((p: { name: string }) => p.name);
  expect(await names("q=zebrano&sort=dearest")).toEqual(["Zebrano bench", "Zebrano stool"]);
  expect(await names("q=zebreno&max=500000")).toEqual(["Zebrano stool"]);
  expect(await names("q=zebrano&department=Books")).toEqual([]);
  expect((await names(`shop=${s.shop.id}`)).length).toBe(2);
});
