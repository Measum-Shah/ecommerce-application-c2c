// Turns downloaded CC0 scans into small web-ready models.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, weld, simplify, textureCompress, meshopt } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import fs from "node:fs";
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
/** source name -> file name, plus parts to leave out */
const items = {
  Camera_01: ["camera", /strap/], boombox: ["boombox"], Television_01: ["television"], desk_lamp_arm_01: ["desk-lamp"],
  mid_century_lounge_chair: ["lounge-chair"], alarm_clock_01: ["alarm-clock"], brass_vase_02: ["brass-vase"],
  vintage_electric_kettle: ["kettle"], football: ["football", /deflated/], Ukulele_01: ["ukulele"],
  book_encyclopedia_set_01: ["encyclopedias"], vintage_suitcase: ["suitcase", /_02_/], vintage_pocket_watch: ["pocket-watch"],
  rubber_boots: ["boots", /dirt/], Drill_01: ["drill"], chess_set: ["chess-set"], round_spectacles: ["spectacles"], tea_set_01: ["tea-set"],
};
fs.mkdirSync("glb", { recursive: true });
for (const [src, [name, drop]] of Object.entries(items)) {
  const doc = await io.read(`src/${src}/${src}.gltf`);
  const root = doc.getRoot();
  if (drop) root.listNodes().filter((n) => drop.test(n.getName())).forEach((n) => n.dispose());
  for (const m of root.listMaterials())
    if (/glass|lens$/i.test(m.getName())) {
      m.setExtension("KHR_materials_transmission", null).setBaseColorTexture(null).setMetallicRoughnessTexture(null).setAlphaMode("BLEND").setBaseColorFactor([1, 1, 1, name === "camera" ? 0.35 : 0.12]).setRoughnessFactor(0.05).setMetallicFactor(0);
    }
  await doc.transform(dedup(), prune(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.6, error: 0.0008 }),
    textureCompress({ encoder: sharp, targetFormat: "webp", resize: [1024, 1024], quality: 82 }), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
  await io.write(`glb/${name}.glb`, doc);
  console.log(name, Math.round(fs.statSync(`glb/${name}.glb`).size / 1024) + " KB");
}
