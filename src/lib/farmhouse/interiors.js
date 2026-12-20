import * as THREE from "three";
import { FLOOR, WALL_H } from "./plan";
import {
  P, rug, legs, books, art, plant, tableLamp, floorLamp, pendant, bed, nightstand, wardrobe, sofa, armchair,
  chair, stool, coffeeTable, sideTable, cabinets, officeChair, monitor, drapes, lining, shelfUnit,
} from "./furniture";

const F = FLOOR;
const H = WALL_H;
const PI = Math.PI;

/** where the animated fire sits in the lobby hearth (see World.jsx) */
export const FIRE = { pos: [1.7, F + 0.33, -0.85], size: [0.62, 0.5] };

/** the cinema screen is its own animated mesh; this is where it hangs */
export const SCREEN = { pos: [8.838, F + 1.45, -2.15], size: [3.0, 1.69], ry: -PI / 2 };

export function buildInteriors(b) {
  b.in("inner", () => {
    lobby(b);
    kitchen(b);
    bedroom1(b);
    bedroom2(b);
    washroom(b);
    office(b);
    gaming(b);
  });
}

/* ------------------------------------------------------------------ LOBBY */
function lobby(b) {
  /* hearth: stone chimney breast with a real recess */
  b.at([1.7, F, -1.14], 0, () => {
    const st = { color: "#e2ddd3" };
    b.box("stone", [0.36, H, 0.5], [-0.62, H / 2, 0.25], st);
    b.box("stone", [0.36, H, 0.5], [0.62, H / 2, 0.25], st);
    b.box("stone", [0.88, H - 0.78, 0.5], [0, 0.78 + (H - 0.78) / 2, 0.25], st);
    b.box("matte", [0.88, 0.78, 0.04], [0, 0.39, 0.04], { color: "#151312" });
    b.box("matte", [0.88, 0.02, 0.46], [0, 0.03, 0.27], { color: "#1b1917" });
    b.box("stone", [2.0, 0.06, 0.42], [0, 0.03, 0.7], { color: "#8f8b85" });
    b.box("wood", [1.8, 0.12, 0.24], [0, 1.24, 0.56], { color: P.walnut });
    // logs + embers
    for (const [x, y, z, r] of [[-0.12, 0.1, 0.24, 0.3], [0.1, 0.1, 0.3, -0.25], [0, 0.2, 0.26, 0.05]])
      b.cyl("wood", 0.055, 0.5, [x, y, z], { color: "#4a3526", rot: [0, r, PI / 2], seg: 8 });
    b.box("glow", [0.46, 0.05, 0.14], [0, 0.065, 0.27], { color: "#ff7a1f" });
    b.at([0, 1.95, 0.5], 0, () => art(b, 0.95, 0.72, ["#d9cdb8", "#5c6f68", "#c98a5e"]));
    b.cyl("gloss", 0.05, 0.22, [-0.62, 1.41, 0.56], { rTop: 0.03, color: "#2f3e46", seg: 12 });
    b.cyl("gloss", 0.07, 0.13, [-0.46, 1.365, 0.56], { rTop: 0.05, color: "#e6dfd2", seg: 12 });
    b.box("matte", [0.22, 0.16, 0.02], [0.6, 1.38, 0.52], { color: "#1c1c1c", rot: [-0.15, 0, 0] });
  });

  /* seating group */
  b.at([1.7, F, 1.05], 0, () => rug(b, 3.3, 2.7, "#d4ccbe", { border: "#c4bbab" }));
  b.at([1.7, F, 2.3], PI, () => sofa(b, { w: 2.35, color: "#d7d0c2", shadowY: 0.03 }));
  b.at([1.7, F, 0.9], 0, () => coffeeTable(b, 1.15, 0.62, { shadowY: 0.03 }));
  b.at([-0.2, F, 0.75], PI / 2 + 0.3, () => armchair(b, { color: P.cognac, shadowY: 0.03 }));
  b.at([-0.35, F, 1.6], 0, () => {
    sideTable(b, { h: 0.48, shadowY: 0.03 });
    b.box("matte", [0.2, 0.03, 0.15], [0.02, 0.51, 0], { color: "#32434b", rot: [0, 0.4, 0] });
  });
  b.at([-1.0, F, 0.15], 0, () => floorLamp(b));

  /* ring chandelier */
  b.add("metal", new THREE.TorusGeometry(0.5, 0.014, 6, 30), { pos: [1.7, F + 2.12, 1.0], rot: [PI / 2, 0, 0], color: P.black });
  b.cyl("metal", 0.006, 0.66, [1.7, F + 2.46, 1.0], { color: P.black, seg: 5 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    b.sph("glow", 0.035, [1.7 + Math.cos(a) * 0.5, F + 2.07, 1.0 + Math.sin(a) * 0.5], { color: "#fff0d0", seg: 8, segH: 6 });
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2 + 0.5;
    b.cyl("metal", 0.003, 0.68, [1.7 + Math.cos(a) * 0.25, F + 2.45, 1.0 + Math.sin(a) * 0.25], {
      color: P.black, seg: 4, rot: [Math.sin(a) * 0.37, 0, -Math.cos(a) * 0.37],
    });
  }

  /* dining corner */
  b.at([-2.0, F, 3.0], 0, () => {
    b.shadow(1.9, 1.9, [0, 0.008, 0]);
    b.cyl("wood", 0.6, 0.04, [0, 0.74, 0], { color: P.oak, seg: 30, uv: "box" });
    b.cyl("wood", 0.07, 0.7, [0, 0.37, 0], { rTop: 0.05, color: P.oak, seg: 12 });
    b.cyl("wood", 0.3, 0.03, [0, 0.015, 0], { color: P.oak, seg: 20 });
    b.cyl("gloss", 0.1, 0.16, [0, 0.84, 0], { rTop: 0.05, color: "#dcd6ca", seg: 14 });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * PI * 2 + PI / 4;
      b.at([Math.sin(a) * 0.82, 0, Math.cos(a) * 0.82], a + PI, () => chair(b, { color: P.walnut, seat: "#cfc6b6", seatMat: "fabric" }));
    }
    pendant(b, 1.75, { r: 0.3, color: "#e9e4da", mat: "matte" });
  });

  /* sideboard between the bedroom doors */
  b.at([-3.44, F, 0.78], PI / 2, () => {
    b.shadow(1.5, 0.8, [0, 0.008, 0.22]);
    b.box("wood", [1.2, 0.56, 0.42], [0, 0.5, 0.21], { color: P.walnut });
    legs(b, 1.08, 0.3, 0.22, "metal", P.black, 0.012);
    for (const x of [-0.3, 0.3]) b.box("matte", [0.006, 0.5, 0.004], [x, 0.5, 0.422], { color: "#2a1e14" });
    b.at([-0.36, 0.78, 0.2], 0, () => tableLamp(b));
    b.cyl("gloss", 0.09, 0.26, [0.3, 0.91, 0.2], { rTop: 0.045, color: "#48574f", seg: 14 });
    b.box("matte", [0.3, 0.03, 0.22], [0.0, 0.795, 0.2], { color: "#d7c9b0" });
    b.at([0, 1.6, 0.008], 0, () => art(b, 0.8, 1.0, ["#e7dfd0", "#b9866a", "#33454d"], { frame: P.oak }));
  });
  b.at([-3.0, F, 3.95], 0, () => plant(b, { h: 1.7, spread: 0.5, n: 30 }));

  /* entry */
  b.at([0, F, 5.55], 0, () => rug(b, 1.5, 1.7, "#b9a58b"));
  b.at([-2.4, F, 5.5], PI / 2, () => {
    b.shadow(1.5, 0.7, [0, 0.008, 0.2]);
    b.box("wood", [1.3, 0.05, 0.4], [0, 0.42, 0.2], { color: P.oak });
    for (const x of [-0.58, 0.58]) b.box("wood", [0.04, 0.4, 0.36], [x, 0.2, 0.2], { color: P.oak, uvRot: true });
    b.rbox("fabric", [0.42, 0.38, 0.13], [-0.35, 0.62, 0.1], { color: P.sage, rot: [-0.3, 0, 0], r: 0.06 });
    b.rbox("fabric", [0.4, 0.36, 0.13], [0.1, 0.61, 0.1], { color: "#e2dbcd", rot: [-0.3, 0, 0.1], r: 0.06 });
    b.box("matte", [0.34, 0.22, 0.26], [0.3, 0.11, 0.2], { color: "#c3ad8c" });
  });
  b.at([2.4, F, 5.5], -PI / 2, () => {
    b.shadow(1.3, 0.6, [0, 0.008, 0.17]);
    b.box("wood", [1.1, 0.04, 0.32], [0, 0.66, 0.16], { color: P.walnut });
    legs(b, 1.0, 0.24, 0.64, "metal", P.black, 0.012);
    b.at([-0.3, 0.68, 0.16], 0, () => tableLamp(b, { color: "#3c4a45" }));
    b.cyl("gloss", 0.13, 0.05, [0.25, 0.705, 0.16], { rTop: 0.16, color: "#e9e2d4", seg: 16 });
  });
  b.at([2.02, F, 6.05], 0, () => plant(b, { h: 0.95, spread: 0.28, n: 16, leaf: 0.34, potR: 0.15, potH: 0.3, pot: "#2b2d2e" }));
}

