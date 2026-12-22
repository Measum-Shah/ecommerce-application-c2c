import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/* Codes from an authenticator app: RFC 6238, with six digits that change every 30 seconds. */

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/** 160 random bits, written the way authenticator apps read them. */
export function newSecret() {
  let bits = "";
  for (const byte of randomBytes(20)) bits += byte.toString(2).padStart(8, "0");
  return bits.match(/.{5}/g)!.map((five) => LETTERS[parseInt(five, 2)]).join("");
}

export function codeAt(secret: string, step: number) {
  const bits = [...secret].map((c) => LETTERS.indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = createHmac("sha1", key).update(counter).digest();
  const at = mac[19]! & 15;
  return String((mac.readUInt32BE(at) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

export const stepNow = (now = Date.now()) => Math.floor(now / 30_000);

/** The time step a code belongs to, or null. Clocks may be half a minute apart, and no code works twice. */
export function checkCode(secret: string, typed: string, lastUsed = 0, now = Date.now()) {
  const code = typed.replace(/\D/g, "");
  if (code.length !== 6) return null;
  for (const step of [stepNow(now), stepNow(now) - 1, stepNow(now) + 1])
    if (step > lastUsed && timingSafeEqual(Buffer.from(codeAt(secret, step)), Buffer.from(code))) return step;
  return null;
}
