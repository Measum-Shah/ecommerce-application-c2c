import { Router } from "express";
import type { InferSchemaType, QueryFilter } from "mongoose";
import { z } from "zod";
import { id, op, paisa, pathId } from "../lib/db-helpers.ts";
import { ApiError } from "../lib/errors.ts";
import { needShop } from "../middleware/auth.ts";
import { Expense } from "../models/ledger.ts";
import { Order, Part, partStatuses, Return } from "../models/order.ts";
import { Product } from "../models/product.ts";
import { StockMove } from "../models/stock.ts";
import { Question } from "../models/talk.ts";
import { toCsv } from "../services/csv.ts";
import { RETURN_DAYS, shopBalance } from "../services/ledger.ts";
import { answerReturn, completeReturn, inspect, movePart } from "../services/orders.ts";
import { report, salesByDay } from "../services/reports.ts";
import { showPart, showReturn } from "./orders.ts";

/** Running a shop day to day. Everything is limited to `req.shop`. */
export const desk = Router();
desk.use(needShop);
const DAY = 86_400_000;

/** Units sold per week for each option, from the last four weeks. */
export async function weeklySales(shopId: unknown) {
  const rows = await StockMove.aggregate<{ _id: unknown; units: number }>([{ $match: { shopId, kind: "shipped", at: { $gt: new Date(Date.now() - 28 * DAY) } } }, { $group: { _id: "$variantId", units: { $sum: { $multiply: ["$reserved", -1] } } } }]);
  return new Map(rows.map((r) => [String(r._id), r.units / 4]));
}

desk.get("/today", async (req, res) => {
  const shopId = req.shop!._id;
  const [parts, returns, questions, products, weekly, sales, money, balance] = await Promise.all([
    Part.find({ shopId, $or: [{ status: "placed" }, { status: "packed" }, { toInspect: true }] }).sort({ createdAt: 1 }).limit(50),
    Return.find({ shopId, status: op({ $in: ["asked", "accepted"] }) }).sort({ createdAt: 1 }).limit(50),
    Question.find({ shopId, answer: op({ $exists: false }) }).sort({ createdAt: 1 }).limit(50),
    Product.find({ shopId, status: "live" }),
    weeklySales(shopId), salesByDay(shopId, 14), report(shopId, new Date(Date.now() - 14 * DAY), new Date()), shopBalance(shopId),
  ]);
  const [ordersFor, returnParts] = await Promise.all([Order.find({ _id: op({ $in: parts.map((p) => p.orderId) }) }), Part.find({ _id: op({ $in: returns.map((r) => r.partId) }) })]);
  const hoursOld = (d: Date) => Math.round((Date.now() - +d) / 3_600_000);
  const age = (d: Date) => { const h = hoursOld(d); return h < 1 ? "Just now" : h < 24 ? `${h} ${h === 1 ? "hour" : "hours"} ago` : `${Math.round(h / 24)} ${Math.round(h / 24) === 1 ? "day" : "days"} ago`; };
  const pictures = await Product.find({ _id: op({ $in: questions.map((q) => q.productId) }) });

  const tasks: object[] = [];
  for (const p of parts) {
    const order = ordersFor.find((o) => o._id.equals(p.orderId))!;
    const kind = p.toInspect ? "inspect" : p.status === "placed" ? "pack" : "ship";
    tasks.push({ id: `${kind}-${p.id}`, kind, partId: p.id, order: p.number, city: order.address.city, pay: p.payment === "cash" ? `Collect ${`Rs ${((p.goods + p.delivery) / 100).toLocaleString("en-US")}`} in cash` : "Paid online", items: showPart(p).items, due: age(p.createdAt), late: hoursOld(p.createdAt) >= 48 });
  }
  for (const r of returns) {
    const p = returnParts.find((x) => x._id.equals(r.partId))!;
    const i = p.items.id(r.itemId)!;
    tasks.push({ ...showReturn(r), id: `return-${r.id}`, returnId: r.id, kind: r.status === "asked" ? "return" : "receive", order: p.number, title: i.title, small: i.small ?? null, payment: p.payment, due: age(r.createdAt), late: hoursOld(r.createdAt) >= 48 });
  }
  for (const q of questions) {
    const p = pictures.find((x) => x._id.equals(q.productId));
    if (p) tasks.push({ id: `question-${q.id}`, kind: "question", questionId: q.id, title: p.title, small: p.photos[0]?.small ?? null, text: q.text, due: age(q.createdAt), late: hoursOld(q.createdAt) >= 24 });
  }
  const low = products.flatMap((p) => p.variants.map((v) => ({ p, v, week: weekly.get(String(v._id)) ?? 0 }))).filter((x) => x.week > 0 && x.v.available / (x.week / 7) < 7).sort((a, b) => a.v.available / a.week - b.v.available / b.week).slice(0, 10);
  for (const { p, v, week } of low) {
    const days = Math.floor(v.available / (week / 7));
    tasks.push({ id: `stock-${String(v._id)}`, kind: "stock", productId: p.id, variantId: String(v._id), title: p.title, option: p.optionName ? `${p.optionName} ${v.label}` : null, small: p.photos[0]?.small ?? null, left: v.available, perWeek: Math.round(week * 10) / 10, due: v.available === 0 ? "Sold out" : days < 1 ? "Gone today" : `${days} ${days === 1 ? "day" : "days"} left`, late: v.available === 0 });
  }
  res.json({ tasks, sales, money, balance });
});

