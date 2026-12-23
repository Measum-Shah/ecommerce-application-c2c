import { op, together } from "../lib/db-helpers.ts";
import { hashPassword } from "../lib/secrets.ts";
import { Product } from "../models/product.ts";
import { nameKey, Shop } from "../models/shop.ts";
import { User } from "../models/user.ts";
import { moveStock } from "../services/stock.ts";
import { products, sellers } from "./catalog.ts";
import { askReturn, movePart, placeOrder } from "../services/orders.ts";
import { nextNumber, Order, Part } from "../models/order.ts";
import { Activity, Question, Report, Review } from "../models/talk.ts";
import { COMMISSION_PERCENT, commissionOn, record, shopAccount, shopBalance } from "../services/ledger.ts";
import shots from "./shots.json" with { type: "json" };

export const day = 24 * 60 * 60 * 1000;

/** Sample accounts, shown on the login page while developing. */
export const DEMO = { password: "allkind-demo", buyer: "buyer@allkind.test", seller: "seller@allkind.test", admin: "admin@allkind.test" };

/** Fills an empty database with sample shops, so there is something to look at. */
export async function seed() {
  if (await Shop.exists({})) return false;
  const passwordHash = await hashPassword(DEMO.password);
  const shops = new Map<string, InstanceType<typeof Shop>>();
  for (const s of sellers) {
    const owner = await User.create({ name: s.name, email: s.id === "goodbones" ? DEMO.seller : `${s.id}@allkind.test`, passwordHash, emailVerifiedAt: new Date() });
    shops.set(s.id, await Shop.create({ ownerId: owner._id, name: s.name, nameKey: nameKey(s.name), city: s.city, about: s.about.charAt(0).toUpperCase() + s.about.slice(1) + ".", delivery: s.delivery, status: "approved", decidedAt: new Date(), sample: true }));
  }
  for (const [i, p] of products.entries()) {
    const shop = shops.get(p.sellerId)!;
    const [width, height] = shots[p.slug as keyof typeof shots] as [number, number];
    await together(async (session) => {
      const product = new Product({
        shopId: shop._id, slug: p.slug, title: p.name, department: p.department, condition: p.condition, wear: p.wear, summary: p.summary, facts: p.facts.map(([name, value]) => ({ name, value })), tags: p.terms.split(" "),
        photos: [{ src: `/things/${p.slug}.webp`, small: `/things/${p.slug}-s.webp`, width, height, cut: true }], model: `/models/${p.slug}.glb`,
        price: p.price, was: p.was, optionName: p.optionName, variants: p.options.map((o) => ({ label: o.label })), status: "live", visible: true, createdAt: new Date(Date.now() - (i + 40) * day),
      });
      await product.save({ session });
      for (const [k, o] of p.options.entries())
        if (o.stock) await moveStock(session, { productId: product._id, variantId: product.variants[k]!._id, kind: "bought", available: o.stock, unitCost: Math.round((p.price * 0.6) / 100) * 100, note: "Opening stock", by: shop.ownerId, at: new Date(Date.now() - 40 * day) });
    });
  }
  await history([...shops.values()], passwordHash);
  // Shops pay their commission now and then, so most of it is settled.
  for (const shop of shops.values()) {
    const { owes } = await shopBalance(shop._id);
    const paid = Math.floor((owes * 0.85) / 10_000) * 10_000;
    if (paid) await together((session) => record(session, { key: `settle:sample-${shop.id}`, kind: "settlement", shopId: shop._id, note: "Commission received, bank transfer 5521", at: new Date(Date.now() - day), lines: [{ account: "cash", debit: paid }, { account: shopAccount(shop._id), credit: paid }] }));
  }
  await today();
  const hopeful = await User.findOne({ email: "buyer6@allkind.test" });
  await Shop.create({ ownerId: hopeful!._id, name: "Two Wheels", nameKey: nameKey("Two Wheels"), city: "Vehari", about: "Bicycles and bicycle parts, repaired and ready to ride.", status: "pending", delivery: 50_000 });
  await User.create({ name: "Allkind Admin", email: DEMO.admin, passwordHash, role: "admin", emailVerifiedAt: new Date() });
  console.log(`\nAdded sample shops, products and orders. Demo logins, all with the password "${DEMO.password}":\n  ${DEMO.buyer}\n  ${DEMO.seller}\n  ${DEMO.admin}\n`);
  return true;
}

