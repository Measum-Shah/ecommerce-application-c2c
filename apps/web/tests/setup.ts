import path from "node:path";

/** Browser tests use their own API, database and mailbox, away from development data. */
const data = path.resolve(import.meta.dirname, "../../api/.data-e2e");
export const port = 4173;
export const apiEnv = {
  NODE_ENV: "test", SEED: "1", AI_URL: "off", API_PORT: "4100", LOCAL_DB_PORT: "27127", MONGODB_URI: "", SMTP_URL: "",
  DATA_DIR: data, UPLOAD_DIR: path.join(data, "uploads"), MAIL_FILE: path.join(data, "mail.jsonl"), WEB_URL: `http://localhost:${port}`,
};
