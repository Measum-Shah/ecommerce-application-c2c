import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { id, op, paisa, pathId, together } from "../lib/db-helpers.ts";
import { ApiError } from "../lib/errors.ts";
import { sendMail } from "../lib/mail.ts";
import { needAdmin } from "../middleware/auth.ts";
import { Audit } from "../models/audit.ts";
import { Product, showPhoto } from "../models/product.ts";
import { Shop, showShop } from "../models/shop.ts";
import { Part, Return } from "../models/order.ts";
import { Report } from "../models/talk.ts";
import { balances, record, shopAccount, shopBalance } from "../services/ledger.ts";
import { ruleReturn } from "../services/orders.ts";
import { showReturn } from "./orders.ts";
import { User } from "../models/user.ts";

export const admin = Router();
admin.use(needAdmin);

const statuses = ["pending", "approved", "rejected", "suspended"] as const;
type Status = (typeof statuses)[number];
const allowed: Record<"approve" | "reject" | "suspend", { from: Status[]; to: Status }> = {
  approve: { from: ["pending", "rejected", "suspended"], to: "approved" },
  reject: { from: ["pending"], to: "rejected" },
  suspend: { from: ["approved"], to: "suspended" },
};

admin.get("/shops", async (req, res) => {
  const { status } = z.object({ status: z.enum(statuses).default("pending") }).parse(req.query);
  const [shops, counts] = await Promise.all([
    Shop.find({ status }).sort({ createdAt: status === "pending" ? 1 : -1 }).limit(100).populate<{ ownerId: { name: string; email: string } | null }>("ownerId", "name email"),
    Shop.aggregate<{ _id: Status; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
  ]);
  res.json({
    shops: shops.map((s) => ({ ...showShop(s as never), flag: s.flag ?? null, owner: s.ownerId ? { name: s.ownerId.name, email: s.ownerId.email } : null })),
    counts: Object.fromEntries(statuses.map((s) => [s, counts.find((c) => c._id === s)?.n ?? 0])),
  });
});

admin.post("/shops/:id/decision", async (req, res) => {
  const shopId = pathId(req.params.id, "shop");
  const input = z.object({ decision: z.enum(["approve", "reject", "suspend"]), reason: z.string().trim().max(300).optional() }).parse(req.body);
  if (input.decision !== "approve" && !input.reason) throw new ApiError(422, "invalid", "Check the marked fields.", { reason: "Say why. The seller will read this." });

  const rule = allowed[input.decision];
  // The decision and its record are saved together, or not at all.
  const shop = await mongoose.connection.transaction(async (session) => {
    const found = await Shop.findById(shopId).session(session);
    if (!found) throw new ApiError(404, "not_found", "There is no such shop.");
    if (!rule.from.includes(found.status)) throw new ApiError(409, "moved_on", `This shop is already ${found.status}.`);
    found.set({ status: rule.to, reason: input.decision === "approve" ? undefined : input.reason, decidedAt: new Date(), ...(input.decision === "approve" ? { flag: undefined } : {}) });
    await found.save({ session });
    await Product.updateMany({ shopId: found._id }, [{ $set: { visible: { $and: [found.status === "approved", { $eq: ["$status", "live"] }] } } }], { session, updatePipeline: true });
    await Audit.create([{ actorId: req.user!._id, action: `shop.${input.decision}`, target: `Shop ${found.name}`, note: input.reason }], { session });
    return found;
  });

  const owner = await User.findById(shop.ownerId);
  const news = { approved: "is approved. You can start selling", rejected: "needs changes before it can open", suspended: "is suspended", pending: "" }[shop.status];
  if (owner) await sendMail(owner.email, `${shop.name} ${shop.status === "approved" ? "is open" : news}`, `Hello ${owner.name},\n\nYour shop ${shop.name} ${news}.${shop.reason ? `\n\nReason: ${shop.reason}` : ""}`).catch(console.error);
  res.json({ shop: showShop(shop) });
});

/** Returns the buyer and seller couldn't agree on. */
admin.get("/disputes", async (_req, res) => {
  const list = await Return.find({ status: "disputed" }).sort({ updatedAt: 1 }).limit(100);
  const parts = await Part.find({ _id: op({ $in: list.map((r) => r.partId) }) });
  const shops = await Shop.find({ _id: op({ $in: list.map((r) => r.shopId) }) });
  res.json({ disputes: list.map((r) => { const p = parts.find((x) => x._id.equals(r.partId))!; const i = p.items.id(r.itemId)!; return { ...showReturn(r), order: p.number, title: i.title, small: i.small ?? null, shop: shops.find((s) => s._id.equals(r.shopId))!.name }; }) });
});
admin.post("/disputes/:id/decision", async (req, res) => {
  const input = z.object({ accept: z.boolean(), ruling: z.string("Explain the decision.").trim().min(5, "Explain the decision. Both sides will read this.").max(600) }).parse(req.body);
  const r = await ruleReturn(pathId(req.params.id, "dispute"), input.accept, input.ruling);
  const p = await Part.findById(r.partId);
  await Audit.create({ actorId: req.user!._id, action: input.accept ? "dispute.buyer" : "dispute.seller", target: `Order ${p?.number}`, note: input.ruling });
  res.json({ ok: true });
});

admin.get("/reports", async (_req, res) => {
  const list = await Report.find({ open: true }).sort({ createdAt: 1 }).limit(200).populate<{ productId: { _id: unknown; title: string; slug: string; status: string } | null }>("productId", "title slug status");
  res.json({ reports: list.flatMap((r) => (r.productId ? [{ id: r.id as string, reason: r.reason, productId: String(r.productId._id), title: r.productId.title, slug: r.productId.slug }] : [])) });
});
admin.post("/reports/:id/decision", async (req, res) => {
  const input = z.object({ remove: z.boolean(), reason: z.string().trim().max(300).optional() }).parse(req.body);
  if (input.remove && !input.reason) throw new ApiError(422, "invalid", "Check the marked fields.", { reason: "Say why. The seller will read this." });
  const report = await Report.findById(pathId(req.params.id, "report"));
  if (!report) throw new ApiError(404, "not_found", "There is no such report.");
  await together(async (session) => {
    const product = await Product.findById(report.productId).session(session);
    if (input.remove && product) {
      product.set({ status: "draft", visible: false, reason: input.reason });
      await product.save({ session });
    }
    await Report.updateMany({ productId: report.productId }, { $set: { open: false } }, { session });
    await Audit.create([{ actorId: req.user!._id, action: input.remove ? "report.removed" : "report.kept", target: product?.title ?? "Deleted product", note: input.reason }], { session });
  });
  res.json({ ok: true });
});

/** The platform's books, and where every shop stands. */
admin.get("/money", async (_req, res) => {
  const [all, shops] = await Promise.all([balances(), Shop.find().sort({ name: 1 })]);
  const rows = await Promise.all(shops.filter((s) => all.has(shopAccount(s._id))).map(async (s) => ({ id: s.id as string, name: s.name, ...(await shopBalance(s._id)) })));
  // Money in hand is a debit balance, so its sign is turned round for reading.
  res.json({ cash: 0 - (all.get("cash") ?? 0), held: all.get("held") ?? 0, commission: all.get("commission") ?? 0, difference: [...all.values()].reduce((n, v) => n + v, 0), shops: rows });
});
admin.post("/money/settle", async (req, res) => {
  const input = z.object({ shopId: id, amount: paisa.min(1, "Enter an amount."), note: z.string("Add the bank reference.").trim().min(3, "Add the bank reference.").max(120), key: z.string().min(16).max(64) }).parse(req.body);
  await together(async (session) => {
    const shop = await Shop.findById(input.shopId).session(session);
    if (!shop) throw new ApiError(404, "not_found", "There is no such shop.");
    const now = await shopBalance(shop._id);
    const paying = now.balance > 0;
    const most = paying ? now.ready : now.owes;
    if (input.amount > most) throw new ApiError(422, "invalid", "Check the marked fields.", { amount: `The most you can record now is Rs ${(most / 100).toLocaleString("en-US")}.` });
    const account = shopAccount(shop._id);
    await record(session, { key: `settle:${input.key}`, kind: "settlement", shopId: shop._id, note: paying ? `Paid to you, ${input.note}` : `Commission received, ${input.note}`, lines: paying ? [{ account, debit: input.amount }, { account: "cash", credit: input.amount }] : [{ account: "cash", debit: input.amount }, { account, credit: input.amount }] });
    await Audit.create([{ actorId: req.user!._id, action: paying ? "money.paid" : "money.received", target: `Shop ${shop.name}`, note: `Rs ${(input.amount / 100).toLocaleString("en-US")}, ${input.note}` }], { session });
  }).catch((error) => { if ((error as { code?: number }).code !== 11000) throw error; });
  res.json({ ok: true });
});

/** Everything waiting for a decision, for the front of the admin area. */
admin.get("/waiting", async (_req, res) => {
  const [shops, products, disputes, reports] = await Promise.all([Shop.countDocuments({ status: "pending" }), Product.countDocuments({ status: "review" }), Return.countDocuments({ status: "disputed" }), Report.countDocuments({ open: true })]);
  res.json({ shops, products, disputes, reports });
});

/** Listings with words that need a person to look. */
admin.get("/products", async (_req, res) => {
  const list = await Product.find({ status: "review" }).sort({ updatedAt: 1 }).limit(100).populate<{ shopId: { name: string } }>("shopId", "name");
  res.json({ products: list.map((p) => ({ id: p.id as string, title: p.title, summary: p.summary, wear: p.wear ?? null, price: p.price, shop: p.shopId.name, flag: p.flag ?? null, photo: p.photos[0] ? showPhoto(p.photos[0]) : null })) });
});

admin.post("/products/:id/decision", async (req, res) => {
  const input = z.object({ decision: z.enum(["approve", "reject"]), reason: z.string().trim().max(300).optional() }).parse(req.body);
  if (input.decision === "reject" && !input.reason) throw new ApiError(422, "invalid", "Check the marked fields.", { reason: "Say why. The seller will read this." });
  const productId = pathId(req.params.id, "product");
  await together(async (session) => {
    const product = await Product.findById(productId).session(session);
    if (product?.status !== "review") throw new ApiError(409, "moved_on", "This listing no longer needs a decision.");
    const shop = await Shop.findById(product.shopId).session(session);
    const live = input.decision === "approve";
    product.set({ status: live ? "live" : "draft", visible: live && shop?.status === "approved", flag: live ? undefined : product.flag, reason: live ? undefined : input.reason });
    await product.save({ session });
    await Audit.create([{ actorId: req.user!._id, action: `product.${input.decision}`, target: product.title, note: input.reason }], { session });
  });
  res.json({ ok: true });
});

admin.get("/log", async (_req, res) => {
  const entries = await Audit.find().sort({ at: -1 }).limit(100).populate<{ actorId: { name: string } | null }>("actorId", "name");
  res.json({ entries: entries.map((e) => ({ id: e.id as string, who: e.actorId?.name ?? "Deleted account", action: e.action, target: e.target, note: e.note ?? null, at: e.at.toISOString() })) });
});
