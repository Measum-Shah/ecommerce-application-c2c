// Runs before `npm run dev`. Creates the settings file the first time, so there is nothing to configure.
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const file = path.join(root, ".env");
if (!fs.existsSync(file)) {
  fs.copyFileSync(path.join(root, ".env.example"), file);
  console.log("Created .env with settings for this computer.");
}
const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 22)) {
  console.error(`\nAllkind needs Node.js 22.22 or newer. This is ${process.version}. Get it from https://nodejs.org\n`);
  process.exit(1);
}
