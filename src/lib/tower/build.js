import * as THREE from "three";
import { Builder, mulberry } from "@/lib/farmhouse/builder";
import {
  P, rug, legs, books, art, plant, tableLamp, floorLamp, pendant, bed, nightstand, wardrobe, sofa, armchair, chair, stool,
  coffeeTable, sideTable, cabinets, monitor, drapes, lining,
} from "@/lib/farmhouse/furniture";
import { BASE, BALCONY, CEIL, FLAT, FLOORS, RIVER, TOP, TOWER, floorY } from "./plan";

const PI = Math.PI;
const C = {
  slab: "#ece8df",
  frame: "#2b2723",
  clad: "#d6cfc2",
  wall: "#f4f1ea",
  oak: "#dfcaa8",
  concrete: "#c9c4ba",
  sageK: "#7b8773",
  dark: "#35312d",
};
const CURTAINS = ["#ece7dd", "#d9d3c6", "#f4f0e8", "#c8c0b1", "#e2dccf"];

/* ---------------------------------------------------------------------------
 * Wall pieces shared by the tower's repeated floors and the detailed residence
 * ------------------------------------------------------------------------ */

/**
 * Axis-aligned wall from a to c ([x, z] pairs) with openings. Seen from above, the
 * wall's local +z is on the right-hand side of the direction of travel.
 */
function wall(b, a, c, o = {}) {
  const dx = c[0] - a[0];
  const dz = c[1] - a[1];
  const L = Math.hypot(dx, dz);
  const h = o.h ?? CEIL;
  const layers = o.layers ?? [{ mat: "plaster", color: C.wall, t: 0.12, z: 0 }];
  const holes = [...(o.holes ?? [])].sort((p, q) => p.u - q.u);
  b.at([a[0], o.y ?? 0, a[1]], Math.atan2(-dz, dx), () => {
    for (const ly of layers) {
      const put = (u0, u1, y0, y1) => {
        if (u1 - u0 > 0.005 && y1 - y0 > 0.005) b.box(ly.mat, [u1 - u0, y1 - y0, ly.t], [(u0 + u1) / 2, (y0 + y1) / 2, ly.z], { color: ly.color });
      };
      let u = 0;
      for (const hl of holes) {
        put(u, hl.u, 0, h);
        put(hl.u, hl.u + hl.w, 0, hl.y0 ?? 0);
        put(hl.u, hl.u + hl.w, hl.y1 ?? 2.1, h);
        u = hl.u + hl.w;
      }
      put(u, L, 0, h);
    }
    o.then?.(L);
  });
}

/** a framed pane filling an opening of `wall` (call inside its `then`) */
function pane(b, u, w, y0, y1) {
  const cx = u + w / 2;
  const cy = (y0 + y1) / 2;
  b.box("glass", [w, y1 - y0, 0.02], [cx, cy, 0], { color: "#ffffff" });
  for (const y of [y0 + 0.025, y1 - 0.025]) b.box("matte", [w, 0.05, 0.09], [cx, y, 0], { color: C.frame });
  for (const x of [u + 0.025, cx, u + w - 0.025]) b.box("matte", [0.05, y1 - y0, 0.09], [x, cy, 0], { color: C.frame });
}

/** full-height glazing along x at depth z; out = +1 when the outside is +z */
function glazing(b, x0, x1, z, out) {
  const L = x1 - x0;
  const cx = (x0 + x1) / 2;
  b.box("glass", [L, CEIL - 0.1, 0.024], [cx, CEIL / 2, z], { color: "#ffffff" });
  b.box("matte", [L, 0.06, 0.1], [cx, 0.03, z], { color: C.frame });
  b.box("matte", [L, 0.06, 0.1], [cx, CEIL - 0.03, z], { color: C.frame });
  const n = Math.max(1, Math.round(L / 1.75));
  for (let i = 0; i <= n; i++) b.box("matte", [0.05, CEIL, 0.11], [x0 + (L * i) / n, CEIL / 2, z + out * 0.01], { color: C.frame });
}

/** cantilevered balcony with a frameless glass balustrade */
function balcony(b, x0, x1, z, out) {
  const L = x1 - x0;
  const cx = (x0 + x1) / 2;
  const zc = z + (out * BALCONY) / 2;
  const ze = z + out * (BALCONY - 0.06);
  b.box("plaster", [L, 0.24, BALCONY], [cx, -0.14, zc], { color: C.slab });
  b.box("tile", [L - 0.1, 0.02, BALCONY - 0.14], [cx, -0.01, zc - out * 0.02], { color: "#b9b3a8" });
  b.box("glass", [L - 0.06, 1.02, 0.018], [cx, 0.53, ze], { color: "#ffffff" });
  b.box("matte", [L, 0.035, 0.06], [cx, 1.06, ze], { color: C.frame });
  for (const x of [x0 + 0.03, x1 - 0.03]) b.box("matte", [0.04, 1.06, 0.04], [x, 0.53, ze], { color: C.frame });
}

/** random curtains and blinds just behind a run of glazing, so no two floors look alike */
function curtains(b, x0, x1, z, out) {
  const n = Math.max(1, Math.round((x1 - x0) / 1.75));
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const r = b.rand();
    if (r > 0.6) continue;
    const cw = w * (r < 0.25 ? 0.96 : 0.35 + b.rand() * 0.3);
    const side = b.rand() > 0.5 ? 1 : -1;
    b.box("matte", [cw, CEIL - 0.2, 0.04], [x0 + w * (i + 0.5) + (side * (w - cw)) / 2, CEIL / 2, z - out * 0.22], {
      color: CURTAINS[(b.rand() * CURTAINS.length) | 0],
    });
  }
}

