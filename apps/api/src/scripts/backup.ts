import path from "node:path";
import { connect, disconnect } from "../db.ts";
import { backup, restore } from "../services/backup.ts";

/* npm run backup [folder]          saves everything
 * npm run restore -- <backup>      puts it back into an empty database */
const [task, where] = process.argv.slice(2);
// npm runs this inside apps/api, so paths are read from where the person typed them.
const from = (p: string) => path.resolve(process.env.INIT_CWD ?? process.cwd(), p);
await connect();
try {
  if (task === "restore") {
    if (!where) throw new Error("Say which backup to restore, such as backups/allkind-2026-12-23.");
    const counts = await restore(from(where));
    console.log(`Restored ${Object.values(counts).reduce((n, v) => n + v, 0)} records.`);
  } else {
    const { folder, counts } = await backup(from(where ?? "backups"));
    console.log(`Saved ${Object.values(counts).reduce((n, v) => n + v, 0)} records and the pictures in ${folder}`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await disconnect();
}
