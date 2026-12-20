import * as THREE from "three";
import { wallGeometry, wallAngle } from "./builder";

/**
 * Parametric furniture. Every piece is drawn in a local frame whose origin
 * sits on the floor and whose "front" faces local +z, then placed with
 * `b.at([x, FLOOR, z], rotationY, () => piece(b, …))`.
 */

export const P = {
  walnut: "#8a6045",
  walnutDark: "#5d4030",
  oak: "#f0e2cc",
  black: "#18191b",
  char: "#2a2c30",
  white: "#f4f2ec",
  linen: "#d9d2c4",
  linenLight: "#e8e3d8",
  sage: "#9eac98",
  clay: "#c08a6a",
  sand: "#cdbfa8",
  cognac: "#9a5a32",
  brass: "#b9975b",
  steel: "#c5c8cb",
  ink: "#27313a",
  warm: "#ffe6bf",
};

const BOOKS = ["#2f3e46", "#84a59d", "#f6bd60", "#f7ede2", "#a44a3f", "#52796f", "#cad2c5", "#3d405b", "#e07a5f", "#d9cfc1"];

export function rug(b, w, d, color, o = {}) {
  b.rbox("fabric", [w, 0.016, d], [0, 0.008, 0], { color, r: 0.006, seg: 1, ...o });
  if (o.border) b.box("fabric", [w - 0.3, 0.004, d - 0.3], [0, 0.018, 0], { color: o.border });
}

export function legs(b, w, d, h, mat, color, r = 0.02) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.cyl(mat, r, h, [sx * w * 0.5, h / 2, sz * d * 0.5], { color, seg: 8 });
}

export function books(b, len, o = {}) {
  let x = 0;
  while (x < len - 0.03) {
    const t = 0.022 + b.rand() * 0.03;
    const h = (o.h ?? 0.22) * (0.78 + b.rand() * 0.25);
    const dd = 0.14 + b.rand() * 0.05;
    const lean = b.rand() > 0.9 ? 0.12 : 0;
    b.box("matte", [t, h, dd], [x + t / 2, h / 2, 0], { color: BOOKS[(b.rand() * BOOKS.length) | 0], rot: [0, 0, -lean] });
    x += t + 0.003 + lean * 0.05;
  }
}

/** framed abstract print; local +z points out of the wall, origin at the centre of the frame */
export function art(b, w, h, colors, o = {}) {
  b.box("matte", [w, h, 0.03], [0, 0, 0.015], { color: o.frame ?? P.black });
  b.box("matte", [w - 0.05, h - 0.05, 0.004], [0, 0, 0.032], { color: "#f1ede4" });
  const iw = w - 0.2;
  const ih = h - 0.2;
  b.box("matte", [iw, ih, 0.004], [0, 0, 0.035], { color: colors[0] });
  if (colors[1]) b.box("matte", [iw * 0.55, ih * 0.6, 0.004], [-iw * 0.12, -ih * 0.2, 0.037], { color: colors[1] });
  if (colors[2]) b.cyl("matte", Math.min(iw, ih) * 0.22, 0.004, [iw * 0.16, ih * 0.16, 0.039], { color: colors[2], rot: [Math.PI / 2, 0, 0], seg: 22 });
}

export function plant(b, o = {}) {
  const h = o.h ?? 1.5;
  const spread = o.spread ?? 0.42;
  const n = o.n ?? 26;
  const pr = o.potR ?? 0.19;
  const ph = o.potH ?? 0.36;
  b.cyl(o.potMat ?? "matte", pr * 0.82, ph, [0, ph / 2, 0], { rTop: pr, color: o.pot ?? "#d9d3c8", seg: 16 });
  b.cyl("matte", pr * 0.94, 0.02, [0, ph - 0.012, 0], { color: "#3a2e24", seg: 16 });
  if (h > 0.6) b.cyl("wood", 0.016, h * 0.6, [0, ph + h * 0.3, 0], { color: "#6c4f39", seg: 6, rTop: 0.01 });
  const cy = ph + h * (h > 0.6 ? 0.68 : 0.5);
  for (let i = 0; i < n; i++) {
    const a = b.rand() * Math.PI * 2;
    const e = Math.acos(b.rand() * 1.6 - 0.6);
    const rr = 0.45 + b.rand() * 0.55;
    const s = (o.leaf ?? 0.46) * (0.7 + b.rand() * 0.5);
    const g = 0.62 + b.rand() * 0.5;
    b.add("leaf", new THREE.PlaneGeometry(s, s), {
      uv: "native",
      pos: [Math.cos(a) * Math.sin(e) * spread * rr, cy + Math.cos(e) * h * 0.3 * rr, Math.sin(a) * Math.sin(e) * spread * rr],
      rot: [b.rand() * 3, b.rand() * 6, b.rand() * 3],
      color: new THREE.Color(0.55 * g, 0.86 * g, 0.5 * g),
    });
  }
}