/** Always the same "random" numbers, so every fresh database looks alike. */
export function dice(seedNumber: number) {
  let a = seedNumber;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const people = [["Hina Aslam", "Lahore"], ["Bilal Khan", "Peshawar"], ["Sara Malik", "Karachi"], ["Omar Farooq", "Multan"], ["Zainab Shah", "Islamabad"], ["Ali Raza", "Vehari"]] as const;
const remarks: [string, number, string][] = [
  ["boots", 5, "Kept my feet dry through a whole week of rain. They run a little large."], ["boots", 4, "Good boots. Delivery took a day longer than promised."], ["drill", 5, "Light, strong and the battery lasts. Great value for the price."],
  ["drill", 3, "Works well but the charger gets hot."], ["desk-lamp", 5, "Stays exactly where you put it. Solid build."], ["ukulele", 5, "Lovely sound, and it came well packed."], ["alarm-clock", 4, "Very loud. That is the point, but be warned."],
  ["alarm-clock", 2, "The paint was scratched when it arrived and one bell is loose."], ["spectacles", 4, "Comfortable and light. The case could be better."], ["chess-set", 5, "Beautiful and very heavy. Better quality than I expected."],
];

/** A month of sample sales, written straight into the past with matching stock and money records. */
async function history(shops: InstanceType<typeof Shop>[], passwordHash: string) {
  const roll = dice(7);
  const buyers = await Promise.all(people.map(([name], i) => User.create({ name, email: i === 0 ? DEMO.buyer : `buyer${i + 1}@allkind.test`, passwordHash, emailVerifiedAt: new Date() })));
  const goods = (await Product.find({ condition: "New" })).filter((p) => p.variants.reduce((n, v) => n + v.available, 0) >= 5);
  const pairs: Record<string, string> = { "desk-lamp": "alarm-clock", ukulele: "chess-set", boots: "spectacles" };
  for (let ago = 34; ago >= 1; ago--) {
    const count = roll() < 0.35 ? 2 : roll() < 0.8 ? 1 : 0;
    for (let n = 0; n < count; n++) {
      const who = Math.floor(roll() * people.length);
      const first = goods[Math.floor(roll() * goods.length)]!;
      const mate = roll() < 0.6 ? goods.find((p) => p.slug === pairs[first.slug]) : undefined;
      const at = new Date(Date.now() - ago * day - roll() * day * 0.5);
      await pastOrder(shops, buyers[who]!, [first, ...(mate ? [mate] : [])], at, roll);
    }
  }
  for (const [i, [slug, rating, text]] of remarks.entries()) {
    const product = (await Product.findOne({ slug }))!;
    const written = await Review.create({ productId: product._id, shopId: product.shopId, buyerId: buyers[i % buyers.length]!._id, rating, text }).catch(() => null);
    if (written) await Product.updateOne({ _id: product._id }, { $inc: { ratingSum: rating, ratingCount: 1 } });
  }
}

/** Work that is waiting right now, made through the same functions the site uses. */
async function today() {
  const find = async (slug: string) => (await Product.findOne({ slug }))!;
  const buyers = await Promise.all([DEMO.buyer, "buyer2@allkind.test", "buyer3@allkind.test"].map((email) => User.findOne({ email })));
  const buy = async (who: number, cart: [string, number][]) => {
    const products = await Promise.all(cart.map(([slug]) => find(slug)));
    const shops = await Shop.find({ _id: op({ $in: products.map((p) => p.shopId) }) });
    const order = await placeOrder(buyers[who]!, {
      key: `today-${who}-${cart[0]![0]}`, payment: "cash", address: { name: people[who]![0], phone: "03001234567", city: people[who]![1], street: "House 12, Street 5, Sample Town" },
      items: products.map((p, i) => ({ productId: p.id as string, optionId: String(p.variants[0]!._id), qty: cart[i]![1] })), expected: products.reduce((n, p, i) => n + p.price * cart[i]![1], 0) + shops.reduce((n, s) => n + s.delivery, 0),
    });
    return Part.find({ orderId: order._id }).sort({ number: 1 });
  };
  const move = (id: unknown, ...steps: Parameters<typeof movePart>[1][]) => steps.reduce((before, step) => before.then(async () => void (await movePart({ _id: id as string }, step))), Promise.resolve());

  await buy(1, [["desk-lamp", 1], ["alarm-clock", 3]]);
  const [packed] = await buy(2, [["alarm-clock", 1]]);
  await move(packed!._id, { to: "packed", by: "seller" });
  const [arrived] = await buy(0, [["desk-lamp", 1]]);
  await move(arrived!._id, { to: "packed", by: "seller" }, { to: "shipped", courier: "TCS", tracking: "7790012345", by: "seller" }, { to: "delivered", by: "seller" });
  await askReturn(buyers[0]!._id, arrived!.id as string, { itemId: String(arrived!.items[0]!._id), qty: 1, reason: "The clamp is too small for my desk." });
  const [coming] = await buy(0, [["ukulele", 1]]);
  await move(coming!._id, { to: "packed", by: "seller" }, { to: "shipped", courier: "Leopards", tracking: "LE5520187", by: "seller" });

  const [lamp, jug, ball] = [await find("desk-lamp"), await find("brass-vase"), await find("football")];
  await Question.create([{ productId: jug._id, shopId: jug.shopId, askerId: buyers[1]!._id, text: "Does it hold water, or is it only for show?" }, { productId: lamp._id, shopId: lamp.shopId, askerId: buyers[2]!._id, text: "Which bulb does it take?", answer: "Any screw-in E27 LED bulb, up to 12 watts.", answeredAt: new Date() }]);
  await Report.create({ productId: ball._id, reporterId: buyers[2]!._id, reason: "The photo looks newer than the description says." });
  for (const slug of ["camera", "boombox", "television", "ukulele"]) await Activity.create({ userId: buyers[0]!._id, kind: "view", productId: (await find(slug))._id });
  await Activity.create([{ userId: buyers[0]!._id, kind: "search", query: "old radio" }, { userId: buyers[0]!._id, kind: "search", query: "kursi" }]);
}

/** One finished cash order in the past, with the stock, money and sales records it would have left. */
export async function pastOrder(shops: InstanceType<typeof Shop>[], buyer: InstanceType<typeof User>, chosen: InstanceType<typeof Product>[], at: Date, roll: () => number) {
  const [name, city] = people.find(([n]) => n === buyer.name) ?? [buyer.name, "Lahore"];
  const arrived = new Date(Math.min(+at + 2 * day, Date.now() - 3_600_000));
  await together(async (session) => {
    const number = await nextNumber(session);
    const order = new Order({ number, buyerId: buyer._id, key: `sample-${number}`, address: { name: name, phone: "03000000000", city: city, street: "Sample address, not a real one" }, payment: "cash", total: 1, createdAt: at });
    let total = 0;
    const byShop = Map.groupBy(chosen, (p) => String(p.shopId));
    for (const [i, [shopId, list]] of [...byShop].entries()) {
      const shop = shops.find((s) => s.id === shopId)!;
      const partNumber = `${number}-${String.fromCharCode(65 + i)}`;
      const items = [];
      for (const p of list) {
        const v = p.variants[Math.floor(roll() * p.variants.length)]!;
        const qty = p.price < 600_000 && roll() < 0.3 ? 2 : 1;
        const change = { productId: p._id, variantId: v._id, order: partNumber };
        await moveStock(session, { ...change, kind: "bought", available: qty, unitCost: Math.round((p.price * 0.6) / 100) * 100, note: "Restocked", at: new Date(+at - day) });
        await moveStock(session, { ...change, kind: "reserved", available: -qty, reserved: qty, at });
        await moveStock(session, { ...change, kind: "shipped", reserved: -qty, at: new Date(+at + day / 2) });
        await Product.updateOne({ _id: p._id }, { $inc: { sold: qty } }, { session });
        items.push({ productId: p._id, variantId: v._id, title: p.title, slug: p.slug, option: p.optionName ? `${p.optionName} ${v.label}` : undefined, photo: p.photos[0]?.src, small: p.photos[0]?.small, price: p.price, unitCost: Math.round((p.price * 0.6) / 100) * 100, qty });
      }
      const sum = items.reduce((x, y) => x + y.price * y.qty, 0);
      await Part.create([{ number: partNumber, orderId: order._id, shopId: shop._id, buyerId: order.buyerId, items, goods: sum, delivery: shop.delivery, commissionPercent: COMMISSION_PERCENT, payment: "cash", status: "delivered", deliveredAt: arrived, createdAt: at, history: [{ status: "placed", at }, { status: "packed", at }, { status: "shipped", at: new Date(+at + day / 2) }, { status: "delivered", at: arrived }] }], { session });
      const commission = commissionOn(sum, COMMISSION_PERCENT);
      await record(session, { key: `delivered:${partNumber}`, kind: "sale", shopId: shop._id, order: partNumber, at: arrived, lines: [{ account: shopAccount(shop._id), debit: commission }, { account: "commission", credit: commission }] });
      total += sum + shop.delivery;
    }
    order.total = total;
    await order.save({ session });
  });
}
