import { defineConfig, devices } from "@playwright/test";

const port = 4173;

export default defineConfig({
  testDir: "tests",
  reporter: "list",
  use: { baseURL: `http://localhost:${port}`, channel: process.env.PW_CHANNEL },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: process.env.PW_CHANNEL } },
    { name: "mobile", use: { ...devices["Pixel 7"], channel: process.env.PW_CHANNEL } },
  ],
  // Run `npm run build` first. The tests use the production build.
  webServer: { command: "npm run start", port, env: { PORT: String(port) }, reuseExistingServer: false },
});
