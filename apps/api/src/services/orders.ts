import type { ClientSession, Types } from "mongoose";
import { config } from "../config.ts";
import { op, together } from "../lib/db-helpers.ts";
import { ApiError } from "../lib/errors.ts";
import { sendMail } from "../lib/mail.ts";
import { nextNumber, Order, Part, Return, type OrderDoc, type PartDoc, type PartStatus, type ReturnDoc } from "../models/order.ts";
import { Product } from "../models/product.ts";
import { Shop } from "../models/shop.ts";
import { User, type UserDoc } from "../models/user.ts";
import { COMMISSION_PERCENT, commissionOn, record, RETURN_DAYS, shopAccount } from "./ledger.ts";
import { moveStock } from "./stock.ts";

const PAY_MINUTES = 30;
const DAY = 86_400_000;
type Address = { name: string; phone: string; city: string; street: string };
type Wanted = { productId: string; optionId: string; qty: number };
type By = "buyer" | "seller" | "admin" | "system";

const rupees = (paisa: number) => `Rs ${(paisa / 100).toLocaleString("en-US")}`;
const tell = async (userId: unknown, subject: string, text: string) => {
  const user = await User.findById(userId);
  if (user) await sendMail(user.email, subject, `Hello ${user.name},\n\n${text}`).catch(console.error);
};
const tellSeller = async (shopId: unknown, subject: string, text: string) => tell((await Shop.findById(shopId))?.ownerId, subject, text);

/** Splits a cart between sellers, reserves the stock and saves it all, or changes nothing. */
export async function placeOrder(buyer: UserDoc, input: { key: string; items: Wanted[]; address: Address; note?: string; payment: "cash" | "online"; expected: number }) {
  const before = await Order.findOne({ buyerId: buyer._id, key: input.key });
  if (before) return before;

  let order: OrderDoc;
  try {
    order = await together(async (session) => {
      const found = await Product.find({ _id: op({ $in: input.items.map((i) => i.productId) }) }).session(session);
      const groups = new Map<string, { product: (typeof found)[number]; optionId: string; qty: number }[]>();
      for (const want of input.items) {
        const product = found.find((p) => p.id === want.productId);
        if (!product?.visible || !product.variants.id(want.optionId)) throw new ApiError(409, "gone", `${product?.title ?? "Something in your cart"} is no longer for sale. Remove it and try again.`);
        const key = String(product.shopId);
        groups.set(key, [...(groups.get(key) ?? []), { product, optionId: want.optionId, qty: want.qty }]);
      }
      const shops = await Shop.find({ _id: op({ $in: [...groups.keys()] }), status: "approved" }).session(session);
      if (shops.length !== groups.size) throw new ApiError(409, "gone", "One of the sellers has closed their shop.");
      if (shops.some((s) => s.ownerId.equals(buyer._id))) throw new ApiError(409, "own", "You can't buy from your own shop.");

      const number = await nextNumber(session);
      const made = new Order({ number, buyerId: buyer._id, key: input.key, address: input.address, note: input.note, total: 1, payment: input.payment, payBy: input.payment === "online" ? new Date(Date.now() + PAY_MINUTES * 60_000) : undefined });
      let total = 0;
      let letter = 65;
      for (const shop of shops) {
        const lines = groups.get(shop.id)!;
        const partNumber = `${number}-${String.fromCharCode(letter++)}`;
        const items = [];
        for (const { product, optionId, qty } of lines) {
          const { variant } = await moveStock(session, { productId: product._id, variantId: optionId, kind: "reserved", available: -qty, reserved: qty, order: partNumber });
          items.push({ productId: product._id, variantId: optionId, title: product.title, slug: product.slug, option: product.optionName ? `${product.optionName} ${variant.label}` : undefined, photo: product.photos[0]?.src, small: product.photos[0]?.small, price: product.price, unitCost: variant.cost, qty });
        }
        const goods = items.reduce((n, i) => n + i.price * i.qty, 0);
        const status: PartStatus = input.payment === "online" ? "unpaid" : "placed";
        await Part.create([{ number: partNumber, orderId: made._id, shopId: shop._id, buyerId: buyer._id, items, goods, delivery: shop.delivery, commissionPercent: COMMISSION_PERCENT, payment: input.payment, status, history: [{ status, by: "buyer" }] }], { session });
        total += goods + shop.delivery;
      }
      if (total !== input.expected) throw new ApiError(409, "price_changed", `Prices have changed. The total is now ${rupees(total)}. Look over your cart and try again.`);
      made.total = total;
      await made.save({ session });
      await User.updateOne({ _id: buyer._id }, { $set: { address: input.address } }, { session });
      return made;
    });
  } catch (error) {
    // Two copies of the same click arrived together. The first one won.
    if ((error as { code?: number }).code === 11000) {
      const winner = await Order.findOne({ buyerId: buyer._id, key: input.key });
      if (winner) return winner;
    }
    throw error;
  }
  if (order.payment === "cash") void announce(order);
  return order;
}