export function tableLamp(b, o = {}) {
  const c = o.color ?? "#e7e1d6";
  b.cyl("gloss", 0.075, 0.16, [0, 0.08, 0], { rTop: 0.035, color: c, seg: 14 });
  b.cyl("metal", 0.008, 0.14, [0, 0.23, 0], { color: P.brass, seg: 6 });
  b.cyl("glow", 0.14, 0.2, [0, 0.38, 0], { rTop: 0.1, color: o.glow ?? "#ffe9c6", seg: 16, open: true });
}

export function floorLamp(b, o = {}) {
  b.cyl("metal", 0.14, 0.02, [0, 0.01, 0], { color: P.black, seg: 18 });
  b.cyl("metal", 0.012, 1.45, [0, 0.74, 0], { color: P.black, seg: 6 });
  b.cyl("glow", 0.2, 0.28, [0, 1.56, 0], { rTop: 0.15, color: o.glow ?? "#ffe7c0", seg: 18, open: true });
}

/** dome pendant hung from the ceiling; origin on the floor, y = height of the shade */
export function pendant(b, y, o = {}) {
  const r = o.r ?? 0.22;
  const top = o.ceil ?? 2.8;
  b.cyl("metal", 0.004, top - y - 0.1, [0, (top + y + 0.1) / 2, 0], { color: P.black, seg: 5 });
  b.cyl(o.mat ?? "metal", r, r * 0.62, [0, y + r * 0.31, 0], { rTop: r * 0.18, color: o.color ?? P.black, seg: 20, open: true });
  b.sph("glow", r * 0.34, [0, y + r * 0.1, 0], { color: o.glow ?? "#fff0d4", seg: 10, segH: 6 });
}

export function bed(b, o = {}) {
  const w = o.w ?? 1.8;
  const l = o.l ?? 2.05;
  const frame = o.frame ?? P.walnut;
  b.shadow(w + 0.6, l + 0.6, [0, o.shadowY ?? 0.02, l / 2]);
  b.box("wood", [w + 0.1, 0.2, l + 0.05], [0, 0.24, l / 2 + 0.03], { color: frame });
  for (const sx of [-1, 1]) for (const z of [0.1, l - 0.04]) b.box("wood", [0.07, 0.14, 0.07], [sx * (w / 2 - 0.02), 0.07, z], { color: frame });
  b.rbox(o.headMat ?? "fabric", [w + 0.22, 1.08, 0.12], [0, 0.6, 0.06], { color: o.head ?? P.sand, r: 0.04 });
  b.rbox("fabric", [w, 0.24, l - 0.12], [0, 0.46, l / 2 + 0.08], { color: "#f6f4ef", r: 0.07 });
  b.rbox("fabric", [w + 0.1, 0.12, l * 0.62], [0, 0.61, l - l * 0.31 + 0.05], { color: o.duvet ?? P.linenLight, r: 0.055 });
  b.rbox("fabric", [w + 0.1, 0.075, 0.34], [0, 0.665, l * 0.385], { color: "#faf8f4", r: 0.03 });
  for (const sx of [-1, 1]) {
    b.rbox("fabric", [w * 0.43, 0.17, 0.42], [sx * w * 0.245, 0.66, 0.34], { color: "#fbfaf7", rot: [-0.32, 0, 0], r: 0.075 });
    b.rbox("fabric", [w * 0.4, 0.15, 0.38], [sx * w * 0.245, 0.74, 0.25], { color: o.duvet ?? P.linenLight, rot: [-0.85, 0, 0], r: 0.07 });
  }
  b.rbox("fabric", [0.5, 0.2, 0.14], [0, 0.74, 0.52], { color: o.accent ?? P.sage, rot: [-0.5, 0, 0], r: 0.06 });
  b.rbox("fabric", [w + 0.14, 0.045, 0.6], [0, 0.69, l - 0.42], { color: o.accent ?? P.sage, r: 0.02, seg: 1 });
}