/** clad side wall of the tower; `inner` adds the plastered room face for the detailed residence */
function sideWall(b, a, c, wins, inner) {
  const layers = [{ mat: "stone", color: C.clad, t: 0.16, z: -0.03 }];
  if (inner) layers.push({ mat: "plaster", color: C.wall, t: 0.07, z: 0.085 });
  wall(b, a, c, {
    layers,
    holes: wins.map((u) => ({ u, w: 2.4, y0: 0.62, y1: 2.5 })),
    then: () => wins.forEach((u) => pane(b, u, 2.4, 0.62, 2.5)),
  });
}

/**
 * The residence's two outside faces (river front + east side) with its balcony and floor
 * slab, in tower coordinates. Built once per floor for the tower, and once in detail.
 */
function corner(b, detail) {
  const { hw, hd } = TOWER;
  b.box("plaster", [hw + 0.25, 0.4, FLAT.hd * 2 + 0.25], [hw / 2 + 0.125, -0.2, hd - FLAT.hd + 0.125], { color: C.slab });
  glazing(b, 0.3, hw - 0.3, hd, 1);
  balcony(b, 0.08, hw + 0.25, hd, 1);
  sideWall(b, [hw, hd - FLAT.hd * 2], [hw, hd], [0.9, 5.5], detail);
  b.box("plaster", [0.6, CEIL, 0.6], [hw - 0.05, CEIL / 2, hd - 0.05], { color: C.slab });
  b.box("plaster", [0.3, CEIL, 0.2], [0.15, CEIL / 2, hd], { color: C.slab });
  if (!detail) {
    b.box("matte", [hw - 0.7, CEIL - 0.06, FLAT.hd * 2 - 0.8], [hw / 2 - 0.05, CEIL / 2 - 0.03, hd - FLAT.hd - 0.25], { color: C.dark });
    curtains(b, 0.3, hw - 0.3, hd, 1);
  }
}

/** everything else on a floor: the three neighbouring residences, seen only from outside */
function plate(b) {
  const { hw, hd } = TOWER;
  const back = hd - FLAT.hd * 2; // z where the showcased residence ends
  b.box("plaster", [hw + 0.25, 0.4, hd * 2 + 0.5], [-hw / 2 - 0.125, -0.2, 0], { color: C.slab });
  b.box("plaster", [hw + 0.25, 0.4, hd + back + 0.25], [hw / 2 + 0.125, -0.2, (back - hd - 0.25) / 2], { color: C.slab });
  // river front (left half) and the whole city side
  glazing(b, -hw + 0.3, -0.3, hd, 1);
  balcony(b, -hw - 0.25, -0.08, hd, 1);
  curtains(b, -hw + 0.3, -0.3, hd, 1);
  glazing(b, -hw + 0.3, hw - 0.3, -hd, -1);
  balcony(b, -hw - 0.25, hw + 0.25, -hd, -1);
  curtains(b, -hw + 0.3, hw - 0.3, -hd, -1);
  // side walls
  sideWall(b, [-hw, hd], [-hw, -hd], [1.1, 5.7, 11.9, 16.5], false);
  sideWall(b, [hw, -hd], [hw, back], [1.1, 5.7], false);
  // corner piers and the fin between neighbours
  for (const [x, z] of [[-hw + 0.05, hd - 0.05], [-hw + 0.05, -hd + 0.05], [hw - 0.05, -hd + 0.05]]) b.box("plaster", [0.6, CEIL, 0.6], [x, CEIL / 2, z], { color: C.slab });
  b.box("plaster", [0.16, CEIL, BALCONY + 0.2], [0, CEIL / 2, hd + BALCONY / 2 - 0.1], { color: C.slab });
  b.box("plaster", [0.16, CEIL, BALCONY + 0.2], [0, CEIL / 2, -hd - BALCONY / 2 + 0.1], { color: C.slab });
  // dark rooms behind the glass, with a pale lid so a cut floor reads as a finished ceiling
  b.box("matte", [hw - 0.6, CEIL - 0.06, hd * 2 - 1.0], [-hw / 2 - 0.05, CEIL / 2 - 0.03, 0], { color: C.dark });
  b.box("matte", [hw - 0.5, CEIL - 0.06, hd + back - 0.7], [hw / 2 - 0.05, CEIL / 2 - 0.03, (back - hd) / 2 - 0.1], { color: C.dark });
  b.box("plaster", [hw + 0.1, 0.05, hd * 2 + 0.1], [-hw / 2, CEIL - 0.03, 0], { color: "#5a5d60" });
  b.box("plaster", [hw + 0.1, 0.05, hd + back + 0.05], [hw / 2, CEIL - 0.03, (back - hd) / 2], { color: "#5a5d60" });
}

/**
 * All twenty floors, bottom to top. Because the builder merges primitives in the order
 * they were added, each material ends up sorted by floor – so hiding the floors above
 * the visitor's is a draw-range change, not twenty separate meshes.
 */
export function buildTower() {
  const b = new Builder(41);
  const marks = {};
  const done = {};
  for (let n = 1; n <= FLOORS; n++) {
    b.at([0, floorY(n), 0], 0, () => {
      b.in("tower", () => plate(b));
      b.in("towerA", () => corner(b, false));
    });
    for (const [key, list] of b.buckets) {
      const d = (done[key] ??= { i: 0, v: 0 });
      for (; d.i < list.length; d.i++) d.v += list[d.i].attributes.position.count;
      (marks[key] ??= [0]).push(d.v);
    }
  }
  const { parts } = b.build();
  // a floor that added nothing to a bucket still needs its mark
  for (const p of parts) while (marks[p.key].length <= FLOORS) marks[p.key].push(marks[p.key][marks[p.key].length - 1]);
  return parts.map((p) => ({ ...p, marks: marks[p.key] }));
}

/* ---------------------------------------------------------------------------
 * Podium, plaza, bridges and the roof
 * ------------------------------------------------------------------------ */
