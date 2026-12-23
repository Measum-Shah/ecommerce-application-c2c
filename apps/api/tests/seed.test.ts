import { afterAll, beforeAll, expect, test } from "vitest";
import mongoose from "mongoose";
import { connect, disconnect } from "../src/db.ts";
import { op } from "../src/lib/db-helpers.ts";
import { Expense } from "../src/models/ledger.ts";
import { Shop } from "../src/models/shop.ts";
import { Question, Review } from "../src/models/talk.ts";
import { Part, Return } from "../src/models/order.ts";
import { Product } from "../src/models/product.ts";
import { StockMove } from "../src/models/stock.ts";
import { addExtras } from "../src/seed/extras.ts";
import { seed } from "../src/seed/seed.ts";
import { balances, shopBalance } from "../src/services/ledger.ts";

beforeAll(async () => { await connect(process.env.MONGODB_URI!.replace("/test", "/seeded")); });
afterAll(async () => { await mongoose.connection.dropDatabase(); await disconnect(); });

test("sample data is complete, consistent and only added once", async () => {
  expect(await seed()).toBe(true);
  expect(await seed()).toBe(false);
  expect(await addExtras()).toBe(true);
  expect(await addExtras()).toBe(false);
  expect(await Product.countDocuments({ visible: true })).toBe(18);
  for (const p of await Product.find({ visible: true })) {
    expect(p.ratingCount, `${p.title} reviews`).toBeGreaterThanOrEqual(3);
    expect(p.photos.length, `${p.title} pictures`).toBeGreaterThanOrEqual(1);
    expect(p.was, `${p.title} old price`).toBeGreaterThan(p.price);
    expect(await Question.countDocuments({ productId: p._id, answer: op({ $exists: true }) }), `${p.title} questions`).toBeGreaterThanOrEqual(1);
  }
  // Every review comes from someone with a delivered order for that product.
  for (const r of await Review.find()) expect(await Part.exists({ buyerId: r.buyerId, status: "delivered", "items.productId": r.productId }), r.text).toBeTruthy();
  expect(new Set(await Product.distinct("status"))).toEqual(new Set(["live", "draft", "paused", "review"]));
  expect(new Set(await Shop.distinct("status"))).toEqual(new Set(["approved", "pending", "rejected", "suspended"]));
  expect(new Set(await Part.distinct("status"))).toEqual(new Set(["placed", "packed", "shipped", "delivered", "refused", "cancelled"]));
  expect(new Set(await Return.distinct("status"))).toEqual(new Set(["asked", "accepted", "disputed", "refunded"]));
  for (const s of await Shop.find({ status: "approved" })) {
    expect(s.logo, s.name).toBeTruthy();
    expect((await shopBalance(s._id)).owes, `${s.name} can still publish`).toBeLessThan(1_000_000);
    expect(await Expense.countDocuments({ shopId: s._id })).toBe(6);
  }
  expect(await Part.countDocuments()).toBeGreaterThan(20);
  expect([...(await balances()).values()].reduce((n, v) => n + v, 0)).toBe(0);
  for (const p of await Product.find()) for (const v of p.variants) {
    const moves = await StockMove.find({ variantId: v._id });
    expect(moves.reduce((n, m) => n + m.available, 0), p.title).toBe(v.available);
    expect(moves.reduce((n, m) => n + m.damaged, 0), p.title).toBe(v.damaged);
    expect(moves.reduce((n, m) => n + m.reserved, 0), p.title).toBe(v.reserved);
  }
}, 120_000);
