import sharp from "sharp";
import request from "supertest";
import { afterAll, beforeAll, expect, test } from "vitest";
import { connect, disconnect } from "../src/db.ts";
import { Audit } from "../src/models/audit.ts";
import { Session } from "../src/models/session.ts";
import { Shop } from "../src/models/shop.ts";
import { User } from "../src/models/user.ts";
import { adminUser, app, browser, join, lastMail, linkToken, mails, PASSWORD, seller, verified } from "./help.ts";

beforeAll(async () => { await connect(); });
afterAll(async () => { await disconnect(); });

/* Accounts */

test("someone can join, log out and log back in", async () => {
  const { b, email } = await join("Sana");
  expect((await b.get("/auth/me")).body.user).toMatchObject({ name: "Sana", role: "member", verified: false });
  await b.post("/auth/logout").expect(204);
  expect((await b.get("/auth/me")).body.user).toBeNull();
  await b.post("/auth/login").send({ email: ` ${email.toUpperCase()} `, password: PASSWORD }).expect(200);
  expect((await b.get("/auth/me")).body.user.email).toBe(email);
});

test("passwords and session tokens are never stored or shown as they are", async () => {
  const { b, id } = await join();
  const stored = await User.findById(id).select("+passwordHash");
  expect(stored!.passwordHash).toMatch(/^scrypt\$/);
  expect(JSON.stringify((await b.get("/auth/me")).body)).not.toContain("scrypt");
  const res = await browser().post("/auth/login").send({ email: stored!.email, password: PASSWORD });
  const cookie = res.get("Set-Cookie")![0]!;
  expect(cookie).toMatch(/HttpOnly/);
  expect(cookie).toMatch(/SameSite=Lax/);
  expect(await Session.countDocuments({ token: cookie.split(/[=;]/)[1] })).toBe(0);
});

test("logging out ends the session on the server too", async () => {
  const { email } = await join();
  const res = await browser().post("/auth/login").send({ email, password: PASSWORD });
  const cookie = res.get("Set-Cookie")![0]!.split(";")[0]!;
  await request(app).post("/auth/logout").set({ "x-allkind": "1", cookie }).expect(204);
  expect((await request(app).get("/auth/me").set({ cookie })).body.user).toBeNull();
});

test("the same email can't join twice, and mistakes are explained", async () => {
  const { email } = await join();
  const again = await browser().post("/auth/join").send({ name: "X", email: email.toUpperCase(), password: PASSWORD });
  expect([again.status, again.body.error.fields.email]).toEqual([409, "This email already has an account. Log in instead."]);
  const bad = await browser().post("/auth/join").send({ name: " ", email: "nope", password: "short" });
  expect(bad.status).toBe(422);
  expect(Object.keys(bad.body.error.fields)).toEqual(["name", "email", "password"]);
});

test("a wrong password and an unknown email get the same answer", async () => {
  const { email } = await join();
  const wrong = await browser().post("/auth/login").send({ email, password: "not the password" });
  const unknown = await browser().post("/auth/login").send({ email: "nobody@example.com", password: "not the password" });
  expect(wrong.status).toBe(401);
  expect(unknown.body).toEqual(wrong.body);
});

test("guessing one account's password is stopped, others carry on", async () => {
  const { email } = await join();
  const other = await join();
  for (let i = 0; i < 8; i++) await browser().post("/auth/login").send({ email, password: `guess ${i}` }).expect(401);
  await browser().post("/auth/login").send({ email, password: PASSWORD }).expect(429);
  await browser().post("/auth/login").send({ email: other.email, password: PASSWORD }).expect(200);
});

test("database operators in a login form don't work", async () => {
  await join();
  await browser().post("/auth/login").send({ email: { $gt: "" }, password: { $gt: "" } }).expect(422);
  await browser().post("/auth/verify").send({ token: { $ne: null } }).expect(422);
});

test("requests forged by another website are refused", async () => {
  const { email } = await join();
  await request(app).post("/auth/login").send({ email, password: PASSWORD }).expect(403);
});