export function buildSite() {
  const b = new Builder(53);
  const { hw, hd } = TOWER;
  b.in("site", () => {
    // the block the tower stands on
    b.box("stone", [46, 0.3, 46], [0, 0.15, 0], { color: "#cfc9be" });
    b.box("stone", [12, 0.14, 3], [0, 0.37, hd + 3.4], { color: "#d8d2c7" });
    // podium: stone frame, tall lobby glazing
    b.box("stone", [hw * 2 + 2.4, BASE - 0.7, hd * 2 + 2.4], [0, 0.3 + (BASE - 0.7) / 2, 0], { color: "#cbc3b5" });
    for (let i = -3; i <= 3; i++) {
      b.box("glass", [3.3, 4.3, 0.12], [i * 4, 2.55, hd + 1.21], { color: "#ffffff" });
      b.box("glass", [3.3, 4.3, 0.12], [i * 4, 2.55, -hd - 1.21], { color: "#ffffff" });
      for (const s of [-1, 1]) b.box("matte", [0.06, 4.3, 0.14], [i * 4 + s * 1.65, 2.55, hd + 1.22], { color: C.frame });
    }
    for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) b.box("glass", [0.12, 4.3, 3.3], [s * (hw + 1.21), 2.55, i * 4], { color: "#ffffff" });
    // entrance canopy
    b.box("matte", [10, 0.2, 4.4], [0, 4.95, hd + 3.2], { color: C.frame });
    b.box("wood", [9.8, 0.04, 4.2], [0, 4.83, hd + 3.2], { color: "#b08e6b" });
    for (const s of [-1, 1]) b.box("matte", [0.14, 4.55, 0.14], [s * 4.6, 2.58, hd + 5.1], { color: C.frame });
    b.box("metal", [2.6, 0.26, 0.04], [0, 5.5, hd + 1.24], { color: P.brass });
    // planters
    for (const [x, z, w, d] of [[-15, 18.6, 8, 2.2], [15, 18.6, 8, 2.2], [-19.6, 2, 2.2, 14], [19.6, 2, 2.2, 14]]) {
      b.box("stone", [w, 0.55, d], [x, 0.57, z], { color: "#bdb6aa" });
      b.box("matte", [w - 0.3, 0.04, d - 0.3], [x, 0.86, z], { color: "#3d3327" });
    }
    // river walls, and two bridges further along
    for (const z of [RIVER.z0 - 0.6, RIVER.z1 + 0.6]) b.box("stone", [900, 1.3, 1.2], [0, 0.25, z], { color: "#b9b3a8" });
    for (const x of [-90, 210]) {
      const L = RIVER.z1 - RIVER.z0 + 10;
      const zc = (RIVER.z0 + RIVER.z1) / 2;
      b.box("stone", [13, 0.9, L], [x, 1.75, zc], { color: "#c4beb3" });
      for (const s of [-1, 1]) b.box("matte", [0.12, 0.9, L], [x + s * 6.4, 2.65, zc], { color: "#4a4743" });
      for (let z = RIVER.z0 + 16; z < RIVER.z1 - 8; z += 30) b.box("stone", [9, 2.4, 2.2], [x, 0.1, z], { color: "#aaa499" });
    }
  });
  b.in("crown", () => {
    b.box("plaster", [hw * 2 + 0.5, 0.4, hd * 2 + 0.5], [0, TOP - 0.2, 0], { color: C.slab });
    b.box("plaster", [hw * 2 + 0.5, 0.24, BALCONY], [0, TOP - 0.14, hd + BALCONY / 2], { color: C.slab });
    b.box("plaster", [hw * 2 + 0.5, 0.24, BALCONY], [0, TOP - 0.14, -hd - BALCONY / 2], { color: C.slab });
    for (const s of [-1, 1]) {
      b.box("glass", [hw * 2, 1.1, 0.03], [0, TOP + 0.55, s * (hd + BALCONY - 0.1)], { color: "#ffffff" });
      b.box("glass", [0.03, 1.1, hd * 2 + BALCONY * 2 - 0.2], [s * (hw + 0.1), TOP + 0.55, 0], { color: "#ffffff" });
    }
    b.box("stone", [11, 3.2, 7], [-2, TOP + 1.6, -1], { color: C.clad });
    b.box("matte", [11.4, 0.16, 7.4], [-2, TOP + 3.28, -1], { color: C.frame });
    b.box("matte", [3, 1.4, 2.2], [7.5, TOP + 0.7, -4], { color: "#9c9a95" });
    for (let i = 0; i < 9; i++) b.box("wood", [0.12, 0.14, 8], [6 + i * 0.9, TOP + 2.7, 4.5], { color: "#a98a68" });
    for (const [x, z] of [[5.6, 0.6], [13.4, 0.6], [5.6, 8.4], [13.4, 8.4]]) b.box("matte", [0.14, 2.7, 0.14], [x, TOP + 1.35, z], { color: C.frame });
  });
  return b.build().parts;
}

/** trees for the plaza, the street behind and the riverside park */
export function treeLists() {
  const rand = mulberry(9);
  const near = [
    { x: -17.5, z: 14.5, h: 8.2, r: 2.9, hue: 0.02, kind: "oak" },
    { x: 17.8, z: 14.8, h: 7.4, r: 2.6, hue: 0.06, kind: "oak" },
    { x: -19.5, z: -4, h: 9.0, r: 3.0, hue: -0.02, kind: "oak" },
    { x: 19.6, z: -5, h: 8.4, r: 2.8, hue: 0.04, kind: "oak" },
  ];
  const far = [];
  for (let i = 0; i < 26; i++) {
    const x = -230 + i * 18.5 + (rand() - 0.5) * 7;
    const pick = rand();
    const kind = pick < 0.2 ? "conifer" : pick < 0.45 ? "tall" : "oak";
    far.push({ x, z: 41 + rand() * 12, h: 7 + rand() * 5, r: kind === "oak" ? 2.8 + rand() * 1.4 : 1.8 + rand() * 0.8, hue: (rand() - 0.5) * 0.14, kind, far: true });
  }
  for (let i = 0; i < 9; i++) far.push({ x: -80 + i * 20 + (rand() - 0.5) * 4, z: -26.5, h: 7 + rand() * 2.5, r: 2.4 + rand() * 0.8, hue: (rand() - 0.5) * 0.1, kind: "oak", far: true });
  const shrubs = [];
  for (let i = 0; i < 6; i++) {
    shrubs.push({ x: -18.2 + i * 1.3, z: 18.6, r: 0.62, y: 0.86 }, { x: 11.8 + i * 1.3, z: 18.6, r: 0.62, y: 0.86 });
    shrubs.push({ x: -19.6, z: -3.6 + i * 2.2, r: 0.7, y: 0.86 }, { x: 19.6, z: -3.6 + i * 2.2, r: 0.7, y: 0.86 });
  }
  return { near, far, shrubs };
}

