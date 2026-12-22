import { rateLimit } from "express-rate-limit";
import { config } from "../config.ts";

export const wait = (message: string) => ({ error: { code: "slow_down", message } });
/** A number of requests per hour from one internet address. */
export const byAddress = (limit: number, message: string) => rateLimit({ windowMs: 60 * 60 * 1000, limit, standardHeaders: "draft-8", legacyHeaders: false, message: wait(message), skip: () => config.NODE_ENV === "test" });