export function nightstand(b, o = {}) {
  const c = o.color ?? P.walnut;
  b.shadow(0.8, 0.7, [0, 0.02, 0]);
  b.box("wood", [0.5, 0.36, 0.4], [0, 0.34, 0], { color: c });
  legs(b, 0.4, 0.3, 0.16, "wood", c, 0.016);
  b.box("matte", [0.46, 0.006, 0.006], [0, 0.34, 0.201], { color: "#22190f" });
  for (const y of [0.25, 0.43]) b.cyl("metal", 0.012, 0.02, [0, y, 0.21], { color: P.brass, rot: [Math.PI / 2, 0, 0], seg: 8 });
  b.at([0.05, 0.52, -0.02], 0, () => tableLamp(b, o.lamp));
  b.box("matte", [0.15, 0.025, 0.2], [-0.14, 0.533, 0.06], { color: BOOKS[(b.rand() * 6) | 0], rot: [0, 0.2, 0] });
}

export function wardrobe(b, o = {}) {
  const w = o.w ?? 1.7;
  const h = o.h ?? 2.3;
  const d = o.d ?? 0.6;
  const n = o.doors ?? 3;
  b.shadow(w + 0.3, d + 0.5, [0, 0.01, d / 2]);
  b.box(o.mat ?? "matte", [w, h - 0.06, d], [0, 0.06 + (h - 0.06) / 2, d / 2], { color: o.color ?? "#ece8df" });
  b.box("matte", [w - 0.04, 0.06, d - 0.05], [0, 0.03, d / 2 - 0.02], { color: "#1e1e1e" });
  for (let i = 1; i < n; i++) b.box("matte", [0.006, h - 0.1, 0.004], [-w / 2 + (w * i) / n, 0.06 + (h - 0.06) / 2, d + 0.001], { color: "#3a3630" });
  for (let i = 0; i < n; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    b.box("metal", [0.012, 0.22, 0.02], [-w / 2 + (w * (i + 0.5)) / n + side * (w / n / 2 - 0.05), 1.05, d + 0.012], { color: o.handle ?? P.brass });
  }
}

export function sofa(b, o = {}) {
  const w = o.w ?? 2.3;
  const D = 0.95;
  const c = o.color ?? P.linen;
  const seats = o.seats ?? 3;
  b.shadow(w + 0.6, D + 0.6, [0, o.shadowY ?? 0.02, 0]);
  b.rbox("fabric", [w, 0.26, D], [0, 0.25, 0], { color: c, r: 0.06 });
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) b.cyl("wood", 0.024, 0.13, [sx * (w / 2 - 0.1), 0.065, sz * (D / 2 - 0.1)], { color: P.walnutDark, seg: 8 });
    b.rbox("fabric", [0.2, 0.46, D], [sx * (w / 2 - 0.1), 0.47, 0], { color: c, r: 0.085 });
  }
  b.rbox("fabric", [w - 0.36, 0.5, 0.2], [0, 0.6, -D / 2 + 0.11], { color: c, r: 0.085 });
  const inner = w - 0.42;
  const sw = inner / seats;
  for (let i = 0; i < seats; i++) {
    const x = -inner / 2 + sw * (i + 0.5);
    b.rbox("fabric", [sw - 0.015, 0.17, 0.7], [x, 0.455, 0.09], { color: o.cushion ?? c, r: 0.065 });
    b.rbox("fabric", [sw - 0.03, 0.42, 0.2], [x, 0.74, -0.2], { color: o.cushion ?? c, rot: [-0.2, 0, 0], r: 0.085 });
  }
  if (o.pillows !== false) {
    b.rbox("fabric", [0.42, 0.4, 0.15], [-inner / 2 + 0.2, 0.72, -0.02], { color: o.p1 ?? P.sage, rot: [-0.35, 0.3, 0], r: 0.065 });
    b.rbox("fabric", [0.4, 0.38, 0.14], [inner / 2 - 0.2, 0.71, -0.02], { color: o.p2 ?? P.clay, rot: [-0.35, -0.35, 0], r: 0.065 });
  }
}

