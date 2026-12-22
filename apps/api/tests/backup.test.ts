import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import mongoose from "mongoose";
import { afterAll, expect, test } from "vitest";
import { connect, disconnect } from "../src/db.ts";
import { Entry } from "../src/models/ledger.ts";
import { Product } from "../src/models/product.ts";
import { User } from "../src/models/user.ts";
import { seed } from "../src/seed/seed.ts";
import { backup, restore } from "../src/services/backup.ts";
import { balances } from "../src/services/ledger.ts";

const at = (name: string) => process.env.MONGODB_URI!.replace("/test", `/${name}`);
afterAll(async () => { await mongoose.connection.dropDatabase(); await disconnect(); });

test("a backup restores into an empty database with nothing lost", async () => {
  const into = fs.mkdtempSync(path.join(os.tmpdir(), "allkind-backup-"));
  await connect(at("before"));
  await seed();
  const look = async () => ({ products: await Product.find().sort({ slug: 1 }).lean(), entries: await Entry.countDocuments(), hash: (await User.findOne().sort({ email: 1 }).select("+passwordHash"))!.passwordHash, balances: [...(await balances())].sort() });
  const before = await look();
  const { folder } = await backup(into);
  await expect(restore(folder)).rejects.toThrow(/already has data/);
  await mongoose.connection.dropDatabase();
  await disconnect();

  await connect(at("after"));
  await restore(folder);
  expect(await look()).toEqual(before);
}, 90_000);
