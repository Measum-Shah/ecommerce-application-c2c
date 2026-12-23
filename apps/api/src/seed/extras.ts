import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import mongoose from "mongoose";
import sharp, { type Sharp } from "sharp";
import { config } from "../config.ts";
import { op, together } from "../lib/db-helpers.ts";
import { screen } from "../lib/policy.ts";
import { hashPassword } from "../lib/secrets.ts";
import { Audit } from "../models/audit.ts";
import { Expense } from "../models/ledger.ts";
import { Order, Part } from "../models/order.ts";
import { Photo } from "../models/photo.ts";
import { Product } from "../models/product.ts";
import { nameKey, Shop } from "../models/shop.ts";
import { Activity, Question, Report, Review } from "../models/talk.ts";
import { User } from "../models/user.ts";
import { readPicture } from "../services/ai.ts";
import { record, shopAccount, shopBalance } from "../services/ledger.ts";
import { answerReturn, askReturn, completeReturn, disputeReturn, movePart, paymentArrived, placeOrder } from "../services/orders.ts";
import { moveStock } from "../services/stock.ts";
import { reviews, questions, expenses } from "./words.ts";
import { day, DEMO, dice, pastOrder, people } from "./seed.ts";

/*
 * A second helping of sample data, so no page, tab or field is empty. It is
 * added once, also to sample databases made before it existed, and never
 * changes what someone has added themselves.
 */

type Item = InstanceType<typeof Product>;
const colours: Record<string, string> = { Electronics: "#ff6a3c", Home: "#cfd68d", Play: "#ffc533", Wear: "#f5a9bf", Tools: "#ab9dff", Books: "#63caa6", Other: "#dcd5c7" };
const ago = (days: number) => new Date(Date.now() - days * day);

export async function addExtras() {
  const marks = mongoose.connection.db!.collection<{ _id: string }>("sampledata");
  if (!(await User.exists({ email: DEMO.seller })) || (await marks.findOne({ _id: "extras" }))) return false;
  await marks.insertOne({ _id: "extras" });

  const shops = await Shop.find({ sample: true });
  const buyers = await User.find({ email: op({ $in: [DEMO.buyer, ...[2, 3, 4, 5, 6].map((n) => `buyer${n}@allkind.test`)] }) }).sort({ email: 1 });
  const admin = await User.findOne({ email: DEMO.admin });
  const products = await Product.find({ shopId: op({ $in: shops.map((s) => s._id) }) });
  if (shops.length < 5 || buyers.length < 6 || !admin) return false;
  const roll = dice(21);
  await fs.mkdir(config.UPLOAD_DIR, { recursive: true });

  for (const [i, b] of buyers.entries()) {
    const city = people.find(([n]) => n === b.name)?.[1] ?? "Lahore";
    b.address ??= { name: b.name, phone: `0300123456${i}`, city, street: `House ${12 + i}, Street ${5 + i}, Sample Town` };
    await b.save();
  }
  for (const [i, s] of shops.entries()) await logo(s, products.find((p) => s._id.equals(p.shopId))!, Object.values(colours)[i]!);
  await finishProducts(products);
  await newProducts(shops, products);
  await talk(shops, buyers, products, roll);
  await stockAndCosts(shops, products);
  await everyStatus(buyers);
  await settle(shops);
  await forAdmin(admin, shops, buyers);
  console.log("Added sample reviews, questions, pictures, expenses and orders in every state.");
  return true;
}

/** Saves a picture the way an upload would. */
async function save(shopId: Item["_id"], picture: Sharp) {
  const file = `${randomUUID()}.webp`;
  const { data, info } = await picture.webp({ quality: 86 }).toBuffer({ resolveWithObject: true });
  await Promise.all([fs.writeFile(path.join(config.UPLOAD_DIR, file), data), sharp(data).resize(420, 420, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(config.UPLOAD_DIR, file.replace(".webp", "-s.webp")))]);
  await Photo.create({ shopId, file, width: info.width, height: info.height });
  return { file, src: `/files/${file}`, small: `/files/${file.replace(".webp", "-s.webp")}`, width: info.width, height: info.height };
}

