import { op } from "../lib/db-helpers.ts";
import { plainText } from "../lib/search.ts";
import { departments, Product, type ProductDoc } from "../models/product.ts";
import { closeness, known, meaning, sortPicture } from "./ai.ts";
import { byWords } from "./suggest.ts";

type Draft = { title: string; summary: string; condition: "New" | "Used"; department?: (typeof departments)[number]; picture: Uint8Array | null };

/** Short descriptions of each department, for comparing with a seller's words. */
const about: Record<string, string> = {
  Electronics: "camera, phone, laptop, television, radio, speaker, headphones, charger, electronics", Home: "furniture, chair, table, lamp, vase, kettle, kitchen, bedding, curtains, decoration",
  Play: "toy, game, football, cricket bat, sports, guitar, musical instrument, bicycle", Wear: "clothes, shoes, boots, shirt, dress, jewellery, watch, glasses, handbag, suitcase",
  Tools: "drill, hammer, screwdriver, saw, ladder, gardening tools, paint, hardware", Books: "book, novel, textbook, magazine, encyclopedia, comics",
};
let aboutVectors: number[][] | null = null;

const middle = (sorted: number[], at: number) => {
  const i = (sorted.length - 1) * at;
  const low = Math.floor(i);
  return sorted[low]! + (sorted[Math.ceil(i)]! - sorted[low]!) * (i - low);
};
const roundPrice = (paisa: number) => { const step = paisa > 1_000_000 ? 50_000 : 5_000; return Math.round(paisa / step) * step; };

/** Department, search words and prices for a listing that is still being written. */
export async function ideasFor(draft: Draft) {
  const [words, picture] = await Promise.all([meaning([`${draft.title}. ${draft.summary}`]), draft.picture ? sortPicture(draft.picture) : null]);
  const vector = words?.[0];
  const names = Object.keys(about);

  const score = new Map<string, number>();
  if (vector && (aboutVectors ??= await meaning(Object.values(about)))) names.forEach((name, i) => score.set(name, Math.exp(9 * closeness(vector, aboutVectors![i]!))));
  const total = [...score.values()].reduce((n, v) => n + v, 0) || 1;
  // The words decide most of it. A picture helps when they are vague.
  const sure = names.map((name) => ({ name, sure: 0.65 * ((score.get(name) ?? 0) / total) + 0.35 * (picture?.departments.find((d) => d.name === name)?.score ?? 0) })).sort((a, b) => b.sure - a.sure);

  const all = (await Product.find({ status: op({ $in: ["live", "paused"] }) }).sort({ createdAt: -1 }).limit(3000)) as unknown as ProductDoc[];
  const draftLike = { title: draft.title, tags: [], department: draft.department ?? sure[0]?.name, price: 1, condition: draft.condition } as unknown as ProductDoc;
  const near = all.map((p) => { const v = known.get(p.id); return { p, close: vector && v ? closeness(vector, v.text) : byWords(draftLike, p) }; }).sort((a, b) => b.close - a.close);

  const own = new Set(plainText(draft.title).split(" "));
  const tags: string[] = [];
  const add = (tag: string) => { const t = tag.toLowerCase().trim(); if (t && !tags.includes(t) && !plainText(t).split(" ").every((w) => own.has(w)) && !/^(second hand|purana|new|used)$/.test(t)) tags.push(t); };
  if (picture) add(picture.label.replace(/^(a|an|some) /, ""));
  for (const n of near.filter((x) => x.close > 0.55).slice(0, 4)) for (const tag of n.p.tags) add(tag);

  const alike = near.filter((x) => x.close > 0.5 && x.p.condition === draft.condition).slice(0, 25);
  const prices = alike.map((x) => x.p.price).sort((a, b) => a - b);
  return {
    departments: vector || picture ? sure.filter((d) => d.sure > 0.12).slice(0, 3) : [],
    tags: tags.slice(0, 8),
    price: prices.length >= 3 ? { low: roundPrice(middle(prices, 0.25)), middle: roundPrice(middle(prices, 0.5)), high: roundPrice(middle(prices, 0.75)), count: prices.length } : null,
  };
}