desk.get("/orders", async (req, res) => {
  const { status, page } = z.object({ status: z.enum(partStatuses).optional(), page: z.coerce.number().int().min(1).default(1) }).parse(req.query);
  const where: QueryFilter<InferSchemaType<typeof Part.schema>> = { shopId: req.shop!._id, status: status ?? op({ $ne: "unpaid" }) };
  const [parts, total, counts] = await Promise.all([Part.find(where).sort({ createdAt: -1 }).skip((page - 1) * 50).limit(50), Part.countDocuments(where), Part.aggregate<{ _id: string; n: number }>([{ $match: { shopId: req.shop!._id } }, { $group: { _id: "$status", n: { $sum: 1 } } }])]);
  const list = await Order.find({ _id: op({ $in: parts.map((p) => p.orderId) }) });
  res.json({ orders: parts.map((p) => { const o = list.find((x) => x._id.equals(p.orderId))!; return { ...showPart(p), to: o.address.name, city: o.address.city }; }), total, counts: Object.fromEntries(counts.map((c) => [c._id, c.n])) });
});

desk.get("/orders/:id", async (req, res) => {
  const p = await Part.findOne({ _id: pathId(req.params.id, "order"), shopId: req.shop!._id, status: op({ $ne: "unpaid" }) });
  if (!p) throw new ApiError(404, "not_found", "There is no such order in your shop.");
  const [order, returns, past] = await Promise.all([Order.findById(p.orderId), Return.find({ partId: p._id }), Part.countDocuments({ buyerId: p.buyerId, status: "refused", _id: op({ $ne: p._id }) })]);
  // A nudge for a person to call first. It never blocks anyone.
  const caution = p.payment === "cash" && ["placed", "packed"].includes(p.status) && past >= 2 ? `This buyer has refused ${past} earlier parcels. A quick call before shipping could save a trip.` : null;
  res.json({ order: { ...showPart(p), address: order!.address, note: order!.note ?? null, returns: returns.map(showReturn), caution } });
});

desk.post("/orders/:id/move", async (req, res) => {
  const input = z.object({ to: z.enum(["packed", "shipped", "delivered", "refused", "cancelled"]), courier: z.string().trim().max(40).optional(), tracking: z.string().trim().max(60).optional(), note: z.string().trim().max(300).optional() }).superRefine((m, ctx) => {
    if (m.to === "shipped" && !m.courier) ctx.addIssue({ code: "custom", path: ["courier"], message: "Say who is delivering it." });
    if (m.to === "cancelled" && !m.note) ctx.addIssue({ code: "custom", path: ["note"], message: "Say why. The buyer will read this." });
  }).parse(req.body);
  const p = await movePart({ _id: pathId(req.params.id, "order"), shopId: req.shop!._id, status: op({ $ne: "unpaid" }) }, { ...input, by: "seller" });
  res.json({ order: showPart(p) });
});

