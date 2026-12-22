import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { afterAll, beforeAll, expect, test } from "vitest";
import { connect, disconnect } from "../src/db.ts";
import { op } from "../src/lib/db-helpers.ts";
import { Entry } from "../src/models/ledger.ts";
import { Order, Part, Return } from "../src/models/order.ts";
import { Product } from "../src/models/product.ts";
import { StockMove } from "../src/models/stock.ts";
import { balances, shopAccount } from "../src/services/ledger.ts";
import { expireUnpaid } from "../src/services/orders.ts";
import { adminUser, browser, seller, verified, type Browser } from "./help.ts";

let admin: Browser;
beforeAll(async () => { await connect(); admin = (await adminUser()).b; });
/* Whatever these tests did, the books must balance and every count must match its history. */
afterAll(async () => {
  expect([...(await balances()).values()].reduce((n, v) => n + v, 0)).toBe(0);
  for (const p of await Product.find()) for (const v of p.variants) {
    const moves = await StockMove.find({ variantId: v._id });
    for (const k of ["available", "reserved", "damaged"] as const) expect(moves.reduce((n, m) => n + m[k], 0), `${p.title} ${k}`).toBe(v[k]);
  }
  const all = await balances();
  const waiting = await Part.find({ payment: "online", status: op({ $in: ["placed", "packed", "shipped"] }) });
  expect(all.get("held") ?? 0).toBe(waiting.reduce((n, p) => n + p.goods + p.delivery, 0));
  await disconnect();
});

const jpg = await sharp({ create: { width: 50, height: 50, channels: 3, background: "#456" } }).jpeg().toBuffer();
async function stall(name: string, price: number, stock: number, delivery = 20000) {
  const s = await seller(name);
  await admin.post(`/admin/shops/${s.shop.id}/decision`).send({ decision: "approve" }).expect(200);
  await s.b.patch("/shop").send({ delivery }).expect(200);
  const file = (await s.b.post("/photos").attach("photo", jpg, "a.jpg")).body.photo.file;
  const p = (await s.b.post("/shop/products").send({ title: `${name} thing`, department: "Home", condition: "New", summary: "Something worth having.", price, photos: [file], options: [{ label: "Standard", stock, cost: Math.round(price / 2) }], publish: true })).body.product;
  return { ...s, id: p.id as string, slug: p.slug as string, option: p.variants[0].id as string, price, delivery };
}
type Stall = Awaited<ReturnType<typeof stall>>;
const address = { name: "Hina Aslam", phone: "0300 123-4567", city: "Lahore", street: "House 4, Street 9, Model Town" };
const cart = (lines: [Stall, number][], more: object = {}) => ({ key: randomUUID(), items: lines.map(([s, qty]) => ({ productId: s.id, optionId: s.option, qty })), address, payment: "cash", expected: lines.reduce((n, [s, q]) => n + s.price * q + s.delivery, 0), ...more });
const get = async (b: Browser, number: number) => (await b.get(`/orders/${number}`).expect(200)).body.order;
const move = (s: Stall, id: string, body: object) => s.b.post(`/shop/desk/orders/${id}/move`).send(body);
const deliver = async (s: Stall, id: string) => { for (const b of [{ to: "packed" }, { to: "shipped", courier: "TCS", tracking: "1" }, { to: "delivered" }]) await move(s, id, b).expect(200); };
const counts = async (s: Stall) => { const v = (await Product.findById(s.id))!.variants[0]!; return [v.available, v.reserved, v.damaged]; };
const owes = async (s: Stall) => 0 - ((await balances()).get(shopAccount(s.shop.id)) ?? 0);