test("nobody can make themselves an admin while joining", async () => {
  const res = await browser().post("/auth/join").send({ name: "Sly", email: "sly@example.com", password: PASSWORD, role: "admin", emailVerifiedAt: new Date() });
  expect(res.body.user).toMatchObject({ role: "member", verified: false });
});

test("an email link confirms the address once", async () => {
  const { b, email } = await join();
  const token = linkToken(email);
  await b.post("/auth/verify").send({ token }).expect(200);
  expect((await b.get("/auth/me")).body.user.verified).toBe(true);
  await b.post("/auth/verify").send({ token }).expect(410);
});

test("resetting a password logs out everyone else", async () => {
  const { b, email } = await join();
  const before = mails().length;
  await browser().post("/auth/forgot").send({ email: "nobody@example.com" }).expect(200);
  await browser().post("/auth/forgot").send({ email }).expect(200);
  await expect.poll(() => lastMail(email)?.subject).toBe("Choose a new password");
  expect(mails().length).toBe(before + 1);
  const fresh = browser();
  // A verify link can't be used to reset, and the other way round.
  await fresh.post("/auth/verify").send({ token: linkToken(email) }).expect(410);
  await fresh.post("/auth/reset").send({ token: linkToken(email), password: "a brand new password" }).expect(200);
  expect((await b.get("/auth/me")).body.user).toBeNull();
  await browser().post("/auth/login").send({ email, password: PASSWORD }).expect(401);
});

test("changing a password needs the old one and keeps this device logged in", async () => {
  const { b, email } = await join();
  const phone = browser();
  await phone.post("/auth/login").send({ email, password: PASSWORD }).expect(200);
  expect((await b.post("/auth/password").send({ current: "wrong", password: "a brand new password" })).body.error.fields.current).toBeTruthy();
  await b.post("/auth/password").send({ current: PASSWORD, password: "a brand new password" }).expect(200);
  expect((await b.get("/auth/me")).body.user).not.toBeNull();
  expect((await phone.get("/auth/me")).body.user).toBeNull();
});

/* Shops */

const good = { name: "Good Lamps", city: "Karachi", about: "Lamps and other lights, cleaned and rewired." };

test("a shop needs a login and a confirmed email, and waits for approval", async () => {
  await browser().post("/shop").send(good).expect(401);
  const { b, email } = await join();
  expect((await b.post("/shop").send(good)).body.error.code).toBe("unverified");
  await b.post("/auth/verify").send({ token: linkToken(email) });
  const res = await b.post("/shop").send({ ...good, status: "approved" });
  expect([res.status, res.body.shop.status]).toEqual([201, "pending"]);
  expect((await b.post("/shop").send({ ...good, name: "Second one" })).body.error.code).toBe("has_shop");
  const other = await verified();
  expect((await other.b.post("/shop").send({ ...good, name: "good  LAMPS" })).body.error.fields.name).toBeTruthy();
});

test("a banned item stops the shop and tells the admins, not the seller, what matched", async () => {
  const { b } = await verified();
  const res = await b.post("/shop").send({ ...good, name: "Quality Pistols", about: "Pistol and ammunition, all kinds." });
  expect([res.status, res.body.error.message]).toEqual([422, "This can't be sold on Allkind."]);
  expect(JSON.stringify(res.body)).not.toMatch(/weapon|ammunition/);
  await b.get("/shop").expect(404);
  expect((await Audit.findOne({ target: "Shop Quality Pistols" }))!.note).toMatch(/^weapons/);
});

test("an approved shop can't be edited into something banned", async () => {
  const s = await seller("Plain Tools");
  await s.b.patch("/shop").send({ about: "Tools, and also cocaine." }).expect(422);
  expect((await s.b.get("/shop")).body.shop.about).toMatch(/Second-hand/);
});

/* Admins */

test("the admin area doesn't exist for anyone else", async () => {
  const s = await seller("Curious Shop");
  for (const path of ["/admin/shops", "/admin/log", "/admin/nothing"]) await s.b.get(path).expect(404);
  await s.b.post(`/admin/shops/${s.shop.id}/decision`).send({ decision: "approve" }).expect(404);
  expect((await Shop.findById(s.shop.id))!.status).toBe("pending");
  await browser().get("/admin/shops").expect(401);
});