desk.post("/orders/:id/inspect", async (req, res) => {
  const { damaged } = z.object({ damaged: z.array(id).max(60).default([]) }).parse(req.body);
  await inspect(req.shop!._id, pathId(req.params.id, "order"), damaged);
  res.json({ ok: true });
});

desk.post("/returns/:id/answer", async (req, res) => {
  const input = z.object({ accept: z.boolean(), answer: z.string().trim().max(300).optional() }).parse(req.body);
  if (!input.accept && !input.answer) throw new ApiError(422, "invalid", "Check the marked fields.", { answer: "Say why. The buyer will read this." });
  res.json({ return: showReturn(await answerReturn(req.shop!._id, pathId(req.params.id, "return"), input.accept, input.answer)) });
});

desk.post("/returns/:id/received", async (req, res) => {
  const { damaged } = z.object({ damaged: z.boolean() }).parse(req.body);
  res.json({ return: showReturn(await completeReturn(req.shop!._id, pathId(req.params.id, "return"), damaged)) });
});

desk.post("/questions/:id/answer", async (req, res) => {
  const { answer } = z.object({ answer: z.string("Write an answer.").trim().min(2, "Write an answer.").max(600, "Use at most 600 characters.") }).parse(req.body);
  const q = await Question.findOneAndUpdate({ _id: pathId(req.params.id, "question"), shopId: req.shop!._id }, { $set: { answer, answeredAt: new Date() } });
  if (!q) throw new ApiError(404, "not_found", "There is no such question.");
  res.json({ ok: true });
});

/* Accounts */

const date = z.iso.date();
/** Whole days in Pakistan time. */
const range = (query: unknown) => {
  const q = z.object({ from: date.optional(), to: date.optional() }).parse(query);
  const to = q.to ? new Date(`${q.to}T23:59:59.999+05:00`) : new Date();
  const from = q.from ? new Date(`${q.from}T00:00:00+05:00`) : new Date(+to - 30 * DAY);
  if (from > to) throw new ApiError(422, "invalid", "The first date must come before the last.");
  return { from, to };
};

desk.get("/money", async (req, res) => {
  const { from, to } = range(req.query);
  const [money, balance, expenses] = await Promise.all([report(req.shop!._id, from, to, true), shopBalance(req.shop!._id), Expense.find({ shopId: req.shop!._id, at: op({ $gte: from, $lte: to }) }).sort({ at: -1 })]);
  res.json({ from: from.toISOString(), to: to.toISOString(), returnDays: RETURN_DAYS, money, balance, expenses: expenses.map((e) => ({ id: e.id as string, what: e.what, amount: e.amount, at: e.at.toISOString() })) });
});

desk.get("/money.csv", async (req, res) => {
  const { from, to } = range(req.query);
  const { entries } = await report(req.shop!._id, from, to, true);
  const rs = (n: number) => (n / 100).toFixed(2);
  const rows = [["Date", "What", "Order", "Added (Rs)", "Taken (Rs)", "Balance (Rs)"], ...entries!.map((e) => [e.at.slice(0, 10), e.what, e.order ?? "", rs(e.credit), rs(e.debit), rs(e.balance)])];
  res.type("text/csv").attachment("allkind-statement.csv").send(toCsv(rows));
});

desk.post("/expenses", async (req, res) => {
  const input = z.object({ what: z.string("Say what it was for.").trim().min(2, "Say what it was for.").max(80), amount: paisa.min(1, "Enter an amount."), on: date.optional() }).parse(req.body);
  await Expense.create({ shopId: req.shop!._id, what: input.what, amount: input.amount, at: input.on ? new Date(`${input.on}T12:00:00+05:00`) : new Date() });
  res.status(201).json({ ok: true });
});
desk.delete("/expenses/:id", async (req, res) => {
  await Expense.deleteOne({ _id: pathId(req.params.id, "expense"), shopId: req.shop!._id });
  res.status(204).end();
});