test("one order from three sellers is delivered, cancelled and returned separately", async () => {
  const [a, b, c] = [await stall("Alpha", 300000, 5), await stall("Beta", 100000, 5), await stall("Gamma", 50000, 5)];
  const buyer = await verified("Buyer");
  const placed = await buyer.b.post("/orders").send(cart([[a, 2], [b, 1], [c, 1]]));
  expect(placed.status).toBe(201);
  let order = await get(buyer.b, placed.body.order.number);
  expect(order.parts.map((p: { number: string; status: string }) => [p.number.slice(-1), p.status])).toEqual([["A", "placed"], ["B", "placed"], ["C", "placed"]]);
  const part = (s: Stall) => order.parts.find((p: { items: { productId: string }[] }) => p.items[0]!.productId === s.id);
  expect(await counts(a)).toEqual([3, 2, 0]);

  await deliver(a, part(a).id);
  await buyer.b.post(`/orders/parts/${part(b).id}/cancel`).expect(200);
  await deliver(c, part(c).id);
  expect([await counts(a), await counts(b), await counts(c)]).toEqual([[3, 0, 0], [5, 0, 0], [4, 0, 0]]);
  expect([await owes(a), await owes(b), await owes(c)]).toEqual([60000, 0, 5000]); // 10% of goods, never of delivery

  await buyer.b.post(`/orders/parts/${part(c).id}/returns`).send({ itemId: part(c).items[0].id, reason: "It arrived broken" }).expect(201);
  const r = (await get(buyer.b, order.number)).parts.find((p: { id: string }) => p.id === part(c).id).returns[0];
  await c.b.post(`/shop/desk/returns/${r.id}/answer`).send({ accept: true }).expect(200);
  await c.b.post(`/shop/desk/returns/${r.id}/received`).send({ damaged: true }).expect(200);
  await c.b.post(`/shop/desk/returns/${r.id}/received`).send({ damaged: false }).expect(409);
  expect([await counts(c), await owes(c)]).toEqual([[4, 0, 1], 0]);
  order = await get(buyer.b, order.number);
  expect(order.parts.map((p: { status: string }) => p.status).sort()).toEqual(["cancelled", "delivered", "delivered"]);
});

test("ten people can't buy the last three", async () => {
  const s = await stall("Rush", 100000, 3);
  const people = await Promise.all(Array.from({ length: 10 }, () => verified()));
  const results = await Promise.all(people.map((p) => p.b.post("/orders").send(cart([[s, 1]]))));
  expect(results.filter((r) => r.status === 201).length).toBe(3);
  expect(results.filter((r) => r.status === 409).length).toBe(7);
  expect(await counts(s)).toEqual([0, 3, 0]);
}, 60_000);

test("a double click makes one order", async () => {
  const s = await stall("Echo", 100000, 9);
  const { b } = await verified();
  const same = cart([[s, 1]]);
  const [x, y] = await Promise.all([b.post("/orders").send(same), b.post("/orders").send(same)]);
  expect(x.body.order.number).toBe(y.body.order.number);
  expect(await counts(s)).toEqual([8, 1, 0]);
});

test("a failed checkout changes nothing", async () => {
  const [s, t] = [await stall("Fine", 100000, 9), await stall("Short", 100000, 1)];
  const { b } = await verified();
  expect((await b.post("/orders").send(cart([[s, 1], [t, 2]]))).body.error.message).toContain("Only 1 of Short thing left");
  expect((await b.post("/orders").send(cart([[s, 1]], { expected: 5 }))).body.error.code).toBe("price_changed");
  expect((await b.post("/orders").send(cart([[s, 1]], { address: { ...address, phone: "12" } }))).body.error.fields.address).toBeTruthy();
  expect((await s.b.post("/orders").send(cart([[s, 1]]))).body.error.code).toBe("own");
  expect([await counts(s), await Order.countDocuments({ buyerId: (await b.get("/auth/me")).body.user.id })]).toEqual([[9, 0, 0], 0]);
});

test("online money waits until delivery, then belongs to the seller less commission", async () => {
  const s = await stall("Online", 1000000, 9, 0);
  const { b } = await verified();
  const { number } = (await b.post("/orders").send(cart([[s, 1]], { payment: "online" }))).body.order;
  await s.b.get("/shop/desk/orders").expect(200).then((r) => expect(r.body.total).toBe(0)); // unpaid orders stay out of sight
  await b.post(`/orders/${number}/test-payment`).expect(200);
  await b.post(`/orders/${number}/test-payment`).expect(200);
  const p = (await get(b, number)).parts[0];
  expect(p.status).toBe("placed");
  await deliver(s, p.id);
  expect(await owes(s)).toBe(-900000);
  const { balance } = (await s.b.get("/shop/desk/money")).body;
  expect(balance).toMatchObject({ balance: 900000, waiting: 900000, ready: 0 }); // the return window is still open
  await admin.post("/admin/money/settle").send({ shopId: s.shop.id, amount: 900000, note: "Too early", key: randomUUID() }).expect(422);

  await b.post(`/orders/parts/${p.id}/returns`).send({ itemId: p.items[0].id, reason: "Changed my mind" });
  const r = (await get(b, number)).parts[0].returns[0];
  await s.b.post(`/shop/desk/returns/${r.id}/answer`).send({ accept: true });
  await s.b.post(`/shop/desk/returns/${r.id}/received`).send({ damaged: false }).expect(200);
  expect([await owes(s), await counts(s)]).toEqual([0, [9, 0, 0]]);
});

