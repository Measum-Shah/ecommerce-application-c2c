import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import express, { Router } from "express";
import sharp from "sharp";
import { Types } from "mongoose";
import { z } from "zod";
import { id, isId, op, paisa, pathId, together } from "../lib/db-helpers.ts";
import { ApiError } from "../lib/errors.ts";
import { needShop } from "../middleware/auth.ts";
import { Photo } from "../models/photo.ts";
import { departments, newSlug, Product, showOwnProduct, type ProductDoc } from "../models/product.ts";
import type { ShopDoc } from "../models/shop.ts";
import { StockMove } from "../models/stock.ts";
import { OWE_LIMIT, shopBalance } from "../services/ledger.ts";
import { parseCsv } from "../services/csv.ts";
import { moveStock } from "../services/stock.ts";
import { cutOut } from "../services/ai.ts";
import { ideasFor } from "../services/ideas.ts";
import { place, smallName } from "./photos.ts";
import { mustBeAllowed } from "./shop.ts";

/** A seller's own products. Everything here is limited to `req.shop`. */
export const products = Router();
products.use(needShop);

const units = z.number("Enter a number.").int("Enter a whole number.").max(1_000_000, "That's too many.");
const option = z.object({ id: id.optional(), label: z.string().trim().min(1, "Name every option.").max(30, "Use at most 30 characters."), stock: units.min(0).default(0), cost: paisa.default(0) });

const input = z
  .object({
    title: z.string("Name the product.").trim().min(3, "Use at least 3 characters.").max(80, "Use at most 80 characters."),
    department: z.enum(departments, "Choose a department."),
    condition: z.enum(["New", "Used"], "Say if it is new or used."),
    wear: z.string().trim().max(300, "Use at most 300 characters.").default(""),
    summary: z.string("Describe the product.").trim().min(10, "Say a little more, at least 10 characters.").max(1000, "Use at most 1,000 characters."),
    facts: z.array(z.object({ name: z.string().trim().min(1).max(40), value: z.string().trim().min(1).max(120) })).max(12, "Use at most 12 details.").default([]),
    tags: z.array(z.string().trim().min(1).max(30)).max(15, "Use at most 15 search words.").default([]),
    photos: z.array(z.string().max(100)).max(8, "Use at most 8 pictures.").default([]),
    price: paisa.min(100, "Set a price of at least Rs 1."),
    was: paisa.nullable().default(null),
    optionName: z.string().trim().max(20, "Use at most 20 characters.").default(""),
    options: z.array(option).min(1, "Add at least one option.").max(30, "Use at most 30 options."),
  })
  .superRefine((p, ctx) => {
    if (p.condition === "Used" && p.wear.length < 5) ctx.addIssue({ code: "custom", path: ["wear"], message: "Describe the wear, so buyers know what to expect." });
    if (p.was !== null && p.was <= p.price) ctx.addIssue({ code: "custom", path: ["was"], message: "The old price must be higher than the price now." });
    if (p.options.length > 1 && !p.optionName) ctx.addIssue({ code: "custom", path: ["optionName"], message: "Say what the options are, such as Size." });
    if (new Set(p.options.map((o) => o.label.toLowerCase())).size !== p.options.length) ctx.addIssue({ code: "custom", path: ["options"], message: "Two options have the same name." });
  });
type Input = z.infer<typeof input>;

const shownPhoto = (p: InstanceType<typeof Photo>) => {
  const shown = p.cutFile ?? p.file;
  return { file: p.file, src: `/files/${shown}`, small: `/files/${smallName(shown)}`, width: p.cutFile ? p.cutWidth! : p.width, height: p.cutFile ? p.cutHeight! : p.height, cut: Boolean(p.cutFile) };
};

async function findPhotos(shop: ShopDoc, files: string[], known: ProductDoc["photos"] | [] = []) {
  const mine = await Photo.find({ shopId: shop._id, file: op({ $in: files }) });
  return files.map((file) => {
    const p = mine.find((x) => x.file === file);
    const kept = known.find((k) => k.file === file);
    if (kept && !p) return kept;
    if (!p) throw new ApiError(422, "invalid", "Check the marked fields.", { photos: "One of the pictures is missing. Upload it again." });
    return shownPhoto(p);
  });
}

