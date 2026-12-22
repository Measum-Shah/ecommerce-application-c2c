import fs from "node:fs";
import { createTransport } from "nodemailer";
import { config } from "../config.ts";

const smtp = config.SMTP_URL ? createTransport(config.SMTP_URL) : null;

export async function sendMail(to: string, subject: string, text: string) {
  if (smtp) await smtp.sendMail({ from: config.MAIL_FROM, to, subject, text });
  else if (config.MAIL_FILE) fs.appendFileSync(config.MAIL_FILE, JSON.stringify({ to, subject, text }) + "\n");
  else console.log(`\n--- Email to ${to}: ${subject}\n${text}\n---\n`);
}
