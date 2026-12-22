import shots from "./shots.json";

export const departments = ["Electronics", "Home", "Play", "Wear", "Tools", "Books", "Other"] as const;
export type Department = (typeof departments)[number];

/** Each department's own colour. The strong colours on the site all come from here. */
export const backdrops: Record<Department, string> = {
  Electronics: "#ff6a2b", Home: "#a8cdf8", Play: "#ffd21f", Wear: "#f7b3d2", Tools: "#a994ff", Books: "#8fdcb9", Other: "#d8d4c8",
};

export type Photo = { src: string; small: string; width: number; height: number; cut: boolean; file: string | null };
export type Seller = { id: string; name: string; city: string; delivery: number };
export type Option = { id: string; label: string; stock: number };
/** A product as the API shows it to buyers. */
export type Product = {
  id: string; slug: string; name: string; department: Department; condition: "New" | "Used"; wear: string | null; summary: string; facts: [string, string][];
  photos: Photo[]; model: string | null; price: number; was: number | null; optionName: string | null; options: Option[]; seller: Seller; rating: number | null; ratings: number;
};
export type ShopCard = { id: string; name: string; city: string; about: string; logo: string | null };

/** Our own studio pictures, used where a page needs an object of its own. */
export function studio(name: keyof typeof shots): Photo {
  const [width, height] = shots[name] as [number, number];
  return { src: `/things/${name}.webp`, small: `/things/${name}-s.webp`, width, height, cut: true, file: null };
}
export type StudioShot = keyof typeof shots;