async function logo(shop: InstanceType<typeof Shop>, product: Item | undefined, colour: string) {
  const bytes = product?.photos[0] && (await readPicture(product.photos[0].src));
  if (shop.logo || !bytes) return;
  const thing = await sharp(bytes).resize(420, 420, { fit: "inside" }).toBuffer();
  shop.logo = (await save(shop._id, sharp({ create: { width: 600, height: 600, channels: 3, background: colour } }).composite([{ input: thing }]))).file;
  await shop.save();
}

/** An old price and a close-up for everything that has none. */
async function finishProducts(products: Item[]) {
  for (const p of products) {
    p.was ??= Math.round((p.price * 1.15) / 10_000) * 10_000 + 10_000;
    const bytes = p.photos.length === 1 && (await readPicture(p.photos[0]!.src));
    if (bytes) {
      const { width = 0, height = 0 } = await sharp(bytes).metadata();
      const side = Math.round(Math.min(width, height) * 0.62);
      const close = await sharp(bytes).extract({ left: Math.round((width - side) / 2), top: Math.round((height - side) / 2), width: side, height: side }).flatten({ background: colours[p.department]! }).resize(1000, 1000).toBuffer();
      p.photos.push({ ...(await save(p.shopId, sharp(close))), cut: false });
    }
    await p.save();
  }
}

/** Something in every department, and a listing in every state. */
async function newProducts(shops: InstanceType<typeof Shop>[], products: Item[]) {
  const shopOf = (name: string) => shops.find((s) => s.name === name)!;
  const pictureOf = (slug: string) => { const x = products.find((p) => p.slug === slug)!.photos[0]!; return { src: x.src, small: x.small, width: x.width, height: x.height, cut: true }; };
  const bones = shopOf("Good Bones");

  const parts = await Promise.all((["suitcase", "desk-lamp", "kettle"] as const).map((slug) => readPicture(`/things/${slug}.webp`)));
  if (parts.every(Boolean)) {
    const [suitcase, lamp, kettle] = await Promise.all([sharp(parts[0]!).resize({ width: 640 }), sharp(parts[1]!).resize({ height: 620 }), sharp(parts[2]!).resize({ width: 300 })].map((s) => s.toBuffer({ resolveWithObject: true })));
    const floor = 760;
    const picture = sharp({ create: { width: 1100, height: 800, channels: 4, background: "#0000" } }).composite([
      { input: lamp!.data, left: 690, top: floor - lamp!.info.height }, { input: suitcase!.data, left: 40, top: floor - suitcase!.info.height }, { input: kettle!.data, left: 560, top: floor - kettle!.info.height },
    ]).png();
    const made = await save(bones._id, sharp(await picture.toBuffer()).trim());
    const product = new Product({
      shopId: bones._id, slug: "first-flat-bundle", title: "First flat bundle", department: "Other", condition: "Used", wear: "Everything has been used and cleaned. The suitcase has rubbed corners.", summary: "A suitcase, a work lamp and a kettle in one go, for someone moving into their first place.",
      facts: [{ name: "In the bundle", value: "3 things" }, { name: "Collected from", value: "One home in Karachi" }, { name: "Checked", value: "The lamp works, the kettle holds water" }], tags: ["bundle", "set", "moving", "starter", "saman"],
      photos: [{ ...made, cut: true }], price: 2_600_000, was: 3_200_000, variants: [{ label: "Standard" }], status: "live", visible: true,
    });
    await together(async (session) => {
      await product.save({ session });
      await moveStock(session, { productId: product._id, variantId: product.variants[0]!._id, kind: "bought", available: 2, unitCost: 1_500_000, note: "Opening stock", by: bones.ownerId });
    });
    products.push(product);
  }

  const make = async (shop: InstanceType<typeof Shop>, slug: string, values: object, stock: number) => {
    const product = new Product({ shopId: shop._id, slug, condition: "New", variants: [{ label: "Standard" }], visible: false, ...values });
    await together(async (session) => {
      await product.save({ session });
      if (stock) await moveStock(session, { productId: product._id, variantId: product.variants[0]!._id, kind: "bought", available: stock, unitCost: Math.round(product.price * 0.6), note: "Opening stock", by: shop.ownerId });
    });
  };
  await make(bones, "desk-lamp-spare-arm", { title: "Spare arm for desk lamp", department: "Home", status: "draft", summary: "A replacement arm with springs, for lamps like our sprung desk lamp.", facts: [{ name: "Reach", value: "85 cm" }], tags: ["lamp", "spare", "part"], photos: [pictureOf("desk-lamp")], price: 320_000, was: 380_000 }, 6);
  await make(bones, "bell-clock-gift-box", { title: "Alarm clock in a gift box", department: "Home", status: "paused", summary: "Our twin-bell clock with a card box and ribbon. Back on sale before Eid.", facts: [{ name: "Box", value: "18 by 14 by 8 cm" }], tags: ["clock", "gift", "ghari"], photos: [pictureOf("alarm-clock")], price: 460_000, was: 520_000 }, 10);
  // These have words that also have innocent uses, so an admin has to look.
  for (const [shop, slug, title, summary, picture, price] of [
    [bones, "wine-coloured-kettle", "Kettle for a wine red kitchen", "A stove-top kettle to go with wine red tiles and curtains.", "kettle", 880_000],
    [shopOf("Second Sound"), "replica-radio", "Replica of a 1980s boombox", "A new replica with the old look. It plays from a phone as well as cassettes.", "boombox", 1_900_000],
  ] as const) {
    const verdict = screen(title, summary);
    await make(shop, slug, { title, summary, department: slug.includes("radio") ? "Electronics" : "Home", status: "review", flag: verdict.result === "review" ? `${verdict.rule}: ${verdict.word}` : "Checked by hand", facts: [{ name: "Condition", value: "New in its box" }], tags: ["new"], photos: [pictureOf(picture)], price }, 3);
  }
}

