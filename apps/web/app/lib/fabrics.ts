export type Weave = "ajrak" | "khes" | "susi" | "phulkari" | "buti" | "plain";

export type Fabric = {
  name: string;
  weave: Weave;
  /** ground colour, main motif, small accent */
  ground: string;
  motif: string;
  accent: string;
};

export const fabrics = {
  ajrakIndigo: { name: "Indigo ajrak", weave: "ajrak", ground: "#1d1d55", motif: "#f3f1ea", accent: "#c81e3a" },
  ajrakMadder: { name: "Madder ajrak", weave: "ajrak", ground: "#a5172f", motif: "#f8ece2", accent: "#17173a" },
  khesLeaf: { name: "Green khes", weave: "khes", ground: "#0b6a4b", motif: "#d7ebdc", accent: "#ffb21a" },
  khesInk: { name: "Ink khes", weave: "khes", ground: "#2b2d63", motif: "#aeb8e6", accent: "#ff6f61" },
  susiMarigold: { name: "Marigold susi", weave: "susi", ground: "#f5a40c", motif: "#a5172f", accent: "#fff3d1" },
  susiSky: { name: "Sky susi", weave: "susi", ground: "#8fb4ea", motif: "#1d1d55", accent: "#ffffff" },
  phulkariRose: { name: "Rose phulkari", weave: "phulkari", ground: "#d8427a", motif: "#ffb21a", accent: "#fff0f5" },
  phulkariInk: { name: "Ink phulkari", weave: "phulkari", ground: "#17173a", motif: "#ffb21a", accent: "#e8527f" },
  butiWhite: { name: "White buti", weave: "buti", ground: "#f7f8fc", motif: "#8d96c4", accent: "#c81e3a" },
  butiTeal: { name: "Teal buti", weave: "buti", ground: "#0d5c69", motif: "#a9dfe0", accent: "#ffb21a" },
  plainMaroon: { name: "Maroon", weave: "plain", ground: "#7c1730", motif: "#641024", accent: "#ffb21a" },
  plainTan: { name: "Tan leather", weave: "plain", ground: "#b9733a", motif: "#8f5426", accent: "#ffdf9c" },
  plainInk: { name: "Ink", weave: "plain", ground: "#23244f", motif: "#17173a", accent: "#c9d0ee" },
} satisfies Record<string, Fabric>;

export type FabricId = keyof typeof fabrics;
