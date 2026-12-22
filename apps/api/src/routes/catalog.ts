import { Router } from "express";
import { z } from "zod";
import { id, op } from "../lib/db-helpers.ts";
import { ApiError } from "../lib/errors.ts";
import { gramsOf, queryGroups, wordScore } from "../lib/search.ts";
import { departments, Product, showProduct, type ProductDoc } from "../models/product.ts";
import { Shop } from "../models/shop.ts";

/** What everyone can see without logging in. */
export const catalog = Router();

type Filled = ProductDoc & { shopId: { _id: unknown; name: string; city: string; delivery: number } };
export const withShop = { path: "shopId", select: "name city delivery" };
export const card = (p: unknown) => showProduct(p as ProductDoc, (p as Filled).shopId);

const filters = z.object({
  q: z.string().trim().max(100).default(""), department: z.enum(departments).optional(), condition: z.enum(["New", "Used"]).optional(), shop: id.optional(),
  min: z.coerce.number().int().min(0).optional(), max: z.coerce.number().int().min(0).optional(), inStock: z.enum(["1"]).optional(),
  sort: z.enum(["best", "newest", "cheapest", "dearest", "rated"]).default("best"), page: z.coerce.number().int().min(1).max(100).default(1), size: z.coerce.number().int().min(1).max(60).default(48),
});

export function filterFor(f: Partial<z.infer<typeof filters>>) {
  return {
    visible: true, ...(f.department && { department: f.department }), ...(f.condition && { condition: f.condition }), ...(f.shop && { shopId: f.shop }),
    ...((f.min !== undefined || f.max !== undefined) && { price: op({ ...(f.min !== undefined && { $gte: f.min }), ...(f.max !== undefined && { $lte: f.max }) }) }),
    ...(f.inStock && { "variants.available": op({ $gt: 0 }) }),
  };
}

/** Best matches for typed words, before any other filter or order. */
export async function searchWords(q: string, where: object, limit = 300) {
  const groups = queryGroups(q);
  if (!groups.length) return [];
  const pieces = [...new Set(groups.flat().flatMap(gramsOf))];
  const found = await Product.find({ ...where, grams: op({ $in: pieces }) }).limit(3000).populate(withShop);
  return found.map((p) => ({ p, score: wordScore(groups, p.title, `${p.text} ${(p as unknown as Filled).shopId.name}`) })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
}

const orders = { best: { sold: -1, createdAt: -1 }, newest: { createdAt: -1 }, cheapest: { price: 1 }, dearest: { price: -1 }, rated: { ratingCount: -1 } } as const;
const compare: Record<string, (a: ProductDoc, b: ProductDoc) => number> = {
  newest: (a, b) => +b.createdAt - +a.createdAt, cheapest: (a, b) => a.price - b.price, dearest: (a, b) => b.price - a.price, rated: (a, b) => b.ratingSum / (b.ratingCount || 1) - a.ratingSum / (a.ratingCount || 1),
};

catalog.get("/products", async (req, res) => {
  const f = filters.parse(req.query);
  const where = filterFor(f);
  const skip = (f.page - 1) * f.size;
  if (f.q) {
    const found = (await searchWords(f.q, where)).map((x) => x.p as unknown as ProductDoc);
    if (f.sort !== "best") found.sort(compare[f.sort]);
    return void res.json({ products: found.slice(skip, skip + f.size).map(card), total: found.length });
  }
  const [list, total] = await Promise.all([Product.find(where).sort({ ...orders[f.sort], _id: 1 }).skip(skip).limit(f.size).populate(withShop), Product.countDocuments(where)]);
  res.json({ products: list.map(card), total });
});

catalog.get("/products/:slug", async (req, res) => {
  const product = await Product.findOne({ slug: String(req.params.slug), visible: true }).populate(withShop);
  if (!product) throw new ApiError(404, "not_found", "There is no such product.");
  const near = await Product.find({ visible: true, _id: op({ $ne: product._id }), department: product.department }).sort({ sold: -1, createdAt: -1 }).limit(8).populate(withShop);
  res.json({ product: card(product), similar: near.slice(0, 4).map(card) });
});

/** Fresh prices and stock for a cart kept in someone's browser. */
catalog.post("/lines", async (req, res) => {
  const { items } = z.object({ items: z.array(z.object({ productId: id, optionId: id })).max(60) }).parse(req.body);
  const found = await Product.find({ _id: op({ $in: items.map((i) => i.productId) }), visible: true }).populate(withShop);
  res.json({ products: found.map(card) });
});

catalog.get("/shops", async (_req, res) => {
  const shops = await Shop.find({ status: "approved" }).sort({ createdAt: 1 }).limit(12);
  res.json({ shops: shops.map((s) => ({ id: s.id as string, name: s.name, city: s.city, about: s.about, logo: s.logo ?? null })) });
});