async function announce(order: OrderDoc) {
  const parts = await Part.find({ orderId: order._id });
  await tell(order.buyerId, `Order ${order.number} is placed`, `Thank you. We've told the ${parts.length === 1 ? "seller" : "sellers"}.\n\n${parts.map((p) => p.items.map((i) => `${i.qty} x ${i.title}`).join("\n")).join("\n")}\n\nTotal: ${rupees(order.total)}${order.payment === "cash" ? ", in cash when it arrives" : ", paid"}\n\nFollow it here: ${config.WEB_URL}/orders/${order.number}`);
  for (const p of parts) await tellSeller(p.shopId, `New order ${p.number}`, `Pack this:\n${p.items.map((i) => `${i.qty} x ${i.title}${i.option ? `, ${i.option}` : ""}`).join("\n")}\n\nOpen it here: ${config.WEB_URL}/seller/orders/${p.id}`);
}

/** Records the result of an online payment. Safe to receive twice. */
export async function paymentArrived(orderId: Types.ObjectId | string) {
  const order = await together(async (session) => {
    const found = await Order.findById(orderId).session(session);
    if (!found || found.payment !== "online") throw new ApiError(404, "not_found", "There is no such payment.");
    if (found.paid) return null;
    const parts = await Part.find({ orderId: found._id }).session(session);
    if (parts.some((p) => p.status !== "unpaid")) throw new ApiError(409, "too_late", "This order ran out of time. Nothing was charged. Please order again.");
    found.paid = true;
    await found.save({ session });
    for (const p of parts) await step(session, p, "placed", "buyer", "Paid online");
    await record(session, { key: `paid:${found.number}`, kind: "payment", order: String(found.number), lines: [{ account: "cash", debit: found.total }, { account: "held", credit: found.total }] });
    return found;
  });
  if (order) void announce(order);
}

async function step(session: ClientSession, part: PartDoc, status: PartStatus, by: By, note?: string) {
  part.status = status;
  part.history.push({ status, by, note, at: new Date() });
  await part.save({ session });
}

/** Which steps may follow which. Anything else is refused. */
const next: Record<PartStatus, PartStatus[]> = {
  unpaid: ["placed", "cancelled"], placed: ["packed", "cancelled"], packed: ["shipped", "cancelled"], shipped: ["delivered", "refused"], delivered: [], cancelled: [], refused: [],
};

type Move = { to: PartStatus; by: By; note?: string; courier?: string; tracking?: string };