/* ---------------------------------------------------------------------------
 * The residence, in detail. Local coordinates: origin at its centre, floor at 0.
 * ------------------------------------------------------------------------ */
function door(b, hinge, ang, w = 0.86, color = "#e7dcc7") {
  b.at([hinge[0], 0.02, hinge[1]], ang, () => {
    b.box("wood", [w, 2.06, 0.04], [w / 2, 1.03, 0], { color, uvRot: true });
    for (const s of [-1, 1]) b.cyl("metal", 0.011, 0.13, [w - 0.09, 1.0, s * 0.045], { color: P.brass, seg: 8, rot: [0, 0, PI / 2] });
  });
}

function shellInside(b) {
  const outer = [
    { mat: "matte", color: C.concrete, t: 0.1, z: -0.05 },
    { mat: "plaster", color: C.wall, t: 0.1, z: 0.05 },
  ];
  b.box("planks", [13.9, 0.02, 9], [-0.05, 0.01, 0], { color: C.oak, uvOff: [0.2, 0.1] });
  // party walls (corridor side carries the front door)
  wall(b, [-7, -4.5], [7, -4.5], { layers: outer, holes: [{ u: 5.0, w: 1.0 }] });
  wall(b, [-7, 4.5], [-7, -4.5], { layers: outer });
  b.box("wood", [0.98, 2.08, 0.05], [-1.5, 1.06, -4.46], { color: P.walnut, uvRot: true });
  b.cyl("metal", 0.012, 0.3, [-1.14, 1.05, -4.42], { color: P.brass, seg: 8 });
  // partitions
  wall(b, [2.5, -4.44], [2.5, 4.44], { holes: [{ u: 3.14, w: 0.9 }, { u: 4.64, w: 0.9 }] });
  wall(b, [2.56, -0.2], [6.9, -0.2]);
  wall(b, [-0.6, -1.4], [2.44, -1.4], { holes: [{ u: 1.0, w: 0.8 }] });
  wall(b, [-0.6, -4.4], [-0.6, -1.34]);
  wall(b, [-2.4, -4.4], [-2.4, -1.4]);
  door(b, [2.5, -1.3], -0.3);
  door(b, [2.5, 1.1], 0.3);
  door(b, [0.4, -1.46], Math.PI - 0.12, 0.76); // folded back against the wall
}

function ceiling(b) {
  b.box("plaster", [14, 0.1, 9], [0, CEIL + 0.05, 0], { color: "#f6f4ef" });
  const spots = [];
  for (let x = -6; x <= 2; x += 2) for (const z of [0, 2.2]) spots.push([x, z]);
  for (const [x, z] of [[-6, -3], [-3.4, -3], [-1.5, -3], [0.2, -3.3], [1.7, -3.3], [3.8, 0.9], [5.9, 0.9], [3.8, 3.4], [5.9, 3.4], [3.8, -1.2], [5.9, -1.2], [3.8, -3.4], [5.9, -3.4]]) spots.push([x, z]);
  for (const [x, z] of spots) {
    b.cyl("matte", 0.07, 0.012, [x, CEIL - 0.004, z], { color: "#dcd8cf", seg: 12 });
    b.cyl("glow", 0.048, 0.014, [x, CEIL - 0.006, z], { color: "#fff0d8", seg: 10 });
  }
}

