import type { ItemShape } from "~/components/item-art";
import type { FinishId } from "./finishes";
import { rupees } from "./money";

/*
 * Sample catalog for the design phase. Screens only use the functions at the
 * bottom of this file, so the API can replace the data without touching them.
 */

export type Seller = { id: string; name: string; city: string; about: string; since: number; pattern: FinishId; delivery: number };

export const departments = ["Electronics", "Home", "Fashion", "Books", "Sports", "Beauty"] as const;
export type Department = (typeof departments)[number];

export type Option = { label: string; stock: number };

export type Product = {
  slug: string;
  name: string;
  department: Department;
  /** Used goods describe their wear in one line. */
  condition: "New" | "Used";
  wear?: string;
  shape: ItemShape;
  colours: FinishId[];
  price: number;
  was?: number;
  sellerId: string;
  /** What buyers choose between, such as Size or Storage. Left out when there is one version. */
  optionName?: string;
  options: Option[];
  summary: string;
  facts: [string, string][];
  /** Extra words buyers search with, including Roman Urdu. */
  terms: string;
};

export const sellers: Seller[] = [
  { id: "rafi", name: "Rafi Electronics", city: "Lahore", about: "Phones and audio, new and used, tested before they ship.", since: 2009, pattern: "susiSky", delivery: rupees(250) },
  { id: "nayaghar", name: "Naya Ghar", city: "Karachi", about: "Lamps, cookware and furniture for small flats.", since: 2016, pattern: "phulkariRose", delivery: rupees(350) },
  { id: "soomro", name: "Soomro Block House", city: "Hala", about: "Ajrak printed with carved wooden blocks.", since: 1987, pattern: "ajrakIndigo", delivery: rupees(250) },
  { id: "kitab", name: "Purani Kitab", city: "Islamabad", about: "Second-hand books, sorted and graded by hand.", since: 2012, pattern: "khesLeaf", delivery: rupees(150) },
  { id: "sialkot", name: "Sialkot Bat Works", city: "Sialkot", about: "Cricket bats shaped and pressed in their own workshop.", since: 1994, pattern: "ajrakMadder", delivery: rupees(300) },
  { id: "kasur", name: "Kasur Khussa Works", city: "Kasur", about: "Leather khussa stitched on wooden lasts.", since: 1996, pattern: "phulkariInk", delivery: rupees(300) },
];

const sizes = (...stock: number[]) => ["XS", "S", "M", "L", "XL"].map((label, i) => ({ label, stock: stock[i] ?? 0 }));
const single = (stock: number) => [{ label: "Standard", stock }];

