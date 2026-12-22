import { rupees } from "./money";
import shots from "./shots.json";

/*
 * Sample catalog for the design phase. Screens only use the functions at the
 * bottom of this file, so the API can replace the data without touching them.
 */

export type Seller = { id: string; name: string; city: string; about: string; delivery: number };

export const departments = ["Electronics", "Home", "Play", "Wear", "Tools", "Books"] as const;
export type Department = (typeof departments)[number];

/** Studio backdrop for each department. All are light enough for black text. */
export const backdrops: Record<Department, string> = {
  Electronics: "#ff6a2b",
  Home: "#a8cdf8",
  Play: "#ffd21f",
  Wear: "#f7b3d2",
  Tools: "#a994ff",
  Books: "#8fdcb9",
};

export type Shot = keyof typeof shots;
export type Option = { label: string; stock: number };

export type Product = {
  /** Also the file name of its picture and 3D model. */
  slug: Shot;
  name: string;
  department: Department;
  condition: "New" | "Used";
  /** Used goods describe their wear. */
  wear?: string;
  price: number;
  was?: number;
  sellerId: string;
  /** What buyers choose between, such as Size. Left out when there is one version. */
  optionName?: string;
  options: Option[];
  summary: string;
  facts: [string, string][];
  /** Extra words buyers search with, including Roman Urdu. */
  terms: string;
};

export const sellers: Seller[] = [
  { id: "secondsound", name: "Second Sound", city: "Lahore", about: "old electronics, opened, cleaned and tested", delivery: rupees(350) },
  { id: "goodbones", name: "Good Bones", city: "Karachi", about: "furniture and lighting worth repairing", delivery: rupees(900) },
  { id: "northlane", name: "North Lane", city: "Islamabad", about: "clothes and accessories for bad weather", delivery: rupees(250) },
  { id: "fairplay", name: "Fair Play", city: "Sialkot", about: "instruments, games and sports gear", delivery: rupees(300) },
  { id: "torque", name: "Torque", city: "Faisalabad", about: "tools for people who use them", delivery: rupees(250) },
];

const single = (stock: number): Option[] => [{ label: "Standard", stock }];

