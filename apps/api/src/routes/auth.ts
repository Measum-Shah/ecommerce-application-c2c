import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import QRCode from "qrcode";
import { z } from "zod";
import { config } from "../config.ts";
import { ApiError } from "../lib/errors.ts";
import { sendMail } from "../lib/mail.ts";
import { checkCode, newSecret } from "../lib/two-step.ts";
import { checkPassword, fingerprint, hashPassword, newToken } from "../lib/secrets.ts";
import { byAddress, wait } from "../middleware/limits.ts";
import { endSession, needAdmin, needUser, sessionToken, startSession } from "../middleware/auth.ts";
import { Audit } from "../models/audit.ts";
import { EmailLink, Session } from "../models/session.ts";
import { Product, showPhoto } from "../models/product.ts";
import { Activity } from "../models/talk.ts";
import { Shop, showShop } from "../models/shop.ts";
import { showUser, User, type UserDoc } from "../models/user.ts";

export const auth = Router();

const email = z.string("Enter your email address.").trim().toLowerCase().max(254).pipe(z.email("Enter an email address like name@example.com."));
const password = z.string("Choose a password.").min(10, "Use at least 10 characters.").max(200, "Use at most 200 characters.");
const name = z.string("Enter your name.").trim().min(1, "Enter your name.").max(80, "Use at most 80 characters.");

const FIFTEEN_MINUTES = 15 * 60 * 1000;

/** Counts wrong passwords for each email address, wherever they come from. */
const loginLimit = rateLimit({
  windowMs: FIFTEEN_MINUTES, limit: config.LOGIN_ATTEMPTS, skipSuccessfulRequests: true, standardHeaders: "draft-8", legacyHeaders: false,
  keyGenerator: (req) => `login:${req.user?.id ?? String(req.body?.email ?? "").trim().toLowerCase()}`,
  message: wait("Too many wrong passwords. Wait 15 minutes, or reset your password."),
});

async function sendLink(user: UserDoc, purpose: "verify" | "reset") {
  const token = newToken();
  await EmailLink.deleteMany({ userId: user._id, purpose });
  const hours = purpose === "verify" ? 48 : 1;
  await EmailLink.create({ userId: user._id, purpose, token: fingerprint(token), expiresAt: new Date(Date.now() + hours * 3_600_000) });
  // After "#", so the token never reaches server logs or other websites.
  const link = `${config.WEB_URL}/${purpose}#${token}`;
  if (purpose === "verify") await sendMail(user.email, "Confirm your email address", `Hello ${user.name},\n\nOpen this link to confirm your email address:\n${link}\n\nIt works for 48 hours. If you didn't join Allkind, ignore this email.`);
  else await sendMail(user.email, "Choose a new password", `Hello ${user.name},\n\nOpen this link to choose a new password:\n${link}\n\nIt works for one hour. If you didn't ask for this, ignore this email and your password stays the same.`);
}

/** Uses up a link. Returns nothing if it is wrong, old or already used. */
async function useLink(token: string, purpose: "verify" | "reset") {
  const link = await EmailLink.findOneAndDelete({ token: fingerprint(token), purpose });
  return link && link.expiresAt > new Date() ? User.findById(link.userId) : null;
}

auth.post("/join", byAddress(20, "Too many new accounts from here. Try again in an hour."), async (req, res) => {
  const input = z.object({ name, email, password }).parse(req.body);
  const passwordHash = await hashPassword(input.password);
  let user: UserDoc;
  try {
    user = await User.create({ name: input.name, email: input.email, passwordHash });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new ApiError(409, "taken", "Check the marked fields.", { email: "This email already has an account. Log in instead." });
    throw error;
  }
  await sendLink(user, "verify");
  await startSession(res, user);
  res.status(201).json({ user: showUser(user) });
});

auth.post("/login", loginLimit, async (req, res) => {
  const input = z.object({ email, password: z.string("Enter your password.").min(1, "Enter your password.").max(200), code: z.string().max(10).optional() }).parse(req.body);
  const user = await User.findOne({ email: input.email }).select("+passwordHash +twoStep");
  const correct = await checkPassword(input.password, user?.passwordHash);
  if (!user || !correct) throw new ApiError(401, "wrong", "That email and password don't match.");
  if (user.twoStep?.on) {
    if (!input.code) throw new ApiError(401, "code_needed", "Enter the six-digit code from your authenticator app.");
    const step = checkCode(user.twoStep.secret!, input.code, user.twoStep.lastUsed ?? 0);
    // The condition stops two people from using one code at the same moment.
    const used = step && (await User.updateOne({ _id: user._id, "twoStep.lastUsed": user.twoStep.lastUsed ?? 0 }, { $set: { "twoStep.lastUsed": step } })).modifiedCount;
    if (!used) throw new ApiError(401, "code_wrong", "That code didn't work. Wait for the next one and try again.");
  }
  await startSession(res, user);
  res.json({ user: showUser(user) });
});

/* Two-step login, for admins. */
const withTwoStep = async (id: unknown) => (await User.findById(id).select("+twoStep"))!;

