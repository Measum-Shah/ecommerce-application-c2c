import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { config, isProduction } from "./config.ts";

mongoose.set("strictQuery", true);
// Turns objects like {"$gt": ""} into plain values inside queries.
mongoose.set("sanitizeFilter", true);

let local: { stop: () => Promise<unknown> } | null = null;

/** Development database. A one-member replica set, because transactions need one. */
async function startLocal() {
  const { MongoMemoryReplSet } = await import("mongodb-memory-server");
  const dbPath = path.join(config.DATA_DIR, "mongo");
  fs.mkdirSync(dbPath, { recursive: true });
  console.log("Starting a local MongoDB. The first start downloads it, which can take a few minutes.");
  const server = await MongoMemoryReplSet.create({
    replSet: { name: "allkind", storageEngine: "wiredTiger" },
    instanceOpts: [{ port: 27027, dbPath, storageEngine: "wiredTiger" }],
  });
  local = { stop: () => server.stop({ doCleanup: false }) };
  return server.getUri("allkind");
}

export async function connect(uri = config.MONGODB_URI) {
  if (!uri && isProduction) throw new Error("MONGODB_URI must be set in production");
  await mongoose.connect(uri ?? (await startLocal()));
  // Unique indexes protect the data, so wait until they exist.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}

export async function disconnect() {
  await mongoose.disconnect();
  await local?.stop();
}
