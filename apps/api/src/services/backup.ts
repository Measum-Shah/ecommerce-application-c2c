import fs from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import mongoose from "mongoose";
import { config } from "../config.ts";

const { EJSON } = mongoose.mongo.BSON;
const [pack, unpack] = [promisify(gzip), promisify(gunzip)];

/** Writes every collection and uploaded picture into a new folder. Nothing outside Node is needed. */
export async function backup(into: string) {
  const folder = path.join(into, `allkind-${new Date().toISOString().replace(/[:.]/g, "-")}`);
  await fs.mkdir(folder, { recursive: true });
  const db = mongoose.connection.db!;
  const counts: Record<string, number> = {};
  // One snapshot, so an order and its ledger entries are always saved together.
  const session = await mongoose.startSession({ snapshot: true });
  try {
    for (const { name } of await db.listCollections({}, { nameOnly: true }).toArray()) {
      if (name.startsWith("system.")) continue;
      const rows = await db.collection(name).find({}, { session }).toArray();
      counts[name] = rows.length;
      await fs.writeFile(path.join(folder, `${name}.jsonl.gz`), await pack(rows.map((r) => EJSON.stringify(r, { relaxed: false })).join("\n")));
    }
  } finally {
    await session.endSession();
  }
  await fs.cp(config.UPLOAD_DIR, path.join(folder, "uploads"), { recursive: true }).catch((e: NodeJS.ErrnoException) => { if (e.code !== "ENOENT") throw e; });
  await fs.writeFile(path.join(folder, "counts.json"), JSON.stringify(counts, null, 2));
  return { folder, counts };
}

/** Puts a backup into an empty database, then checks that everything arrived. */
export async function restore(folder: string) {
  const db = mongoose.connection.db!;
  const counts = JSON.parse(await fs.readFile(path.join(folder, "counts.json"), "utf8")) as Record<string, number>;
  for (const name of Object.keys(counts)) if (await db.collection(name).findOne()) throw new Error(`The database already has data in "${name}". Restore into an empty one.`);
  for (const [name, expected] of Object.entries(counts)) {
    const text = (await unpack(await fs.readFile(path.join(folder, `${name}.jsonl.gz`)))).toString();
    const rows = text ? text.split("\n").map((line) => EJSON.parse(line) as mongoose.mongo.OptionalId<mongoose.mongo.Document>) : [];
    if (rows.length) await db.collection(name).insertMany(rows);
    const found = await db.collection(name).countDocuments();
    if (found !== expected) throw new Error(`"${name}" should have ${expected} records but has ${found}.`);
  }
  await fs.cp(path.join(folder, "uploads"), config.UPLOAD_DIR, { recursive: true }).catch((e: NodeJS.ErrnoException) => { if (e.code !== "ENOENT") throw e; });
  return counts;
}
