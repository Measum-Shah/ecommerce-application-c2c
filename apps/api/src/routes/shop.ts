import { Router } from "express";
import { z } from "zod";
import { ApiError } from "../lib/errors.ts";
import { paisa } from "../lib/db-helpers.ts";
import { screen } from "../lib/policy.ts";
import { needShop, needVerified } from "../middleware/auth.ts";
import { Audit } from "../models/audit.ts";
import { Photo } from "../models/photo.ts";
import type { UserDoc } from "../models/user.ts";
import { nameKey, Shop, showShop } from "../models/shop.ts";

export const shop = Router();

const details = z.object({
  name: z.string("Name your shop.").trim().min(2, "Use at least 2 characters.").max(40, "Use at most 40 characters."),
  city: z.string("Enter your city.").trim().min(2, "Enter your city.").max(60, "Use at most 60 characters."),
  about: z.string("Say what you sell.").trim().min(10, "Say a little more, at least 10 characters.").max(300, "Use at most 300 characters."),
  delivery: paisa.max(1_000_000, "Keep delivery under Rs 10,000.").optional(),
  logo: z.string().max(100).optional(),
});

/** Stops a listing that isn't allowed, and leaves a note for the admins. */
export async function mustBeAllowed(actorId: UserDoc["_id"], what: string, ...texts: (string | undefined)[]) {
  const verdict = screen(...texts);
  if (verdict.result === "blocked") {
    await Audit.create({ actorId, action: "listing.blocked", target: what, note: `${verdict.rule}: ${verdict.word}` });
    throw new ApiError(422, "not_allowed", "This can't be sold on Allkind.");
  }
  return verdict.result === "review" ? `${verdict.rule}: ${verdict.word}` : undefined;
}

const nameTaken = (error: unknown) => {
  const e = error as { code?: number; keyPattern?: Record<string, unknown> };
  if (e.code !== 11000) return error;
  return e.keyPattern?.ownerId
    ? new ApiError(409, "has_shop", "You already have a shop.")
    : new ApiError(409, "taken", "Check the marked fields.", { name: "Another shop uses this name." });
};

shop.post("/", needVerified, async (req, res) => {
  if (req.user!.role === "admin") throw new ApiError(403, "admin", "Admin accounts can't sell. Use a separate account.");
  const input = details.omit({ logo: true }).parse(req.body);
  const flag = await mustBeAllowed(req.user!._id, `Shop ${input.name}`, input.name, input.about);
  try {
    const made = await Shop.create({ ...input, ownerId: req.user!._id, nameKey: nameKey(input.name), flag });
    res.status(201).json({ shop: showShop(made) });
  } catch (error) {
    throw nameTaken(error);
  }
});

shop.get("/", needShop, (req, res) => {
  res.json({ shop: showShop(req.shop!) });
});

shop.patch("/", needShop, async (req, res) => {
  const mine = req.shop!;
  if (mine.status === "suspended") throw new ApiError(403, "suspended", "This shop is suspended, so it can't be changed.");
  const input = details.partial().parse(req.body);
  if (input.logo && !(await Photo.exists({ shopId: mine._id, file: input.logo }))) throw new ApiError(422, "invalid", "Upload the picture to this shop first.");

  const next = { name: input.name ?? mine.name, about: input.about ?? mine.about };
  const reworded = next.name !== mine.name || next.about !== mine.about;
  mine.set({ ...input, nameKey: nameKey(next.name) });
  if (reworded) mine.flag = await mustBeAllowed(req.user!._id, `Shop ${next.name}`, next.name, next.about);
  // A rejected shop goes back in the queue once it is changed, and so does a new wording that needs a look.
  if (mine.status === "rejected" || (reworded && mine.flag)) mine.set({ status: "pending", reason: undefined });
  try {
    await mine.save();
  } catch (error) {
    throw nameTaken(error);
  }
  res.json({ shop: showShop(mine) });
});