export function armchair(b, o = {}) {
  const c = o.color ?? P.cognac;
  const mat = o.mat ?? "leather";
  const w = 0.84;
  const D = 0.84;
  b.shadow(w + 0.5, D + 0.5, [0, o.shadowY ?? 0.02, 0]);
  // slim timber frame
  for (const sx of [-1, 1]) {
    b.box("wood", [0.035, 0.56, 0.05], [sx * (w / 2 - 0.02), 0.28, D / 2 - 0.05], { color: P.walnutDark, uvRot: true });
    b.box("wood", [0.035, 0.62, 0.05], [sx * (w / 2 - 0.02), 0.31, -D / 2 + 0.05], { color: P.walnutDark, uvRot: true });
    b.box("wood", [0.04, 0.03, D - 0.05], [sx * (w / 2 - 0.02), 0.56, 0], { color: P.walnutDark, uvRot: true });
  }
  b.rbox(mat, [w - 0.1, 0.16, D - 0.14], [0, 0.36, 0.02], { color: c, r: 0.06 });
  b.rbox(mat, [w - 0.1, 0.58, 0.16], [0, 0.66, -D / 2 + 0.13], { color: c, rot: [-0.24, 0, 0], r: 0.07 });
  b.rbox(mat, [w - 0.24, 0.1, 0.3], [0, 0.47, 0.16], { color: c, r: 0.045 });
}

export function chair(b, o = {}) {
  const c = o.color ?? P.walnut;
  b.shadow(0.7, 0.7, [0, o.shadowY ?? 0.01, 0]);
  legs(b, 0.38, 0.36, 0.45, "wood", c, 0.017);
  b.rbox(o.seatMat ?? "leather", [0.44, 0.05, 0.42], [0, 0.47, 0], { color: o.seat ?? P.cognac, r: 0.02, seg: 1 });
  for (const sx of [-1, 1]) b.cyl("wood", 0.015, 0.42, [sx * 0.19, 0.69, -0.2], { color: c, seg: 8, rot: [-0.1, 0, 0] });
  b.rbox("wood", [0.44, 0.16, 0.03], [0, 0.84, -0.22], { color: c, rot: [-0.1, 0, 0], r: 0.012, seg: 1 });
}

export function stool(b, o = {}) {
  const h = o.h ?? 0.66;
  b.shadow(0.6, 0.6, [0, 0.01, 0]);
  legs(b, 0.3, 0.3, h, "metal", P.black, 0.012);
  b.cyl("metal", 0.15, 0.012, [0, h * 0.35, 0], { color: P.black, seg: 4, open: true, rot: [0, Math.PI / 4, 0] });
  b.cyl(o.mat ?? "leather", 0.19, 0.06, [0, h + 0.03, 0], { color: o.color ?? P.cognac, seg: 18 });
}

export function coffeeTable(b, w = 1.1, d = 0.6, o = {}) {
  b.shadow(w + 0.4, d + 0.4, [0, o.shadowY ?? 0.02, 0]);
  b.rbox("wood", [w, 0.05, d], [0, 0.36, 0], { color: o.color ?? P.walnut, r: 0.02, seg: 1 });
  b.box("wood", [w - 0.14, 0.03, d - 0.14], [0, 0.14, 0], { color: o.color ?? P.walnut });
  legs(b, w - 0.12, d - 0.12, 0.34, "metal", P.black, 0.012);
  b.box("matte", [0.3, 0.03, 0.22], [-0.25, 0.4, 0.04], { color: "#e9e2d2", rot: [0, 0.25, 0] });
  b.box("matte", [0.26, 0.025, 0.19], [-0.25, 0.428, 0.04], { color: "#33454d", rot: [0, 0.05, 0] });
  b.cyl("gloss", 0.11, 0.05, [0.27, 0.41, -0.05], { rTop: 0.14, color: "#e8e3d9", seg: 16 });
}

