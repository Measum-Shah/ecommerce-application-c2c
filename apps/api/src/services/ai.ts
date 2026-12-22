import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../config.ts";
import { op } from "../lib/db-helpers.ts";
import { Product, type ProductDoc } from "../models/product.ts";
import { Report, Review } from "../models/talk.ts";

/*
 * The API's side of the AI service. Every feature that uses it has an answer
 * for when it is off, still downloading or broken, so nothing here may throw
 * at a buyer.
 */

const on = config.AI_URL !== "off";
let ready = false;
let checked = 0;

export async function aiReady() {
  if (!on) return false;
  if (Date.now() - checked < (ready ? 30_000 : 5_000)) return ready;
  checked = Date.now();
  const reply = await fetch(`${config.AI_URL}/health`, { signal: AbortSignal.timeout(1500) }).then((r) => r.json() as Promise<{ state: string }>).catch(() => null);
  return (ready = reply?.state === "ready");
}

async function call(job: string, body: Uint8Array | string, seconds = 20): Promise<Response | null> {
  if (!(await aiReady())) return null;
  try {
    const response = await fetch(config.AI_URL + job, { method: "POST", body: body as string, signal: AbortSignal.timeout(seconds * 1000) });
    return response.ok ? response : null;
  } catch {
    checked = 0;
    ready = false;
    return null;
  }
}

export async function meaning(texts: string[], seconds?: number) {
  const reply = await call("/meaning", JSON.stringify({ texts }), seconds);
  return reply ? ((await reply.json()) as { vectors: number[][] }).vectors : null;
}
export async function looks(picture: Uint8Array) {
  const reply = await call("/looks", picture);
  return reply ? ((await reply.json()) as { vector: number[] }).vector : null;
}
export async function sortPicture(picture: Uint8Array) {
  const reply = await call("/sort", picture);
  return reply ? ((await reply.json()) as { departments: { name: string; score: number }[]; label: string }) : null;
}
export async function cutOut(picture: Uint8Array) {
  const reply = await call("/cut", picture, 90);
  return reply ? Buffer.from(await reply.arrayBuffer()) : null;
}

/** Vectors are already one unit long, so this is their cosine: 1 is the same, 0 is unrelated. */
export const closeness = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i]! * b[i]!;
  return sum;
};

/* Every product's vectors, kept in memory. Comparing thousands takes a few milliseconds. */
type Known = { text: Float32Array; image: Float32Array | null };
export const known = new Map<string, Known>();
let loadedTo = new Date(0);

export async function loadVectors() {
  const fresh = await Product.find({ "vectors.at": op({ $gt: loadedTo }) }).select("+vectors").select("vectors");
  for (const p of fresh) {
    known.set(p.id, { text: Float32Array.from(p.vectors!.text), image: p.vectors!.image.length ? Float32Array.from(p.vectors!.image) : null });
    if (p.vectors!.at! > loadedTo) loadedTo = p.vectors!.at!;
  }
}

/** Products closest to a vector, best first. */
export function nearest(vector: ArrayLike<number>, side: "text" | "image", least: number, count: number) {
  return [...known].flatMap(([id, v]) => { const other = v[side]; const score = other ? closeness(vector, other) : 0; return score >= least ? [{ id, score }] : []; }).sort((a, b) => b.score - a.score).slice(0, count);
}

const publicFolder = path.resolve(import.meta.dirname, "../../../web/public");
/** A product picture's bytes, from the uploads or from the website's sample pictures. */
export async function readPicture(src: string) {
  const file = path.basename(src);
  return fs.readFile(src.startsWith("/files/") ? path.join(config.UPLOAD_DIR, file) : path.join(publicFolder, "things", file)).catch(() => null);
}

/** The words that say what a product is, without the details that make it unlike its neighbours. */
export const describeForAi = (p: Pick<ProductDoc, "title" | "department" | "summary" | "tags">) => `${p.title}. ${p.tags.join(", ")}. ${p.department}. ${p.summary}`.slice(0, 600);

