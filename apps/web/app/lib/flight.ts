import { backdrops, departments, type Department, type Product } from "./catalog";

/*
 * The home page is a corridor of floating things. Everything has a place in
 * depth (z), and scrolling moves the camera forwards. `x` and `y` run from -1
 * to 1 across the screen when something is exactly one unit away.
 */

export type Floating = { product: Product; x: number; y: number; z: number; size: number };
export type Sign = { department: Department; x: number; y: number; z: number };

const STEP = 0.5;
const GAP = 0.75;

/** Hand-placed openers, so the first screen is composed rather than calculated. */
const openers: [number, number, number, number][] = [
  [0.52, -0.38, 1, 0.63],
  [-0.78, -0.5, 1.4, 0.72],
  [-0.12, -0.95, 1.9, 0.6],
];

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ramp = (v: number, from: number, to: number) => clamp((v - from) / (to - from));

/** Where something appears for a camera position. */
export function project(at: { x: number; y: number; z: number }, camera: number) {
  const distance = at.z - camera;
  const scale = 1 / Math.max(distance, 0.12);
  return {
    distance, scale,
    left: 50 + at.x * scale * 50,
    top: 50 + at.y * scale * 50,
    opacity: ramp(distance, 5.2, 3) * ramp(distance, 0.2, 0.5),
    label: ramp(distance, 1.75, 1.3) * ramp(distance, 0.42, 0.62),
    order: Math.round(1000 - distance * 100),
  };
}

export function signLook(sign: Sign, camera: number) {
  const { distance, ...rest } = project(sign, camera);
  return { ...rest, distance, opacity: ramp(distance, 2, 1.5) * ramp(distance, 0.42, 0.75), stretch: 50 + 100 * ramp(distance, 1.9, 0.85) };
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export type Flight = ReturnType<typeof makeFlight>;

/** Lays products out in depth, a few from each department that has any. */
export function makeFlight(products: Product[]) {
  const things: Floating[] = [];
  const signs: Sign[] = [];
  const zones: { department: Department; start: number }[] = [];

  let z = 1;
  for (const department of departments) {
    // Cut-out pictures float best, so they go first.
    const goods = products.filter((p) => p.department === department && p.photos.length).sort((a, b) => Number(b.photos[0]!.cut) - Number(a.photos[0]!.cut)).slice(0, 4);
    if (!goods.length) continue;
    zones.push({ department, start: z });
    signs.push({ department, x: 0, y: 0.06, z: z + (things.length ? 0.35 : 1.15) });
    for (const [i, product] of goods.entries()) {
      const n = things.length;
      const opener = openers[n];
      if (opener) things.push({ product, x: opener[0], y: opener[1], z: opener[2], size: opener[3] });
      else {
        const angle = n * 2.4;
        things.push({ product, x: Math.cos(angle) * 0.6, y: Math.sin(angle) * 0.46, z: z + i * STEP + 0.2, size: 0.62 + (n % 3) * 0.1 });
      }
    }
    z += Math.max(goods.length, 2) * STEP + GAP;
  }
  if (!zones.length) zones.push({ department: "Electronics", start: 1 });

  const zoneAt = (camera: number) => {
    const ahead = camera + 0.75;
    let index = 0;
    zones.forEach((zone, i) => {
      if (ahead >= zone.start) index = i;
    });
    return index;
  };

  /** Backdrops blend into each other just before the next department starts. */
  const backdropAt = (camera: number) => {
    const i = zoneAt(camera);
    const next = zones[i + 1];
    const here = rgb(backdrops[zones[i]!.department]);
    if (!next) return `rgb(${here.join(" ")})`;
    const t = ramp(camera + 0.75, next.start - 0.45, next.start);
    const there = rgb(backdrops[next.department]);
    return `rgb(${here.map((c, k) => Math.round(c + (there[k]! - c) * t)).join(" ")})`;
  };

  /** `journey` is how far the camera travels in total. */
  return { things, signs, zones, journey: Math.max(z - 1.35, 0.5), zoneAt, backdropAt };
}
