import type { Types } from "mongoose";
import { op } from "../lib/db-helpers.ts";
import { StockMove } from "../models/stock.ts";

const DAY = 86_400_000;
const WINDOW = 56;
const HALF_LIFE = 14;

/**
 * Units likely to sell each day. Recent days count more: a day two weeks ago
 * counts half as much as today. Young products are averaged over the days
 * they have really been on sale, with a week as the least.
 */
export function dailyRate(sold: { daysAgo: number; units: number }[], daysOnSale = WINDOW) {
  const days = Math.min(WINDOW, Math.max(7, daysOnSale));
  const weight = (ago: number) => 0.5 ** (ago / HALF_LIFE);
  let total = 0;
  for (let d = 0; d < days; d++) total += weight(d);
  return sold.filter((s) => s.daysAgo < days).reduce((n, s) => n + s.units * weight(s.daysAgo), 0) / total;
}

/** How many to order so that the next `days` are covered nine times out of ten. */
export function orderUpTo(rate: number, inHand: number, days = 30) {
  const expected = rate * days;
  return Math.max(0, Math.ceil(expected + 1.28 * Math.sqrt(expected) - inHand));
}

/** The selling rate of every option in a shop. */
export async function forecast(shopId: Types.ObjectId) {
  const [rows, first] = await Promise.all([
    StockMove.find({ shopId, kind: "shipped", at: op({ $gt: new Date(Date.now() - WINDOW * DAY) }) }).select("variantId reserved at"),
    StockMove.aggregate<{ _id: Types.ObjectId; at: Date }>([{ $match: { shopId } }, { $group: { _id: "$variantId", at: { $min: "$at" } } }]),
  ]);
  const sold = Map.groupBy(rows, (r) => String(r.variantId));
  return new Map(first.map((f) => [String(f._id), dailyRate((sold.get(String(f._id)) ?? []).map((r) => ({ daysAgo: (Date.now() - +r.at) / DAY, units: -r.reserved })), (Date.now() - +f.at) / DAY)]));
}
