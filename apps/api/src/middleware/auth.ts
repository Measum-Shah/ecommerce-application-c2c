import type { Request, RequestHandler, Response } from "express";
import mongoose from "mongoose";
import { isProduction } from "../config.ts";
import { ApiError } from "../lib/errors.ts";
import { fingerprint, newToken } from "../lib/secrets.ts";
import { Session } from "../models/session.ts";
import { Shop, type ShopDoc } from "../models/shop.ts";
import { User, type UserDoc } from "../models/user.ts";

declare module "express-serve-static-core" {
  interface Request {
    user?: UserDoc;
    shop?: ShopDoc;
  }
}

const COOKIE = "allkind_session";
const LIFETIME = 30 * 24 * 60 * 60 * 1000;
const cookie = { httpOnly: true, sameSite: "lax", secure: isProduction, path: "/" } as const;

export function sessionToken(req: Request) {
  return req.headers.cookie?.split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
}

export async function startSession(res: Response, user: UserDoc) {
  const token = newToken();
  await Session.create({ userId: user._id, token: fingerprint(token), expiresAt: new Date(Date.now() + LIFETIME) });
  res.cookie(COOKIE, token, { ...cookie, maxAge: LIFETIME });
}

export async function endSession(req: Request, res: Response) {
  const token = sessionToken(req);
  if (token) await Session.deleteOne({ token: fingerprint(token) });
  res.clearCookie(COOKIE, cookie);
}

/** Finds out who is asking. Never refuses anyone by itself. */
export const readUser: RequestHandler = async (req, _res, next) => {
  const token = sessionToken(req);
  if (token) {
    const session = await Session.findOne({ token: fingerprint(token), expiresAt: mongoose.trusted({ $gt: new Date() }) });
    if (session) req.user = (await User.findById(session.userId)) ?? undefined;
  }
  next();
};

export const needUser: RequestHandler = (req, _res, next) => {
  if (!req.user) throw new ApiError(401, "login", "Log in to do this.");
  next();
};

export const needVerified: RequestHandler = (req, _res, next) => {
  if (!req.user) throw new ApiError(401, "login", "Log in to do this.");
  if (!req.user.emailVerifiedAt) throw new ApiError(403, "unverified", "Confirm your email address first.");
  next();
};

export const needAdmin: RequestHandler = (req, _res, next) => {
  if (!req.user) throw new ApiError(401, "login", "Log in to do this.");
  // Hidden rather than forbidden: outsiders shouldn't learn what exists here.
  if (req.user.role !== "admin") throw new ApiError(404, "not_found", "There is nothing here.");
  next();
};

/**
 * Loads the shop that belongs to the person asking. Seller routes use
 * `req.shop` and never accept a shop id, so nobody can reach another shop.
 */
export const needShop: RequestHandler = async (req, _res, next) => {
  if (!req.user) throw new ApiError(401, "login", "Log in to do this.");
  const shop = await Shop.findOne({ ownerId: req.user._id });
  if (!shop) throw new ApiError(404, "no_shop", "Open a shop first.");
  req.shop = shop;
  next();
};