/* ---------------------------------------------------------------- KITCHEN */
function kitchen(b) {
  const sage = "#5f6c5d";
  /* back run (against the gaming-room wall), facing +z */
  b.at([4.05, F, 0.26], 0, () => {
    b.shadow(1.1, 1.0, [0, 0.008, 0.35]);
    b.box("metal", [0.86, 2.05, 0.7], [0, 1.025, 0.35], { color: "#b9bcbf" });
    b.box("matte", [0.005, 2.0, 0.004], [0, 1.025, 0.702], { color: "#303335" });
    for (const s of [-1, 1]) b.box("metal", [0.02, 0.7, 0.03], [s * 0.05, 1.2, 0.72], { color: "#7d8083" });
  });
  b.at([6.74, F, 0.26], 0, () => {
    cabinets(b, 4.32, { color: sage, doors: 7 });
    // range
    b.box("metal", [0.76, 0.86, 0.62], [-0.6, 0.45, 0.31], { color: "#a9acaf" });
    b.box("gloss", [0.6, 0.4, 0.01], [-0.6, 0.42, 0.622], { color: "#131416" });
    b.box("metal", [0.62, 0.02, 0.03], [-0.6, 0.7, 0.645], { color: "#6c6f72" });
    b.box("gloss", [0.74, 0.012, 0.56], [-0.6, 0.927, 0.31], { color: "#101113" });
    for (const [x, z] of [[-0.78, 0.2], [-0.42, 0.2], [-0.78, 0.45], [-0.42, 0.45]])
      b.cyl("metal", 0.075, 0.008, [x, 0.938, z], { color: "#2b2c2e", seg: 14 });
    b.cyl("metal", 0.11, 0.1, [-0.42, 0.99, 0.2], { color: "#b08d57", seg: 16 });
    b.box("metal", [0.2, 0.015, 0.02], [-0.25, 1.02, 0.2], { color: "#b08d57" });
    // hood
    b.box("matte", [0.9, 0.12, 0.5], [-0.6, 1.62, 0.27], { color: "#f1efea" });
    b.box("matte", [0.34, H - 1.68, 0.3], [-0.6, 1.68 + (H - 1.68) / 2, 0.17], { color: "#f1efea" });
    // upper cabinets either side
    b.box("matte", [1.05, 0.72, 0.34], [-1.63, 1.86, 0.17], { color: "#f1efea" });
    b.box("matte", [0.006, 0.68, 0.004], [-1.63, 1.86, 0.342], { color: "#8d8a83" });
    // open oak shelves
    for (const y of [1.5, 1.86]) {
      b.box("wood", [1.9, 0.035, 0.26], [1.15, y, 0.13], { color: P.oak });
      for (let i = 0; i < 5; i++) b.cyl("gloss", 0.06 + b.rand() * 0.03, 0.05 + b.rand() * 0.1, [0.35 + i * 0.38, y + 0.07, 0.13], { color: i % 2 ? "#e9e4da" : "#cfd6cf", seg: 12 });
    }
    // worktop things
    b.box("wood", [0.4, 0.025, 0.28], [0.35, 0.935, 0.3], { color: P.walnut });
    b.cyl("gloss", 0.07, 0.2, [1.0, 1.02, 0.25], { rTop: 0.06, color: "#e6e0d5", seg: 12 });
    for (let i = 0; i < 4; i++) b.cyl("wood", 0.008, 0.3, [0.98 + i * 0.015, 1.2, 0.25], { color: P.walnut, seg: 5, rot: [0, 0, (i - 1.5) * 0.12] });
    b.at([1.75, 0.92, 0.3], 0, () => plant(b, { h: 0.34, spread: 0.16, n: 9, leaf: 0.2, potR: 0.07, potH: 0.12, pot: "#c98f6e" }));
  });
  lining(b, [4.5, 0.26], [8.9, 0.26], { floor: F, y0: 0.92, y1: 1.48, mat: "tile", color: "#f4f2ed", t: 0.012 });

  /* right run under the garden window, facing -x */
  b.at([8.9, F, 2.63], -PI / 2, () => {
    cabinets(b, 3.5, { color: sage, doors: 6 });
    // sink (window centre is at z = 2.3 => local x = -0.33)
    b.box("metal", [0.7, 0.012, 0.42], [-0.33, 0.925, 0.32], { color: "#8c9093" });
    b.box("metal", [0.62, 0.004, 0.34], [-0.33, 0.93, 0.32], { color: "#55585b" });
    b.cyl("metal", 0.016, 0.3, [-0.33, 1.07, 0.1], { color: P.brass, seg: 8 });
    b.cyl("metal", 0.013, 0.2, [-0.33, 1.21, 0.19], { color: P.brass, seg: 8, rot: [PI / 2, 0, 0] });
    b.cyl("gloss", 0.035, 0.16, [-0.75, 1.0, 0.14], { color: "#e9e4da", seg: 10 });
    // open shelves beyond the window
    for (const y of [1.45, 1.8]) {
      b.box("wood", [1.15, 0.035, 0.24], [1.1, y, 0.12], { color: P.oak });
      b.at([0.62, y + 0.018, 0.12], 0, () => books(b, 0.4, { h: 0.2 }));
      b.cyl("gloss", 0.07, 0.12, [1.4, y + 0.08, 0.12], { color: "#d8ddd6", seg: 12 });
    }
    b.cyl("wood", 0.16, 0.07, [1.1, 0.955, 0.3], { rTop: 0.2, color: P.oak, seg: 18 });
    for (const [x, z, c] of [[1.05, 0.28, "#d95f3b"], [1.15, 0.33, "#e9a23b"], [1.1, 0.24, "#c9d24b"]]) b.sph("matte", 0.04, [x, 1.0, z], { color: c, seg: 8, segH: 6 });
  });
  lining(b, [8.9, 0.88], [8.9, 4.4], { floor: F, y0: 0.92, y1: 1.05, mat: "tile", color: "#f4f2ed", t: 0.012 });

  /* island */
  b.at([6.3, F, 2.1], 0, () => {
    b.shadow(2.6, 1.6, [0, 0.008, 0.45]);
    b.box("wood", [2.0, 0.88, 0.86], [0, 0.44, 0.45], { color: P.oak, uvRot: true });
    b.box("matte", [1.94, 0.08, 0.8], [0, 0.04, 0.45], { color: "#191919" });
    b.box("gloss", [2.14, 0.05, 1.04], [0, 0.905, 0.47], { color: "#f3f1ec" });
    for (let i = 1; i < 4; i++) b.box("matte", [0.006, 0.76, 0.004], [-1 + i * 0.5, 0.48, 0.021], { color: "#a58c68" });
    b.cyl("gloss", 0.16, 0.07, [-0.45, 0.965, 0.45], { rTop: 0.2, color: "#e7e1d5", seg: 18 });
    for (const [x, z, c] of [[-0.5, 0.42, "#c94f36"], [-0.4, 0.5, "#c94f36"], [-0.44, 0.38, "#8fa83a"]]) b.sph("matte", 0.045, [x, 1.01, z], { color: c, seg: 8, segH: 6 });
    b.box("wood", [0.36, 0.02, 0.24], [0.45, 0.94, 0.5], { color: P.walnut, rot: [0, 0.2, 0] });
    for (const x of [-0.6, 0, 0.6]) b.at([x, 0, 1.22], PI, () => stool(b));
    for (const x of [-0.5, 0.5]) b.at([x, 0, 0.47], 0, () => pendant(b, 1.72, { r: 0.17, color: P.brass }));
  });

  /* window bench on the deck side */
  b.at([7.0, F, 4.4], PI, () => {
    b.shadow(2.0, 0.7, [0, 0.008, 0.2]);
    b.box("wood", [1.8, 0.05, 0.38], [0, 0.44, 0.2], { color: P.oak });
    for (const x of [-0.8, 0, 0.8]) b.box("wood", [0.04, 0.42, 0.34], [x, 0.21, 0.2], { color: P.oak, uvRot: true });
    b.rbox("fabric", [1.2, 0.07, 0.34], [-0.25, 0.5, 0.2], { color: "#cfc6b5", r: 0.03, seg: 1 });
    b.at([0.65, 0.465, 0.2], 0, () => plant(b, { h: 0.5, spread: 0.22, n: 12, leaf: 0.26, potR: 0.1, potH: 0.16, pot: "#e9e4da" }));
  });
}

