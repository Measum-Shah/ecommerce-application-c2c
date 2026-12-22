import fs from "node:fs";
import request from "supertest";
import { createApp } from "../src/app.ts";
import { User } from "../src/models/user.ts";

export const app = createApp();
export const PASSWORD = "correct horse battery";
let n = 0;
const run = Math.random().toString(36).slice(2, 7);

/** A browser: keeps its own cookies and sends the header the website sends. */
export const browser = () => request.agent(app).set("x-allkind", "1");
export type Browser = ReturnType<typeof browser>;

export const mails = () => (fs.existsSync(process.env.MAIL_FILE!) ? fs.readFileSync(process.env.MAIL_FILE!, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l) as { to: string; subject: string; text: string }) : []);
export const lastMail = (to: string) => mails().filter((m) => m.to === to).at(-1);
export const linkToken = (to: string) => lastMail(to)!.text.match(/#([\w-]+)/)![1]!;

export async function join(name = "Person") {
  const email = `${name.toLowerCase().replace(/\W/g, "")}${++n}-${run}@example.com`;
  const b = browser();
  const res = await b.post("/auth/join").send({ name, email, password: PASSWORD });
  if (res.status !== 201) throw new Error(JSON.stringify(res.body));
  return { b, email, id: res.body.user.id as string };
}

export async function verified(name?: string) {
  const person = await join(name);
  await person.b.post("/auth/verify").send({ token: linkToken(person.email) }).expect(200);
  return person;
}

export async function seller(shop: string) {
  const person = await verified("Seller");
  const res = await person.b.post("/shop").send({ name: shop, city: "Lahore", about: "Second-hand things in good order." });
  if (res.status !== 201) throw new Error(JSON.stringify(res.body));
  return { ...person, shop: res.body.shop as { id: string; status: string } };
}

export async function adminUser() {
  const person = await verified("Admin");
  await User.updateOne({ _id: person.id }, { role: "admin" });
  return person;
}
