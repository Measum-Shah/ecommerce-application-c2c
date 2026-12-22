import fs from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { config, isProduction } from "./config.ts";

mongoose.set("strictQuery", true);
// Turns objects like {"$gt": ""} into plain values inside queries.
mongoose.set("sanitizeFilter", true);

let local: { stop: () => Promise<unknown> } | null = null;

const LOCAL = `mongodb://127.0.0.1:${config.LOCAL_DB_PORT}/allkind?replicaSet=allkind`;

/** The API may already be running it, for example while a script is used. */
async function alreadyRunning() {
  const probe = mongoose.createConnection(LOCAL, { serverSelectionTimeoutMS: 700 });
  try {
    await probe.asPromise();
    return true;
  } catch {
    return false;
  } finally {
    await probe.close();
  }
}

/** A MongoDB already installed on Windows, newest first. It saves a download of almost 1 GB. */
function installedMongo() {
  const folder = path.join(process.env.ProgramFiles ?? "C:\\Program Files", "MongoDB", "Server");
  if (process.platform !== "win32" || !fs.existsSync(folder)) return undefined;
  const versions = fs.readdirSync(folder).filter((v) => parseInt(v) >= 6).sort((a, b) => parseFloat(b) - parseFloat(a));
  return versions.map((v) => path.join(folder, v, "bin", "mongod.exe")).find((file) => fs.existsSync(file));
}

/** Development database. A one-member replica set, because transactions need one. */
async function startLocal() {
  if (await alreadyRunning()) return LOCAL;
  const { MongoMemoryReplSet } = await import("mongodb-memory-server-core");
  const dbPath = path.join(config.DATA_DIR, "mongo");
  fs.mkdirSync(dbPath, { recursive: true });
  const systemBinary = process.env.MONGOMS_SYSTEM_BINARY ?? installedMongo();
  if (systemBinary) process.env.MONGOMS_SYSTEM_BINARY_VERSION_CHECK ??= "false";
  console.log(systemBinary ? `Starting a local database with ${systemBinary}` : "Starting a local MongoDB. The first start downloads it, which can take a few minutes.");
  const server = await MongoMemoryReplSet.create({
    binary: { systemBinary },
    replSet: { name: "allkind", storageEngine: "wiredTiger" },
    instanceOpts: [{ port: config.LOCAL_DB_PORT, dbPath, storageEngine: "wiredTiger" }],
  });
  local = { stop: () => server.stop({ doCleanup: false }) };
  return LOCAL;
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