test("an admin decides, the seller hears why, and it is all recorded", async () => {
  const s = await seller("Slow Clocks");
  const { b } = await adminUser();
  const decide = (body: object) => b.post(`/admin/shops/${s.shop.id}/decision`).send(body);

  expect((await b.get("/admin/shops")).body.shops.map((x: { name: string }) => x.name)).toContain("Slow Clocks");
  expect((await decide({ decision: "reject" })).body.error.fields.reason).toBeTruthy();
  await decide({ decision: "reject", reason: "Say which clocks." }).expect(200);
  expect(lastMail(s.email)!.text).toContain("Say which clocks.");

  const fixed = await s.b.patch("/shop").send({ about: "Wall clocks from the 1970s, serviced." });
  expect(fixed.body.shop).toMatchObject({ status: "pending", reason: null });
  await decide({ decision: "approve" }).expect(200);
  await decide({ decision: "approve" }).expect(409);
  expect((await s.b.get("/shop")).body.shop.status).toBe("approved");

  await decide({ decision: "suspend", reason: "Complaints." }).expect(200);
  await s.b.patch("/shop").send({ city: "Quetta" }).expect(403);
  const log = (await b.get("/admin/log")).body.entries.filter((e: { target: string }) => e.target === "Shop Slow Clocks");
  expect(log.map((e: { action: string }) => e.action)).toEqual(["shop.suspend", "shop.approve", "shop.reject"]);
});

test("records of what happened can't be changed", async () => {
  await expect(Audit.deleteMany({})).rejects.toThrow();
  await expect(Audit.updateMany({}, { note: "" })).rejects.toThrow();
});

/* Pictures */

const picture = () => sharp({ create: { width: 2400, height: 1200, channels: 3, background: "#ff6a2b" } }).withExif({ IFD0: { Copyright: "secret place" } }).jpeg().toBuffer();

test("pictures are shrunk, redrawn without hidden details, and served", async () => {
  const s = await seller("Photo Shop");
  const res = await s.b.post("/photos").attach("photo", await picture(), "../../etc/passwd.jpg");
  expect(res.status).toBe(201);
  expect(res.body.photo).toMatchObject({ width: 1600, height: 800 });
  expect(res.body.photo.file).toMatch(/^[0-9a-f-]{36}\.webp$/);
  const file = await request(app).get(`/files/${res.body.photo.file}`).buffer().parse((r, done) => {
    const parts: Buffer[] = [];
    r.on("data", (c: Buffer) => parts.push(c)).on("end", () => done(null, Buffer.concat(parts)));
  });
  expect(file.headers["content-type"]).toBe("image/webp");
  expect((await sharp(file.body).metadata()).exif).toBeUndefined();
  await s.b.patch("/shop").send({ logo: res.body.photo.file }).expect(200);
});

test("files pretending to be pictures are refused", async () => {
  const s = await seller("Trick Shop");
  await s.b.post("/photos").attach("photo", Buffer.from("<script>alert(1)</script>"), { filename: "cat.jpg", contentType: "image/jpeg" }).expect(422);
  await s.b.post("/photos").attach("photo", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'), { filename: "cat.png", contentType: "image/png" }).expect(422);
  await s.b.post("/photos").attach("photo", Buffer.alloc(9 * 1024 * 1024), "big.jpg").expect(413);
  await s.b.post("/photos").expect(422);
});

test("one shop can't use or delete another shop's pictures", async () => {
  const mine = await seller("First Shop");
  const other = await seller("Other Shop");
  const file = (await mine.b.post("/photos").attach("photo", await picture(), "a.jpg")).body.photo.file;
  await other.b.delete(`/photos/${file}`).expect(404);
  await other.b.patch("/shop").send({ logo: file }).expect(422);
  await request(app).get(`/files/${file}`).expect(200);
  await mine.b.delete(`/photos/${file}`).expect(204);
  await request(app).get(`/files/${file}`).expect(404);
  await (await join()).b.post("/photos").attach("photo", await picture(), "a.jpg").expect(404);
});
