import http from "node:http";
import sharp from "sharp";
import { afterAll, beforeAll, expect, test } from "vitest";
import { connect, disconnect } from "../src/db.ts";
import { codeAt, checkCode, newSecret, stepNow } from "../src/lib/two-step.ts";
import { Report } from "../src/models/talk.ts";
import { known, readNew } from "../src/services/ai.ts";
import { dailyRate, orderUpTo } from "../src/services/forecast.ts";
import { adminUser, browser, PASSWORD, seller, type Browser } from "./help.ts";

/* A stand-in for the AI service with four ideas: sitting, drilling, music, and everything else. */
const ideas = [/chair|sofa|sit/i, /drill|hole/i, /guitar|ukulele|music/i];
const idea = (t: string) => { const v = ideas.map((r) => (r.test(t) ? 1 : 0)); return v.some(Boolean) ? [...v, 0] : [0, 0, 0, 1]; };
const colour = async (bytes: Buffer) => { const { channels } = await sharp(bytes).stats(); const v = channels.slice(0, 3).map((c) => c.mean + 1); const size = Math.hypot(...v); return v.map((n) => n / size); };
let up = true;
const fake = http.createServer(async (req, res) => {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const body = Buffer.concat(chunks);
  if (!up) return res.destroy();
  if (req.url === "/health") return res.end('{"state":"ready"}');
  if (req.url === "/meaning") return res.end(JSON.stringify({ vectors: (JSON.parse(body.toString()) as { texts: string[] }).texts.map(idea) }));
  if (req.url === "/looks") return res.end(JSON.stringify({ vector: await colour(body) }));
  if (req.url === "/sort") return res.end(JSON.stringify({ departments: [{ name: "Tools", score: 1 }], label: "power tool" }));
  res.end(await sharp({ create: { width: 200, height: 200, channels: 4, background: "#0000" } }).composite([{ input: { create: { width: 80, height: 100, channels: 4, background: "#f00" } } }]).png().toBuffer());
});
let admin: Browser;
beforeAll(async () => { await new Promise<void>((r) => fake.listen(4909, r)); await connect(); admin = (await adminUser()).b; });
afterAll(async () => { fake.close(); await disconnect(); });

const paint = (background: string) => sharp({ create: { width: 90, height: 90, channels: 3, background } }).jpeg().toBuffer();
async function shop(name: string) {
  const s = await seller(name);
  await admin.post(`/admin/shops/${s.shop.id}/decision`).send({ decision: "approve" }).expect(200);
  const sell = async (title: string, background: string, price = 100000) => {
    const file = (await s.b.post("/photos").attach("photo", await paint(background), "a.jpg")).body.photo.file as string;
    return (await s.b.post("/shop/products").send({ title, department: "Home", condition: "New", summary: "Something worth having.", price, photos: [file], options: [{ label: "Standard", stock: 5 }], publish: true }).expect(201)).body.product as { id: string; slug: string; photos: { file: string }[] };
  };
  return { ...s, sell };
}
const titles = (r: { body: { products: { name: string }[] } }) => r.body.products.map((p) => p.name);

test("searches by meaning, by photo, and still works when the AI service is gone", async () => {
  const s = await shop("Smart");
  await s.sell("Oak chair", "#0a0"); await s.sell("Cordless drill", "#00f"); await s.sell("Small ukulele", "#f80");
  while (await readNew());
  expect(titles(await browser().get("/catalog/products?q=somewhere to sit"))).toEqual(["Oak chair"]);
  expect(titles(await browser().get("/catalog/products?q=drill"))[0]).toBe("Cordless drill");
  const seen = await browser().post("/catalog/by-photo").attach("photo", await paint("#00e"), "x.jpg").expect(200);
  expect(titles(seen)[0]).toBe("Cordless drill");
  await browser().post("/catalog/by-photo").attach("photo", Buffer.from("not a photo"), "x.jpg").expect(422);

  up = false;
  const words = await browser().get("/catalog/products?q=drill").expect(200);
  expect(titles(words)).toContain("Cordless drill");
  await browser().post("/catalog/by-photo").attach("photo", await paint("#00e"), "x.jpg").expect(503);
  up = true;
});