/* -------------------------------------------------------------- BEDROOM 1 */
function bedroom1(b) {
  /* oak slat wall behind the bed */
  b.box("wood", [3.3, H, 0.02], [-6.6, F + H / 2, 0.13], { color: "#7a5740" });
  for (let i = 0; i < 41; i++) b.box("wood", [0.035, H, 0.022], [-8.2 + i * 0.08, F + H / 2, 0.109], { color: "#a3795a", uvRot: true });
  for (const x of [-7.95, -5.25]) {
    b.box("metal", [0.05, 0.05, 0.08], [x, F + 1.45, 0.07], { color: P.brass });
    b.cyl("glow", 0.045, 0.2, [x, F + 1.45, 0.02], { color: "#ffe7bd", seg: 10 });
  }

  b.at([-6.6, F, -1.55], 0, () => rug(b, 3.3, 2.7, "#d9d2c6"));
  b.at([-6.6, F, 0.075], PI, () => bed(b, { w: 1.9, l: 2.1, head: "#b7a892", accent: "#8f9c8a", shadowY: 0.03 }));
  b.at([-7.95, F, -0.2], PI, () => nightstand(b));
  b.at([-5.25, F, -0.2], PI, () => nightstand(b));

  /* bench at the foot */
  b.at([-6.6, F, -2.38], 0, () => {
    b.shadow(1.8, 0.8, [0, 0.03, 0]);
    legs(b, 1.3, 0.32, 0.36, "wood", P.walnut, 0.02);
    b.box("wood", [1.45, 0.04, 0.42], [0, 0.38, 0], { color: P.walnut });
    b.rbox("leather", [1.4, 0.08, 0.4], [0, 0.44, 0], { color: P.cognac, r: 0.03, seg: 1 });
    b.rbox("fabric", [0.5, 0.04, 0.36], [0.35, 0.5, 0], { color: "#e6e0d5", r: 0.015, seg: 1 });
  });

  b.at([-4.55, F, -4.4], 0, () => wardrobe(b, { w: 1.75, doors: 3, color: "#ebe7de" }));

  /* reading corner */
  b.at([-8.15, F, -3.65], 0.85, () => armchair(b, { mat: "fabric", color: "#c9c0b0" }));
  b.at([-8.55, F, -2.95], 0, () => {
    sideTable(b, { h: 0.46 });
    b.box("matte", [0.2, 0.03, 0.14], [0, 0.49, 0], { color: "#84a59d", rot: [0, 0.5, 0] });
  });
  b.at([-8.5, F, -4.05], 0, () => floorLamp(b));
  b.at([-3.95, F, -1.65], 0, () => plant(b, { h: 1.3, spread: 0.36, n: 22 }));

  b.at([-6.25, F, -4.28], 0, () => drapes(b, 1.4, { color: "#e7e1d6" }));
  b.at([-8.78, F, -2.15], PI / 2, () => drapes(b, 1.2, { color: "#e7e1d6" }));
  b.at([-6.6, F, -1.1], 0, () => pendant(b, 2.08, { r: 0.3, color: "#ddd5c6", mat: "fabric" }));
  b.at([-3.565, F + 1.55, -2.6], -PI / 2, () => art(b, 0.7, 0.95, ["#e9e1d2", "#a9b5a1", "#c59a7a"], { frame: P.oak }));
}