async function mustNotOwe(shop: ShopDoc) {
  const { owes } = await shopBalance(shop._id);
  if (owes > OWE_LIMIT) throw new ApiError(403, "owes", `Your unpaid commission is Rs ${(owes / 100).toLocaleString("en-US")}. Pay it before publishing more products.`);
}

/** Decides what "publish" leads to for this shop and these words. */
function settle(product: ProductDoc, shop: ShopDoc, publish: boolean) {
  if (publish) {
    if (shop.status !== "approved") throw new ApiError(403, "not_open", "Your shop isn't approved yet. Save this as a draft for now.");
    if (!product.photos.length) throw new ApiError(422, "invalid", "Check the marked fields.", { photos: "Add at least one picture before publishing." });
    product.status = product.flag ? "review" : "live";
    product.reason = undefined;
  }
  product.visible = product.status === "live" && shop.status === "approved";
}

const own = async (shop: ShopDoc, value: unknown) => {
  const product = await Product.findOne({ _id: pathId(value, "product"), shopId: shop._id });
  if (!product || product.status === "archived") throw new ApiError(404, "not_found", "There is no such product in your shop.");
  return product;
};

const words = (p: Input) => [p.title, p.summary, p.wear, ...p.tags, ...p.facts.flatMap((f) => [f.name, f.value]), ...p.options.map((o) => o.label)];
const mayChange = (shop: ShopDoc) => {
  if (shop.status === "suspended") throw new ApiError(403, "suspended", "This shop is suspended, so its products can't be changed.");
};

products.get("/", async (req, res) => {
  const list = await Product.find({ shopId: req.shop!._id, status: op({ $ne: "archived" }) }).sort({ updatedAt: -1 }).limit(500);
  res.json({ products: list.map(showOwnProduct) });
});

products.post("/", async (req, res) => {
  const shop = req.shop!;
  mayChange(shop);
  const p = input.parse(req.body);
  const publish = req.body.publish === true;
  if (publish) await mustNotOwe(shop);
  const flag = await mustBeAllowed(req.user!._id, `Product ${p.title}`, ...words(p));
  const photos = await findPhotos(shop, p.photos);
  const made = await together(async (session) => {
    const { options, ...rest } = p;
    const product = new Product({ ...rest, was: p.was ?? undefined, wear: p.wear || undefined, optionName: p.optionName || undefined, photos, flag, shopId: shop._id, slug: newSlug(p.title), variants: options.map((o) => ({ label: o.label })) });
    settle(product, shop, publish);
    await product.save({ session });
    for (const [i, o] of options.entries())
      if (o.stock > 0) await moveStock(session, { productId: product._id, variantId: product.variants[i]!._id, kind: "bought", available: o.stock, unitCost: o.cost, note: "Opening stock", by: req.user!._id });
    return product._id;
  });
  res.status(201).json({ product: showOwnProduct((await Product.findById(made))!) });
});

const photoFile = z.string().max(100).optional();
const myPhoto = async (shop: ShopDoc, file: string | undefined) => (file ? Photo.findOne({ shopId: shop._id, file }) : null);

/** Ideas for a half-written listing: department, search words and a price range. */
products.post("/suggest", async (req, res) => {
  const input = z.object({ title: z.string().trim().min(3, "Name the product first.").max(80), summary: z.string().trim().max(1000).default(""), file: photoFile, condition: z.enum(["New", "Used"]).default("New"), department: z.enum(departments).optional() }).parse(req.body);
  const photo = await myPhoto(req.shop!, input.file);
  res.json(await ideasFor({ ...input, picture: photo ? await fs.readFile(place(photo.file)).catch(() => null) : null }));
});