test("unpaid orders give their stock back", async () => {
  const s = await stall("Slow Payer", 100000, 2);
  const { b } = await verified();
  const { number } = (await b.post("/orders").send(cart([[s, 2]], { payment: "online" }))).body.order;
  expect(await counts(s)).toEqual([0, 2, 0]);
  await Order.updateOne({ number }, { $set: { payBy: new Date(0) } });
  await expireUnpaid();
  expect([await counts(s), (await get(b, number)).parts[0].status]).toEqual([[2, 0, 0], "cancelled"]);
  await b.post(`/orders/${number}/test-payment`).expect(409);
});

test("a paid order that is cancelled or refused is refunded", async () => {
  const s = await stall("Refunds", 100000, 9, 15000);
  const { b } = await verified();
  const ids = [];
  for (let i = 0; i < 2; i++) { const { number } = (await b.post("/orders").send(cart([[s, 1]], { payment: "online" }))).body.order; await b.post(`/orders/${number}/test-payment`); ids.push((await get(b, number)).parts[0].id); }
  await move(s, ids[0], { to: "cancelled" }).expect(422);
  await move(s, ids[0], { to: "cancelled", note: "Damaged in the shop" }).expect(200);
  await move(s, ids[1], { to: "packed" }); await move(s, ids[1], { to: "shipped", courier: "Leopards" }); await move(s, ids[1], { to: "refused" }).expect(200);
  expect(await owes(s)).toBe(-15000); // the trip was made, so the delivery charge is kept
  expect(await counts(s)).toEqual([8, 0, 0]);
  await s.b.post(`/shop/desk/orders/${ids[1]}/inspect`).send({ damaged: [] }).expect(200);
  await s.b.post(`/shop/desk/orders/${ids[1]}/inspect`).send({ damaged: [] }).expect(409);
  expect(await counts(s)).toEqual([9, 0, 0]);
});

test("steps can't be skipped or repeated", async () => {
  const s = await stall("Orderly", 100000, 9);
  const { b } = await verified();
  const p = (await get(b, (await b.post("/orders").send(cart([[s, 1]]))).body.order.number)).parts[0];
  await move(s, p.id, { to: "delivered" }).expect(409);
  expect((await move(s, p.id, { to: "packed" })).body.order.status).toBe("packed");
  await move(s, p.id, { to: "packed" }).expect(409);
  await move(s, p.id, { to: "shipped" }).expect(422);
  await b.post(`/orders/parts/${p.id}/cancel`).expect(409);
  await b.post(`/orders/parts/${p.id}/returns`).send({ itemId: p.items[0].id, reason: "Too soon" }).expect(409);
});

test("orders are private to the buyer and that seller", async () => {
  const [s, t] = [await stall("Private", 100000, 9), await stall("Nosy", 100000, 9)];
  const { b } = await verified();
  const { number } = (await b.post("/orders").send(cart([[s, 1], [t, 1]]))).body.order;
  const o = await get(b, number);
  const part = o.parts.find((p: { items: { productId: string }[] }) => p.items[0]!.productId === s.id);
  await (await verified()).b.get(`/orders/${number}`).expect(404);
  await t.b.get(`/shop/desk/orders/${part.id}`).expect(404);
  await move(t, part.id, { to: "packed" }).expect(404);
  const seen = await s.b.get(`/shop/desk/orders/${part.id}`).expect(200);
  expect(seen.body.order.address).toMatchObject({ name: "Hina Aslam", phone: "03001234567" });
  expect(JSON.stringify(seen.body)).not.toContain("Nosy");
  await browser().get(`/orders/${number}`).expect(401);
});

test("an admin settles a return the two sides can't agree on", async () => {
  const s = await stall("Stubborn", 200000, 9);
  const { b } = await verified();
  const { number } = (await b.post("/orders").send(cart([[s, 2]]))).body.order;
  const p = (await get(b, number)).parts[0];
  await deliver(s, p.id);
  const ask = (qty: number) => b.post(`/orders/parts/${p.id}/returns`).send({ itemId: p.items[0].id, qty, reason: "Wrong colour" });
  const r = (await ask(1)).body.return;
  await ask(2).expect(409); // only one is left to return
  expect((await s.b.post(`/shop/desk/returns/${r.id}/answer`).send({ accept: false })).status).toBe(422);
  await s.b.post(`/shop/desk/returns/${r.id}/answer`).send({ accept: false, answer: "It matches the photo." }).expect(200);
  await b.post(`/orders/returns/${r.id}/dispute`).send({ reason: "The photo shows blue and this is green." }).expect(200);
  expect((await admin.get("/admin/disputes")).body.disputes.map((d: { id: string }) => d.id)).toContain(r.id);
  await admin.post(`/admin/disputes/${r.id}/decision`).send({ accept: true, ruling: "The photo does show blue." }).expect(200);
  await s.b.post(`/shop/desk/returns/${r.id}/received`).send({ damaged: false }).expect(200);
  expect([await owes(s), (await Return.findById(r.id))!.status]).toEqual([20000, "refunded"]);
});