/** Reviews from people who really have a delivered order for it, and answered questions, on every product. */
async function talk(shops: InstanceType<typeof Shop>[], buyers: InstanceType<typeof User>[], products: Item[], roll: () => number) {
  for (const r of await Review.find({ buyerId: op({ $in: buyers.map((b) => b._id) }) })) {
    const product = products.find((p) => p._id.equals(r.productId));
    if (product && !(await Part.exists({ buyerId: r.buyerId, status: "delivered", "items.productId": r.productId }))) await pastOrder(shops, buyers.find((b) => b._id.equals(r.buyerId))!, [product], ago(61), roll);
  }
  for (const [n, p] of products.entries()) {
    for (const [i, [rating, text]] of (reviews[p.slug] ?? []).entries()) {
      const buyer = buyers[(n + i * 2 + (i > 2 ? 1 : 0)) % buyers.length]!;
      if (await Review.exists({ productId: p._id, buyerId: buyer._id })) continue;
      // Long enough ago that it doesn't look like a selling trend.
      const at = ago(62 + Math.floor(roll() * 50));
      await pastOrder(shops, buyer, [p], at, roll);
      await Review.create({ productId: p._id, shopId: p.shopId, buyerId: buyer._id, rating, text, createdAt: new Date(+at + 5 * day) });
      await Product.updateOne({ _id: p._id }, { $inc: { ratingSum: rating, ratingCount: 1 } });
    }
    for (const [i, [text, answer]] of (questions[p.slug] ?? []).entries()) await Question.create({ productId: p._id, shopId: p.shopId, askerId: buyers[(n + i) % buyers.length]!._id, text, answer, answeredAt: ago(3 + i) });
  }
  // One question waiting in each of the other shops.
  for (const s of shops) if (!(await Question.exists({ shopId: s._id, answer: op({ $exists: false }) }))) {
    const p = products.find((x) => s._id.equals(x.shopId));
    if (p) await Question.create({ productId: p._id, shopId: s._id, askerId: buyers[3]!._id, text: "Can you send it before the weekend?" });
  }
}

