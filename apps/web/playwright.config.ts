import { defineConfig, devices } from "@playwright/test";
import { apiEnv, port } from "./tests/setup.ts";

const channel = process.env.PW_CHANNEL;

export default defineConfig({
  testDir: "tests",
  reporter: "list",
  workers: 1,
  use: { baseURL: `http://localhost:${port}` },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel } },
    { name: "mobile", use: { ...devices["Pixel 7"], channel } },
  ],
  // Run `npm run build` first. The tests use the production build.
  webServer: [
    { command: `node -e "require('fs').rmSync(process.env.DATA_DIR,{recursive:true,force:true})" && node src/server.ts`, cwd: "../api", url: "http://localhost:4100/health", env: apiEnv, timeout: 180_000, gracefulShutdown: { signal: "SIGTERM", timeout: 5000 } },
    { command: "npm run start", url: `http://localhost:${port}/login`, env: { PORT: String(port), API_URL: "http://localhost:4100" } },
  ],
});