function hall(b) {
  // lounge, facing the media wall
  b.at([-4.4, 0.021, 2.3], 0, () => rug(b, 3.7, 3.0, "#d8d2c5", { border: "#e7e2d7" }));
  b.at([-2.85, 0.02, 2.3], -PI / 2, () => sofa(b, { w: 2.8, color: "#d5cdbf", cushion: "#ddd6c9", p1: "#8e9f93", p2: "#c08a6a", shadowY: 0.03 }));
  b.at([-4.65, 0.02, 2.3], PI / 2, () => coffeeTable(b, 1.25, 0.66, { shadowY: 0.03 }));
  b.at([-4.9, 0.02, 0.25], 0.35, () => armchair(b, { shadowY: 0.03 }));
  b.at([-4.9, 0.02, 4.0], PI - 0.4, () => armchair(b, { color: "#b9c2b4", mat: "fabric", shadowY: 0.03 }));
  b.at([-2.9, 0.02, 4.05], 0, () => floorLamp(b));
  b.at([-6.897, 0, 2.3], PI / 2, () => {
    b.box("wood", [3.4, 2.5, 0.03], [0, 1.27, 0.015], { color: P.walnutDark, uvRot: true });
    for (let i = 1; i < 22; i++) b.box("matte", [0.008, 2.5, 0.004], [-1.7 + i * 0.155, 1.27, 0.032], { color: "#3b281d" });
    b.at([0, 0.02, 0.03], 0, () => cabinets(b, 2.6, { h: 0.44, d: 0.42, color: "#e6dfd1", doors: 4, topColor: P.walnut }));
    b.at([0, 0.72, 0.1], 0, () => monitor(b, 1.55, { glow: "#090b0e", glow2: "#141a21" }));
    b.at([-1.05, 0.48, 0.2], 0, () => books(b, 0.3, { h: 0.2 }));
    b.cyl("gloss", 0.07, 0.24, [1.05, 0.6, 0.22], { rTop: 0.04, color: "#e9e4da", seg: 14 });
  });
  // dining, between the lounge and the bedrooms
  b.shadow(1.7, 2.8, [0.4, 0.023, 2.15]);
  b.at([0.4, 0.02, 2.15], 0, () => {
    b.rbox("wood", [0.98, 0.045, 2.1], [0, 0.745, 0], { color: P.oak, r: 0.018, seg: 1, uvRot: true });
    legs(b, 0.78, 1.86, 0.72, "wood", P.oak, 0.03);
    b.cyl("gloss", 0.09, 0.26, [0, 0.9, 0.1], { rTop: 0.05, color: "#33454d", seg: 14 });
    b.cyl("gloss", 0.15, 0.05, [0.05, 0.795, -0.5], { rTop: 0.19, color: "#eee9df", seg: 18 });
    for (const z of [-0.66, 0, 0.66]) {
      b.at([-0.66, 0, z], PI / 2, () => chair(b, { seat: "#d9d1c2", seatMat: "fabric" }));
      b.at([0.66, 0, z], -PI / 2, () => chair(b, { seat: "#d9d1c2", seatMat: "fabric" }));
    }
    for (const z of [-0.5, 0.5]) b.at([0, 0, z], 0, () => pendant(b, 1.58, { ceil: CEIL, r: 0.2, color: P.brass }));
  });
  b.at([2.43, 0.02, 3.05], -PI / 2, () => {
    cabinets(b, 1.9, { h: 0.74, d: 0.4, color: P.oak, mat: "wood", doors: 4, topColor: P.oak });
    b.at([0.6, 0.79, 0.2], 0, () => tableLamp(b));
    b.at([-0.45, 0.79, 0.2], 0, () => books(b, 0.34, { h: 0.2 }));
    b.at([0, 1.62, 0.07], 0, () => art(b, 1.15, 0.8, ["#e9e2d3", "#93a59b", "#c98f6c"]));
  });
  b.at([1.85, 0.02, 3.95], 0, () => plant(b, { h: 1.75, spread: 0.5, n: 30 }));
  b.at([-2.25, 0, 4.34], PI, () => drapes(b, 8.5, { h: 2.66, color: "#ebe6dc" }));
  b.at([-6.45, 0.02, -0.9], 0, () => plant(b, { h: 1.3, spread: 0.4, n: 22, pot: "#3a3a3a" }));
  // out on the balcony
  b.at([-3.6, 0, 5.25], PI - 0.3, () => armchair(b, { color: "#cfc8ba", mat: "fabric", shadowY: 0.012 }));
  b.at([-1.9, 0, 5.3], PI + 0.3, () => armchair(b, { color: "#cfc8ba", mat: "fabric", shadowY: 0.012 }));
  b.at([-2.75, 0, 5.45], 0, () => sideTable(b, { h: 0.42, shadowY: 0.012 }));
  for (const x of [-6.5, 0.3, 6.4]) b.at([x, 0, 5.55], 0, () => plant(b, { h: 1.0, spread: 0.34, n: 16, pot: "#8d877c", potR: 0.2 }));
}

function kitchen(b) {
  b.at([-4.75, 0.02, -4.38], 0, () => cabinets(b, 4.4, { color: C.sageK, topColor: "#f1efe9" }));
  b.box("tile", [4.4, 0.56, 0.012], [-4.75, 1.24, -4.392], { color: "#efece4" });
  // wall units either side of the extractor
  for (const [x, w] of [[-6.1, 1.7], [-3.75, 0.75]]) {
    b.box("matte", [w, 0.72, 0.34], [x, 1.9, -4.22], { color: C.sageK });
    b.box("matte", [0.006, 0.68, 0.004], [x, 1.9, -4.048], { color: "#4b5547" });
  }
  b.box("matte", [0.92, 0.1, 0.5], [-4.6, 1.58, -4.14], { color: "#1f2022" });
  b.box("matte", [0.36, 1.12, 0.3], [-4.6, 2.19, -4.24], { color: "#1f2022" });
  b.box("gloss", [0.78, 0.008, 0.5], [-4.6, 0.948, -4.08], { color: "#0e0f10" });
  for (const [x, z] of [[-4.78, -4.18], [-4.42, -4.18], [-4.78, -3.97], [-4.42, -3.97]]) b.cyl("matte", 0.075, 0.003, [x, 0.954, z], { color: "#2c2e31", seg: 16 });
  b.box("metal", [0.72, 0.01, 0.44], [-6.1, 0.947, -4.08], { color: P.steel });
  b.box("matte", [0.62, 0.006, 0.34], [-6.1, 0.951, -4.08], { color: "#7b7f83" });
  b.cyl("metal", 0.014, 0.3, [-6.1, 1.09, -4.31], { color: P.brass, seg: 8 });
  b.cyl("metal", 0.011, 0.16, [-6.1, 1.23, -4.24], { color: P.brass, seg: 8, rot: [PI / 2, 0, 0] });
  // fridge at the end of the run
  b.box("metal", [0.82, 2.06, 0.68], [-2.87, 1.05, -4.05], { color: "#b9bcbf" });
  b.box("matte", [0.006, 2.0, 0.004], [-2.87, 1.05, -3.708], { color: "#6f7376" });
  for (const s of [-1, 1]) b.box("metal", [0.016, 0.7, 0.03], [-2.87 + s * 0.05, 1.25, -3.69], { color: "#8a8e92" });
  // open shelves on the side wall
  b.at([-6.9, 0, -2.6], PI / 2, () => {
    for (const y of [1.32, 1.7]) b.box("wood", [1.7, 0.035, 0.24], [0, y, 0.12], { color: P.oak });
    for (const [x, h, c] of [[-0.6, 0.2, "#e9e4da"], [-0.4, 0.14, "#93a59b"], [-0.15, 0.24, "#d8c9a8"], [0.3, 0.12, "#f2efe8"], [0.55, 0.18, "#33454d"]]) b.cyl("gloss", 0.05, h, [x, 1.34 + h / 2, 0.12], { color: c, seg: 12 });
    b.at([-0.7, 1.72, 0.12], 0, () => books(b, 0.5, { h: 0.2 }));
    b.at([0.5, 1.72, 0.12], 0, () => plant(b, { h: 0.3, spread: 0.14, n: 9, leaf: 0.18, potR: 0.06, potH: 0.11 }));
  });
  // island with a stone top
  b.shadow(3.0, 1.5, [-4.6, 0.023, -2.3]);
  b.at([-4.6, 0.02, -2.35], 0, () => {
    b.box("wood", [2.4, 0.86, 0.78], [0, 0.45, 0], { color: P.walnut, uvRot: true });
    b.box("matte", [2.32, 0.08, 0.7], [0, 0.04, 0], { color: "#19191a" });
    b.box("gloss", [2.7, 0.05, 1.0], [0, 0.905, 0.04], { color: "#f1efe9" });
    b.cyl("gloss", 0.15, 0.07, [0.55, 0.965, 0.0], { rTop: 0.21, color: "#eee9df", seg: 20 });
    for (const [x, z, c] of [[0.5, 0.02, "#c9573f"], [0.6, -0.04, "#d99a3c"], [0.57, 0.06, "#8fa35a"]]) b.sph("matte", 0.045, [x, 1.01, z], { color: c, seg: 10, segH: 7 });
    b.box("wood", [0.42, 0.025, 0.28], [-0.6, 0.943, -0.05], { color: P.walnutDark, rot: [0, 0.2, 0] });
    for (const x of [-0.8, 0, 0.8]) {
      b.at([x, 0, 0.78], PI, () => stool(b, { color: "#c9b79c" }));
      b.at([x, 0, 0], 0, () => pendant(b, 1.62, { ceil: CEIL, r: 0.13, color: P.black }));
    }
  });
}