/** Moves one parcel forward, with everything that step does to stock and money. */
export async function movePart(find: object, move: Move) {
  const part = await together(async (session) => {
    const p = await Part.findOne(find).session(session);
    if (!p) throw new ApiError(404, "not_found", "There is no such order.");
    if (!next[p.status as PartStatus].includes(move.to)) throw new ApiError(409, "moved_on", `This order is already ${p.status}.`);
    const wasPaid = p.payment === "online" && p.status !== "unpaid";
    const full = p.goods + p.delivery;

    for (const i of p.items) {
      const change = { productId: i.productId, variantId: i.variantId, order: p.number };
      if (move.to === "cancelled") await moveStock(session, { ...change, kind: "released", available: i.qty, reserved: -i.qty });
      if (move.to === "shipped") await moveStock(session, { ...change, kind: "shipped", reserved: -i.qty });
      if (move.to === "delivered") await Product.updateOne({ _id: i.productId }, { $inc: { sold: i.qty } }, { session });
    }
    if (move.to === "shipped") p.set({ courier: move.courier, tracking: move.tracking });
    if (move.to === "delivered") {
      p.deliveredAt = new Date();
      const commission = commissionOn(p.goods, p.commissionPercent);
      const shop = shopAccount(p.shopId);
      const lines = p.payment === "cash"
        ? [{ account: shop, debit: commission }, { account: "commission", credit: commission }]
        : [{ account: "held", debit: full }, { account: shop, credit: full - commission }, { account: "commission", credit: commission }];
      await record(session, { key: `delivered:${p.number}`, kind: "sale", shopId: p.shopId, order: p.number, lines });
    }
    if (move.to === "refused") {
      p.toInspect = true;
      // The parcel did travel, so the seller keeps the delivery charge.
      if (wasPaid) await record(session, { key: `refused:${p.number}`, kind: "refund", shopId: p.shopId, order: p.number, lines: [{ account: "held", debit: full }, { account: "cash", credit: p.goods }, { account: shopAccount(p.shopId), credit: p.delivery }] });
    }
    if (move.to === "cancelled" && wasPaid) await record(session, { key: `cancelled:${p.number}`, kind: "refund", shopId: p.shopId, order: p.number, lines: [{ account: "held", debit: full }, { account: "cash", credit: full }] });
    await step(session, p, move.to, move.by, move.note);
    return p;
  });

  const link = `${config.WEB_URL}/orders/${part.number.split("-")[0]}`;
  const refund = part.payment === "online" ? " Your payment is being returned." : "";
  if (move.to === "shipped") void tell(part.buyerId, `Order ${part.number} is on its way`, `${move.courier ?? "The courier"} has it${move.tracking ? `, tracking number ${move.tracking}` : ""}.\n\n${link}`);
  if (move.to === "delivered") void tell(part.buyerId, `Order ${part.number} has arrived`, `If something is wrong, you can ask to return it within ${RETURN_DAYS} days.\n\n${link}`);
  if (move.to === "cancelled" && move.by !== "buyer") void tell(part.buyerId, `Order ${part.number} is cancelled`, `${move.note ?? "It could not be completed."}${refund}\n\n${link}`);
  if (move.to === "cancelled" && move.by === "buyer") void tellSeller(part.shopId, `Order ${part.number} was cancelled`, "The buyer cancelled it. The stock is available again.");
  return part;
}

/** Puts a refused parcel's contents back, as good or as damaged. */
export async function inspect(shopId: Types.ObjectId, partId: string, damaged: string[]) {
  return together(async (session) => {
    const p = await Part.findOne({ _id: partId, shopId }).session(session);
    if (!p?.toInspect) throw new ApiError(409, "moved_on", "This parcel has already been checked.");
    for (const i of p.items) {
      const bad = damaged.includes(String(i._id));
      await moveStock(session, { productId: i.productId, variantId: i.variantId, order: p.number, kind: bad ? "returned damaged" : "returned", ...(bad ? { damaged: i.qty } : { available: i.qty }) });
    }
    p.toInspect = false;
    await p.save({ session });
    return p;
  });
}

/* Returns */

export async function askReturn(buyerId: Types.ObjectId, partId: string, input: { itemId: string; qty: number; reason: string }) {
  const made = await together(async (session) => {
    const p = await Part.findOne({ _id: partId, buyerId }).session(session);
    const i = p?.items.id(input.itemId);
    if (!p || !i) throw new ApiError(404, "not_found", "There is no such order.");
    if (p.status !== "delivered" || +p.deliveredAt! < Date.now() - RETURN_DAYS * DAY) throw new ApiError(409, "too_late", `Things can be returned for ${RETURN_DAYS} days after they arrive.`);
    const open = await Return.find({ partId: p._id, itemId: i._id, status: op({ $nin: ["refunded", "closed"] }) }).session(session);
    if (input.qty > i.qty - i.returned - open.reduce((n, r) => n + r.qty, 0)) throw new ApiError(409, "count", "You've already asked to return this.");
    // Touch the order, so two requests at once can't both pass the check above.
    p.markModified("history");
    await p.save({ session });
    const [r] = await Return.create([{ partId: p._id, shopId: p.shopId, buyerId, itemId: i._id, qty: input.qty, reason: input.reason, refund: i.price * input.qty }], { session });
    return { r: r!, number: p.number };
  });
  void tellSeller(made.r.shopId, `Return asked for order ${made.number}`, `Reason: ${input.reason}\n\nAnswer it here: ${config.WEB_URL}/seller`);
  return made.r;
}

