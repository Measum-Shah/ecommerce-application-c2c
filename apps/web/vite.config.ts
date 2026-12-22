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
  // Named here so the first visit after installing doesn't have to reload.
  optimizeDeps: { include: ["react", "react-dom", "react-dom/client", "react-router", "react-router/dom", "@radix-ui/react-dialog", "lucide-react", "three", "three/addons/loaders/GLTFLoader.js", "three/addons/libs/meshopt_decoder.module.js"] },
  resolve: { tsconfigPaths: true },
});