/* -------------------------------------------------------------- BEDROOM 2 */
function bedroom2(b) {
  lining(b, [-8.9, 0.26], [-3.56, 0.26], { floor: F, y1: H, mat: "matte", color: "#a9b6a4", t: 0.012 });
  b.at([-6.5, F, 2.1], 0, () => rug(b, 2.9, 2.2, "#e2dbd0", { border: "#d3c9b8" }));
  b.at([-6.5, F, 0.3], 0, () => bed(b, { w: 1.6, l: 2.0, head: "#e6dfd2", frame: P.oak, accent: P.clay, duvet: "#f1ede6", shadowY: 0.03 }));
  b.at([-7.75, F, 0.55], 0, () => nightstand(b, { color: P.oak }));
  b.at([-5.25, F, 0.55], 0, () => nightstand(b, { color: P.oak }));
  b.at([-6.9, F + 1.75, 0.276], 0, () => art(b, 0.5, 0.65, ["#efe7d9", "#c98a5e"], { frame: P.oak }));
  b.at([-6.1, F + 1.75, 0.276], 0, () => art(b, 0.5, 0.65, ["#efe7d9", "#33454d", "#e0b25c"], { frame: P.oak }));

  /* writing desk at the side window */
  b.at([-8.9, F, 2.6], PI / 2, () => {
    b.shadow(1.6, 0.9, [0, 0.008, 0.28]);
    b.box("wood", [1.3, 0.035, 0.56], [0, 0.74, 0.28], { color: P.oak });
    b.box("wood", [0.4, 0.12, 0.5], [0.42, 0.66, 0.28], { color: P.oak });
    legs(b, 1.2, 0.46, 0.72, "wood", P.oak, 0.02);
    b.box("metal", [0.32, 0.012, 0.22], [-0.1, 0.763, 0.3], { color: "#b9bcbf" });
    b.box("gloss", [0.32, 0.2, 0.008], [-0.1, 0.86, 0.19], { color: "#121315", rot: [-0.25, 0, 0] });
    b.at([0.45, 0.757, 0.18], 0, () => tableLamp(b, { color: "#2b2d2e" }));
    b.at([-0.55, 0.757, 0.14], 0, () => books(b, 0.22, { h: 0.2 }));
  });
  b.at([-8.05, F, 2.65], -PI / 2 - 0.25, () => chair(b, { color: P.oak, seat: "#d3cab9", seatMat: "fabric" }));

  b.at([-3.56, F, 3.55], -PI / 2, () => wardrobe(b, { w: 1.6, doors: 3, mat: "wood", color: P.oak, handle: P.black }));
  b.at([-4.2, F, 0.72], 0, () => plant(b, { h: 1.15, spread: 0.32, n: 18, pot: "#c98f6e" }));

  b.at([-7.4, F, 4.28], PI, () => drapes(b, 1.1, { color: "#ece7dd" }));
  b.at([-5.1, F, 4.28], PI, () => drapes(b, 1.1, { color: "#ece7dd" }));
  b.at([-6.5, F, 1.5], 0, () => pendant(b, 2.1, { r: 0.26, color: "#e9e4da", mat: "matte" }));
}

