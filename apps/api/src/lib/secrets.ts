import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

const cost = { N: 2 ** 16, r: 8, p: 1, maxmem: 2 ** 27 } satisfies ScryptOptions;

const derive = (password: string, salt: Buffer, options: ScryptOptions) =>
  new Promise<Buffer>((resolve, reject) => {
    // The same password typed on different keyboards can be different bytes, so normalise it.
    scrypt(password.normalize("NFKC"), salt, 32, options, (error, key) => (error ? reject(error) : resolve(key)));
  });

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, cost);
  return ["scrypt", cost.N, cost.r, cost.p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

const decoy = hashPassword(randomBytes(16).toString("hex"));

/** Takes the same time whether or not the account exists, so emails can't be discovered. */
export async function checkPassword(password: string, stored: string | undefined) {
  const [, N, r, p, salt, key] = (stored ?? (await decoy)).split("$");
  const expected = Buffer.from(key!, "base64url");
  const actual = await derive(password, Buffer.from(salt!, "base64url"), { N: Number(N), r: Number(r), p: Number(p), maxmem: cost.maxmem });
  return timingSafeEqual(actual, expected) && stored !== undefined;
}

export const newToken = () => randomBytes(32).toString("base64url");

/** Only the fingerprint of a token is stored, so a leaked database can't be used to log in. */
export const fingerprint = (token: string) => createHash("sha256").update(token).digest("hex");
