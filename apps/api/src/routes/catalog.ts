import { Router } from "express";
import multer from "multer";
import sharp from "sharp";
import { z } from "zod";
import { id, op } from "../lib/db-helpers.ts";
import { ApiError } from "../lib/errors.ts";
import { gramsOf, queryGroups, wordScore } from "../lib/search.ts";
import { departments, Product, showProduct, withShop, type ProductDoc } from "../models/product.ts";
import { byAddress } from "../middleware/limits.ts";
import { needUser, needVerified } from "../middleware/auth.ts";
import { Activity, LostSearch, Question, Report, Review } from "../models/talk.ts";
import { Shop } from "../models/shop.ts";
import { known, looks, meaningOfSearch, nearest } from "../services/ai.ts";
import { boughtWith, pickedFor, similarTo } from "../services/suggest.ts";

/** What everyone can see without logging in. */
export const catalog = Router();

type Filled = ProductDoc & { shopId: { _id: unknown; name: string; city: string; delivery: number } };
export const card = (p: unknown) => showProduct(p as ProductDoc, (p as Filled).shopId);

const filters = z.object({
  q: z.string().trim().max(100).default(""), department: z.enum(departments).optional(), condition: z.enum(["New", "Used"]).optional(), shop: id.optional(),
  min: z.coerce.number().int().min(0).optional(), max: z.coerce.number().int().min(0).optional(), inStock: z.enum(["1"]).optional(),
  sort: z.enum(["best", "newest", "cheapest", "dearest", "rated"]).default("best"), page: z.coerce.number().int().min(1).max(100).default(1), size: z.coerce.number().int().min(1).max(60).default(48),
  /** Set while someone is still typing, so half-written words stay out of their history. */
  typing: z.enum(["1"]).optional(),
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

/** Things that fit the typed words first, then things that fit their meaning. */
async function searchAll(q: string, where: object) {
  const byWord = (await searchWords(q, where)).map((x) => x.p as unknown as ProductDoc);
  const vector = q.length > 2 && known.size ? await meaningOfSearch(q) : null;
  if (!vector) return { found: byWord, guess: false };
  const close = nearest(vector, "text", 0.385, 24);
  // Only what is nearly as close as the best one, so a clear answer isn't followed by guesses.
  const kept = close.filter((c) => c.score > close[0]!.score - (byWord.length ? 0.03 : 0.015) && !byWord.some((p) => p.id === c.id));
  if (!kept.length) return { found: byWord, guess: false };
  const extra = (await Product.find({ ...where, _id: op({ $in: kept.map((c) => c.id) }) }).populate(withShop)) as unknown as ProductDoc[];
  return { found: [...byWord, ...kept.flatMap((c) => extra.find((p) => p.id === c.id) ?? [])], guess: !byWord.length };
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
    const { found, guess } = await searchAll(f.q, where);
    if (req.user && f.page === 1 && !f.typing) await Activity.create({ userId: req.user._id, kind: "search", query: f.q });
    if (!found.length && f.page === 1 && !f.typing) await LostSearch.updateOne({ query: f.q.toLowerCase() }, { $inc: { times: 1 }, $set: { last: new Date() } }, { upsert: true });
    if (f.sort !== "best") found.sort(compare[f.sort]);
    return void res.json({ products: found.slice(skip, skip + f.size).map(card), total: found.length, guess });
  }
  const [list, total] = await Promise.all([Product.find(where).sort({ ...orders[f.sort], _id: 1 }).skip(skip).limit(f.size).populate(withShop), Product.countDocuments(where)]);
  res.json({ products: list.map(card), total });
});

catalog.get("/products/:slug", async (req, res) => {
  const product = await Product.findOne({ slug: String(req.params.slug), visible: true }).populate(withShop);
  if (!product) throw new ApiError(404, "not_found", "There is no such product.");
  if (req.user) await Activity.create({ userId: req.user._id, kind: "view", productId: product._id });
  const [similar, together] = await Promise.all([similarTo(product as unknown as ProductDoc), boughtWith(product._id)]);
  res.json({ product: card(product), similar: similar.map(card), together: together.map(card) });
});

