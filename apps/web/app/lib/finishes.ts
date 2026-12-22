export type Print = "ajrak" | "khes" | "susi" | "phulkari" | "buti" | "plain" | "solid" | "star" | "scallop" | "cube";

export type Finish = {
  name: string;
  print: Print;
  /** ground colour, main motif, small accent */
  ground: string;
  motif: string;
  accent: string;
};

export const finishes = {
  ajrakIndigo: { name: "Indigo ajrak", print: "ajrak", ground: "#1d1d55", motif: "#f3f1ea", accent: "#c81e3a" },
  ajrakMadder: { name: "Madder ajrak", print: "ajrak", ground: "#a5172f", motif: "#f8ece2", accent: "#17173a" },
  khesLeaf: { name: "Green khes", print: "khes", ground: "#0b6a4b", motif: "#d7ebdc", accent: "#ffb21a" },
  khesInk: { name: "Ink khes", print: "khes", ground: "#2b2d63", motif: "#aeb8e6", accent: "#ff6f61" },
  susiMarigold: { name: "Marigold susi", print: "susi", ground: "#f5a40c", motif: "#a5172f", accent: "#fff3d1" },
  susiSky: { name: "Sky susi", print: "susi", ground: "#8fb4ea", motif: "#1d1d55", accent: "#ffffff" },
  phulkariRose: { name: "Rose phulkari", print: "phulkari", ground: "#d8427a", motif: "#ffb21a", accent: "#fff0f5" },
  phulkariInk: { name: "Ink phulkari", print: "phulkari", ground: "#17173a", motif: "#ffb21a", accent: "#e8527f" },
  butiWhite: { name: "White buti", print: "buti", ground: "#f7f8fc", motif: "#8d96c4", accent: "#c81e3a" },
  butiTeal: { name: "Teal buti", print: "buti", ground: "#0d5c69", motif: "#a9dfe0", accent: "#ffb21a" },
  plainMaroon: { name: "Maroon", print: "plain", ground: "#7c1730", motif: "#641024", accent: "#ffb21a" },
  plainTan: { name: "Tan leather", print: "plain", ground: "#b9733a", motif: "#8f5426", accent: "#ffdf9c" },
  plainInk: { name: "Ink", print: "plain", ground: "#23244f", motif: "#17173a", accent: "#c9d0ee" },
  black: { name: "Black", print: "solid", ground: "#24252f", motif: "#0f1018", accent: "#ffb21a" },
  silver: { name: "Silver", print: "solid", ground: "#c9cedd", motif: "#8e95ab", accent: "#c81e3a" },
  blue: { name: "Blue", print: "solid", ground: "#2f55c8", motif: "#1d3789", accent: "#cfe0ff" },
  walnut: { name: "Walnut", print: "solid", ground: "#7b4a2b", motif: "#583219", accent: "#c81e3a" },
  willow: { name: "Willow", print: "solid", ground: "#e2c48f", motif: "#b89157", accent: "#c81e3a" },
  clay: { name: "Terracotta", print: "solid", ground: "#b9532f", motif: "#8c3a1d", accent: "#fff0dd" },
  rose: { name: "Rose", print: "solid", ground: "#e79ab0", motif: "#b95876", accent: "#ffffff" },
  /* Glazed wall tiles. Shops and the platform use these, products don't. */
  tileSky: { name: "Turquoise star tile", print: "star", ground: "#0f8fa3", motif: "#f4fbff", accent: "#ffb21a" },
  tileRuby: { name: "Ruby star tile", print: "star", ground: "#b81a45", motif: "#ffe9d2", accent: "#17173a" },
  tileLeaf: { name: "Green scallop tile", print: "scallop", ground: "#0b7a54", motif: "#d9f2dc", accent: "#ffb21a" },
  tilePlum: { name: "Plum scallop tile", print: "scallop", ground: "#5b2a86", motif: "#f3d9ff", accent: "#ff8a5c" },
  tileSun: { name: "Marigold cube tile", print: "cube", ground: "#ffb21a", motif: "#e8590c", accent: "#fff3cf" },
  tileInk: { name: "Ink cube tile", print: "cube", ground: "#2f55c8", motif: "#17173a", accent: "#bcd2ff" },
} satisfies Record<string, Finish>;

export type FinishId = keyof typeof finishes;