export function sideTable(b, o = {}) {
  const h = o.h ?? 0.5;
  b.shadow(0.6, 0.6, [0, o.shadowY ?? 0.02, 0]);
  b.cyl(o.mat ?? "wood", 0.22, 0.03, [0, h, 0], { color: o.color ?? P.walnut, seg: 20 });
  b.cyl("metal", 0.012, h, [0, h / 2, 0], { color: P.black, seg: 6 });
  b.cyl("metal", 0.15, 0.015, [0, 0.008, 0], { color: P.black, seg: 16 });
}

/** base cabinets with a worktop; origin at the centre of the back edge */
export function cabinets(b, len, o = {}) {
  const d = o.d ?? 0.6;
  const h = o.h ?? 0.88;
  const c = o.color ?? "#5f6c5d";
  const n = o.doors ?? Math.max(1, Math.round(len / 0.55));
  b.box(o.mat ?? "matte", [len, h - 0.1, d], [0, 0.1 + (h - 0.1) / 2, d / 2], { color: c });
  b.box("matte", [len - 0.02, 0.1, d - 0.07], [0, 0.05, d / 2 - 0.035], { color: "#19191a" });
  for (let i = 1; i < n; i++) b.box("matte", [0.006, h - 0.14, 0.004], [-len / 2 + (len * i) / n, 0.1 + (h - 0.1) / 2, d + 0.001], { color: "#2b3129" });
  for (let i = 0; i < n; i++) b.box("metal", [0.16, 0.012, 0.022], [-len / 2 + (len * (i + 0.5)) / n, h - 0.1, d + 0.012], { color: P.brass });
  if (o.top !== false) b.box("gloss", [len + 0.02, 0.04, d + 0.03], [0, h + 0.02, d / 2 + 0.005], { color: o.topColor ?? "#f1efe9" });
}

export function officeChair(b, o = {}) {
  const c = o.color ?? P.black;
  b.shadow(0.8, 0.8, [0, o.shadowY ?? 0.02, 0]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    b.box("metal", [0.04, 0.03, 0.3], [Math.sin(a) * 0.15, 0.06, Math.cos(a) * 0.15], { color: P.black, rot: [0, a, 0] });
    b.sph("matte", 0.03, [Math.sin(a) * 0.3, 0.03, Math.cos(a) * 0.3], { color: "#111", seg: 8, segH: 6 });
  }
  b.cyl("metal", 0.025, 0.36, [0, 0.25, 0], { color: P.steel, seg: 8 });
  b.rbox("leather", [0.5, 0.1, 0.48], [0, 0.48, 0.02], { color: c, r: 0.045 });
  b.rbox("leather", [0.48, o.tall ? 0.78 : 0.56, 0.1], [0, o.tall ? 0.95 : 0.84, -0.24], { color: c, rot: [-0.14, 0, 0], r: 0.045 });
  if (o.accent) {
    b.rbox("leather", [0.1, 0.7, 0.03], [-0.17, 0.95, -0.19], { color: o.accent, rot: [-0.14, 0, 0], r: 0.012, seg: 1 });
    b.rbox("leather", [0.1, 0.7, 0.03], [0.17, 0.95, -0.19], { color: o.accent, rot: [-0.14, 0, 0], r: 0.012, seg: 1 });
    b.rbox("leather", [0.3, 0.18, 0.1], [0, 1.36, -0.3], { color: c, rot: [-0.14, 0, 0], r: 0.04 });
  }
  for (const sx of [-1, 1]) {
    b.box("metal", [0.03, 0.2, 0.03], [sx * 0.27, 0.6, 0], { color: P.black });
    b.rbox("matte", [0.06, 0.03, 0.26], [sx * 0.27, 0.71, 0.02], { color: "#1c1c1c", r: 0.012, seg: 1 });
  }
}