/* --------------------------------------------------------------- WASHROOM */
function washroom(b) {
  const tile = { floor: F, mat: "tile", color: "#f1f0ec", t: 0.014 };
  // shower zone: full height; elsewhere a 1.2 m dado
  lining(b, [-3.44, -4.4], [-0.86, -4.4], { ...tile, y1: H, holes: [{ u: 0.89, w: 0.8, y: 1.5, h: 0.6 }] });
  lining(b, [-3.44, -3.3], [-3.44, -4.4], { ...tile, y1: H });
  lining(b, [-0.86, -4.4], [-0.86, -3.3], { ...tile, y1: H });
  lining(b, [-3.44, -1.26], [-3.44, -3.3], { ...tile, y1: 1.2 });
  lining(b, [-0.86, -3.3], [-0.86, -1.26], { ...tile, y1: 1.2 });
  lining(b, [-0.86, -1.26], [-1.83, -1.26], { ...tile, y1: 1.2 });
  lining(b, [-2.77, -1.26], [-3.44, -1.26], { ...tile, y1: 1.2 });

  /* walk-in shower */
  b.box("tile", [2.58, 0.02, 1.05], [-2.15, F + 0.011, -3.87], { color: "#9aa0a0" });
  b.box("glass", [1.84, 2.0, 0.012], [-2.52, F + 1.0, -3.34], { color: "#ffffff" });
  b.box("metal", [1.84, 0.02, 0.03], [-2.52, F + 2.01, -3.34], { color: P.brass });
  b.box("metal", [1.84, 0.02, 0.03], [-2.52, F + 0.01, -3.34], { color: P.brass });
  b.cyl("metal", 0.012, 0.42, [-2.6, F + 2.59, -3.9], { color: P.brass, seg: 8 });
  b.cyl("metal", 0.15, 0.015, [-2.6, F + 2.38, -3.9], { color: P.brass, seg: 20 });
  b.cyl("metal", 0.045, 0.03, [-3.4, F + 1.1, -3.9], { color: P.brass, seg: 12, rot: [0, 0, PI / 2] });
  b.box("metal", [0.02, 0.12, 0.02], [-3.38, F + 1.1, -3.9], { color: P.brass });
  // recessed-look shelf with bottles
  b.box("gloss", [0.5, 0.02, 0.12], [-1.2, F + 1.15, -4.32], { color: "#e6e4df" });
  for (const [x, h, c] of [[-1.35, 0.2, "#d8c9a8"], [-1.22, 0.16, "#6f8f86"], [-1.08, 0.22, "#f2efe8"]]) b.cyl("gloss", 0.03, h, [x, F + 1.16 + h / 2, -4.32], { color: c, seg: 10 });
  b.box("metal", [0.6, 0.005, 0.07], [-2.15, F + 0.023, -4.2], { color: "#6d7073" });

  /* floating vanity on the right wall */
  b.at([-0.874, F, -2.55], -PI / 2, () => {
    b.shadow(1.4, 0.8, [0, 0.008, 0.25]);
    b.box("wood", [1.2, 0.4, 0.48], [0, 0.65, 0.24], { color: P.oak });
    b.box("matte", [1.16, 0.006, 0.004], [0, 0.65, 0.482], { color: "#8b7455" });
    b.box("gloss", [1.24, 0.03, 0.5], [0, 0.865, 0.25], { color: "#f4f2ee" });
    b.cyl("gloss", 0.17, 0.12, [-0.15, 0.94, 0.25], { rTop: 0.21, color: "#f7f6f3", seg: 22 });
    b.cyl("gloss", 0.17, 0.005, [-0.15, 0.99, 0.25], { color: "#dfe3e3", seg: 22 });
    b.cyl("metal", 0.014, 0.28, [-0.15, 1.02, 0.045], { color: P.brass, seg: 8 });
    b.cyl("metal", 0.011, 0.15, [-0.15, 1.15, 0.11], { color: P.brass, seg: 8, rot: [PI / 2, 0, 0] });
    // round mirror + sconces
    b.cyl("metal", 0.4, 0.02, [-0.05, 1.6, 0.012], { color: P.brass, seg: 36, rot: [PI / 2, 0, 0] });
    b.cyl("mirror", 0.38, 0.022, [-0.05, 1.6, 0.014], { color: "#ffffff", seg: 36, rot: [PI / 2, 0, 0] });
    for (const x of [-0.58, 0.48]) b.cyl("glow", 0.035, 0.3, [x, 1.6, 0.07], { color: "#fff1d6", seg: 10 });
    b.cyl("gloss", 0.03, 0.14, [0.35, 0.95, 0.3], { color: "#33454d", seg: 10 });
    b.rbox("fabric", [0.26, 0.07, 0.18], [0.36, 0.915, 0.12], { color: "#f3f0ea", r: 0.025, seg: 1 });
    b.at([0.5, 0.88, 0.36], 0, () => plant(b, { h: 0.3, spread: 0.13, n: 8, leaf: 0.18, potR: 0.055, potH: 0.1, pot: "#e9e4da" }));
  });

  /* wc on the left wall */
  b.at([-3.426, F, -2.45], PI / 2, () => {
    b.shadow(0.7, 0.9, [0, 0.008, 0.32]);
    b.rbox("gloss", [0.38, 0.38, 0.17], [0, 0.72, 0.085], { color: "#f7f6f3", r: 0.03 });
    b.rbox("gloss", [0.36, 0.38, 0.52], [0, 0.22, 0.36], { color: "#f7f6f3", r: 0.11 });
    b.rbox("gloss", [0.37, 0.035, 0.44], [0, 0.425, 0.4], { color: "#fbfaf8", r: 0.015, seg: 1 });
    b.cyl("metal", 0.03, 0.006, [0, 0.915, 0.085], { color: P.steel, seg: 12 });
  });

  /* towels, mat, stool */
  b.cyl("metal", 0.01, 0.6, [-3.39, F + 1.25, -1.78], { color: P.brass, seg: 6, rot: [PI / 2, 0, 0] });
  b.rbox("fabric", [0.03, 0.55, 0.26], [-3.385, F + 0.99, -1.9], { color: "#e9e3d7", r: 0.012, seg: 1 });
  b.rbox("fabric", [0.035, 0.45, 0.22], [-3.38, F + 1.04, -1.63], { color: "#a9b6a4", r: 0.012, seg: 1 });
  b.at([-1.75, F, -2.95], 0, () => rug(b, 0.8, 0.5, "#dcd6ca"));
  b.at([-1.25, F, -3.05], 0, () => {
    b.cyl("wood", 0.16, 0.04, [0, 0.42, 0], { color: P.walnut, seg: 16 });
    legs(b, 0.2, 0.2, 0.4, "wood", P.walnut, 0.015);
    b.rbox("fabric", [0.24, 0.09, 0.2], [0, 0.485, 0], { color: "#f1eee8", r: 0.03, seg: 1 });
  });
}