test("a changed listing is read again", async () => {
  const s = await shop("Changing");
  const p = await s.sell("Old sofa", "#ccc");
  await new Promise((r) => setTimeout(r, 5100)); // the client waits this long before asking a failed service again
  while (await readNew());
  expect(known.get(p.id)!.text[0]).toBe(1);
  await s.b.put(`/shop/products/${p.id}`).send({ title: "Old guitar", department: "Play", condition: "New", summary: "Something worth having.", price: 100000, photos: [p.photos[0]!.file], options: [{ id: (await s.b.get(`/shop/products/${p.id}`)).body.product.variants[0].id, label: "Standard" }] }).expect(200);
  while (await readNew());
  expect([...known.get(p.id)!.text]).toEqual([0, 0, 1, 0]);
});

test("ideas for a listing, and cut-outs that can be undone", async () => {
  const s = await shop("Helper");
  for (const [i, price] of [100000, 200000, 300000].entries()) await s.sell(`Chair ${i}`, "#123", price);
  while (await readNew());
  const { body } = await s.b.post("/shop/products/suggest").send({ title: "Garden chair", summary: "" }).expect(200);
  expect(body.departments[0].name).toBeTruthy();
  expect(body.price.count).toBeGreaterThanOrEqual(3);
  expect(body.price.low).toBeLessThan(body.price.high);

  const file = (await s.b.post("/photos").attach("photo", await paint("#fff"), "a.jpg")).body.photo.file;
  const cut = (await s.b.post("/shop/products/cut").send({ file }).expect(200)).body.photo;
  expect(cut).toMatchObject({ cut: true, width: 80, height: 100, file });
  await browser().get(cut.src).expect(200);
  expect((await s.b.post("/shop/products/cut").send({ file, undo: true })).body.photo).toMatchObject({ cut: false, width: 90 });
  await browser().get(cut.src).expect(404);
  await (await shop("Other")).b.post("/shop/products/cut").send({ file }).expect(404);
});

test("the same picture in two shops is brought to an admin", async () => {
  const [a, b] = [await shop("Original"), await shop("Copycat")];
  await a.sell("Rare thing", "#7a1"); while (await readNew());
  const copy = await b.sell("Rare thing too", "#7a1"); while (await readNew());
  expect(await Report.countDocuments({ productId: copy.id, automatic: true })).toBe(1);
  expect((await admin.get("/admin/reports")).body.reports.some((r: { productId: string }) => r.productId === copy.id)).toBe(true);
});

test("forecasts follow recent sales more than old ones", () => {
  const steady = Array.from({ length: 56 }, (_, daysAgo) => ({ daysAgo, units: 2 }));
  expect(dailyRate(steady)).toBeCloseTo(2);
  const rising = steady.map((s) => ({ ...s, units: s.daysAgo < 14 ? 4 : 1 }));
  const falling = steady.map((s) => ({ ...s, units: s.daysAgo < 14 ? 1 : 4 }));
  expect(dailyRate(rising)).toBeGreaterThan(dailyRate(falling));
  expect(dailyRate([{ daysAgo: 1, units: 7 }], 3)).toBeLessThan(1.3); // one good day isn't a trend
  expect(orderUpTo(1, 0)).toBe(38);
  expect(orderUpTo(1, 100)).toBe(0);
});

test("two-step codes match the published example, and work once", () => {
  // RFC 6238 test secret "12345678901234567890" at 59 seconds.
  expect(codeAt("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 1)).toBe("287082");
  const secret = newSecret();
  const code = codeAt(secret, stepNow());
  const step = checkCode(secret, code)!;
  expect(step).toBeTruthy();
  expect(checkCode(secret, code, step)).toBeNull();
});

test("an admin with two-step login needs both the password and a code", async () => {
  const { b, email } = await adminUser();
  const { secret } = (await b.get("/auth/two-step")).body;
  await b.post("/auth/two-step/on").send({ code: "000000" }).expect(422);
  await b.post("/auth/two-step/on").send({ code: codeAt(secret, stepNow()) }).expect(200);
  const login = (code?: string) => browser().post("/auth/login").send({ email, password: PASSWORD, code });
  expect((await login()).body.error.code).toBe("code_needed");
  expect((await login(codeAt(secret, stepNow()))).body.error.code).toBe("code_wrong"); // already used to turn it on
  await login(codeAt(secret, stepNow() + 1)).expect(200);
  expect(JSON.stringify((await b.get("/auth/me")).body)).not.toContain(secret);
});
