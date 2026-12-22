/*
 * Word search that forgives typos and understands common Roman Urdu. Each
 * product keeps the three-letter pieces ("grams") of its words, which finds
 * likely matches quickly before their spelling is compared. No outside search service is needed.
 */

/** What people type, and what it means here. Add words when searches find nothing. */
const meanings: Record<string, string> = {
  joota: "shoes", jootay: "shoes", juta: "shoes", jooti: "shoes", chappal: "sandals", kapray: "clothes", kapre: "clothes", libas: "clothes", qameez: "shirt", kameez: "shirt",
  kursi: "chair", mez: "table", palang: "bed", almari: "cupboard", batti: "light", chiragh: "lamp", pankha: "fan", bartan: "kitchen", ketli: "kettle", chai: "tea", handi: "pot", degchi: "pot",
  ghari: "watch clock", gharri: "watch clock", chashma: "glasses", ainak: "glasses", batwa: "wallet", thaila: "bag", kitab: "book", kitaab: "book", kitaben: "books",
  purana: "used", purani: "used", naya: "new", nayi: "new", sasta: "cheap", mobile: "phone", taar: "cable", khilona: "toy", khilonay: "toys", gend: "ball", balla: "bat",
  shatranj: "chess", baja: "instrument", peetal: "brass", lakri: "wood", lohay: "steel", chamra: "leather", neela: "blue", laal: "red", lal: "red", hara: "green", kala: "black", safed: "white", peela: "yellow",
  gaana: "music", gana: "music", jhumka: "earrings", bacha: "kids", bachon: "kids", dawai: "medicine", paani: "water", bottal: "bottle", safar: "travel", kamra: "room", roshni: "light",
  "second hand": "used", secondhand: "used", preowned: "used", telly: "television", tv: "television", cam: "camera",
};

export const plainText = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function gramsOf(text: string) {
  const out = new Set<string>();
  for (const word of plainText(text).split(" ")) {
    if (!word) continue;
    const padded = ` ${word} `;
    if (padded.length < 3) continue;
    for (let i = 0; i + 3 <= padded.length; i++) out.add(padded.slice(i, i + 3));
  }
  return [...out];
}

/** Every word typed, with its alternatives. A product should match each group. */
export function queryGroups(query: string) {
  let text = ` ${plainText(query)} `;
  for (const [phrase, meaning] of Object.entries(meanings)) if (phrase.includes(" ")) text = text.replace(` ${phrase} `, ` ${meaning} `);
  const small = new Set(["a", "an", "the", "for", "of", "and", "with", "in", "ka", "ki", "ke", "wala", "wali", "wale", "banane", "sunne", "liye", "mein", "se"]);
  return text.trim().split(" ").filter((w) => w && !small.has(w)).slice(0, 8).map((word) => [word, ...(meanings[word]?.split(" ") ?? [])]);
}

/** Letters to add, drop, change or swap to turn one word into another. Stops early past `limit`. */
function distance(a: string, b: string, limit: number) {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let older: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(last[j]! + 1, row[j - 1]! + 1, last[j - 1]! + change);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j]!, older[j - 2]! + 1);
    }
    older = last;
    last = row;
  }
  return last[b.length]!;
}

/** How well one word fits a text, from 0 to 1. */
function fit(word: string, words: string[]) {
  if (words.includes(word)) return 1;
  if (word.length >= 3 && words.some((w) => w.startsWith(word))) return 0.9;
  const slips = word.length < 4 ? 0 : word.length < 7 ? 1 : 2;
  if (!slips) return 0;
  const nearest = Math.min(...words.map((w) => distance(word, w, slips)));
  return nearest <= slips ? 0.7 - nearest * 0.15 : 0;
}

/** Zero unless every typed word fits. Matches in the title count double. */
export function wordScore(groups: string[][], title: string, everything: string) {
  if (!groups.length) return 0;
  const all = plainText(everything).split(" ");
  const inTitle = plainText(title).split(" ");
  let total = 0;
  for (const group of groups) {
    const best = Math.max(...group.map((word) => fit(word, all)));
    if (best === 0) return 0;
    total += best + Math.max(...group.map((word) => (inTitle.includes(word) ? 1 : 0)));
  }
  return total / (groups.length * 2);
}
