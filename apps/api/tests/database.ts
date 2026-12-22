import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";

/** One real MongoDB for the whole test run, thrown away afterwards. */
export default async function setup() {
  const server = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "allkind-test-"));
  process.env.NODE_ENV = "test";
  process.env.MONGODB_URI = server.getUri("test");
  process.env.UPLOAD_DIR = path.join(folder, "uploads");
  process.env.MAIL_FILE = path.join(folder, "mail.jsonl");
  return () => server.stop();
}