/** Finds things that look like a photo. The photo is read once and never saved. */
catalog.post("/by-photo", byAddress(60, "That's a lot of photos. Try again in an hour."), multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } }).single("photo"), async (req, res) => {
  if (!req.file) throw new ApiError(422, "bad_upload", "Choose a photo first.");
  const small = await sharp(req.file.buffer, { limitInputPixels: 50_000_000 }).rotate().resize(512, 512, { fit: "inside" }).flatten({ background: "#ebebeb" }).jpeg().toBuffer().catch(() => null);
  if (!small) throw new ApiError(422, "bad_upload", "That file isn't a photo we can read. Use a JPG, PNG or WebP.");
  const vector = await looks(small);
  if (!vector) throw new ApiError(503, "resting", "Photo search isn't available right now. Try searching with words.");
  const close = nearest(vector, "image", 0.62, 12);
  const found = (await Product.find({ visible: true, _id: op({ $in: close.map((c) => c.id) }) }).populate(withShop)) as unknown as ProductDoc[];
  res.json({ products: close.filter((c) => c.score > close[0]!.score - 0.14).flatMap((c) => found.find((p) => p.id === c.id) ?? []).slice(0, 8).map(card) });
});

/** Suggestions for the front page. Empty for visitors we know nothing about. */
catalog.get("/picked", async (req, res) => res.json({ products: req.user ? (await pickedFor(req.user._id)).map(card) : [] }));

/** Fresh prices and stock for a cart kept in someone's browser. */
catalog.post("/lines", async (req, res) => {
  const { items } = z.object({ items: z.array(z.object({ productId: id, optionId: id })).max(60) }).parse(req.body);
  const found = await Product.find({ _id: op({ $in: items.map((i) => i.productId) }), visible: true }).populate(withShop);
  res.json({ products: found.map(card) });
});

catalog.get("/products/:slug/talk", async (req, res) => {
  const product = await Product.findOne({ slug: String(req.params.slug), visible: true });
  if (!product) throw new ApiError(404, "not_found", "There is no such product.");
  const [reviews, questions] = await Promise.all([
    Review.find({ productId: product._id }).sort({ createdAt: -1 }).limit(50).populate<{ buyerId: { name: string } | null }>("buyerId", "name"),
    Question.find({ productId: product._id, answer: op({ $exists: true }) }).sort({ answeredAt: -1 }).limit(30),
  ]);
  // First name and initial only.
  const short = (name = "Someone") => { const [first, ...rest] = name.split(" "); return rest.length ? `${first} ${rest.at(-1)![0]}.` : first!; };
  const themes = new Map<string, { good: number; bad: number }>();
  for (const r of reviews) for (const t of r.themes) { const row = themes.get(t.word!) ?? { good: 0, bad: 0 }; row[t.good ? "good" : "bad"]++; themes.set(t.word!, row); }
  res.json({ themes: [...themes].map(([word, n]) => ({ word, ...n })).filter((t) => t.good + t.bad >= 2).sort((a, b) => b.good + b.bad - a.good - a.bad), reviews: reviews.map((r) => ({ id: r.id as string, by: short(r.buyerId?.name), rating: r.rating, text: r.text, at: r.createdAt.toISOString() })), questions: questions.map((q) => ({ id: q.id as string, text: q.text, answer: q.answer! })) });
});

catalog.post("/products/:slug/questions", needVerified, async (req, res) => {
  const { text } = z.object({ text: z.string("Write your question.").trim().min(5, "Write your question.").max(300, "Use at most 300 characters.") }).parse(req.body);
  const product = await Product.findOne({ slug: String(req.params.slug), visible: true });
  if (!product) throw new ApiError(404, "not_found", "There is no such product.");
  if ((await Question.countDocuments({ askerId: req.user!._id, createdAt: op({ $gt: new Date(Date.now() - 86_400_000) }) })) >= 20) throw new ApiError(429, "slow_down", "That's a lot of questions for one day. Try again tomorrow.");
  await Question.create({ productId: product._id, shopId: product.shopId, askerId: req.user!._id, text });
  res.status(201).json({ ok: true });
});

catalog.post("/products/:slug/report", needUser, async (req, res) => {
  const { reason } = z.object({ reason: z.string("Say what is wrong.").trim().min(5, "Say what is wrong.").max(300) }).parse(req.body);
  const product = await Product.findOne({ slug: String(req.params.slug), visible: true });
  if (!product) throw new ApiError(404, "not_found", "There is no such product.");
  await Report.updateOne({ productId: product._id, reporterId: req.user!._id }, { $set: { reason, open: true } }, { upsert: true });
  res.status(201).json({ ok: true });
});

catalog.get("/shops", async (_req, res) => {
  const shops = await Shop.find({ status: "approved" }).sort({ createdAt: 1 }).limit(12);
  res.json({ shops: shops.map((s) => ({ id: s.id as string, name: s.name, city: s.city, about: s.about, logo: s.logo ?? null })) });
});
