import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { pathId, together } from "../lib/db-helpers.ts";
import { ApiError } from "../lib/errors.ts";
import { sendMail } from "../lib/mail.ts";
import { needAdmin } from "../middleware/auth.ts";
import { Audit } from "../models/audit.ts";
import { Product, showPhoto } from "../models/product.ts";
import { Shop, showShop } from "../models/shop.ts";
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
  const id = z.string().regex(/^[0-9a-f]{24}$/).safeParse(req.params.id);
  if (!id.success) throw new ApiError(404, "not_found", "There is no such shop.");
  const input = z.object({ decision: z.enum(["approve", "reject", "suspend"]), reason: z.string().trim().max(300).optional() }).parse(req.body);
  if (input.decision !== "approve" && !input.reason) throw new ApiError(422, "invalid", "Check the marked fields.", { reason: "Say why. The seller will read this." });

  const rule = allowed[input.decision];
  // The decision and its record are saved together, or not at all.
  const shop = await mongoose.connection.transaction(async (session) => {
    const found = await Shop.findById(id.data).session(session);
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