test("reviews and questions come from the right people", async () => {
  const s = await stall("Reviewed", 100000, 9);
  const buyer = await verified("Bilal Khan");
  const other = await verified();
  const p = (await get(buyer.b, (await buyer.b.post("/orders").send(cart([[s, 1]]))).body.order.number)).parts[0];
  const review = (b: Browser) => b.post("/orders/reviews").send({ productId: s.id, rating: 4, text: "Solid." });
  await review(buyer.b).expect(403);
  await deliver(s, p.id);
  await review(other.b).expect(403);
  await review(buyer.b).expect(201);
  await review(buyer.b).expect(409);
  await other.b.post(`/catalog/products/${s.slug}/questions`).send({ text: "Does it come in blue?" }).expect(201);
  const talk = async () => (await browser().get(`/catalog/products/${s.slug}/talk`)).body;
  expect((await talk()).questions).toEqual([]);
  const task = (await s.b.get("/shop/desk/today")).body.tasks.find((t: { kind: string }) => t.kind === "question");
  await s.b.post(`/shop/desk/questions/${task.questionId}/answer`).send({ answer: "Yes, and in green." }).expect(200);
  expect(await talk()).toMatchObject({ reviews: [{ by: "Bilal K.", rating: 4 }], questions: [{ answer: "Yes, and in green." }] });
  expect((await browser().get(`/catalog/products/${s.slug}`)).body.product).toMatchObject({ rating: 4, ratings: 1 });
});

test("statements add up, commission gets paid, and big debts stop new listings", async () => {
  const s = await stall("Statement", 6000000, 9, 0);
  const { b } = await verified();
  for (let i = 0; i < 2; i++) await deliver(s, (await get(b, (await b.post("/orders").send(cart([[s, 1]]))).body.order.number)).parts[0].id);
  await s.b.post("/shop/desk/expenses").send({ what: "Boxes", amount: 50000 }).expect(201);
  const { money, balance } = (await s.b.get("/shop/desk/money")).body;
  expect(money).toMatchObject({ sold: 12000000, commission: 1200000, cost: 6000000, expenses: 50000, profit: 4750000 });
  expect(money.products[0]).toMatchObject({ units: 2, profit: 4800000 });
  expect(money.entries.at(-1).balance).toBe(-1200000);
  expect(balance.owes).toBe(1200000);
  const more = { title: "Another", department: "Home", condition: "New", summary: "Something else to sell.", price: 1000, options: [{ label: "Standard" }] };
  expect((await s.b.post("/shop/products").send({ ...more, publish: true })).body.error.code).toBe("owes");
  await s.b.post("/shop/products").send(more).expect(201); // drafts are always fine

  const pay = (amount: number, key: string) => admin.post("/admin/money/settle").send({ shopId: s.shop.id, amount, note: "Bank 42", key });
  await pay(1300000, randomUUID()).expect(422);
  const key = randomUUID();
  await pay(1200000, key).expect(200);
  await pay(1200000, key); // the same form sent twice
  expect(await owes(s)).toBe(0);
  const csv = await s.b.get("/shop/desk/money.csv").expect(200);
  expect(csv.text.trim().split("\r\n").length).toBe(4);
  expect((await admin.get("/admin/money")).body.difference).toBe(0);
});

test("entries that don't balance are refused, and none can be changed", async () => {
  await expect(Entry.create({ key: "bad", kind: "sale", lines: [{ account: "cash", debit: 5 }, { account: "held", credit: 4 }] })).rejects.toThrow(/balance/);
  await expect(Entry.updateMany({}, { note: "x" })).rejects.toThrow();
});

test("history can be seen and erased by its owner", async () => {
  const s = await stall("Seen", 100000, 9);
  const { b } = await verified();
  await b.get(`/catalog/products/${s.slug}`); await b.get("/catalog/products?q=seen"); await b.get("/catalog/products?q=qwertyzxcv");
  const h = (await b.get("/auth/history")).body;
  expect([h.viewed[0].slug, h.searches.length]).toEqual([s.slug, 2]);
  await b.delete("/auth/history").expect(204);
  expect((await b.get("/auth/history")).body).toEqual({ viewed: [], searches: [] });
});