/** Removes a picture's background, or brings it back. */
products.post("/cut", async (req, res) => {
  const { file, undo } = z.object({ file: z.string().max(100), undo: z.boolean().default(false) }).parse(req.body);
  const photo = await myPhoto(req.shop!, file);
  if (!photo) throw new ApiError(404, "not_found", "There is no such picture in your shop.");
  if (undo) {
    const old = photo.cutFile;
    photo.cutFile = undefined;
    await photo.save();
    if (old && !(await Product.exists({ "photos.src": `/files/${old}` }))) await Promise.all([old, smallName(old)].map((f) => fs.rm(place(f), { force: true })));
  } else if (!photo.cutFile) {
    const cut = await cutOut(await fs.readFile(place(photo.file)));
    if (!cut) throw new ApiError(503, "resting", "This isn't available right now. You can still use the picture as it is.");
    // Empty edges go too, so the thing itself fills the frame.
    const trimmed = await sharp(cut).trim({ threshold: 8 }).toBuffer({ resolveWithObject: true }).catch(() => null);
    if (!trimmed || trimmed.info.width < 40 || trimmed.info.height < 40) throw new ApiError(422, "no_object", "We couldn't find the edges of anything in this picture. Try one with a plainer background.");
    const name = `${randomUUID()}.webp`;
    const large = await sharp(trimmed.data).webp({ quality: 86, alphaQuality: 90 }).toBuffer();
    await Promise.all([fs.writeFile(place(name), large), sharp(trimmed.data).resize(420, 420, { fit: "inside", withoutEnlargement: true }).webp({ quality: 82 }).toFile(place(smallName(name)))]);
    photo.set({ cutFile: name, cutWidth: trimmed.info.width, cutHeight: trimmed.info.height });
    await photo.save();
  }
  res.json({ photo: shownPhoto(photo) });
});

/** Turns a spreadsheet into drafts. Bad rows are reported and skipped, good rows are saved. */
products.post("/import", express.text({ type: "text/csv", limit: "1mb" }), async (req, res) => {
  const shop = req.shop!;
  mayChange(shop);
  const [head, ...rows] = parseCsv(typeof req.body === "string" ? req.body : "");
  const columns = head?.map((h) => h.trim().toLowerCase()) ?? [];
  const missing = ["title", "department", "condition", "summary", "price"].filter((c) => !columns.includes(c));
  if (missing.length) throw new ApiError(422, "bad_file", `The first row must name the columns. Missing: ${missing.join(", ")}.`);
  if (rows.length > 500) throw new ApiError(422, "bad_file", "Import at most 500 products at a time.");
  const problems: { row: number; message: string }[] = [];
  let made = 0;
  for (const [i, row] of rows.entries()) {
    const cell = (name: string) => row[columns.indexOf(name)]?.trim() ?? "";
    const rupees = (name: string) => Math.round(Number(cell(name).replace(/rs\.?|,|\s/gi, "")) * 100);
    const parsed = input.safeParse({
      title: cell("title"), department: departments.find((d) => d.toLowerCase() === cell("department").toLowerCase()), condition: /used/i.test(cell("condition")) ? "Used" : /new/i.test(cell("condition")) ? "New" : undefined,
      wear: cell("wear"), summary: cell("summary"), price: rupees("price"), was: cell("was") ? rupees("was") : null, tags: cell("tags").split(/[;|]/).map((t) => t.trim()).filter(Boolean),
      options: [{ label: "Standard", stock: Number(cell("stock") || 0), cost: cell("cost") ? rupees("cost") : 0 }],
    });
    if (!parsed.success) { problems.push({ row: i + 2, message: `${String(parsed.error.issues[0]!.path[0])}: ${parsed.error.issues[0]!.message}` }); continue; }
    const p = parsed.data;
    try {
      const flag = await mustBeAllowed(req.user!._id, `Product ${p.title}`, ...words(p));
      await together(async (session) => {
        const product = new Product({ ...p, photos: [], was: p.was ?? undefined, wear: p.wear || undefined, optionName: undefined, flag, shopId: shop._id, slug: newSlug(p.title), variants: [{ label: "Standard" }] });
        await product.save({ session });
        const o = p.options[0]!;
        if (o.stock > 0) await moveStock(session, { productId: product._id, variantId: product.variants[0]!._id, kind: "bought", available: o.stock, unitCost: o.cost, note: "Imported", by: req.user!._id });
      });
      made++;
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      problems.push({ row: i + 2, message: error.message });
    }
  }
  res.json({ made, problems });
});

products.get("/:id", async (req, res) => {
  res.json({ product: showOwnProduct(await own(req.shop!, req.params.id)) });
});

