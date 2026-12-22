import { config } from "../config.ts";

/* Scores search against questions with known answers. Run `npm run check:search` while the site is running with its sample data. */
const wanted: [string, string | null][] = [
  ["kursi", "lounge-chair"], ["something to sit on", "lounge-chair"], ["بیٹھنے کی کرسی", "lounge-chair"], ["joota", "boots"], ["waterproof shoes", "boots"], ["cemera", "camera"], ["purana camera", "camera"], ["red camera", "camera"],
  ["old tv", "television"], ["travel bag", "suitcase"], ["chashma", "spectacles"], ["sport", "football"], ["wake me up", "alarm-clock"], ["ghari", "pocket-watch"], ["encyclopaedia", "encyclopedias"], ["kitab", "encyclopedias"],
  ["shatranj", "chess-set"], ["gaana", "boombox"], ["musical instrument", "ukulele"], ["power tool", "drill"], ["tea", "kettle"], ["ketli", "kettle"], ["peetal", "brass-vase"], ["reading lamp", "desk-lamp"],
  ["laptop", null], ["diamond ring", null], ["car tyre", null], ["wedding dress", null], ["asdfghjkl", null],
];
let first = 0;
for (const [q, slug] of wanted) {
  const { products } = (await (await fetch(`http://localhost:${config.API_PORT}/catalog/products?typing=1&q=${encodeURIComponent(q)}`)).json()) as { products: { slug: string }[] };
  const place = slug ? products.findIndex((p) => p.slug === slug) + 1 : products.length === 0 ? 1 : 0;
  const good = slug ? place > 0 && place <= 3 : place === 1;
  if (good) first++;
  else console.log(`Missed "${q}": wanted ${slug ?? "nothing"}, got ${products.slice(0, 3).map((p) => p.slug).join(", ") || "nothing"}`);
}
console.log(`${first} of ${wanted.length} searches gave the right answer in the first three.`);