export const products: Product[] = [
  {
    slug: "camera", name: "Rangefinder camera", department: "Electronics", condition: "Used", wear: "Brass shows through the black paint on the edges. The shutter is accurate at every speed.",
    price: rupees(148000), sellerId: "secondsound", options: single(1),
    summary: "A fully mechanical 35 mm film camera with a fast 50 mm lens. No battery, no menus.",
    facts: [["Film", "35 mm"], ["Lens", "50 mm, cleaned"], ["Checked", "Shutter, focus and light seals"]],
    terms: "photo film photography second hand purana",
  },
  {
    slug: "lounge-chair", name: "Leather lounge chair", department: "Home", condition: "Used", wear: "Soft creases in the seat. One small scratch under the left arm.",
    price: rupees(86000), was: rupees(98000), sellerId: "goodbones", options: single(1),
    summary: "A 1960s swivel chair in bent plywood and brown leather. The leather has been cleaned and fed.",
    facts: [["Size", "78 cm wide, 104 cm tall"], ["Seat", "42 cm high"], ["Base", "Steel, turns freely"]],
    terms: "kursi furniture seat armchair second hand purana",
  },
  {
    slug: "drill", name: "Cordless drill", department: "Tools", condition: "New",
    price: rupees(16500), was: rupees(18900), sellerId: "torque", options: single(14),
    summary: "An 18 V drill driver that fits behind a cupboard door. Comes with one battery and a charger.",
    facts: [["Power", "18 V, 1.3 Ah"], ["Chuck", "10 mm, keyless"], ["Weight", "1.4 kg with battery"]],
    terms: "machine power tool screwdriver",
  },
  {
    slug: "boots", name: "Rubber boots", department: "Wear", condition: "New",
    price: rupees(7400), sellerId: "northlane", optionName: "Size",
    options: [{ label: "38", stock: 4 }, { label: "40", stock: 9 }, { label: "42", stock: 3 }, { label: "44", stock: 6 }, { label: "46", stock: 0 }],
    summary: "Tall natural rubber boots with a cotton lining, for monsoon streets and muddy gardens.",
    facts: [["Height", "38 cm"], ["Lining", "Cotton"], ["Fit", "Roomy, go down if you are between sizes"]],
    terms: "joota shoes rain wellington footwear",
  },
  {
    slug: "ukulele", name: "Soprano ukulele", department: "Play", condition: "New",
    price: rupees(12800), sellerId: "fairplay", options: single(7),
    summary: "Four strings, a warm mahogany body, and quick to learn. It arrives strung and tuned.",
    facts: [["Body", "Mahogany"], ["Length", "53 cm"], ["In the box", "Spare strings and a soft case"]],
    terms: "guitar music instrument",
  },
  {
    slug: "boombox", name: "Twin-speaker boombox", department: "Electronics", condition: "Used", wear: "Sticker marks on one side. The tape door is a little stiff.",
    price: rupees(24500), sellerId: "secondsound", options: single(2),
    summary: "Radio, cassette and far too much bass. New belts fitted, so tapes run at the right speed.",
    facts: [["Plays", "FM, AM and cassette"], ["Power", "Mains or six D batteries"], ["Checked", "Belts, heads and both speakers"]],
    terms: "radio stereo speaker music tape second hand purana",
  },
  {
    slug: "desk-lamp", name: "Sprung desk lamp", department: "Home", condition: "New",
    price: rupees(11200), sellerId: "goodbones", options: single(18),
    summary: "A clamp-on work lamp that stays exactly where you leave it.",
    facts: [["Reach", "85 cm"], ["Bulb", "E27, up to 12 W LED"], ["Clamp", "Desks up to 5 cm thick"]],
    terms: "light batti study orange",
  },
  {
    slug: "pocket-watch", name: "Engraved pocket watch", department: "Wear", condition: "Used", wear: "Fine scratches on the back. Keeps time to within a minute a day.",
    price: rupees(31000), sellerId: "northlane", options: single(1),
    summary: "A wind-up pocket watch with a half-hunter case, so you can read it without opening the lid.",
    facts: [["Movement", "Hand wound"], ["Case", "48 mm, brass"], ["Serviced", "This year"]],
    terms: "ghari clock time gold second hand purana",
  },
  {
    slug: "chess-set", name: "Marble chess set", department: "Play", condition: "New",
    price: rupees(18900), sellerId: "fairplay", options: single(5),
    summary: "Black and white marble, cut and polished by hand. Heavy enough that nobody knocks it over.",
    facts: [["Board", "40 by 40 cm"], ["King", "9 cm"], ["Weight", "7.2 kg"]],
    terms: "board game shatranj",
  },
  {
    slug: "kettle", name: "Stove-top kettle", department: "Home", condition: "Used", wear: "Marks around the base from years of use. No leaks.",
    price: rupees(9800), sellerId: "goodbones", options: single(1),
    summary: "A steel kettle with a turned wooden handle and a dial on its belly. As good on a shelf as on a stove.",
    facts: [["Holds", "2 litres"], ["Handle", "Turned wood"], ["Best for", "Display or gas stoves"]],
    terms: "tea chai kitchen ketli second hand purana",
  },
  {
    slug: "football", name: "Street football", department: "Play", condition: "Used", wear: "Very scuffed. Holds air perfectly.",
    price: rupees(900), sellerId: "fairplay", options: single(3),
    summary: "It has already seen a few hundred matches and is ready for more.",
    facts: [["Size", "5"], ["Panels", "Hand-stitched"], ["Surface", "Street or grass"]],
    terms: "soccer ball sport second hand purana",
  },
  {
    slug: "encyclopedias", name: "Encyclopedia, full set", department: "Books", condition: "Used", wear: "Sun-faded spines. Every volume is here, from A to Z.",
    price: rupees(22000), sellerId: "secondsound", options: single(1),
    summary: "Twenty-odd volumes of everything people knew before you could look it up in your pocket.",
    facts: [["Set", "Complete, A to Z"], ["Binding", "Hardback"], ["Shelf space", "95 cm"]],
    terms: "book kitab kitaben reading library second hand purana",
  },
  {
    slug: "suitcase", name: "Hard-sided suitcase", department: "Wear", condition: "Used", wear: "Rubbed corners. Both clasps close firmly.",
    price: rupees(13500), sellerId: "northlane", options: single(2),
    summary: "A green travelling case with a stitched handle. Good for weekends, better as a bedside table.",
    facts: [["Size", "60 by 44 by 18 cm"], ["Lining", "Cotton, cleaned"], ["Closes with", "Two metal clasps"]],
    terms: "bag luggage travel green second hand purana",
  },
  {
    slug: "alarm-clock", name: "Twin-bell alarm clock", department: "Home", condition: "New",
    price: rupees(3900), sellerId: "goodbones", options: single(26),
    summary: "Two bells and a hammer. You will get up.",
    facts: [["Power", "One AA battery"], ["Dial", "10 cm"], ["Volume", "Loud, with no snooze"]],
    terms: "ghari time bedroom mint",
  },
  {
    slug: "television", name: "Portable television", department: "Electronics", condition: "Used", wear: "Light marks on the case. The picture is steady.",
    price: rupees(17500), sellerId: "secondsound", options: single(1),
    summary: "A small tube television for old consoles, film sets, or one very stylish shelf.",
    facts: [["Screen", "14 inch tube"], ["Input", "Aerial, with adapter for AV"], ["Weight", "9 kg"]],
    terms: "tv screen retro second hand purana",
  },
  {
    slug: "spectacles", name: "Round wire frames", department: "Wear", condition: "New",
    price: rupees(5600), sellerId: "northlane", options: single(11),
    summary: "Light steel frames with clear lenses. Any optician can fit your prescription.",
    facts: [["Width", "136 mm"], ["Lens", "46 mm, clear"], ["Weight", "18 g"]],
    terms: "glasses chashma eyewear",
  },
  {
    slug: "brass-vase", name: "Long-necked brass jug", department: "Home", condition: "Used", wear: "Even patina. A small dent near the foot.",
    price: rupees(8200), sellerId: "goodbones", options: single(1),
    summary: "Hand-beaten brass with a neck like a heron. One dried stem is all it needs.",
    facts: [["Height", "41 cm"], ["Metal", "Solid brass"], ["Holds water", "Yes"]],
    terms: "vase peetal decor pot second hand purana",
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
export function similarTo(product: Product, limit = 4) {
  const score = (p: Product) =>
    (p.department === product.department ? 3 : 0) + (p.sellerId === product.sellerId ? 2 : 0) + (p.condition === product.condition ? 1 : 0);
  return products
    .filter((p) => p.slug !== product.slug)
    .sort((a, b) => score(b) - score(a))
    .slice(0, limit);
}