/** Damaged and corrected units in the stock history, and running costs in the accounts. */
async function stockAndCosts(shops: InstanceType<typeof Shop>[], products: Item[]) {
  for (const s of shops) {
    const p = products.find((x) => s._id.equals(x.shopId) && x.variants.some((v) => v.available >= 5));
    const v = p?.variants.find((x) => x.available >= 5);
    if (p && v) await together(async (session) => {
      const change = { productId: p._id, variantId: v._id, by: s.ownerId };
      await moveStock(session, { ...change, kind: "damaged", available: -1, damaged: 1, note: "Dropped in the store room" });
      await moveStock(session, { ...change, kind: "corrected", available: 1, note: "Found one behind the shelf" });
    });
    await Expense.insertMany(expenses.map(([what, amount, days], i) => ({ shopId: s._id, what, amount: amount + i * 1_000, at: ago(days) })));
  }
}

/** At least one order in every state, for the sample buyer and the sample seller. */
async function everyStatus(buyers: InstanceType<typeof User>[]) {
  const buy = async (who: number, slug: string, payment: "cash" | "online", note: string) => {
    const buyer = buyers[who]!;
    const p = await Product.findOne({ slug, visible: true });
    const v = p?.variants.find((x) => x.available > 0);
    const shop = p && (await Shop.findById(p.shopId));
    if (!p || !v || !shop) return null;
    const { name, phone, city, street } = buyer.address!;
    const order = await placeOrder(buyer, { key: `extra-${who}-${slug}-${payment}-${note.length}`, payment, note, address: { name, phone, city, street }, items: [{ productId: p.id as string, optionId: String(v._id), qty: 1 }], expected: p.price + shop.delivery });
    if (payment === "online") await paymentArrived(order._id);
    const part = (await Part.findOne({ orderId: order._id }))!;
    return { part, shop, buyer };
  };
  type Bought = NonNullable<Awaited<ReturnType<typeof buy>>>;
  const move = async (b: Bought, ...steps: Parameters<typeof movePart>[1][]) => { for (const s of steps) await movePart({ _id: b.part._id }, s); };
  const packed = { to: "packed", by: "seller" } as const;
  const shipped = { to: "shipped", by: "seller", courier: "TCS", tracking: "7790098765" } as const;
  const delivered = { to: "delivered", by: "seller" } as const;
  const back = (b: Bought, reason: string) => askReturn(b.buyer._id, b.part.id as string, { itemId: String(b.part.items[0]!._id), qty: 1, reason });

  let b = await buy(0, "alarm-clock", "online", "Please wrap it, it's a gift.");
  b = await buy(0, "boots", "online", "Call before you come.");
  if (b) await move(b, packed);
  b = await buy(0, "spectacles", "cash", "Leave it with the guard.");
  if (b) await move(b, { to: "cancelled", by: "seller", note: "The last pair had a scratched lens, so we didn't send it." });
  b = await buy(0, "chess-set", "cash", "The gate is on the left side.");
  if (b) await move(b, packed, shipped, { to: "refused", by: "seller" });

  b = await buy(3, "desk-lamp", "cash", "After 5 pm, please.");
  if (b) await move(b, packed, shipped, { to: "refused", by: "seller" });
  b = await buy(4, "alarm-clock", "online", "Ring the bell twice.");
  if (b) { await move(b, packed, shipped, delivered); const r = await back(b, "It runs ten minutes slow every day."); await answerReturn(b.shop._id, r.id as string, true); }
  b = await buy(5, "alarm-clock", "online", "Second floor, no lift.");
  if (b) { await move(b, packed, shipped, delivered); const r = await back(b, "One of the bells came loose."); await answerReturn(b.shop._id, r.id as string, true); await completeReturn(b.shop._id, r.id as string, true); }
  b = await buy(2, "desk-lamp", "cash", "Any time is fine.");
  if (b) {
    await move(b, packed, shipped, delivered);
    const r = await back(b, "The orange is much brighter than in the photo.");
    await answerReturn(b.shop._id, r.id as string, false, "The photo shows the real colour and the lamp works.");
    await disputeReturn(b.buyer._id, r.id as string, "I compared them side by side in daylight. The one I got is a different shade.");
  }
  b = await buy(1, "drill", "online", "Office address, ask for Bilal.");
  if (b) await move(b, packed, shipped, delivered);
}

