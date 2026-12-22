import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import fs from "node:fs";
import path from "node:path";
import { defineConfig } from "vite";

// The same optional settings file the API reads.
const settings = path.resolve(import.meta.dirname, "../../.env");
if (fs.existsSync(settings)) process.loadEnvFile(settings);

export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  resolve: { tsconfigPaths: true },
});