async function moveReturn(find: object, from: ReturnDoc["status"][], change: Partial<{ status: ReturnDoc["status"]; answer: string; dispute: string; ruling: string }>) {
  const r = await Return.findOneAndUpdate({ ...find, status: op({ $in: from }) }, { $set: change }, { returnDocument: "after" });
  if (!r) throw new ApiError(409, "moved_on", "This return has already been dealt with.");
  return r;
}

export async function answerReturn(shopId: Types.ObjectId, id: string, accept: boolean, answer?: string) {
  const r = await moveReturn({ _id: id, shopId }, ["asked"], { status: accept ? "accepted" : "declined", answer });
  void tell(r.buyerId, accept ? "Your return is accepted" : "Your return was declined", accept ? `Send it back to the seller. ${rupees(r.refund)} is returned once it arrives.` : `The seller says: ${answer}\n\nIf that isn't fair, you can ask Allkind to decide from your order page.`);
  return r;
}
export const disputeReturn = (buyerId: Types.ObjectId, id: string, dispute: string) => moveReturn({ _id: id, buyerId }, ["declined"], { status: "disputed", dispute });
export async function ruleReturn(id: string, accept: boolean, ruling: string) {
  const r = await moveReturn({ _id: id }, ["disputed"], { status: accept ? "accepted" : "closed", ruling });
  const text = `Our decision: the return is ${accept ? "accepted" : "not accepted"}.\n\n${ruling}`;
  void tell(r.buyerId, "We've decided about your return", text);
  void tellSeller(r.shopId, "We've decided about a return", text);
  return r;
}

/** The goods are back. Restocks them, returns the money and gives back the commission. */
export async function completeReturn(shopId: Types.ObjectId, id: string, damaged: boolean) {
  const r = await together(async (session) => {
    const found = await Return.findOne({ _id: id, shopId, status: "accepted" }).session(session);
    if (!found) throw new ApiError(409, "moved_on", "This return has already been dealt with.");
    const p = (await Part.findById(found.partId).session(session))!;
    const i = p.items.id(found.itemId)!;
    await moveStock(session, { productId: i.productId, variantId: i.variantId, order: p.number, kind: damaged ? "returned damaged" : "returned", ...(damaged ? { damaged: found.qty } : { available: found.qty }) });
    // Worked out from running totals, so rounding never adds up to more than was charged.
    const back = commissionOn(p.refunded + found.refund, p.commissionPercent) - commissionOn(p.refunded, p.commissionPercent);
    const shop = shopAccount(p.shopId);
    await record(session, {
      key: `returned:${found.id}`, kind: "refund", shopId: p.shopId, order: p.number,
      lines: p.payment === "cash" ? [{ account: "commission", debit: back }, { account: shop, credit: back }] : [{ account: shop, debit: found.refund - back }, { account: "commission", debit: back }, { account: "cash", credit: found.refund }],
    });
    p.refunded += found.refund;
    i.returned += found.qty;
    await p.save({ session });
    found.status = "refunded";
    await found.save({ session });
    return { found, p };
  });
  void tell(r.found.buyerId, "Your return is complete", r.p.payment === "cash" ? `The seller has your parcel and owes you ${rupees(r.found.refund)}. They will pay you directly.` : `${rupees(r.found.refund)} is on its way back to you.`);
  return r.found;
}

/** Gives back stock held by online orders nobody paid for. Runs every minute. */
export async function expireUnpaid() {
  const late = await Order.find({ payment: "online", paid: false, payBy: op({ $lt: new Date() }) }).limit(100);
  for (const order of late) {
    for (const p of await Part.find({ orderId: order._id, status: "unpaid" })) await movePart({ _id: p._id }, { to: "cancelled", by: "system", note: "It wasn't paid in time." }).catch((e) => { if (!(e instanceof ApiError)) console.error(e); });
    await Order.updateOne({ _id: order._id }, { $unset: { payBy: 1 } });
  }
}