auth.get("/two-step", needAdmin, async (req, res) => {
  const user = await withTwoStep(req.user!._id);
  if (user.twoStep?.on) return void res.json({ on: true });
  if (!user.twoStep?.secret) {
    user.twoStep = { on: false, secret: newSecret(), lastUsed: 0 };
    await user.save();
  }
  const secret = user.twoStep!.secret!;
  res.set("cache-control", "no-store").json({ on: false, secret, qr: await QRCode.toDataURL(`otpauth://totp/Allkind:${encodeURIComponent(user.email)}?secret=${secret}&issuer=Allkind`, { margin: 1, width: 400 }) });
});

auth.post("/two-step/:to", needAdmin, loginLimit, async (req, res) => {
  const turnOn = z.enum(["on", "off"]).parse(req.params.to) === "on";
  const { code } = z.object({ code: z.string("Enter the code.").trim().min(6, "Enter the six digits.").max(10) }).parse(req.body);
  const user = await withTwoStep(req.user!._id);
  if (!user.twoStep?.secret || user.twoStep.on === turnOn) throw new ApiError(409, "moved_on", "That has already been changed. Reload the page.");
  const step = checkCode(user.twoStep.secret, code, user.twoStep.lastUsed ?? 0);
  if (!step) throw new ApiError(422, "invalid", "Check the marked fields.", { code: "That code didn't work. Wait for the next one and try again." });
  user.twoStep = turnOn ? { on: true, secret: user.twoStep.secret, lastUsed: step } : undefined;
  await user.save();
  await Audit.create({ actorId: user._id, action: `twostep.${turnOn ? "on" : "off"}`, target: user.email });
  res.json({ ok: true });
});

auth.post("/logout", async (req, res) => {
  await endSession(req, res);
  res.status(204).end();
});

auth.get("/me", async (req, res) => {
  const shop = req.user ? await Shop.findOne({ ownerId: req.user._id }) : null;
  res.set("cache-control", "no-store").json({ user: req.user ? showUser(req.user) : null, shop: shop ? showShop(shop) : null });
});

auth.patch("/me", needUser, async (req, res) => {
  req.user!.name = z.object({ name }).parse(req.body).name;
  await req.user!.save();
  res.json({ user: showUser(req.user!) });
});

/** What this person looked at and searched for, newest first and without repeats. */
auth.get("/history", needUser, async (req, res) => {
  const latest = (kind: string, field: string) => Activity.aggregate<{ _id: unknown }>([{ $match: { userId: req.user!._id, kind } }, { $group: { _id: `$${field}`, at: { $max: "$at" } } }, { $sort: { at: -1 } }, { $limit: 12 }]);
  const [viewed, searches] = await Promise.all([latest("view", "productId"), latest("search", "query")]);
  const found = await Product.find({ _id: mongoose.trusted({ $in: viewed.map((v) => v._id) }), visible: true });
  res.json({ viewed: viewed.flatMap((v) => found.find((p) => p.id === String(v._id)) ?? []).map((p) => ({ slug: p.slug, name: p.title, photo: p.photos[0] ? showPhoto(p.photos[0]) : null })), searches: searches.map((s) => s._id) });
});
auth.delete("/history", needUser, async (req, res) => {
  await Activity.deleteMany({ userId: req.user!._id });
  res.status(204).end();
});

auth.post("/verify", async (req, res) => {
  const { token } = z.object({ token: z.string().min(20).max(100) }).parse(req.body);
  const user = await useLink(token, "verify");
  if (!user) throw new ApiError(410, "old_link", "This link is old or has already been used.");
  user.emailVerifiedAt ??= new Date();
  await user.save();
  res.json({ ok: true });
});

auth.post("/verify/resend", needUser, byAddress(10, "You've asked for a lot of emails. Try again in an hour."), async (req, res) => {
  if (!req.user!.emailVerifiedAt) await sendLink(req.user!, "verify");
  res.json({ ok: true });
});

auth.post("/forgot", byAddress(10, "Too many requests from here. Try again in an hour."), async (req, res) => {
  const input = z.object({ email }).parse(req.body);
  const user = await User.findOne({ email: input.email });
  if (user) void sendLink(user, "reset").catch(console.error);
  // The answer is the same either way, so it doesn't reveal who has an account.
  res.json({ ok: true });
});

auth.post("/reset", byAddress(20, "Too many attempts from here. Try again in an hour."), async (req, res) => {
  const input = z.object({ token: z.string().min(20).max(100), password }).parse(req.body);
  const user = await useLink(input.token, "reset");
  if (!user) throw new ApiError(410, "old_link", "This link is old or has already been used. Ask for a new one.");
  user.passwordHash = await hashPassword(input.password);
  user.emailVerifiedAt ??= new Date();
  await user.save();
  await Session.deleteMany({ userId: user._id });
  await startSession(res, user);
  res.json({ user: showUser(user) });
});

auth.post("/password", needUser, async (req, res) => {
  const input = z.object({ current: z.string("Enter your current password.").min(1, "Enter your current password.").max(200), password }).parse(req.body);
  const user = (await User.findById(req.user!._id).select("+passwordHash"))!;
  if (!(await checkPassword(input.current, user.passwordHash))) throw new ApiError(422, "wrong", "Check the marked fields.", { current: "That isn't your current password." });
  user.passwordHash = await hashPassword(input.password);
  await user.save();
  // Logs out every other device.
  await Session.deleteMany({ userId: user._id, token: mongoose.trusted({ $ne: fingerprint(sessionToken(req)!) }) });
  res.json({ ok: true });
});