/* ----------------------------------------------------------------- OFFICE */
function office(b) {
  b.at([1.4, F, -2.75], 0, () => rug(b, 2.5, 1.9, "#c9bca6", { border: "#b8aa92" }));

  /* long desk under the garden window */
  b.at([1.35, F, -4.38], 0, () => {
    b.shadow(2.5, 1.0, [0, 0.008, 0.38]);
    b.box("wood", [2.2, 0.04, 0.76], [0, 0.74, 0.38], { color: P.oak });
    for (const x of [-1.0, 1.0]) {
      b.box("metal", [0.03, 0.72, 0.03], [x, 0.36, 0.08], { color: P.black });
      b.box("metal", [0.03, 0.72, 0.03], [x, 0.36, 0.68], { color: P.black });
      b.box("metal", [0.03, 0.03, 0.6], [x, 0.705, 0.38], { color: P.black });
      b.box("metal", [0.03, 0.03, 0.6], [x, 0.015, 0.38], { color: P.black });
    }
    b.box("matte", [0.42, 0.56, 0.6], [0.72, 0.34, 0.4], { color: "#ece8df" });
    for (const y of [0.25, 0.44]) b.box("matte", [0.38, 0.006, 0.004], [0.72, y + 0.09, 0.702], { color: "#9c978c" });
    b.at([-0.15, 0.76, 0.26], 0, () =>
      monitor(b, 0.72, {
        glow: "#1d3557",
        glow2: "#27496d",
        blocks: [[-0.2, 0.05, 0.42, 0.55, "#e9f1f7"], [0.28, 0.14, 0.28, 0.3, "#a8dadc"], [0.28, -0.2, 0.28, 0.22, "#f1faee"]],
      }),
    );
    b.box("matte", [0.44, 0.015, 0.14], [-0.15, 0.768, 0.52], { color: "#d8d6d1" });
    b.rbox("matte", [0.06, 0.03, 0.1], [0.2, 0.772, 0.52], { color: "#d8d6d1", r: 0.012, seg: 1 });
    // architect's lamp
    b.cyl("metal", 0.07, 0.015, [-0.85, 0.768, 0.2], { color: P.black, seg: 14 });
    b.cyl("metal", 0.008, 0.42, [-0.82, 0.96, 0.2], { color: P.black, seg: 6, rot: [0, 0, -0.18] });
    b.cyl("metal", 0.008, 0.38, [-0.64, 1.2, 0.2], { color: P.black, seg: 6, rot: [0, 0, -1.1] });
    b.cyl("metal", 0.06, 0.1, [-0.46, 1.25, 0.2], { rTop: 0.03, color: P.black, seg: 12, open: true });
    b.sph("glow", 0.03, [-0.46, 1.22, 0.2], { color: "#fff0d0", seg: 8, segH: 6 });
    // massing model of the farmhouse itself
    b.box("matte", [0.34, 0.012, 0.22], [0.72, 0.766, 0.28], { color: "#cdb891" });
    b.box("matte", [0.26, 0.05, 0.12], [0.72, 0.797, 0.27], { color: "#f8f7f3" });
    b.add("matte", new THREE.CylinderGeometry(0.075, 0.075, 0.27, 3), { pos: [0.72, 0.859, 0.27], rot: [0, 0, PI / 2], color: "#3a3d42" });
    b.cyl("gloss", 0.035, 0.09, [0.42, 0.805, 0.6], { color: "#f4f1ea", seg: 10 });
    for (let i = 0; i < 4; i++) b.cyl("wood", 0.004, 0.16, [0.42 + (i - 1.5) * 0.012, 0.9, 0.6], { color: i % 2 ? "#27313a" : "#c98a5e", seg: 4, rot: [0, 0, (i - 1.5) * 0.1] });
    b.at([-1.02, 0.76, 0.52], 0, () => books(b, 0.3, { h: 0.2 }));
  });
  b.at([1.15, F, -3.15], PI - 0.3, () => officeChair(b, { color: "#3b2a20", shadowY: 0.03 }));
  // roller blind + linear pendant
  b.box("fabric", [2.5, 0.3, 0.03], [1.35, F + 2.36, -4.36], { color: "#efeae0" });
  b.box("metal", [1.5, 0.035, 0.05], [1.35, F + 2.05, -3.95], { color: P.black });
  b.box("glow", [1.44, 0.008, 0.034], [1.35, F + 2.03, -3.95], { color: "#fff3dc" });
  for (const x of [0.7, 2.0]) b.cyl("metal", 0.003, 0.74, [x, F + 2.43, -3.95], { color: P.black, seg: 4 });

  /* drafting board on the right wall */
  b.at([3.44, F, -2.55], -PI / 2, () => {
    b.shadow(1.5, 1.2, [0, 0.008, 0.5]);
    for (const x of [-0.5, 0.5]) {
      b.box("wood", [0.04, 0.92, 0.04], [x, 0.46, 0.2], { color: P.walnut, uvRot: true });
      b.box("wood", [0.04, 0.74, 0.04], [x, 0.37, 0.82], { color: P.walnut, uvRot: true });
      b.box("wood", [0.04, 0.04, 0.66], [x, 0.3, 0.51], { color: P.walnut, uvRot: true });
    }
    const tilt = 0.28;
    const sn = Math.sin(tilt);
    const cs = Math.cos(tilt);
    // point on the tilted board: x across, dz down the slope, lift above the surface
    const on = (x, dz, lift) => [x, 0.86 + lift * cs - dz * sn, 0.5 + dz * cs + lift * sn];
    const R = [tilt, 0, 0];
    b.box("wood", [1.3, 0.03, 0.86], on(0, 0, 0), { color: "#f3ead9", rot: R });
    b.box("matte", [0.84, 0.004, 0.6], on(-0.12, 0, 0.018), { color: "#fbfaf6", rot: R });
    b.box("matte", [0.5, 0.004, 0.36], on(0.3, -0.06, 0.023), { color: "#2f5d8a", rot: [tilt, 0.12, 0] });
    b.box("matte", [1.1, 0.008, 0.035], on(0, 0.14, 0.03), { color: "#c9a26a", rot: R });
    for (const [x, dz, w2] of [[-0.3, -0.08, 0.34], [-0.12, 0.02, 0.5], [-0.2, -0.16, 0.2]])
      b.box("matte", [w2, 0.002, 0.005], on(x, dz, 0.022), { color: "#33383d", rot: R });
  });
  b.at([2.2, F, -2.5], 0.4, () => stool(b, { h: 0.6, color: "#2a2a2a" }));

  /* library wall */
  b.at([-0.74, F, -3.15], PI / 2, () => shelfUnit(b, 2.3, 2.15, 0.32, { color: P.oak, rows: 5, cols: 3, models: true }));
  // rolled drawings in a basket
  b.at([3.1, F, -1.62], 0, () => {
    b.cyl("fabric", 0.15, 0.42, [0, 0.21, 0], { rTop: 0.18, color: "#b89b74", seg: 14 });
    for (let i = 0; i < 5; i++) b.cyl("matte", 0.022, 0.7, [Math.cos(i * 1.3) * 0.07, 0.42, Math.sin(i * 1.3) * 0.07], { color: i % 2 ? "#f6f3ec" : "#e8dfcc", seg: 8, rot: [Math.cos(i) * 0.12, 0, Math.sin(i) * 0.12] });
  });

  /* pin-up board on the lobby wall */
  b.at([2.1, F + 1.5, -1.275], PI, () => {
    b.box("wood", [2.0, 1.1, 0.02], [0, 0, 0.01], { color: P.oak });
    b.box("matte", [1.92, 1.02, 0.006], [0, 0, 0.022], { color: "#c2a57c" });
    const sheets = [[-0.65, 0.2, 0.42, 0.56, "#f8f6f0"], [-0.15, 0.22, 0.4, 0.5, "#2f5d8a"], [0.42, 0.16, 0.52, 0.64, "#f8f6f0"], [-0.55, -0.3, 0.5, 0.3, "#efe6d3"], [0.1, -0.28, 0.42, 0.3, "#f8f6f0"], [0.68, -0.33, 0.24, 0.24, "#e9c46a"]];
    for (const [x, y, w2, h2, c] of sheets) b.box("matte", [w2, h2, 0.003], [x, y, 0.027], { color: c, rot: [0, 0, (b.rand() - 0.5) * 0.08] });
  });
  b.at([3.05, F, -4.0], 0, () => plant(b, { h: 1.4, spread: 0.36, n: 22, pot: "#2b2d2e" }));
}

