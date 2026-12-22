import { createApp } from "./app.ts";
import { config } from "./config.ts";
import { connect, disconnect } from "./db.ts";

await connect();
const server = createApp().listen(config.API_PORT, () => console.log(`API ready on http://localhost:${config.API_PORT}`));

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    server.close(async () => {
      await disconnect();
      process.exit(0);
    });
    server.closeIdleConnections();
  });
}
