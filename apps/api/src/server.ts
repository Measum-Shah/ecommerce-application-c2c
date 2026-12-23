import { createApp } from "./app.ts";
import { config } from "./config.ts";
import { expireUnpaid } from "./services/orders.ts";
import { readNew } from "./services/ai.ts";
import { addExtras } from "./seed/extras.ts";
import { seed } from "./seed/seed.ts";
import { connect, disconnect } from "./db.ts";

await connect();
if (config.SEED === "1") {
  await seed();
  await addExtras().catch((error) => console.error("Some sample data couldn't be added.", error));
}
const server = createApp().listen(config.API_PORT, () => console.log(`API ready on http://localhost:${config.API_PORT}`));

let stopping = false;
const sweep = setInterval(() => void expireUnpaid().catch(console.error), 60_000);

/** Reads new listings for the smart features, quickly while there is a backlog. */
let reading = setTimeout(function read() {
  void readNew().catch((error) => { console.error(error); return 0; }).then((done) => { if (!stopping) reading = setTimeout(read, done ? 200 : 6000); });
}, 1000);

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    clearInterval(sweep);
    clearTimeout(reading);
    server.close(async () => {
      await disconnect();
      process.exit(0);
    });
    server.closeIdleConnections();
  });
}
