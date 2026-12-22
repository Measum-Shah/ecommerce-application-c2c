import type { ClientSession, Types } from "mongoose";
import { Entry } from "../models/ledger.ts";

/** Below this debt a seller can publish freely, in paisa. */
export const OWE_LIMIT = 1_000_000;
export const RETURN_DAYS = 7;
export const COMMISSION_PERCENT = 10;
const DAY = 86_400_000;

type Line = { account: string; debit?: number; credit?: number };
type NewEntry = { key: string; kind: "payment" | "sale" | "refund" | "settlement"; lines: Line[]; shopId?: Types.ObjectId | string; order?: string; note?: string; at?: Date };

export const shopAccount = (shopId: unknown) => `shop:${String(shopId)}`;
export const commissionOn = (amount: number, percent: number) => Math.round((amount * percent) / 100);

export async function record(session: ClientSession, entry: NewEntry) {
  const lines = entry.lines.filter((l) => l.debit || l.credit);
  if (lines.length) await Entry.create([{ ...entry, lines }], { session });
}

/** Credit minus debit for each account. */
export async function balances(match: object = {}) {
  const rows = await Entry.aggregate<{ _id: string; credit: number; debit: number }>([
    { $match: match }, { $unwind: "$lines" }, { $group: { _id: "$lines.account", credit: { $sum: "$lines.credit" }, debit: { $sum: "$lines.debit" } } },
  ]);
  return new Map(rows.map((r) => [r._id, r.credit - r.debit]));
}

/** Positive: Allkind owes the shop. Negative: the shop owes Allkind. */
export async function shopBalance(shopId: Types.ObjectId) {
  const account = shopAccount(shopId);
  const [all, recent] = await Promise.all([balances({ "lines.account": account }), balances({ "lines.account": account, kind: "sale", at: { $gt: new Date(Date.now() - RETURN_DAYS * DAY) } })]);
  const balance = all.get(account) ?? 0;
  // Money from very recent online sales waits until the return window has closed.
  const waiting = Math.max(0, Math.min(balance, recent.get(account) ?? 0));
  return { balance, waiting, ready: Math.max(0, balance - waiting), owes: Math.max(0, -balance) };
}