export const products: Product[] = [
  {
    slug: "over-ear-headphones", name: "Over-ear headphones", department: "Electronics", condition: "New", shape: "headphones",
    colours: ["black", "blue", "silver"], price: rupees(8900), was: rupees(10500), sellerId: "rafi", options: single(12),
    summary: "Closed-back wireless headphones with soft cups. They fold flat and also work with a cable when the battery runs out.",
    facts: [["Battery", "Up to 40 hours"], ["Connects by", "Bluetooth or 3.5 mm cable"], ["Warranty", "6 months from the shop"]],
    terms: "headset audio music gaming wireless bluetooth",
  },
  {
    slug: "phulkari-table-lamp", name: "Phulkari table lamp", department: "Home", condition: "New", shape: "lamp",
    colours: ["phulkariRose", "khesLeaf", "butiWhite"], price: rupees(5200), sellerId: "nayaghar", options: single(6),
    summary: "A turned base with a patterned cotton shade. It gives a warm, low light for a bedside or a reading corner.",
    facts: [["Height", "52 cm"], ["Bulb", "E27, up to 12 W LED, not included"], ["Cable", "1.8 metres with switch"]],
    terms: "light batti decor bedroom",
  },
  {
    slug: "indigo-ajrak-kurta", name: "Indigo ajrak kurta", department: "Fashion", condition: "New", shape: "kurta",
    colours: ["ajrakIndigo", "ajrakMadder"], price: rupees(4850), was: rupees(5600), sellerId: "soomro", optionName: "Size", options: sizes(4, 9, 3, 12, 0),
    summary: "A straight kurta in hand-printed ajrak. Each length of cloth is printed and dyed several times, so no two match exactly.",
    facts: [["Cloth", "100% cotton, medium weight"], ["Cut", "Straight, side slits, below the knee"], ["Wash", "Cold, on its own for the first three washes"]],
    terms: "kameez shirt qameez neela blue clothes kapray",
  },
  {
    slug: "used-android-phone", name: "Android phone, 6.5 inch", department: "Electronics", condition: "Used", wear: "Light scratches on the frame. Screen is clean, battery holds 91%.",
    shape: "phone", colours: ["silver", "blue"], price: rupees(38500), sellerId: "rafi", optionName: "Storage", options: [{ label: "128 GB", stock: 2 }, { label: "256 GB", stock: 1 }],
    summary: "A tested used phone, unlocked and reset. It comes with a charger and a 14-day checking warranty.",
    facts: [["Screen", "6.5 inch, 120 Hz"], ["Memory", "8 GB"], ["PTA", "Approved"]],
    terms: "mobile smartphone cell purana second hand",
  },
  {
    slug: "clay-handi", name: "Clay handi with lid", department: "Home", condition: "New", shape: "pot",
    colours: ["clay", "black"], price: rupees(1850), sellerId: "nayaghar", optionName: "Size", options: [{ label: "2 litre", stock: 14 }, { label: "4 litre", stock: 5 }],
    summary: "An unglazed cooking pot for slow karahi and daal. Soak it overnight before the first use.",
    facts: [["Works on", "Gas and coal, not induction"], ["Care", "Hand wash, no soap"], ["Food safe", "Lead-free clay"]],
    terms: "pot bartan kitchen cookware mitti",
  },
  {
    slug: "willow-cricket-bat", name: "Willow cricket bat", department: "Sports", condition: "New", shape: "bat",
    colours: ["willow"], price: rupees(12500), sellerId: "sialkot", optionName: "Size", options: [{ label: "5", stock: 4 }, { label: "6", stock: 7 }, { label: "Full", stock: 9 }],
    summary: "A Kashmir willow bat with a thick edge and a mid-to-low sweet spot, pressed and ready to knock in.",
    facts: [["Weight", "1.16 to 1.2 kg"], ["Handle", "Short, cane with rubber grip"], ["Use", "Hard ball, after knocking in"]],
    terms: "balla cricket hardball",
  },
  {
    slug: "novel-bundle", name: "Five novels, mixed bundle", department: "Books", condition: "Used", wear: "Read once or twice. Some spines are creased, no missing pages.",
    shape: "books", colours: ["khesInk"], price: rupees(1400), sellerId: "kitab", optionName: "Language", options: [{ label: "English", stock: 8 }, { label: "Urdu", stock: 11 }],
    summary: "Five paperback novels picked by the shop. Tell them what you like in the order note and they will try to match it.",
    facts: [["Format", "Paperback"], ["Grade", "Good"], ["Bundle", "No repeats in one order"]],
    terms: "book kitab kitaben reading second hand",
  },
  {
    slug: "walnut-dining-chair", name: "Walnut dining chair", department: "Home", condition: "Used", wear: "One small chip on the back leg. The seat pad is new.",
    shape: "chair", colours: ["walnut"], price: rupees(7800), sellerId: "nayaghar", options: single(4),
    summary: "A solid wood chair from a closed restaurant, cleaned, tightened and given a new seat pad.",
    facts: [["Height", "94 cm, seat at 46 cm"], ["Wood", "Walnut-stained sheesham"], ["Carries", "Up to 120 kg"]],
    terms: "kursi furniture wood purana second hand",
  },
  {
    slug: "tan-leather-khussa", name: "Tan leather khussa", department: "Fashion", condition: "New", shape: "khussa",
    colours: ["plainTan", "plainMaroon"], price: rupees(3900), was: rupees(4500), sellerId: "kasur", optionName: "Size",
    options: [{ label: "39", stock: 3 }, { label: "40", stock: 6 }, { label: "41", stock: 2 }, { label: "42", stock: 8 }, { label: "43", stock: 0 }],
    summary: "Hand-stitched khussa with a soft leather lining. They feel tight at first and shape to your feet in a few days.",
    facts: [["Upper", "Buffalo leather"], ["Sole", "Stitched leather"], ["Care", "Keep dry, wipe with a soft cloth"]],
    terms: "joota jutti shoes brown",
  },
  {
    slug: "rose-hand-wash", name: "Rose hand wash", department: "Beauty", condition: "New", shape: "bottle",
    colours: ["rose"], price: rupees(950), sellerId: "nayaghar", options: single(30),
    summary: "A gentle hand wash with rose water from Chakwal. It rinses clean and leaves only a light scent.",
    facts: [["Size", "500 ml"], ["Skin", "Suitable for daily use"], ["Refill", "Fits standard refill packs"]],
    terms: "soap sabun gulab skincare bath",
  },
  {
    slug: "madder-ajrak-shawl", name: "Madder ajrak shawl", department: "Fashion", condition: "New", shape: "shawl",
    colours: ["ajrakMadder", "ajrakIndigo"], price: rupees(6200), sellerId: "soomro", options: single(7),
    summary: "A full-size ajrak shawl printed on both sides, finished with a knotted fringe.",
    facts: [["Cloth", "Cotton and wool blend"], ["Size", "2.5 by 1.4 metres"], ["Wash", "Hand wash cold, dry in shade"]],
    terms: "chadar dupatta red lal winter clothes kapray",
  },
  {
    slug: "phulkari-tote", name: "Phulkari tote bag", department: "Fashion", condition: "New", shape: "tote",
    colours: ["phulkariInk", "phulkariRose"], price: rupees(2400), sellerId: "soomro", options: single(15),
    summary: "An embroidered tote with long handles and one inside pocket. It fits a 14-inch laptop.",
    facts: [["Cloth", "Canvas with cotton thread"], ["Size", "38 by 40 cm"], ["Care", "Spot clean"]],
    terms: "thaila purse black",
  },
];

export const getProduct = (slug: string) => products.find((p) => p.slug === slug);

export function getSeller(id: string): Seller {
  const seller = sellers.find((s) => s.id === id);
  if (!seller) throw new Error(`Unknown seller: ${id}`);
  return seller;
}

/** Every word typed must appear somewhere in the product. */
export function searchProducts(query: string, limit = 6) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return products
    .filter((p) => {
      const text = `${p.name} ${p.department} ${p.condition} ${p.terms} ${getSeller(p.sellerId).name}`.toLowerCase();
      return words.every((w) => text.includes(w));
    })
    .slice(0, limit);
}

/** Simple stand-in until embeddings arrive in phase 6. */
export function similarTo(product: Product, limit = 6) {
  const score = (p: Product) =>
    (p.department === product.department ? 3 : 0) +
    (p.colours.some((c) => product.colours.includes(c)) ? 2 : 0) +
    (p.sellerId === product.sellerId ? 1 : 0);
  return products
    .filter((p) => p.slug !== product.slug)
    .sort((a, b) => score(b) - score(a))
    .slice(0, limit);
}
