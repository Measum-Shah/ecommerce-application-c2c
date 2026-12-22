import type { ItemShape } from "~/components/item-art";
import type { FinishId } from "./finishes";
import { rupees } from "./money";

/*
 * Sample catalog for the design phase. Screens only use the functions at the
 * bottom of this file, so the API can replace the data without touching them.
 */

export type Seller = { id: string; name: string; city: string; craft: string; since: number; cloth: FinishId; delivery: number };

export type Category = "Kurtas" | "Dresses" | "Shawls" | "Waistcoats" | "Trousers" | "Footwear" | "Bags";

export type Product = {
  slug: string;
  name: string;
  category: Category;
  shape: ItemShape;
  colours: FinishId[];
  price: number;
  was?: number;
  sellerId: string;
  sizes: { label: string; stock: number }[];
  summary: string;
  facts: [string, string][];
  /** Extra words buyers search with, including Roman Urdu. */
  terms: string;
};

export const sellers: Seller[] = [
  { id: "soomro", name: "Soomro Block House", city: "Hala", craft: "Prints ajrak with carved wooden blocks and natural dyes.", since: 1987, cloth: "ajrakIndigo", delivery: rupees(250) },
  { id: "khesghar", name: "Khes Ghar", city: "Multan", craft: "Weaves khes and susi cotton on pit looms.", since: 2004, cloth: "khesLeaf", delivery: rupees(200) },
  { id: "gulnaz", name: "Gulnaz & Daughters", city: "Lahore", craft: "Embroiders phulkari by hand, counted thread by thread.", since: 2015, cloth: "phulkariRose", delivery: rupees(200) },
  { id: "kasur", name: "Kasur Khussa Works", city: "Kasur", craft: "Stitches leather khussa on wooden lasts.", since: 1996, cloth: "plainTan", delivery: rupees(300) },
];

const sizes = (...stock: number[]) => ["XS", "S", "M", "L", "XL"].map((label, i) => ({ label, stock: stock[i] ?? 0 }));
const oneSize = (stock: number) => [{ label: "One size", stock }];

