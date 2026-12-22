import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

// Optional settings file. Values already in the environment win, and tests ignore it.
const file = path.resolve(import.meta.dirname, "../../../.env");
if (process.env.NODE_ENV !== "test" && fs.existsSync(file)) process.loadEnvFile(file);

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /** Port of the local development database. */
  LOCAL_DB_PORT: z.coerce.number().int().default(27027),
  /** The AI service. Leave empty to switch smart features off. */
  AI_URL: z.string().default("http://127.0.0.1:4001"),
  /** "1" when the website runs on another machine in the same private network, as in Docker. */
  TRUST_PROXY: z.enum(["0", "1"]).default("0"),
  API_PORT: z.coerce.number().int().default(4000),
  /** Left empty in development, the API starts its own MongoDB and keeps the data in `.data`. */
  MONGODB_URI: z.string().optional(),
  /** Public address of the website, used in email links. */
  WEB_URL: z.url().default("http://localhost:5173"),
  /** Left empty in development, emails are printed in the terminal. */
  SMTP_URL: z.string().optional(),
  MAIL_FROM: z.string().default("Allkind <hello@allkind.example>"),
  /** Tests read sent emails from this file. */
  MAIL_FILE: z.string().optional(),
  UPLOAD_DIR: z.string().default(path.resolve(import.meta.dirname, "../.data/uploads")),
  DATA_DIR: z.string().default(path.resolve(import.meta.dirname, "../.data")),
  /** "1" adds sample shops to an empty database. On by default in development. */
  SEED: z.enum(["0", "1"]).default(process.env.NODE_ENV === undefined || process.env.NODE_ENV === "development" ? "1" : "0"),
  /** Wrong passwords allowed for one email address in 15 minutes. */
  LOGIN_ATTEMPTS: z.coerce.number().int().default(8),
});

const emptyIsMissing = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ""));
export const config = schema.parse(emptyIsMissing);
export const isProduction = config.NODE_ENV === "production";

if (isProduction) {
  for (const key of ["MONGODB_URI", "SMTP_URL"] as const) if (!config[key]) throw new Error(`${key} must be set in production`);
}
