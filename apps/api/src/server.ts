import { createApp } from "./app.ts";
import { config } from "./config.ts";
import { expireUnpaid } from "./services/orders.ts";
import { seed } from "./seed/seed.ts";
import { connect, disconnect } from "./db.ts";

await connect();
if (config.SEED === "1") await seed();
const server = createApp().listen(config.API_PORT, () => console.log(`API ready on http://localhost:${config.API_PORT}`));

const sweep = setInterval(() => void expireUnpaid().catch(console.error), 60_000);

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    clearInterval(sweep);
    server.close(async () => {
      await disconnect();
      process.exit(0);
    });
    server.closeIdleConnections();
  });
}