export const products: Product[] = [
  {
    slug: "indigo-ajrak-kurta", name: "Indigo ajrak kurta", category: "Kurtas", shape: "kurta",
    colours: ["ajrakIndigo", "ajrakMadder"], price: rupees(4850), was: rupees(5600), sellerId: "soomro", sizes: sizes(4, 9, 3, 12, 0),
    summary: "A straight kurta in hand-printed ajrak. Each length of cloth is printed and dyed several times, so no two match exactly.",
    facts: [["Pattern", "100% cotton, medium weight"], ["Cut", "Straight, side slits, below the knee"], ["Wash", "Cold, on its own for the first three washes"]],
    terms: "kameez shirt qameez neela blue sindhi",
  },
  {
    slug: "madder-ajrak-shawl", name: "Madder ajrak shawl", category: "Shawls", shape: "shawl",
    colours: ["ajrakMadder", "ajrakIndigo"], price: rupees(6200), sellerId: "soomro", sizes: oneSize(7),
    summary: "A full-size ajrak shawl printed on both sides, finished with a knotted fringe.",
    facts: [["Pattern", "Cotton and wool blend"], ["Size", "2.5 by 1.4 metres"], ["Wash", "Hand wash cold, dry in shade"]],
    terms: "chadar dupatta red lal sindhi winter",
  },
  {
    slug: "rose-phulkari-angrakha", name: "Rose phulkari angrakha", category: "Dresses", shape: "angrakha",
    colours: ["phulkariRose", "phulkariInk"], price: rupees(11500), sellerId: "gulnaz", sizes: sizes(2, 5, 6, 1, 3),
    summary: "A wrapped angrakha with a full skirt, tied at the waist. The embroidery covers the whole cloth.",
    facts: [["Pattern", "Cotton with silk thread"], ["Cut", "Wrap front, flared, calf length"], ["Wash", "Dry clean"]],
    terms: "frock dress shaadi wedding gulabi pink",
  },
  {
    slug: "green-khes-waistcoat", name: "Green khes waistcoat", category: "Waistcoats", shape: "waistcoat",
    colours: ["khesLeaf", "khesInk"], price: rupees(5400), sellerId: "khesghar", sizes: sizes(0, 4, 8, 6, 2),
    summary: "A lined waistcoat cut from double-woven khes. Warm enough for Lahore in January.",
    facts: [["Pattern", "Handwoven cotton, cotton lining"], ["Cut", "Regular, four buttons"], ["Wash", "Dry clean"]],
    terms: "waskat vest hara winter",
  },
  {
    slug: "marigold-susi-shalwar", name: "Marigold susi shalwar", category: "Trousers", shape: "shalwar",
    colours: ["susiMarigold", "susiSky"], price: rupees(2650), sellerId: "khesghar", sizes: sizes(6, 11, 14, 9, 5),
    summary: "A roomy shalwar in striped susi, the cloth Multan has woven for trousers for generations.",
    facts: [["Pattern", "100% cotton, light"], ["Cut", "Full leg, narrow cuff"], ["Wash", "Machine wash cold"]],
    terms: "trouser pajama peela yellow summer",
  },
  {
    slug: "tan-leather-khussa", name: "Tan leather khussa", category: "Footwear", shape: "khussa",
    colours: ["plainTan", "plainMaroon"], price: rupees(3900), was: rupees(4500), sellerId: "kasur",
    sizes: [{ label: "39", stock: 3 }, { label: "40", stock: 6 }, { label: "41", stock: 2 }, { label: "42", stock: 8 }, { label: "43", stock: 0 }],
    summary: "Hand-stitched khussa with a soft leather lining. They feel tight at first and shape to your feet in a few days.",
    facts: [["Upper", "Buffalo leather"], ["Sole", "Stitched leather"], ["Care", "Keep dry, wipe with a soft cloth"]],
    terms: "joota jutti shoes brown",
  },
  {
    slug: "white-buti-kurta", name: "White buti kurta", category: "Kurtas", shape: "kurta",
    colours: ["butiWhite", "butiTeal"], price: rupees(3200), sellerId: "gulnaz", sizes: sizes(5, 7, 10, 10, 4),
    summary: "A light summer kurta scattered with small printed buti and a contrast placket.",
    facts: [["Pattern", "Cotton lawn"], ["Cut", "Straight, side slits"], ["Wash", "Machine wash cold"]],
    terms: "kameez shirt qameez safed eid summer",
  },
  {
    slug: "ink-phulkari-tote", name: "Ink phulkari tote", category: "Bags", shape: "tote",
    colours: ["phulkariInk", "phulkariRose"], price: rupees(2400), sellerId: "gulnaz", sizes: oneSize(15),
    summary: "An embroidered tote with long handles and one inside pocket. It fits a 14-inch laptop.",
    facts: [["Pattern", "Canvas with cotton thread"], ["Size", "38 by 40 cm"], ["Care", "Spot clean"]],
    terms: "bag thaila purse black",
  },
  {
    slug: "sky-susi-kurta", name: "Sky susi kurta", category: "Kurtas", shape: "kurta",
    colours: ["susiSky", "susiMarigold"], price: rupees(2950), sellerId: "khesghar", sizes: sizes(3, 6, 8, 2, 7),
    summary: "Striped susi cut lengthwise, so the lines run from shoulder to hem.",
    facts: [["Pattern", "100% cotton, light"], ["Cut", "Straight, side slits"], ["Wash", "Machine wash cold"]],
    terms: "kameez shirt qameez blue neela summer",
  },
  {
    slug: "maroon-khussa", name: "Maroon wedding khussa", category: "Footwear", shape: "khussa",
    colours: ["plainMaroon", "plainInk"], price: rupees(4600), sellerId: "kasur",
    sizes: [{ label: "39", stock: 2 }, { label: "40", stock: 4 }, { label: "41", stock: 5 }, { label: "42", stock: 3 }, { label: "43", stock: 1 }],
    summary: "Deep maroon leather with marigold stitching, made for long evenings on your feet.",
    facts: [["Upper", "Goat leather"], ["Sole", "Stitched leather, cushioned"], ["Care", "Keep dry, store with paper inside"]],
    terms: "joota jutti shoes shaadi red",
  },
  {
    slug: "ink-khes-shawl", name: "Ink khes shawl", category: "Shawls", shape: "shawl",
    colours: ["khesInk", "khesLeaf"], price: rupees(4300), sellerId: "khesghar", sizes: oneSize(9),
    summary: "A heavy checked khes that works as a shawl outside and a throw at home.",
    facts: [["Pattern", "Double-woven cotton"], ["Size", "2.2 by 1.5 metres"], ["Wash", "Hand wash cold"]],
    terms: "chadar blanket winter neela",
  },
  {
    slug: "teal-buti-angrakha", name: "Teal buti angrakha", category: "Dresses", shape: "angrakha",
    colours: ["butiTeal", "butiWhite"], price: rupees(6900), sellerId: "gulnaz", sizes: sizes(3, 4, 0, 5, 2),
    summary: "An everyday angrakha in soft lawn, with a full skirt and marigold edging.",
    facts: [["Pattern", "Cotton lawn"], ["Cut", "Wrap front, flared, calf length"], ["Wash", "Machine wash cold"]],
    terms: "frock dress green eid",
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
      const text = `${p.name} ${p.category} ${p.terms} ${getSeller(p.sellerId).name}`.toLowerCase();
      return words.every((w) => text.includes(w));
    })
    .slice(0, limit);
}

/** Simple stand-in until embeddings arrive in phase 6. */
export function similarTo(product: Product, limit = 6) {
  const score = (p: Product) =>
    (p.category === product.category ? 3 : 0) +
    (p.colours.some((c) => product.colours.includes(c)) ? 2 : 0) +
    (p.sellerId === product.sellerId ? 1 : 0);
  return products
    .filter((p) => p.slug !== product.slug)
    .sort((a, b) => score(b) - score(a))
    .slice(0, limit);
}