/** Reads products and reviews that changed. Runs every few seconds and does a little each time. */
export async function readNew(limit = 12) {
  await loadVectors();
  if (!(await aiReady())) return 0;
  const list = await Product.find({ toRead: op({ $ne: false }), status: op({ $ne: "archived" }) }).select("+vectors").limit(limit);
  const texts = list.length ? await meaning(list.map(describeForAi)) : [];
  if (!texts) return 0;
  for (const [i, p] of list.entries()) {
    const src = p.photos[0]?.src;
    let image = p.vectors?.imageOf === src ? [...(p.vectors?.image ?? [])] : [];
    if (src && !image.length) {
      const bytes = await readPicture(src);
      const seen = bytes && (await looks(bytes));
      if (bytes && !seen && !(await aiReady())) return i;
      image = seen ?? [];
      if (image.length) await noticeCopies(p, image);
    }
    // Skipped if the seller saved again meanwhile. The next round reads the newer version.
    await Product.updateOne({ _id: p._id, updatedAt: p.updatedAt }, { $set: { vectors: { text: texts[i], image, imageOf: src, at: new Date() }, toRead: false } }, { timestamps: false });
  }
  if (list.length) await loadVectors();
  await readReviews();
  return list.length;
}

/** The same picture in two shops often means one of them doesn't have the thing. An admin decides. */
async function noticeCopies(p: ProductDoc, image: number[]) {
  const twins = nearest(image, "image", 0.985, 5).filter((t) => t.id !== p.id);
  if (!twins.length || !p.visible) return;
  const other = await Product.findOne({ _id: op({ $in: twins.map((t) => t.id) }), shopId: op({ $ne: p.shopId }), visible: true });
  if (other) await Report.updateOne({ productId: p._id, automatic: true }, { $setOnInsert: { reason: `Its picture looks the same as “${other.title}” from another shop.`, open: true } }, { upsert: true });
}

const subjects: Record<string, RegExp> = {
  quality: /\b(quality|build|built|made|solid|sturdy|broke|broken|loose|scratch\w*|works?|working|beautiful|strong|comfortable|battery|sound)\b/i,
  delivery: /\b(deliver\w*|arriv\w*|courier|late|shipping|waited)\b/i, price: /\b(price|value|worth|cheap|expensive|money)\b/i,
  size: /\b(size|sized|fits?|large|small|tight|bigger|smaller)\b/i, packing: /\b(pack\w*|box|wrapped|parcel)\b/i,
};
const moods = ["I love it, excellent, works perfectly, very happy", "It is bad, broken, disappointing, late, a problem"];
let moodVectors: number[][] | null = null;

async function readReviews() {
  const list = await Review.find({ read: op({ $ne: true }) }).limit(20);
  if (!list.length || !(moodVectors ??= await meaning(moods))) return;
  for (const r of list) {
    const parts = r.text.split(/(?<=[.!?])\s+|,\s+but\s+|\s+but\s+/).filter((s) => s.trim().length > 3).slice(0, 12);
    const vectors = parts.length ? await meaning(parts) : [];
    if (!vectors) return;
    const themes = new Map<string, boolean>();
    for (const [i, part] of parts.entries()) {
      // The stars break ties: a lukewarm sentence in a five-star review is praise.
      const lean = closeness(vectors[i]!, moodVectors[0]!) - closeness(vectors[i]!, moodVectors[1]!) + (r.rating - 3) * 0.06;
      for (const [word, pattern] of Object.entries(subjects)) if (pattern.test(part)) themes.set(word, (themes.get(word) ?? true) && lean > 0);
    }
    await Review.updateOne({ _id: r._id }, { $set: { read: true, themes: [...themes].map(([word, good]) => ({ word, good })) } });
  }
}

/* Typed searches repeat a lot, so their vectors are kept for a while. */
const asked = new Map<string, number[]>();
export async function meaningOfSearch(q: string) {
  const key = createHash("sha1").update(q.toLowerCase()).digest("base64");
  const have = asked.get(key);
  if (have) return have;
  // A search shouldn't wait for this. Words alone answer if it is slow.
  const vector = (await meaning([q], 1.5))?.[0];
  if (vector) {
    if (asked.size > 2000) asked.delete(asked.keys().next().value!);
    asked.set(key, vector);
  }
  return vector ?? null;
}
