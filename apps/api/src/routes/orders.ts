import { Router } from "express";
import { z } from "zod";
import { isProduction } from "../config.ts";
import { id, op, pathId, together } from "../lib/db-helpers.ts";
import { ApiError } from "../lib/errors.ts";
import { needUser, needVerified } from "../middleware/auth.ts";
import { Order, Part, Return, type OrderDoc, type PartDoc, type ReturnDoc } from "../models/order.ts";
import { Product } from "../models/product.ts";
import { Shop } from "../models/shop.ts";
import { Review } from "../models/talk.ts";
import { RETURN_DAYS } from "../services/ledger.ts";
import { askReturn, disputeReturn, movePart, paymentArrived, placeOrder } from "../services/orders.ts";

/** A buyer's own orders. */
export const orders = Router();
orders.use(needUser);

const line = (min: number, max: number, message: string) => z.string(message).trim().min(min, message).max(max, `Use at most ${max} characters.`);
export const address = z.object({
  name: line(2, 80, "Enter the name of the person receiving it."),
  phone: z.string("Enter a phone number.").trim().transform((p) => p.replace(/[\s\-()]/g, "")).pipe(z.string().regex(/^(\+92|0092|0)?3\d{9}$/, "Enter a mobile number like 0300 1234567.")),
  city: line(2, 60, "Enter the city."), street: line(8, 300, "Enter the full address, with house and street."),
});

export const showReturn = (r: ReturnDoc) => ({ id: r.id as string, itemId: String(r.itemId), qty: r.qty, reason: r.reason, refund: r.refund, status: r.status, answer: r.answer ?? null, dispute: r.dispute ?? null, ruling: r.ruling ?? null });
export const showPart = (p: PartDoc) => ({
  id: p.id as string, number: p.number, status: p.status, goods: p.goods, delivery: p.delivery, refunded: p.refunded, payment: p.payment, courier: p.courier ?? null, tracking: p.tracking ?? null, toInspect: p.toInspect, createdAt: p.createdAt.toISOString(),
  deliveredAt: p.deliveredAt?.toISOString() ?? null, history: p.history.map((h) => ({ status: h.status, at: h.at.toISOString(), note: h.note ?? null })),
  items: p.items.map((i) => ({ id: String(i._id), productId: String(i.productId), slug: i.slug, title: i.title, option: i.option ?? null, photo: i.photo ?? null, small: i.small ?? null, price: i.price, qty: i.qty, returned: i.returned })),
});

async function full(order: OrderDoc) {
  const parts = await Part.find({ orderId: order._id }).sort({ number: 1 });
  const [shops, returns, reviews] = await Promise.all([Shop.find({ _id: op({ $in: parts.map((p) => p.shopId) }) }), Return.find({ partId: op({ $in: parts.map((p) => p._id) }) }).sort({ createdAt: 1 }), Review.find({ buyerId: order.buyerId, productId: op({ $in: parts.flatMap((p) => p.items.map((i) => i.productId)) }) })]);
  return {
    id: order.id as string, number: order.number, total: order.total, payment: order.payment, paid: order.paid, payBy: order.payBy?.toISOString() ?? null, address: order.address, createdAt: order.createdAt.toISOString(),
    parts: parts.map((p) => ({ ...showPart(p), shop: shops.find((s) => s._id.equals(p.shopId))!.name, returns: returns.filter((r) => r.partId.equals(p._id)).map(showReturn), canReturn: p.status === "delivered" && +p.deliveredAt! > Date.now() - RETURN_DAYS * 86_400_000 })),
    reviewed: reviews.map((r) => String(r.productId)), testPayments: !isProduction,
  };
}

orders.get("/", async (req, res) => {
  const list = await Order.find({ buyerId: req.user!._id }).sort({ createdAt: -1 }).limit(100);
  const parts = await Part.find({ orderId: op({ $in: list.map((o) => o._id) }) });
  res.json({ orders: list.map((o) => ({ number: o.number, total: o.total, createdAt: o.createdAt.toISOString(), parts: parts.filter((p) => p.orderId.equals(o._id)).map(showPart) })), address: req.user!.address ?? null, testPayments: !isProduction });
});