/** Leaves each shop owing a little, well under the limit that stops new listings. */
async function settle(shops: InstanceType<typeof Shop>[]) {
  for (const shop of shops) {
    const { owes } = await shopBalance(shop._id);
    const paid = Math.floor((owes - 400_000) / 10_000) * 10_000;
    if (paid > 0) await together((session) => record(session, { key: `settle:extra-${shop.id}`, kind: "settlement", shopId: shop._id, note: "Commission received, bank transfer 6107", lines: [{ account: "cash", debit: paid }, { account: shopAccount(shop._id), credit: paid }] }));
  }
}

/** A shop in every state, reports to read, and a history of decisions. */
async function forAdmin(admin: InstanceType<typeof User>, shops: InstanceType<typeof Shop>[], buyers: InstanceType<typeof User>[]) {
  const passwordHash = await hashPassword(DEMO.password);
  for (const [name, city, about, status, reason] of [
    ["Paper Trail", "Quetta", "Notebooks, maps and old postcards.", "pending", undefined],
    ["Quick Fix", "Multan", "Things for the house.", "rejected", "Tell buyers what you sell in more detail, and whether it is new or used."],
    ["Bargain Bin", "Karachi", "Everything at half price, every day.", "suspended", "Four buyers received something different from what they ordered."],
  ] as const) {
    if (await Shop.exists({ nameKey: nameKey(name) })) continue;
    const owner = await User.create({ name: `${name} Owner`, email: `${name.toLowerCase().replace(" ", "")}@allkind.test`, passwordHash, emailVerifiedAt: ago(20) });
    const shop = await Shop.create({ ownerId: owner._id, name, nameKey: nameKey(name), city, about, status, reason, delivery: 30_000, decidedAt: status === "pending" ? undefined : ago(4) });
    await logo(shop, (await Product.findOne({ slug: { "Paper Trail": "encyclopedias", "Quick Fix": "kettle", "Bargain Bin": "suitcase" }[name] })) ?? undefined, "#dcd5c7");
    if (reason) await Audit.create({ actorId: admin._id, action: status === "rejected" ? "shop.reject" : "shop.suspend", target: `Shop ${name}`, note: reason, at: ago(4) });
  }
  for (const [i, s] of shops.entries()) await Audit.create({ actorId: admin._id, action: "shop.approve", target: `Shop ${s.name}`, at: ago(38 - i) });
  await Audit.create({ actorId: shops[0]!.ownerId, action: "listing.blocked", target: "Product Old hunting item", note: "weapons", at: ago(9) });
  const camera = await Product.findOne({ slug: "camera" });
  if (camera) await Report.updateOne({ productId: camera._id, reporterId: buyers[4]!._id }, { $setOnInsert: { reason: "The price is far higher than other shops ask for the same camera.", open: true } }, { upsert: true });
  for (const [i, slug] of ["drill", "pocket-watch", "suitcase", "chess-set", "kettle", "football"].entries()) {
    const p = await Product.findOne({ slug });
    if (p) await Activity.create({ userId: buyers[0]!._id, kind: "view", productId: p._id, at: ago(i / 4 + 0.1) });
  }
  await Activity.create(["something to sit on", "joota", "gift for my father", "purana camera"].map((query, i) => ({ userId: buyers[0]!._id, kind: "search" as const, query, at: ago(i / 3 + 0.1) })));
  await Order.updateMany({ note: op({ $exists: false }) }, { $set: { note: "Please call when you are close." } });
}