/* ----------------------------------------------------------------- GAMING */
function gaming(b) {
  const felt = { floor: F, mat: "matte", color: "#25272c", t: 0.018 };
  lining(b, [8.9, -4.4], [8.9, 0.14], felt);
  lining(b, [3.56, -4.4], [8.9, -4.4], { ...felt, holes: [{ u: 2.19, w: 1.0, y: 0.9, h: 1.4 }] });
  lining(b, [8.9, 0.14], [3.56, 0.14], felt);
  lining(b, [3.56, 0.14], [3.56, -4.4], { ...felt, holes: [{ u: 0.1, w: 1.08, y: 0, h: 2.19 }] });
  b.box("matte", [5.34, 0.02, 4.54], [6.23, F + H - 0.011, -2.13], { color: "#1d1f23", group: "roof" });

  /* vertical timber fins flanking the screen */
  for (let i = 0; i < 7; i++) {
    for (const z of [-4.3 + i * 0.07, 0.04 - i * 0.07]) b.box("wood", [0.03, H, 0.035], [8.868, F + H / 2, z], { color: "#6a4a36", uvRot: true });
  }

  /* screen surround + bias light */
  b.box("gloss", [0.03, 1.77, 3.08], [8.862, F + 1.45, -2.15], { color: "#08090a" });
  b.box("glow", [0.008, 1.9, 3.22], [8.876, F + 1.45, -2.15], { color: "#7b5cff" });

  /* low media console */
  b.at([8.88, F, -2.15], -PI / 2, () => {
    b.shadow(3.2, 0.9, [0, 0.008, 0.22]);
    b.box("wood", [3.0, 0.34, 0.44], [0, 0.29, 0.22], { color: "#4a3528" });
    b.box("matte", [2.96, 0.12, 0.4], [0, 0.06, 0.2], { color: "#111" });
    for (const x of [-0.75, 0, 0.75]) b.box("matte", [0.006, 0.3, 0.004], [x, 0.29, 0.442], { color: "#1e140d" });
    b.box("matte", [1.3, 0.075, 0.11], [0, 0.5, 0.2], { color: "#131416" }); // soundbar
    b.box("glow", [0.05, 0.006, 0.004], [0.55, 0.5, 0.257], { color: "#5ad1ff" });
    b.rbox("gloss", [0.3, 0.07, 0.24], [-1.1, 0.495, 0.22], { color: "#f2f2f2", r: 0.02, seg: 1 }); // console
    b.box("glow", [0.26, 0.006, 0.004], [-1.1, 0.495, 0.342], { color: "#3b82f6" });
    b.rbox("gloss", [0.26, 0.09, 0.26], [1.05, 0.505, 0.22], { color: "#17181a", r: 0.02, seg: 1 });
    b.box("glow", [0.004, 0.03, 0.03], [1.05, 0.505, 0.352], { color: "#3bff8a" });
    for (const [x, c] of [[-0.6, "#f2f2f2"], [0.62, "#1b1c1e"]]) {
      b.rbox("matte", [0.16, 0.05, 0.1], [x, 0.485, 0.33], { color: c, r: 0.022, seg: 1, rot: [0, 0.3, 0] });
    }
  });
  /* tower speakers + sub */
  for (const z of [-4.02, -0.28]) {
    b.box("matte", [0.3, 1.15, 0.24], [8.7, F + 0.575, z], { color: "#141517" });
    for (const y of [0.35, 0.62, 0.92]) b.cyl("gloss", y > 0.9 ? 0.045 : 0.085, 0.012, [8.546, F + y, z], { color: "#2a2c30", seg: 16, rot: [0, 0, PI / 2] });
  }
  b.rbox("matte", [0.42, 0.42, 0.42], [8.62, F + 0.21, -0.86], { color: "#16171a", r: 0.03, seg: 1 });

  /* reclining sofa: three seats, cup-holder arms, footrests out */
  b.at([5.75, F, -2.15], PI / 2, () => {
    const c = "#1f1f22";
    const W = 3 * 0.7 + 4 * 0.2;
    b.shadow(W + 0.5, 2.0, [0, 0.008, 0.2]);
    for (let a = 0; a < 4; a++) {
      const x = -W / 2 + 0.1 + a * 0.9;
      b.rbox("leather", [0.2, 0.62, 0.98], [x, 0.31, 0], { color: c, r: 0.07 });
      b.cyl("metal", 0.045, 0.012, [x, 0.622, 0.26], { color: "#0c0c0d", seg: 14 });
      b.cyl("glow", 0.047, 0.004, [x, 0.617, 0.26], { color: "#5b7cff", seg: 14 });
    }
    for (let i = 0; i < 3; i++) {
      const x = -W / 2 + 0.55 + i * 0.9;
      b.rbox("leather", [0.7, 0.34, 0.88], [x, 0.19, 0], { color: c, r: 0.05 });
      b.rbox("leather", [0.68, 0.17, 0.62], [x, 0.44, 0.1], { color: "#26262a", r: 0.07 });
      b.rbox("leather", [0.68, 0.84, 0.2], [x, 0.82, -0.44], { color: "#26262a", rot: [-0.4, 0, 0], r: 0.085 });
      b.rbox("leather", [0.5, 0.24, 0.15], [x, 1.21, -0.56], { color: c, rot: [-0.4, 0, 0], r: 0.065 });
      b.rbox("leather", [0.62, 0.12, 0.5], [x, 0.41, 0.72], { color: "#26262a", rot: [0.16, 0, 0], r: 0.05 });
      b.box("metal", [0.42, 0.025, 0.28], [x, 0.3, 0.52], { color: "#1a1a1a" });
      // contrast stitching
      b.box("matte", [0.5, 0.004, 0.004], [x, 0.527, 0.1], { color: "#b3432f" });
    }
    b.rbox("fabric", [0.42, 0.38, 0.13], [-W / 2 + 0.55, 0.66, -0.18], { color: "#6b5bd6", rot: [-0.5, 0.2, 0], r: 0.06 });
    b.rbox("fabric", [1.2, 0.03, 0.5], [0.3, 0.535, 0.3], { color: "#3a3d46", r: 0.012, seg: 1, rot: [0, 0.1, 0] });
  });
  b.at([6.55, F, -2.15], 0, () => rug(b, 2.2, 3.4, "#3a3d47", { border: "#2f3139" }));

  /* battle-station desk */
  b.at([7.4, F, 0.12], PI, () => {
    b.shadow(2.0, 1.0, [0, 0.008, 0.36]);
    b.box("wood", [1.8, 0.04, 0.72], [0, 0.74, 0.36], { color: "#2a2420" });
    for (const x of [-0.8, 0.8]) {
      b.box("metal", [0.06, 0.72, 0.06], [x, 0.36, 0.36], { color: P.black });
      b.box("metal", [0.07, 0.025, 0.66], [x, 0.012, 0.36], { color: P.black });
    }
    b.box("glow", [1.76, 0.008, 0.008], [0, 0.718, 0.04], { color: "#ff3d81" });
    b.at([-0.34, 0.76, 0.22], 0.2, () =>
      monitor(b, 0.62, { glow: "#12082b", glow2: "#3a1c71", blocks: [[0, -0.12, 0.8, 0.3, "#d76d77"], [0.2, 0.2, 0.3, 0.18, "#ffaf7b"]] }),
    );
    b.at([0.34, 0.76, 0.22], -0.2, () =>
      monitor(b, 0.62, { glow: "#081b29", glow2: "#0f4c5c", blocks: [[-0.1, 0.1, 0.6, 0.4, "#5ad1ff"], [0.25, -0.25, 0.3, 0.14, "#3bff8a"]] }),
    );
    b.box("matte", [0.9, 0.004, 0.36], [0, 0.762, 0.52], { color: "#141518" });
    b.box("matte", [0.4, 0.02, 0.13], [-0.1, 0.774, 0.52], { color: "#1c1d20" });
    b.box("glow", [0.38, 0.004, 0.11], [-0.1, 0.785, 0.52], { color: "#7b5cff", color2: "#5ad1ff" });
    b.rbox("matte", [0.06, 0.035, 0.1], [0.28, 0.778, 0.52], { color: "#1c1d20", r: 0.014, seg: 1 });
    // tower with glass side and three RGB fans
    b.box("gloss", [0.22, 0.46, 0.44], [0.75, 0.99, 0.3], { color: "#0d0e10" });
    for (const [y, c] of [[0.86, "#ff3d81"], [1.0, "#7b5cff"], [1.14, "#5ad1ff"]]) b.cyl("glow", 0.055, 0.006, [0.637, y, 0.3], { color: c, seg: 14, rot: [0, 0, PI / 2] });
    // headset on a stand
    b.cyl("metal", 0.05, 0.01, [-0.78, 0.765, 0.3], { color: P.black, seg: 12 });
    b.cyl("metal", 0.008, 0.26, [-0.78, 0.89, 0.3], { color: P.black, seg: 6 });
    b.add("matte", new THREE.TorusGeometry(0.09, 0.014, 6, 14, PI), { pos: [-0.78, 1.0, 0.3], color: "#1b1c1f" });
    for (const s of [-1, 1]) b.rbox("leather", [0.05, 0.1, 0.09], [-0.78 + s * 0.09, 0.98, 0.3], { color: "#1b1c1f", r: 0.02, seg: 1 });
  });
  b.at([7.35, F, -0.85], 0.25, () => officeChair(b, { color: "#17171a", accent: "#c0392b", tall: true }));

  /* arcade cabinet in the back corner */
  b.at([4.15, F, -3.85], PI / 4 + 0.2, () => {
    b.shadow(0.9, 1.0, [0, 0.008, 0]);
    b.box("matte", [0.66, 1.0, 0.7], [0, 0.5, 0], { color: "#17181b" });
    b.box("matte", [0.66, 0.75, 0.5], [0, 1.37, -0.1], { color: "#17181b" });
    b.box("matte", [0.6, 0.06, 0.34], [0, 1.02, 0.2], { color: "#24262b", rot: [0.25, 0, 0] });
    b.box("glow", [0.52, 0.4, 0.01], [0, 1.34, 0.152], { color: "#1b0f3a", color2: "#ff5fa2", rot: [-0.12, 0, 0] });
    b.box("glow", [0.6, 0.14, 0.01], [0, 1.66, 0.152], { color: "#ffd23f" });
    for (const [x, c] of [[-0.12, "#ff3d81"], [0.02, "#5ad1ff"], [0.14, "#ffd23f"]]) b.cyl("glow", 0.018, 0.02, [x, 1.065, 0.24], { color: c, seg: 8 });
    b.cyl("metal", 0.008, 0.08, [-0.22, 1.09, 0.2], { color: "#cfcfcf", seg: 6 });
    b.sph("gloss", 0.022, [-0.22, 1.14, 0.2], { color: "#c0392b", seg: 8, segH: 6 });
    for (const s of [-1, 1]) b.box("glow", [0.006, 1.6, 0.03], [s * 0.333, 0.9, 0.33], { color: "#7b5cff" });
  });

  /* shelves, neon and acoustic tiles on the back wall */
  for (const y of [1.15, 1.6]) {
    b.box("wood", [1.7, 0.035, 0.22], [7.85, F + y, -4.27], { color: "#4a3528" });
    b.box("glow", [1.66, 0.006, 0.006], [7.85, F + y - 0.02, -4.165], { color: "#5ad1ff" });
  }
  b.at([7.1, F + 1.168, -4.27], 0, () => books(b, 0.5, { h: 0.19 }));
  b.rbox("gloss", [0.16, 0.2, 0.12], [8.15, F + 1.27, -4.27], { color: "#e9e9e9", r: 0.03, seg: 1 });
  b.cyl("gloss", 0.07, 0.2, [8.45, F + 1.27, -4.27], { color: "#c0392b", seg: 12 });
  b.at([7.3, F + 1.618, -4.27], 0, () => books(b, 0.36, { h: 0.17 }));
  b.box("matte", [0.3, 0.22, 0.16], [8.2, F + 1.73, -4.27], { color: "#2b2d33" });
  // neon "play" triangle
  const neon = "#ff4fa3";
  b.at([7.85, F + 2.25, -4.37], 0, () => {
    b.box("glow", [0.02, 0.4, 0.02], [-0.12, 0, 0], { color: neon });
    b.box("glow", [0.4, 0.02, 0.02], [0.05, 0.1, 0], { color: neon, rot: [0, 0, -0.52] });
    b.box("glow", [0.4, 0.02, 0.02], [0.05, -0.1, 0], { color: neon, rot: [0, 0, 0.52] });
    b.add("glow", new THREE.TorusGeometry(0.36, 0.01, 5, 40), { color: "#5ad1ff" });
  });
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 2; j++) {
      b.rbox("fabric", [0.56, 0.56, 0.05], [4.2 + i * 0.6, F + 1.3 + j * 0.6, -4.355], { color: (i + j) % 2 ? "#3b3668" : "#2c2f36", r: 0.02, seg: 1 });
    }
  }
  b.at([6.25, F, -4.26], 0, () => drapes(b, 1.0, { color: "#2c2e36", rod: "#0f0f10" }));

  /* perimeter LED cove */
  const led = "#7b5cff";
  b.box("glow", [5.3, 0.012, 0.012], [6.23, F + H - 0.05, -4.36], { color: led });
  b.box("glow", [5.3, 0.012, 0.012], [6.23, F + H - 0.05, 0.1], { color: led });
  b.box("glow", [0.012, 0.012, 4.5], [3.6, F + H - 0.05, -2.13], { color: "#5ad1ff" });
  b.box("glow", [0.012, 0.012, 4.5], [8.86, F + H - 0.05, -2.13], { color: "#5ad1ff" });
}