orders.post("/", needVerified, async (req, res) => {
  const input = z.object({
    key: z.string().min(16).max(64), items: z.array(z.object({ productId: id, optionId: id, qty: z.number().int().min(1).max(100) })).min(1, "Your cart is empty.").max(60),
    address, note: z.string().trim().max(300).optional(), payment: z.enum(["cash", "online"], "Choose how to pay."), expected: z.number().int(),
  }).parse(req.body);
  if (input.payment === "online" && isProduction) throw new ApiError(422, "invalid", "Check the marked fields.", { payment: "Online payment isn't available yet." });
  if (new Set(input.items.map((i) => i.optionId)).size !== input.items.length) throw new ApiError(422, "invalid", "The same thing is in your cart twice.");
  const order = await placeOrder(req.user!, input);
  res.status(201).json({ order: { id: order.id as string, number: order.number, payment: order.payment, paid: order.paid } });
});

const mine = async (buyerId: unknown, number: unknown) => {
  const order = /^\d{1,12}$/.test(String(number)) ? await Order.findOne({ number: Number(number), buyerId: buyerId as string }) : null;
  if (!order) throw new ApiError(404, "not_found", "There is no such order.");
  return order;
};

orders.get("/:number", async (req, res) => res.json({ order: await full(await mine(req.user!._id, req.params.number)) }));

/** Stands in for a payment company while there isn't one. It never exists in production. */
orders.post("/:number/test-payment", async (req, res) => {
  if (isProduction) throw new ApiError(404, "not_found", "There is nothing here.");
  await paymentArrived((await mine(req.user!._id, req.params.number))._id);
  res.json({ ok: true });
});

orders.post("/parts/:id/cancel", async (req, res) => {
  const p = await Part.findOne({ _id: pathId(req.params.id, "order"), buyerId: req.user!._id });
  if (p?.status === "packed") throw new ApiError(409, "packed", "The seller has already packed this. Refuse the parcel when it comes, or return it afterwards.");
  await movePart({ _id: pathId(req.params.id, "order"), buyerId: req.user!._id }, { to: "cancelled", by: "buyer" });
  res.json({ ok: true });
});

orders.post("/parts/:id/received", async (req, res) => {
  await movePart({ _id: pathId(req.params.id, "order"), buyerId: req.user!._id }, { to: "delivered", by: "buyer" });
  res.json({ ok: true });
});

orders.post("/parts/:id/returns", async (req, res) => {
  const input = z.object({ itemId: id, qty: z.number().int().min(1).max(100).default(1), reason: line(5, 300, "Say what is wrong with it.") }).parse(req.body);
  res.status(201).json({ return: showReturn(await askReturn(req.user!._id, pathId(req.params.id, "order"), input)) });
});

orders.post("/returns/:id/dispute", async (req, res) => {
  const { reason } = z.object({ reason: line(10, 600, "Explain what happened, in at least 10 characters.") }).parse(req.body);
  res.json({ return: showReturn(await disputeReturn(req.user!._id, pathId(req.params.id, "return"), reason)) });
});

/** Reviews only come from people who received the thing. */
orders.post("/reviews", async (req, res) => {
  const input = z.object({ productId: id, rating: z.number("Choose a rating.").int().min(1, "Choose a rating.").max(5), text: z.string().trim().max(1000, "Use at most 1,000 characters.").default("") }).parse(req.body);
  if (!(await Part.exists({ buyerId: req.user!._id, status: "delivered", "items.productId": input.productId }))) throw new ApiError(403, "not_bought", "You can review things once they've been delivered.");
  await together(async (session) => {
    const product = await Product.findById(input.productId).session(session);
    if (!product) throw new ApiError(404, "not_found", "That product no longer exists.");
    if (await Review.exists({ productId: product._id, buyerId: req.user!._id }).session(session)) throw new ApiError(409, "reviewed", "You've already reviewed this.");
    await Review.create([{ ...input, shopId: product.shopId, buyerId: req.user!._id }], { session });
    await Product.updateOne({ _id: product._id }, { $inc: { ratingSum: input.rating, ratingCount: 1 } }, { session });
  });
  res.status(201).json({ ok: true });
});
