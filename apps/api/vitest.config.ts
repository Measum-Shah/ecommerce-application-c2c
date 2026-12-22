import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { env: { AI_URL: "http://127.0.0.1:4909" }, include: ["tests/**/*.test.ts"], globalSetup: "tests/database.ts", testTimeout: 20_000, hookTimeout: 180_000, fileParallelism: false },
});