/** monitor on a stand, screen facing +z; origin on the desk surface */
export function monitor(b, w = 0.62, o = {}) {
  const h = w * 0.5625;
  b.box("metal", [0.2, 0.012, 0.16], [0, 0.006, -0.02], { color: P.black });
  b.box("metal", [0.03, 0.2, 0.03], [0, 0.1, -0.05], { color: P.black });
  b.box("gloss", [w, h, 0.02], [0, 0.14 + h / 2, 0], { color: "#0d0e10" });
  b.box("glow", [w - 0.024, h - 0.024, 0.004], [0, 0.14 + h / 2, 0.011], { color: o.glow ?? "#8fb7e8", color2: o.glow2 ?? "#dfe9f5" });
  (o.blocks ?? []).forEach(([x, y, bw, bh, c]) => b.box("glow", [bw * w, bh * h, 0.003], [x * w, 0.14 + h / 2 + y * h, 0.014], { color: c }));
}

/** two bunched curtain panels + rod; origin on the floor under the window centre, +z into the room */
export function drapes(b, w, o = {}) {
  const h = o.h ?? 2.5;
  const c = o.color ?? "#e8e3d9";
  b.cyl("metal", 0.012, w + 0.7, [0, h + 0.05, 0.02], { color: o.rod ?? P.black, rot: [0, 0, Math.PI / 2], seg: 8 });
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      b.rbox("fabric", [0.085, h, 0.07], [s * (w / 2 + 0.3 - i * 0.075), h / 2 + 0.02, i % 2 ? 0.045 : 0.0], { color: c, r: 0.03, seg: 1 });
    }
  }
}

/** thin lining (tiles, timber, acoustic felt) applied to a wall face; holes use wall coordinates */
export function lining(b, a, bb, o = {}) {
  const L = Math.hypot(bb[0] - a[0], bb[1] - a[1]);
  const y0 = o.y0 ?? 0;
  const y1 = o.y1 ?? 2.8;
  const t = o.t ?? 0.016;
  const holes = (o.holes ?? []).map((h) => ({ ...h, y: h.y <= 0.001 ? 0 : h.y - y0 }));
  b.at([a[0], o.floor + y0, a[1]], wallAngle(a, bb), () => {
    b.add(o.mat ?? "matte", wallGeometry(L, y1 - y0, holes, t), { color: o.color ?? "#ffffff", uvOff: [0.07, 0.03] });
  });
}

export function shelfUnit(b, w, h, d, o = {}) {
  const c = o.color ?? P.oak;
  const rows = o.rows ?? 5;
  const cols = o.cols ?? 3;
  b.shadow(w + 0.3, d + 0.4, [0, 0.01, d / 2]);
  b.box("wood", [0.03, h, d], [-w / 2 + 0.015, h / 2, d / 2], { color: c, uvRot: true });
  b.box("wood", [0.03, h, d], [w / 2 - 0.015, h / 2, d / 2], { color: c, uvRot: true });
  for (let i = 1; i < cols; i++) b.box("wood", [0.025, h, d - 0.02], [-w / 2 + (w * i) / cols, h / 2, d / 2], { color: c, uvRot: true });
  for (let j = 0; j <= rows; j++) b.box("wood", [w, 0.028, d], [0, 0.06 + ((h - 0.074) * j) / rows, d / 2], { color: c });
  const cw = w / cols;
  const ch = (h - 0.074) / rows;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x0 = -w / 2 + cw * i + 0.04;
      const y0 = 0.074 + ch * j;
      const pick = b.rand();
      if (pick < 0.5) {
        b.at([x0, y0, d / 2 + 0.02], 0, () => books(b, (cw - 0.1) * (0.5 + b.rand() * 0.5), { h: Math.min(0.26, ch - 0.08) }));
      } else if (pick < 0.68) {
        b.box("matte", [cw * 0.5, ch * 0.55, d * 0.7], [x0 + cw * 0.3, y0 + ch * 0.275, d / 2], { color: BOOKS[(b.rand() * BOOKS.length) | 0] });
      } else if (pick < 0.84) {
        b.cyl("gloss", 0.06, ch * 0.5, [x0 + cw * 0.3, y0 + ch * 0.25, d / 2], { rTop: 0.035, color: "#e9e4da", seg: 12 });
      } else if (o.models) {
        // little white massing model
        b.box("matte", [0.2, 0.09, 0.14], [x0 + cw * 0.35, y0 + 0.045, d / 2], { color: "#f7f6f2" });
        b.box("matte", [0.1, 0.14, 0.1], [x0 + cw * 0.28, y0 + 0.07, d / 2], { color: "#efeeea" });
      }
    }
  }
}