function foyer(b) {
  b.at([-1.5, 0.021, -2.95], 0, () => rug(b, 1.0, 2.3, "#b9ad9a", { border: "#cfc5b4" }));
  b.at([-0.67, 0.02, -2.75], -PI / 2, () => {
    b.shadow(1.4, 0.7, [0, 0.008, 0.18]);
    b.box("wood", [1.15, 0.04, 0.32], [0, 0.82, 0.16], { color: P.walnut });
    b.at([0, 0, 0.16], 0, () => legs(b, 1.05, 0.24, 0.8, "metal", P.black, 0.012));
    b.at([0.34, 0.84, 0.16], 0, () => tableLamp(b));
    b.cyl("gloss", 0.1, 0.03, [-0.3, 0.855, 0.16], { rTop: 0.13, color: "#e9e4da", seg: 16 });
    b.cyl("metal", 0.4, 0.02, [0, 1.6, 0.012], { color: P.brass, seg: 36, rot: [PI / 2, 0, 0] });
    b.cyl("mirror", 0.38, 0.022, [0, 1.6, 0.014], { color: "#ffffff", seg: 36, rot: [PI / 2, 0, 0] });
  });
  b.at([-2.33, 0.02, -2.9], PI / 2, () => {
    b.shadow(1.5, 0.8, [0, 0.008, 0.2]);
    b.box("wood", [1.3, 0.05, 0.38], [0, 0.44, 0.2], { color: P.oak });
    b.at([0, 0, 0.2], 0, () => legs(b, 1.18, 0.28, 0.42, "wood", P.oak, 0.02));
    b.rbox("fabric", [0.7, 0.07, 0.34], [-0.25, 0.5, 0.2], { color: "#cfc7b8", r: 0.025, seg: 1 });
    b.box("wood", [1.3, 0.09, 0.02], [0, 1.72, 0.01], { color: P.oak });
    for (const x of [-0.45, -0.15, 0.15, 0.45]) b.cyl("metal", 0.012, 0.07, [x, 1.72, 0.05], { color: P.brass, seg: 8, rot: [PI / 2, 0, 0] });
    b.rbox("fabric", [0.34, 0.85, 0.09], [0.15, 1.3, 0.09], { color: "#5b6b72", r: 0.04, seg: 1 });
    b.rbox("fabric", [0.3, 0.6, 0.08], [-0.45, 1.42, 0.08], { color: "#c9a27c", r: 0.035, seg: 1 });
  });
  b.at([-1.5, 0, -2.9], 0, () => pendant(b, 2.1, { ceil: CEIL, r: 0.2, color: "#e9e4da", mat: "gloss" }));
}

function bedroom1(b) {
  b.at([4.85, 0.021, 1.7], 0, () => rug(b, 3.3, 2.5, "#d5cec0"));
  b.at([4.85, 0.02, -0.08], 0, () => bed(b, { w: 1.8, head: "#bfb4a2", accent: "#8fa39a", shadowY: 0.03 }));
  b.at([3.62, 0.02, 0.18], 0, () => nightstand(b));
  b.at([6.08, 0.02, 0.18], 0, () => nightstand(b));
  b.at([4.85, 1.72, -0.132], 0, () => art(b, 1.4, 0.55, ["#ece6da", "#b8c2b6", "#c98f6c"]));
  b.at([2.57, 0.02, 2.95], PI / 2, () => wardrobe(b, { w: 2.5, h: 2.5, doors: 4, color: "#ece7dd" }));
  b.at([6.15, 0.02, 3.55], PI + 0.6, () => armchair(b, { color: "#a9b6a4", mat: "fabric", shadowY: 0.03 }));
  b.at([5.35, 0.02, 3.95], 0, () => sideTable(b, { shadowY: 0.03 }));
  b.at([4.75, 0, 4.34], PI, () => drapes(b, 3.5, { h: 2.66, color: "#e3ddd0" }));
}

