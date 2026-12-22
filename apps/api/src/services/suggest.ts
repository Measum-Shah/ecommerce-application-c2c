import type { Types } from "mongoose";
import { op } from "../lib/db-helpers.ts";
import { Part } from "../models/order.ts";
import { Product, withShop, type ProductDoc } from "../models/product.ts";
import { closeness, known } from "./ai.ts";
import { Activity } from "../models/talk.ts";

/* Suggestions from what people really do. Meaning and looks are added when the AI service is running. */

const DAY = 86_400_000;
const inStock = { visible: true, "variants.available": op({ $gt: 0 }) };

/** How much two products have in common, from 0 to 1. Meaning and looks lead when both have been read. */
export function likeness(a: ProductDoc, b: ProductDoc) {
  const [x, y] = [known.get(a.id), known.get(b.id)];
  if (!x || !y) return byWords(a, b);
  const seen = x.image && y.image ? Math.max(0, closeness(x.image, y.image) - 0.5) * 2 : closeness(x.text, y.text);
  return 0.45 * Math.max(0, closeness(x.text, y.text)) + 0.25 * seen + 0.3 * byWords(a, b);
}

export function byWords(a: ProductDoc, b: ProductDoc) {
  const words = (p: ProductDoc) => new Set(`${p.title} ${p.tags.join(" ")}`.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && w !== "new" && w !== "used"));
  const [x, y] = [words(a), words(b)];
  const shared = [...x].filter((w) => y.has(w)).length / Math.max(1, Math.min(x.size, y.size));
  const price = Math.min(a.price, b.price) / Math.max(a.price, b.price, 1);
  return 0.4 * Number(a.department === b.department) + 0.35 * shared + 0.15 * price + 0.1 * Number(a.condition === b.condition);
}

export async function similarTo(product: ProductDoc, count = 5) {
  const others = (await Product.find({ ...inStock, _id: op({ $ne: product._id }) }).sort({ sold: -1 }).limit(400).populate(withShop)) as unknown as ProductDoc[];
  return others.map((p) => ({ p, score: likeness(product, p) })).filter((x) => x.score > 0.3).sort((a, b) => b.score - a.score).slice(0, count).map((x) => x.p);
}

/** Things that turn up in the same orders more often than chance would explain. */
export async function boughtWith(productId: Types.ObjectId, count = 3) {
  const baskets = await Part.aggregate<{ _id: unknown; products: Types.ObjectId[] }>([
    { $match: { status: { $nin: ["cancelled", "unpaid"] }, createdAt: { $gt: new Date(Date.now() - 365 * DAY) } } },
    { $unwind: "$items" }, { $group: { _id: "$orderId", products: { $addToSet: "$items.productId" } } },
  ]);
  const own = String(productId);
  const sold = new Map<string, number>();
  const both = new Map<string, number>();
  for (const b of baskets) {
    const ids = b.products.map(String);
    for (const i of ids) sold.set(i, (sold.get(i) ?? 0) + 1);
    if (ids.includes(own)) for (const i of ids) if (i !== own) both.set(i, (both.get(i) ?? 0) + 1);
  }
  const mine = sold.get(own) ?? 0;
  const best = [...both].map(([id, n]) => ({ id, n, lift: (n * baskets.length) / (mine * sold.get(id)!) })).filter((x) => x.n >= 2 && x.lift > 1.2).sort((a, b) => b.n * b.lift - a.n * a.lift).slice(0, count);
  const found = (await Product.find({ ...inStock, _id: op({ $in: best.map((b) => b.id) }) }).populate(withShop)) as unknown as ProductDoc[];
  return best.flatMap((b) => found.find((p) => p.id === b.id) ?? []);
}

/** Recent views count a little, purchases count more, and both fade with time. */
export async function pickedFor(userId: Types.ObjectId, count = 6) {
  const [seen, bought] = await Promise.all([Activity.find({ userId, kind: "view" }).sort({ at: -1 }).limit(60), Part.find({ buyerId: userId, status: op({ $nin: ["cancelled", "unpaid"] }) }).sort({ createdAt: -1 }).limit(20)]);
  const weight = new Map<string, number>();
  const add = (id: unknown, at: Date, w: number) => weight.set(String(id), (weight.get(String(id)) ?? 0) + w * 0.5 ** ((Date.now() - +at) / (14 * DAY)));
  for (const s of seen) add(s.productId, s.at, 1);
  for (const p of bought) for (const i of p.items) add(i.productId, p.createdAt, 3);
  if (weight.size < 2) return [];
  const all = (await Product.find(inStock).sort({ sold: -1 }).limit(400).populate(withShop)) as unknown as ProductDoc[];
  const known = (await Product.find({ _id: op({ $in: [...weight.keys()] }) })) as unknown as ProductDoc[];
  const owned = new Set(bought.flatMap((p) => p.items.map((i) => String(i.productId))));
  const scored = all.filter((p) => !owned.has(p.id)).map((p) => ({ p, score: known.reduce((n, k) => n + (k.id === p.id ? 0.35 : likeness(k, p)) * weight.get(k.id)!, 0) })).sort((a, b) => b.score - a.score);
  // At most two from one department, so the list doesn't repeat one idea.
  const used = new Map<string, number>();
  return scored.filter(({ p }) => { const n = (used.get(p.department) ?? 0) + 1; used.set(p.department, n); return n <= 2; }).slice(0, count).map((x) => x.p);
}
