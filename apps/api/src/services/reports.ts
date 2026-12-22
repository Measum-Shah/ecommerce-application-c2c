import type { Types } from "mongoose";
import { op } from "../lib/db-helpers.ts";
import { Entry, Expense } from "../models/ledger.ts";
import { Part } from "../models/order.ts";
import { balances, commissionOn, shopAccount } from "./ledger.ts";

const ZONE = "Asia/Karachi";
const DAY = 86_400_000;
const dayKey = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: ZONE });

/** Value of goods delivered on each of the last days, empty days included. */
export async function salesByDay(shopId: Types.ObjectId, days: number) {
  const rows = await Part.aggregate<{ _id: string; amount: number }>([
    { $match: { shopId, status: "delivered", deliveredAt: { $gt: new Date(Date.now() - days * DAY) } } },
    { $group: { _id: { $dateToString: { date: "$deliveredAt", format: "%Y-%m-%d", timezone: ZONE } }, amount: { $sum: "$goods" } } },
  ]);
  const found = new Map(rows.map((r) => [r._id, r.amount]));
  return Array.from({ length: days }, (_, i) => dayKey(new Date(Date.now() - (days - 1 - i) * DAY))).map((date) => ({ date, amount: found.get(date) ?? 0 }));
}

const names: Record<string, string> = { sale: "Sale", refund: "Refund", settlement: "Payment", payment: "Payment" };

/** What a shop sold, gave back, paid and kept in a period. With details, also each product and entry. */
export async function report(shopId: Types.ObjectId, from: Date, to: Date, details = false) {
  const parts = await Part.find({ shopId, status: "delivered", deliveredAt: op({ $gte: from, $lte: to }) });
  const products = new Map<string, { title: string; units: number; sales: number; refunds: number; commission: number; cost: number }>();
  const total = { sold: 0, delivery: 0, refunded: 0, commission: 0, cost: 0, orders: parts.length };
  for (const p of parts) {
    const kept = p.goods - p.refunded;
    const commission = commissionOn(p.goods, p.commissionPercent) - commissionOn(p.refunded, p.commissionPercent);
    total.sold += p.goods;
    total.delivery += p.delivery;
    total.refunded += p.refunded;
    total.commission += commission;
    for (const i of p.items) {
      const row = products.get(String(i.productId)) ?? { title: i.title, units: 0, sales: 0, refunds: 0, commission: 0, cost: 0 };
      const mine = i.price * (i.qty - i.returned);
      row.units += i.qty - i.returned;
      row.sales += i.price * i.qty;
      row.refunds += i.price * i.returned;
      row.commission += kept ? Math.round((commission * mine) / kept) : 0;
      row.cost += i.unitCost * (i.qty - i.returned);
      total.cost += i.unitCost * (i.qty - i.returned);
      products.set(String(i.productId), row);
    }
  }
  const spent = (await Expense.aggregate<{ n: number }>([{ $match: { shopId, at: { $gte: from, $lte: to } } }, { $group: { _id: null, n: { $sum: "$amount" } } }]))[0]?.n ?? 0;
  const summary = { ...total, expenses: spent, profit: total.sold - total.refunded - total.commission - total.cost - spent };
  if (!details) return { ...summary, products: undefined, entries: undefined };

  const account = shopAccount(shopId);
  let running = (await balances({ "lines.account": account, at: { $lt: from } })).get(account) ?? 0;
  const entries = (await Entry.find({ "lines.account": account, at: op({ $gte: from, $lte: to }) }).sort({ at: 1, _id: 1 })).map((e) => {
    const credit = e.lines.filter((l) => l.account === account).reduce((n, l) => n + l.credit, 0);
    const debit = e.lines.filter((l) => l.account === account).reduce((n, l) => n + l.debit, 0);
    running += credit - debit;
    return { id: e.id as string, at: e.at.toISOString(), what: e.kind === "sale" && debit ? "Commission" : e.kind === "refund" && credit ? "Commission returned" : e.note ?? names[e.kind]!, order: e.order ?? null, credit, debit, balance: running };
  });
  return { ...summary, products: [...products.entries()].map(([productId, r]) => ({ productId, ...r, profit: r.sales - r.refunds - r.commission - r.cost })).sort((a, b) => b.profit - a.profit), entries };
}
