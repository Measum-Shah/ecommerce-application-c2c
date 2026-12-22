import { afterAll, beforeAll, expect, test } from "vitest";
import mongoose from "mongoose";
import { connect, disconnect } from "../src/db.ts";
import { Part } from "../src/models/order.ts";
import { Product } from "../src/models/product.ts";
import { StockMove } from "../src/models/stock.ts";
import { seed } from "../src/seed/seed.ts";
import { balances } from "../src/services/ledger.ts";

beforeAll(async () => { await connect(process.env.MONGODB_URI!.replace("/test", "/seeded")); });
afterAll(async () => { await mongoose.connection.dropDatabase(); await disconnect(); });

test("sample data is complete, consistent and only added once", async () => {
  expect(await seed()).toBe(true);
  expect(await seed()).toBe(false);
  expect(await Product.countDocuments({ visible: true })).toBe(17);
  expect(await Part.countDocuments()).toBeGreaterThan(20);
  expect([...(await balances()).values()].reduce((n, v) => n + v, 0)).toBe(0);
  for (const p of await Product.find()) for (const v of p.variants) {
    const moves = await StockMove.find({ variantId: v._id });
    expect(moves.reduce((n, m) => n + m.available, 0), p.title).toBe(v.available);
    expect(moves.reduce((n, m) => n + m.reserved, 0), p.title).toBe(v.reserved);
  }
}, 60_000);