products.put("/:id", async (req, res) => {
  const shop = req.shop!;
  mayChange(shop);
  const product = await own(shop, req.params.id);
  const p = input.parse(req.body);
  const flag = await mustBeAllowed(req.user!._id, `Product ${p.title}`, ...words(p));
  const reworded = words(p).join("|") !== [product.title, product.summary, product.wear ?? "", ...product.tags, ...product.facts.flatMap((f) => [f.name, f.value]), ...product.variants.map((v) => v.label)].join("|");

  const kept = new Set(p.options.flatMap((o) => o.id ?? []));
  for (const v of product.variants)
    if (!kept.has(String(v._id)) && v.available + v.reserved + v.damaged > 0) throw new ApiError(409, "has_stock", "Check the marked fields.", { options: `${v.label} still has stock. Set it to zero before removing it.` });
  const variants = p.options.map((o) => {
    const old = o.id ? product.variants.id(o.id) : null;
    if (o.id && !old) throw new ApiError(422, "invalid", "Check the marked fields.", { options: "One of the options no longer exists. Reload the page." });
    return old ? { ...old.toObject(), label: o.label } : { _id: new Types.ObjectId(), label: o.label };
  });
  product.set({
    title: p.title, department: p.department, condition: p.condition, wear: p.condition === "Used" ? p.wear : undefined, summary: p.summary, facts: p.facts, tags: p.tags, price: p.price, was: p.was ?? undefined,
    optionName: p.optionName || undefined, photos: await findPhotos(shop, p.photos, product.photos), variants,
  });
  if (req.body.publish === true && product.status !== "live") await mustNotOwe(shop);
  if (reworded) product.flag = flag;
  settle(product, shop, req.body.publish === true || (product.status === "live" && reworded));
  await product.save();
  res.json({ product: showOwnProduct(product) });
});

products.post("/:id/status", async (req, res) => {
  const shop = req.shop!;
  mayChange(shop);
  const product = await own(shop, req.params.id);
  const { status } = z.object({ status: z.enum(["live", "paused", "archived"]) }).parse(req.body);
  if (status === "live") {
    await mustNotOwe(shop);
    settle(product, shop, true);
  }
  else {
    if (status === "archived" && product.variants.some((v) => v.reserved > 0)) throw new ApiError(409, "in_orders", "Finish the open orders for this product before deleting it.");
    product.status = status;
    settle(product, shop, false);
  }
  await product.save();
  res.json({ product: showOwnProduct(product) });
});

products.post("/:id/stock", async (req, res) => {
  mayChange(req.shop!);
  const product = await own(req.shop!, req.params.id);
  const change = z.object({
    variantId: id, kind: z.enum(["bought", "corrected", "damaged"], "Say what happened."), units: units.refine((n) => n !== 0, "Enter a number other than zero."),
    unitCost: paisa.optional(), note: z.string().trim().max(200).optional(),
  }).superRefine((c, ctx) => {
    if (c.kind !== "corrected" && c.units < 0) ctx.addIssue({ code: "custom", path: ["units"], message: "Enter a number above zero." });
    if (c.kind === "corrected" && !c.note) ctx.addIssue({ code: "custom", path: ["note"], message: "Say why, so the history makes sense later." });
  }).parse(req.body);
  const counts = { bought: { available: change.units }, corrected: { available: change.units }, damaged: { available: -change.units, damaged: change.units } }[change.kind];
  await together((session) => moveStock(session, { productId: product._id, variantId: change.variantId, kind: change.kind, ...counts, unitCost: change.unitCost, note: change.note, by: req.user!._id }));
  res.json({ product: showOwnProduct((await Product.findById(product._id))!) });
});

products.get("/:id/stock", async (req, res) => {
  const product = await own(req.shop!, req.params.id);
  const moves = await StockMove.find({ productId: product._id }).sort({ at: -1, _id: -1 }).limit(200);
  res.json({ moves: moves.map((m) => ({ id: m.id as string, option: product.variants.id(m.variantId)?.label ?? "Removed option", kind: m.kind, available: m.available, reserved: m.reserved, damaged: m.damaged, unitCost: m.unitCost ?? null, order: m.order ?? null, note: m.note ?? null, at: m.at.toISOString() })) });
});
