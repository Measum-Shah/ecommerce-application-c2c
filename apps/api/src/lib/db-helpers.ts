import mongoose, { type ClientSession } from "mongoose";
import { z } from "zod";
import { ApiError } from "./errors.ts";

/** Marks a query condition such as `{ $in: [...] }` as written by us, not by a visitor. */
export const op = mongoose.trusted;

/** Runs steps that must all succeed or all be undone. Retries when two people change the same thing. */
export const together = <T>(steps: (session: ClientSession) => Promise<T>) => mongoose.connection.transaction(steps) as Promise<T>;

const objectId = z.string().regex(/^[0-9a-f]{24}$/);
export const isId = (value: unknown): value is string => objectId.safeParse(value).success;
export const id = objectId;

/** Reads an id from an address. Anything malformed simply doesn't exist. */
export function pathId(value: unknown, what = "page") {
  if (!isId(value)) throw new ApiError(404, "not_found", `There is no such ${what}.`);
  return value;
}

/** Amounts are whole paisa, up to Rs 100 million. */
export const paisa = z.number("Enter an amount.").int("Enter an amount.").min(0, "This can't be below zero.").max(10_000_000_000, "That amount is too large.");