function bedroom2(b) {
  b.at([5.3, 0.021, -2.9], 0, () => rug(b, 2.6, 2.0, "#cfc6b6"));
  b.at([5.3, 0.02, -4.38], 0, () => bed(b, { w: 1.5, head: "#a9b3a6", accent: P.clay, shadowY: 0.03 }));
  b.at([6.42, 0.02, -4.12], 0, () => nightstand(b, { color: P.oak }));
  b.at([4.2, 0.02, -4.15], 0, () => floorLamp(b));
  b.at([5.3, 1.7, -4.398], 0, () => art(b, 0.9, 0.6, ["#e9e2d3", "#c9a27c", "#33454d"]));
  b.at([2.57, 0.02, -3.3], PI / 2, () => wardrobe(b, { w: 2.0, h: 2.5, doors: 3, color: "#ece7dd" }));
  // desk under two shelves
  b.at([5.35, 0.02, -0.27], PI, () => {
    b.shadow(1.7, 1.0, [0, 0.008, 0.35]);
    b.box("wood", [1.5, 0.04, 0.62], [0, 0.74, 0.31], { color: P.oak });
    b.at([0, 0, 0.31], 0, () => legs(b, 1.4, 0.52, 0.72, "metal", P.black, 0.014));
    b.at([0.1, 0.76, 0.16], 0, () => monitor(b, 0.62));
    b.at([-0.55, 0.76, 0.2], 0, () => tableLamp(b, { color: "#33454d" }));
    b.box("matte", [0.42, 0.012, 0.15], [0.1, 0.766, 0.42], { color: "#e6e2da" });
    for (const y of [1.45, 1.85]) b.box("wood", [1.5, 0.03, 0.22], [0, y, 0.11], { color: P.oak });
    b.at([-0.68, 1.465, 0.11], 0, () => books(b, 0.7, { h: 0.22 }));
    b.at([0.1, 1.865, 0.11], 0, () => books(b, 0.5, { h: 0.2 }));
    b.at([0.5, 1.465, 0.11], 0, () => plant(b, { h: 0.28, spread: 0.13, n: 8, leaf: 0.17, potR: 0.055, potH: 0.1 }));
    b.at([0.05, 0, 0.85], PI, () => chair(b, { seat: "#5b6b72", seatMat: "fabric" }));
  });
}

function washroom(b) {
  const tile = { floor: 0, mat: "tile", color: "#f1f0ec", t: 0.014 };
  b.box("tile", [3.0, 0.014, 3.0], [0.95, 0.027, -2.93], { color: "#dcd9d1" });
  lining(b, [-0.54, -4.4], [2.44, -4.4], { ...tile, y1: CEIL });
  lining(b, [-0.54, -3.36], [-0.54, -4.4], { ...tile, y1: CEIL });
  lining(b, [2.44, -4.4], [2.44, -3.36], { ...tile, y1: CEIL });
  lining(b, [-0.54, -1.47], [-0.54, -3.36], { ...tile, y1: 1.2 });
  lining(b, [2.44, -3.36], [2.44, -1.47], { ...tile, y1: 1.2 });
  // walk-in shower across the back
  b.box("tile", [2.96, 0.02, 1.02], [0.95, 0.04, -3.88], { color: "#9aa0a0" });
  b.box("glass", [2.0, 2.0, 0.012], [0.47, 1.05, -3.36], { color: "#ffffff" });
  for (const y of [0.05, 2.05]) b.box("metal", [2.0, 0.02, 0.03], [0.47, y, -3.36], { color: P.brass });
  b.cyl("metal", 0.012, 0.4, [0.6, 2.6, -3.9], { color: P.brass, seg: 8 });
  b.cyl("metal", 0.16, 0.015, [0.6, 2.4, -3.9], { color: P.brass, seg: 20 });
  b.cyl("metal", 0.045, 0.03, [-0.5, 1.12, -3.9], { color: P.brass, seg: 12, rot: [0, 0, PI / 2] });
  b.box("gloss", [0.5, 0.02, 0.12], [1.9, 1.17, -4.32], { color: "#e6e4df" });
  for (const [x, h, c] of [[1.75, 0.2, "#d8c9a8"], [1.9, 0.16, "#6f8f86"], [2.04, 0.22, "#f2efe8"]]) b.cyl("gloss", 0.03, h, [x, 1.18 + h / 2, -4.32], { color: c, seg: 10 });
  // floating vanity
  b.at([2.426, 0.02, -2.4], -PI / 2, () => {
    b.shadow(1.4, 0.8, [0, 0.012, 0.25]);
    b.box("wood", [1.2, 0.4, 0.48], [0, 0.65, 0.24], { color: P.oak });
    b.box("gloss", [1.24, 0.03, 0.5], [0, 0.865, 0.25], { color: "#f4f2ee" });
    b.cyl("gloss", 0.17, 0.12, [-0.15, 0.94, 0.25], { rTop: 0.21, color: "#f7f6f3", seg: 22 });
    b.cyl("metal", 0.014, 0.28, [-0.15, 1.02, 0.045], { color: P.brass, seg: 8 });
    b.cyl("metal", 0.011, 0.15, [-0.15, 1.15, 0.11], { color: P.brass, seg: 8, rot: [PI / 2, 0, 0] });
    b.cyl("metal", 0.4, 0.02, [-0.05, 1.62, 0.012], { color: P.brass, seg: 36, rot: [PI / 2, 0, 0] });
    b.cyl("mirror", 0.38, 0.022, [-0.05, 1.62, 0.014], { color: "#ffffff", seg: 36, rot: [PI / 2, 0, 0] });
    for (const x of [-0.58, 0.48]) b.cyl("glow", 0.035, 0.3, [x, 1.62, 0.07], { color: "#fff1d6", seg: 10 });
    b.rbox("fabric", [0.26, 0.07, 0.18], [0.36, 0.915, 0.14], { color: "#f3f0ea", r: 0.025, seg: 1 });
    b.at([0.5, 0.88, 0.36], 0, () => plant(b, { h: 0.3, spread: 0.13, n: 8, leaf: 0.18, potR: 0.055, potH: 0.1, pot: "#e9e4da" }));
  });
  // wc and towels
  b.at([-0.526, 0.02, -2.5], PI / 2, () => {
    b.shadow(0.7, 0.9, [0, 0.012, 0.32]);
    b.rbox("gloss", [0.38, 0.38, 0.17], [0, 0.72, 0.085], { color: "#f7f6f3", r: 0.03 });
    b.rbox("gloss", [0.36, 0.38, 0.52], [0, 0.22, 0.36], { color: "#f7f6f3", r: 0.11 });
    b.rbox("gloss", [0.37, 0.035, 0.44], [0, 0.425, 0.4], { color: "#fbfaf8", r: 0.015, seg: 1 });
  });
  b.cyl("metal", 0.01, 0.6, [2.39, 1.3, -1.82], { color: P.brass, seg: 6, rot: [PI / 2, 0, 0] });
  b.rbox("fabric", [0.03, 0.55, 0.26], [2.385, 1.04, -1.82], { color: "#e9e3d7", r: 0.012, seg: 1 });
  b.at([0.95, 0.034, -2.9], 0, () => rug(b, 0.9, 0.55, "#cfc8ba"));
}

