/*
 * What can't be sold here. Buyers and sellers aren't shown this list. A seller
 * is stopped at the moment they try to save a listing.
 *
 * "blocked" is refused straight away. "review" is for words that also have
 * innocent uses, and holds the listing until an admin has looked at it.
 */

export type Verdict = { result: "ok" } | { result: "blocked" | "review"; rule: string; word: string };

type Rule = { name: string; blocked: string[]; review?: string[] };

const rules: Rule[] = [
  {
    name: "weapons",
    blocked: [
      "pistol", "revolver", "handgun", "shotgun", "rifle", "assault rifle", "machine gun", "submachine gun", "firearm", "ak 47", "ak47", "kalashnikov", "glock",
      "ammunition", "ammo", "bullets", "live rounds", "gun silencer", "grenade", "explosive", "explosives", "detonator", "landmine", "switchblade", "brass knuckles", "knuckle duster",
      "pepper spray gun", "stun gun", "taser", "gun", "guns", "bandook", "banduq", "aslaha", "tamancha", "goliyan", "kartoos", "bomb", "بندوق", "پستول", "اسلحہ", "کارتوس",
    ],
    review: ["dagger", "sword", "machete", "crossbow", "airsoft", "air rifle", "khanjar", "talwar", "خنجر", "تلوار"],
  },
  {
    name: "adult",
    blocked: [
      "sex toy", "sex toys", "sex doll", "dildo", "vibrator", "butt plug", "fleshlight", "masturbator", "bdsm", "porn", "pornography", "porno", "xxx dvd", "erotic", "escort service",
    ],
    review: ["adult toy", "adult toys", "18 plus", "sexy"],
  },
  {
    name: "drugs",
    blocked: [
      "cocaine", "heroin", "crystal meth", "methamphetamine", "mdma", "ecstasy pills", "lsd", "cannabis", "marijuana", "weed seeds", "hashish", "charas", "afeem", "opium", "ganja", "bhang", "bong",
      "چرس", "افیون", "ہیروئن",
    ],
    review: ["ketamine", "tramadol", "xanax", "steroids", "sleeping pills", "prescription", "abortion pill"],
  },
  { name: "alcohol and tobacco", blocked: ["whisky", "whiskey", "vodka", "sharab", "شراب", "cigarettes", "naswar"], review: ["wine", "beer", "vape", "hookah", "sheesha", "tobacco"] },
  { name: "stolen or forged", blocked: ["fake id", "fake passport", "fake degree", "fake currency", "counterfeit money", "stolen", "chori ka", "cloned card", "hacked account"], review: ["first copy", "master copy", "replica"] },
  { name: "living things", blocked: ["ivory", "rhino horn", "human organ", "kidney for sale", "pangolin", "tiger skin"], review: ["puppy", "kitten", "parrot", "falcon"] },
  { name: "surveillance", blocked: ["spy camera", "hidden camera", "gps jammer", "signal jammer"] },
];

/** Everyday things whose names contain a blocked word. They are removed before checking. */
const innocent = [
  "glue gun", "heat gun", "hot air gun", "massage gun", "nail gun", "staple gun", "spray gun", "paint gun", "water gun", "toy gun", "nerf gun", "grease gun", "caulking gun", "silicone gun",
  "soldering gun", "price gun", "label gun", "temperature gun", "thermometer gun", "bubble gun", "foam gun", "light gun", "top gun", "tattoo gun", "gun metal", "gunmetal", "gun massager",
  "bath bomb", "bath bombs", "seed bomb", "photo bomb", "root beer", "beer mug", "beer glass", "wine glass", "wine glasses", "wine rack", "wine opener", "ginger beer",
  "toy sword", "parrot toy", "weed killer", "vodka glass", "whisky glass", "whiskey glass", "ammo box",
];

const lookalikes: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", $: "s", "!": "i", "|": "i" };

const simplify = (text: string) => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
const words = (text: string) => ` ${text.replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/** The text as written, plus versions that undo common tricks: p1stol, p.i.s.t.o.l, pisssstol. */
function versions(text: string) {
  const plain = simplify(text);
  const swapped = plain.replace(/[013457@$!|]/g, (c) => lookalikes[c]!);
  const joined = swapped.replace(/(?<![\p{L}\p{N}])(?:\p{L}[\s._*\-]+){2,}\p{L}(?![\p{L}\p{N}])/gu, (m) => m.replace(/[^\p{L}]/gu, ""));
  const squeezed = joined.replace(/(\p{L})\1{2,}/gu, "$1");
  return [...new Set([plain, swapped, joined, squeezed].map(words))];
}

const phrase = (text: string) => words(simplify(text));

/** Each entry also covers its plural, and "sex toy" also covers "sextoy". */
const forms = (entry: string) => {
  const base = [entry, ...(entry.includes(" ") ? [entry.replaceAll(" ", "")] : [])];
  return [...base, ...base.filter((w) => /[a-z]$/.test(w)).flatMap((w) => [`${w}s`, `${w}es`])].map(phrase);
};
const cache = new Map<string, string[]>();
const has = (text: string, entry: string) => {
  if (!cache.has(entry)) cache.set(entry, forms(entry));
  return cache.get(entry)!.some((form) => text.includes(form));
};
const safeForms = innocent.flatMap(forms).sort((a, b) => b.length - a.length);

export function screen(...texts: (string | undefined)[]): Verdict {
  const candidates = versions(texts.filter(Boolean).join(" . ")).map((text) =>
    safeForms.reduce((rest, safe) => rest.replaceAll(safe, " · "), text));
  let review: Verdict | null = null;
  for (const rule of rules) {
    for (const text of candidates) {
      const blocked = rule.blocked.find((w) => has(text, w));
      if (blocked) return { result: "blocked", rule: rule.name, word: blocked };
      const held = rule.review?.find((w) => has(text, w));
      if (held) review ??= { result: "review", rule: rule.name, word: held };
    }
  }
  return review ?? { result: "ok" };
}