export function buildFlat() {
  const b = new Builder(29);
  b.in("flat", () => corner(b, true));
  b.at([FLAT.x, 0, FLAT.z], 0, () => {
    b.in("flat", () => {
      shellInside(b);
      hall(b);
      kitchen(b);
      foyer(b);
      bedroom1(b);
      bedroom2(b);
      washroom(b);
    });
    b.in("roof", () => ceiling(b));
  });
  return b.build().parts;
}

/* ---------------------------------------------------------------------------
 * City textures
 * ------------------------------------------------------------------------ */
function canvasTexture(size, draw, aniso) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d"), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** one period of the street grid: a paved block ringed by pavement, with half a road on every side */
export function streetTexture(size, aniso, grid, road) {
  return canvasTexture(
    size,
    (g, S) => {
      const rand = mulberry(5);
      const m = (v) => (v / grid) * S;
      g.fillStyle = "#3b3e41";
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < S * 26; i++) {
        g.fillStyle = rand() > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(0,0,0,0.06)";
        g.fillRect(rand() * S, rand() * S, 1.5, 1.5);
      }
      const r = m(road / 2);
      // pavement and the block inside it
      g.fillStyle = "#a9a59c";
      g.fillRect(r, r, S - 2 * r, S - 2 * r);
      g.fillStyle = "#96928a";
      g.fillRect(r + m(3.2), r + m(3.2), S - 2 * r - m(6.4), S - 2 * r - m(6.4));
      g.strokeStyle = "rgba(60,58,54,0.22)";
      g.lineWidth = 1;
      for (let p = r; p <= S - r; p += m(2)) {
        g.beginPath();
        g.moveTo(p, r);
        g.lineTo(p, r + m(3.2));
        g.moveTo(p, S - r - m(3.2));
        g.lineTo(p, S - r);
        g.moveTo(r, p);
        g.lineTo(r + m(3.2), p);
        g.moveTo(S - r - m(3.2), p);
        g.lineTo(S - r, p);
        g.stroke();
      }
      // lane lines along both road axes (they sit on the tile's edges) and zebra crossings
      g.fillStyle = "rgba(236,232,220,0.85)";
      const w = Math.max(1, m(0.16));
      for (let p = r + m(4); p < S - r - m(4); p += m(5)) {
        g.fillRect(0, p, w, m(2.4));
        g.fillRect(S - w, p, w, m(2.4));
        g.fillRect(p, 0, m(2.4), w);
        g.fillRect(p, S - w, m(2.4), w);
      }
      for (let k = 0; k < 9; k++) {
        const o = m(0.7) + k * m(0.72);
        for (const e of [r + m(0.6), S - r - m(3.4)]) {
          g.fillRect(o, e, m(0.4), m(2.8));
          g.fillRect(S - o - m(0.4), e, m(0.4), m(2.8));
          g.fillRect(e, o, m(2.8), m(0.4));
          g.fillRect(e, S - o - m(0.4), m(2.8), m(0.4));
        }
      }
    },
    aniso,
  );
}

/** 8 x 8 windows; tiled over every building at 3.4 m x 3.2 m per window */
export function facadeTexture(aniso) {
  return canvasTexture(
    256,
    (g, S) => {
      const rand = mulberry(17);
      g.fillStyle = "#e9e6df";
      g.fillRect(0, 0, S, S);
      const cell = S / 8;
      for (let i = 0; i < 8; i++) {
        for (let j = 0; j < 8; j++) {
          const x = i * cell + 5;
          const y = j * cell + 6;
          const w = cell - 10;
          const h = cell - 13;
          const v = rand();
          const grad = g.createLinearGradient(0, y, 0, y + h);
          grad.addColorStop(0, v < 0.2 ? "#b7b2a6" : `rgb(${70 + v * 50},${96 + v * 50},${118 + v * 46})`);
          grad.addColorStop(1, v < 0.2 ? "#a39d90" : `rgb(${26 + v * 26},${36 + v * 30},${46 + v * 32})`);
          g.fillStyle = grad;
          g.fillRect(x, y, w, h);
          g.fillStyle = "rgba(20,22,24,0.55)";
          g.fillRect(x + w / 2 - 0.5, y, 1, h);
          g.fillStyle = "rgba(0,0,0,0.18)";
          g.fillRect(x, y + h, w, 2);
        }
      }
    },
    aniso,
  );
}
