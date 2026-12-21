import { wallGeometry, polyGeometry, wallAngle } from "./builder";
import { FLOOR, WALL_H, TOP } from "./plan";

export const C = {
  siding: "#f4f2ed",
  trim: "#f6f5f1",
  frame: "#1c1e21",
  plaster: "#f3f0ea",
  roof: "#ffffff",
  stone: "#ffffff",
  oak: "#ffffff",
  walnut: "#8a6850",
  deck: "#c4b6a0",
  timber: "#b0947a",
  brass: "#b9975b",
  steel: "#c4c7ca",
  black: "#1a1b1d",
};

const T = 0.1; // thickness of each wall leaf
const SKIRT = 0.08; // siding laps over the plinth

/* ------------------------------ exterior walls --------------------------- */
// a -> b runs so that local +z points outdoors. u is measured from a.
const EXT = [
  { a: [-9, 4.5], b: [-2.5, 4.5], win: [{ u: 1.05, w: 1.1, y: 0.8, h: 1.55, grid: [2, 3] }, { u: 3.35, w: 1.1, y: 0.8, h: 1.55, grid: [2, 3] }] },
  { a: [-2.5, 4.5], b: [-2.5, 6.5], win: [{ u: 0.65, w: 0.7, y: 0.7, h: 1.7, grid: [1, 3] }] },
  {
    a: [-2.5, 6.5],
    b: [2.5, 6.5],
    win: [{ u: 0.55, w: 0.8, y: 0.6, h: 1.75, grid: [1, 3] }, { u: 3.65, w: 0.8, y: 0.6, h: 1.75, grid: [1, 3] }],
    doors: [{ u: 1.95, w: 1.1, h: 2.25, type: "front" }],
  },
  { a: [2.5, 6.5], b: [2.5, 4.5], win: [{ u: 0.65, w: 0.7, y: 0.7, h: 1.7, grid: [1, 3] }] },
  {
    a: [2.5, 4.5],
    b: [9, 4.5],
    win: [{ u: 3.4, w: 2.2, y: 1.0, h: 1.2, grid: [3, 2] }],
    doors: [{ u: 1.5, w: 0.95, h: 2.2, type: "glass" }],
  },
  { a: [9, 4.5], b: [9, -4.5], win: [{ u: 1.6, w: 1.2, y: 1.05, h: 1.25, grid: [2, 2] }] },
  {
    a: [9, -4.5],
    b: [-9, -4.5],
    win: [
      { u: 2.25, w: 1.0, y: 0.9, h: 1.4, grid: [2, 2] },
      { u: 6.45, w: 2.4, y: 0.85, h: 1.5, grid: [4, 2] },
      { u: 10.75, w: 0.8, y: 1.5, h: 0.6, grid: [1, 1] },
      { u: 14.55, w: 1.4, y: 0.8, h: 1.5, grid: [2, 3] },
    ],
  },
  { a: [-9, -4.5], b: [-9, 4.5], win: [{ u: 1.75, w: 1.2, y: 0.8, h: 1.5, grid: [2, 3] }, { u: 6.25, w: 1.2, y: 0.8, h: 1.5, grid: [2, 3] }] },
];

/* ----------------------------- interior partitions ----------------------- */
const INT = [
  { a: [-3.5, -4.5], b: [-3.5, 4.5], doors: [{ u: 3.55, w: 0.9 }, { u: 6.1, w: 0.9 }] },
  { a: [-9, 0.2], b: [-3.5, 0.2], doors: [] },
  { a: [-3.5, -1.2], b: [3.5, -1.2], doors: [{ u: 0.8, w: 0.8 }, { u: 2.9, w: 0.9 }] },
  { a: [-0.8, -4.5], b: [-0.8, -1.2], doors: [] },
  { a: [3.5, -4.5], b: [3.5, 4.5], doors: [{ u: 3.55, w: 0.9 }, { u: 5.9, w: 2.2, h: 2.35, wide: true }] },
  { a: [3.5, 0.2], b: [9, 0.2], doors: [] },
];

const FLOORS = [
  { r: [-3.5, -1.2, 3.5, 4.5], mat: "planks", color: "#ffffff" },
  { r: [-2.5, 4.5, 2.5, 6.5], mat: "planks", color: "#ffffff" },
  { r: [3.5, 0.2, 9, 4.5], mat: "planks", color: "#ffffff" },
  { r: [-9, -4.5, -3.5, 0.2], mat: "planks", color: "#f4e9da" },
  { r: [-9, 0.2, -3.5, 4.5], mat: "planks", color: "#f4e9da" },
  { r: [-0.8, -4.5, 3.5, -1.2], mat: "planks", color: "#e9dccb" },
  { r: [-3.5, -4.5, -0.8, -1.2], mat: "tile", color: "#c9cccb" },
  { r: [3.5, -4.5, 9, 0.2], mat: "fabric", color: "#2c2e34" },
];

function windowUnit(b, { u, w, y, h, grid = [2, 2] }) {
  const f = 0.055;
  const D = 0.24;
  const cx = u + w / 2;
  const cy = y + h / 2;
  const fr = { color: C.frame };
  b.in("shell", () =>
    b.sketch(true, () => {
      b.box("matte", [f, h, D], [u + f / 2, cy, 0], fr);
      b.box("matte", [f, h, D], [u + w - f / 2, cy, 0], fr);
      b.box("matte", [w - 2 * f, f, D], [cx, y + h - f / 2, 0], fr);
      b.box("matte", [w - 2 * f, f, D], [cx, y + f / 2, 0], fr);
      b.box("matte", [w + 0.14, 0.045, 0.09], [cx, y - 0.022, 0.15], { color: C.trim });
      const [cols, rows] = grid;
      for (let i = 1; i < cols; i++) b.box("matte", [0.03, h - 2 * f, 0.05], [u + f + ((w - 2 * f) * i) / cols, cy, 0], fr);
      for (let j = 1; j < rows; j++) b.box("matte", [w - 2 * f, 0.03, 0.05], [cx, y + f + ((h - 2 * f) * j) / rows, 0], fr);
      b.box("glass", [w - 2 * f, h - 2 * f, 0.014], [cx, cy, 0], { sketch: false });
    }),
  );
  b.in("inner", () => b.box("matte", [w + 0.1, 0.035, 0.12], [cx, y - 0.018, -0.15], { color: C.trim }));
}

function frontDoor(b, { u, w, h }) {
  const cx = u + w / 2;
  const fr = { color: C.frame };
  b.in("shell", () =>
    b.sketch(true, () => {
      b.box("matte", [0.07, h, 0.26], [u + 0.035, h / 2, 0], fr);
      b.box("matte", [0.07, h, 0.26], [u + w - 0.035, h / 2, 0], fr);
      b.box("matte", [w - 0.14, 0.07, 0.26], [cx, h - 0.035, 0], fr);
      b.box("wood", [w - 0.14, h - 0.07, 0.07], [cx, (h - 0.07) / 2, 0], { color: C.walnut, uvRot: true });
      // slim glazed lights
      for (let i = 0; i < 4; i++) b.box("gloss", [0.2, 0.3, 0.085], [cx - 0.2, 0.75 + i * 0.37, 0], { color: "#1b2329" });
      // pull handle
      b.cyl("metal", 0.017, 0.85, [cx + 0.3, 1.1, 0.09], { color: C.black, seg: 8 });
      b.box("metal", [0.02, 0.02, 0.06], [cx + 0.3, 1.42, 0.06], { color: C.black, sketch: false });
      b.box("metal", [0.02, 0.02, 0.06], [cx + 0.3, 0.78, 0.06], { color: C.black, sketch: false });
      // threshold + lanterns either side
      b.box("stone", [w + 0.1, 0.04, 0.3], [cx, 0.0, 0.05], { color: "#d9d6cf" });
      for (const sx of [-0.85, 0.85]) {
        b.box("matte", [0.1, 0.03, 0.12], [cx + sx, 1.98, 0.16], fr);
        b.box("glow", [0.085, 0.2, 0.085], [cx + sx, 1.86, 0.17], { color: "#ffe2b0", sketch: false });
        b.box("matte", [0.1, 0.02, 0.12], [cx + sx, 1.75, 0.16], fr);
      }
    }),
  );
}

function glassDoor(b, { u, w, h }) {
  const cx = u + w / 2;
  const fr = { color: C.frame };
  b.in("shell", () =>
    b.sketch(true, () => {
      b.box("matte", [0.06, h, 0.24], [u + 0.03, h / 2, 0], fr);
      b.box("matte", [0.06, h, 0.24], [u + w - 0.03, h / 2, 0], fr);
      b.box("matte", [w - 0.12, 0.06, 0.24], [cx, h - 0.03, 0], fr);
      // leaf
      b.box("matte", [0.07, h - 0.08, 0.05], [u + 0.095, (h - 0.06) / 2, 0], fr);
      b.box("matte", [0.07, h - 0.08, 0.05], [u + w - 0.095, (h - 0.06) / 2, 0], fr);
      b.box("matte", [w - 0.26, 0.09, 0.05], [cx, 0.06, 0], fr);
      b.box("matte", [w - 0.26, 0.07, 0.05], [cx, h - 0.1, 0], fr);
      b.box("matte", [w - 0.26, 0.03, 0.04], [cx, h * 0.5, 0], fr);
      b.box("glass", [w - 0.26, h - 0.22, 0.014], [cx, h / 2 - 0.02, 0], { sketch: false });
      b.box("metal", [0.02, 0.16, 0.05], [u + w - 0.12, 1.02, 0.05], { color: C.steel, sketch: false });
      b.box("metal", [0.02, 0.16, 0.05], [u + w - 0.12, 1.02, -0.05], { color: C.steel, sketch: false });
    }),
  );
}

/** white lining + architrave around an interior doorway (wall-local frame, wall thickness t) */
function casing(b, { u, w, h = 2.1, wide }, t) {
  const col = { color: C.trim };
  const half = t / 2;
  b.box("matte", [0.022, h, t + 0.02], [u + 0.011, h / 2, 0], col);
  b.box("matte", [0.022, h, t + 0.02], [u + w - 0.011, h / 2, 0], col);
  b.box("matte", [w, 0.022, t + 0.02], [u + w / 2, h - 0.011, 0], col);
  if (wide) return;
  for (const s of [-1, 1]) {
    const z = s * (half + 0.009);
    b.box("matte", [0.07, h + 0.07, 0.018], [u - 0.035, (h + 0.07) / 2, z], col);
    b.box("matte", [0.07, h + 0.07, 0.018], [u + w + 0.035, (h + 0.07) / 2, z], col);
    b.box("matte", [w, 0.07, 0.018], [u + w / 2, h + 0.035, z], col);
  }
}

/** skirting boards along one face of a wall, skipping doorways */
function skirting(b, L, doors, z) {
  let x = 0;
  const cuts = [...doors].sort((p, q) => p.u - q.u);
  const run = (x0, x1) => {
    if (x1 - x0 > 0.06) b.box("matte", [x1 - x0, 0.09, 0.014], [(x0 + x1) / 2, 0.045, z], { color: C.trim });
  };
  for (const d of cuts) {
    run(x, d.u - 0.07);
    x = d.u + d.w + 0.07;
  }
  run(x, L);
}

export function buildShell(b) {
  /* ---------------- plinth ---------------- */
  b.in("shell", () =>
    b.sketch(true, () => {
      b.box("stone", [18.3, 0.47, 9.3], [0, 0.235, 0], { color: "#e6e2da" });
      b.box("stone", [5.3, 0.47, 2.15], [0, 0.235, 5.575], { color: "#e6e2da" });
    }),
  );

  /* ---------------- floors ---------------- */
  b.in("inner", () => {
    for (const f of FLOORS) {
      const [x0, z0, x1, z1] = f.r;
      b.box(f.mat, [x1 - x0, 0.06, z1 - z0], [(x0 + x1) / 2, FLOOR - 0.03, (z0 + z1) / 2], { color: f.color, uvOff: [0.13, 0.31] });
    }
  });

  /* ---------------- exterior walls ---------------- */
  for (const w of EXT) {
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const doors = w.doors || [];
    const inner = [...w.win, ...doors.map((d) => ({ u: d.u, w: d.w, y: 0, h: d.h }))];
    const outer = [
      ...w.win.map((o) => ({ ...o, y: o.y + SKIRT })),
      ...doors.map((d) => ({ u: d.u, w: d.w, y: 0, h: d.h + SKIRT })),
    ];
    b.at([w.a[0], FLOOR, w.a[1]], wallAngle(w.a, w.b), () => {
      b.add("siding", wallGeometry(L, WALL_H + SKIRT, outer, T), {
        pos: [0, -SKIRT, 0],
        color: C.siding,
        group: "shell",
        sketch: true,
        uvOff: [0.1, 0],
      });
      b.add("plaster", wallGeometry(L, WALL_H, inner, T), { pos: [0, 0, -T], color: C.plaster, group: "inner", sketch: false });
      b.in("inner", () => skirting(b, L, doors, -T - 0.007));
      w.win.forEach((o) => windowUnit(b, o));
      doors.forEach((d) => (d.type === "front" ? frontDoor(b, d) : glassDoor(b, d)));
    });
  }

  /* ---------------- corner boards ---------------- */
  b.in("shell", () =>
    b.sketch(true, () => {
      const corners = [
        [-9, 4.5, -1, 1],
        [-2.5, 6.5, -1, 1],
        [2.5, 6.5, 1, 1],
        [9, 4.5, 1, 1],
        [9, -4.5, 1, -1],
        [-9, -4.5, -1, -1],
      ];
      for (const [x, z, sx, sz] of corners)
        b.box("matte", [0.2, WALL_H + SKIRT, 0.2], [x + sx * 0.03, FLOOR - SKIRT + (WALL_H + SKIRT) / 2, z + sz * 0.03], { color: C.trim });
    }),
  );
  b.in("inner", () => {
    for (const sx of [-1, 1]) b.box("plaster", [0.12, WALL_H, 0.12], [sx * 2.45, FLOOR + WALL_H / 2, 4.45], { color: C.plaster });
  });

  /* ---------------- partitions ---------------- */
  b.in("inner", () => {
    for (const w of INT) {
      const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
      const t = 0.12;
      const openings = w.doors.map((d) => ({ u: d.u, w: d.w, y: 0, h: d.h ?? 2.1 }));
      b.at([w.a[0], FLOOR, w.a[1]], wallAngle(w.a, w.b), () => {
        b.add("plaster", wallGeometry(L, WALL_H, openings, t), { pos: [0, 0, -t / 2], color: C.plaster });
        w.doors.forEach((d) => casing(b, d, t));
        skirting(b, L, w.doors, t / 2 + 0.007);
        skirting(b, L, w.doors, -t / 2 - 0.007);
      });
    }
  });

  buildRoof(b);
  buildPorch(b);
}

function buildRoof(b) {
  const t = 0.14;
  const RISE = 3.0;
  const tanM = RISE / 4.5;
  const angM = Math.atan(tanM);
  const cosM = Math.cos(angM);
  const sinM = Math.sin(angM);
  const ridgeY = TOP + RISE;
  const S = 5.0 / cosM; // eave edge (0.5 m overhang)
  const Sc = 4.3 / cosM; // cut back where the entry wing passes through
  const X = 9.45;

  const RISE_W = 2.25;
  const tanW = RISE_W / 2.5;
  const angW = Math.atan(tanW);
  const cosW = Math.cos(angW);
  const sinW = Math.sin(angW);
  const ridgeW = TOP + RISE_W;

  b.in("roof", () => {
    b.sketch(true, () => {
      /* ---- main gable: front plane is notched around the entry wing ---- */
      b.add(
        "roof",
        polyGeometry([[-X, -0.05], [X, -0.05], [X, S], [2.5, S], [2.5, Sc], [-2.5, Sc], [-2.5, S], [-X, S]], t),
        { pos: [0, ridgeY + t * cosM, t * sinM], rot: [Math.PI / 2 + angM, 0, 0], color: C.roof, uvOff: [0, 0] },
      );
      b.add("roof", polyGeometry([[-X, -0.05], [X, -0.05], [X, S], [-X, S]], t), {
        pos: [0, ridgeY, 0],
        rot: [-(Math.PI / 2 + angM), 0, 0],
        color: C.roof,
        uvOff: [0, 0],
      });
      b.box("roof", [X * 2, 0.07, 0.36], [0, ridgeY + t * cosM + 0.035, 0], { color: "#d8d8d8", uvRot: true });

      /* ---- entry wing gable ---- */
      for (const s of [1, -1]) {
        const rot = [0, 0, -s * angW];
        const nx = s * sinW * (t / 2);
        const ny = cosW * (t / 2);
        // front part with eaves
        b.box("roof", [2.95 / cosW + 0.06, t, 2.45], [s * 1.475 + nx, ridgeW - 1.475 * tanW + ny, 5.725], {
          rot,
          color: C.roof,
          uvRot: true,
          uvOff: [5.725 / 1.6, 0],
        });
        // back part runs into the main roof (no eaves, so nothing dips through the ceiling)
        b.box("roof", [2.5 / cosW + 0.06, t, 3.6], [s * 1.25 + nx, ridgeW - 1.25 * tanW + ny, 2.7], {
          rot,
          color: C.roof,
          uvRot: true,
          uvOff: [2.7 / 1.6, 0],
          sketch: false,
        });
      }
      b.box("roof", [0.36, 0.07, 6.0], [0, ridgeW + t * cosW + 0.03, 3.95], { color: "#d8d8d8" });

      /* ---- gable walls ---- */
      b.at([9, TOP, 4.5], Math.PI / 2, () => {
        b.add("siding", polyGeometry([[0, 0], [9, 0], [4.5, RISE]], 0.2), { pos: [0, 0, -0.1], color: C.siding, uvOff: [0.1, 0] });
        louvre(b, 4.5, 1.25);
      });
      b.at([-9, TOP, -4.5], -Math.PI / 2, () => {
        b.add("siding", polyGeometry([[0, 0], [9, 0], [4.5, RISE]], 0.2), { pos: [0, 0, -0.1], color: C.siding, uvOff: [0.1, 0] });
        louvre(b, 4.5, 1.25);
      });
      b.at([-2.5, TOP, 6.5], 0, () => {
        b.add("siding", polyGeometry([[0, 0], [5, 0], [2.5, RISE_W]], 0.2), { pos: [0, 0, -0.1], color: C.siding, uvOff: [0.1, 0] });
        louvre(b, 2.5, 0.85);
      });

      /* ---- chimney ---- */
      b.box("stone", [1.15, 4.0, 0.8], [1.7, TOP + 0.1 + 2.0, -0.85], { color: "#ded9d0" });
      b.box("stone", [1.35, 0.12, 1.0], [1.7, TOP + 4.16, -0.85], { color: "#bdb8b0" });
      b.box("matte", [0.7, 0.16, 0.42], [1.7, TOP + 4.3, -0.85], { color: "#2a2a2a" });
    });

    /* ---- rainwater goods: gutters under every eave, vent pipes on the back slope ---- */
    b.sketch(false, () => {
      const eaveY = ridgeY - 5.0 * tanM - 0.03;
      const gut = { color: "#2b2d31" };
      b.box("matte", [6.6, 0.1, 0.13], [-6.2, eaveY, 5.06], gut);
      b.box("matte", [6.6, 0.1, 0.13], [6.2, eaveY, 5.06], gut);
      b.box("matte", [X * 2, 0.1, 0.13], [0, eaveY, -5.06], gut);
      const eaveW = ridgeW - 2.95 * tanW - 0.03;
      for (const s of [-1, 1]) b.box("matte", [0.13, 0.1, 2.5], [s * 3.02, eaveW, 5.7], gut);
      for (const [x, z] of [[-4.2, -2.4], [3.6, -3.1]]) {
        b.cyl("matte", 0.05, 0.5, [x, ridgeY + z * tanM + 0.32, z], { color: "#3a3c40", seg: 8 });
      }
    });

    /* ---- ceilings ---- */
    b.box("plaster", [17.8, 0.08, 8.8], [0, TOP + 0.04, 0], { color: "#f6f4ef" });
    b.box("plaster", [4.8, 0.08, 2.1], [0, TOP + 0.04, 5.45], { color: "#f6f4ef" });
  });
}

function louvre(b, x, y) {
  b.box("matte", [0.62, 0.62, 0.05], [x, y, 0.115], { color: C.frame });
  for (let i = 0; i < 5; i++) b.box("matte", [0.5, 0.035, 0.03], [x, y - 0.2 + i * 0.1, 0.15], { color: "#2c2f33", sketch: false });
}

function buildPorch(b) {
  b.in("shell", () =>
    b.sketch(true, () => {
      /* ---- entry landing + steps ---- */
      b.box("stone", [2.7, 0.5, 1.3], [0, 0.25, 7.3], { color: "#d6d2ca" });
      b.box("stone", [2.7, 0.333, 0.34], [0, 0.1665, 8.12], { color: "#d6d2ca" });
      b.box("stone", [2.7, 0.167, 0.34], [0, 0.0835, 8.46], { color: "#d6d2ca" });

      /* ---- timber deck on the kitchen side ---- */
      b.box("planks", [6.5, 0.06, 2.7], [5.85, 0.47, 5.95], { color: C.deck, uvOff: [0.4, 0.2] });
      b.box("wood", [6.5, 0.2, 0.04], [5.85, 0.36, 7.3], { color: "#a98762" });
      b.box("wood", [0.04, 0.2, 2.7], [9.1, 0.36, 5.95], { color: "#a98762", uvRot: true });
      b.box("matte", [6.3, 0.3, 2.5], [5.8, 0.15, 5.9], { color: "#26241f", sketch: false });
      b.box("wood", [1.7, 0.16, 0.32], [5.85, 0.25, 7.48], { color: C.deck });
      b.box("wood", [1.7, 0.16, 0.32], [5.85, 0.08, 7.8], { color: C.deck });

      /* ---- pergola ---- */
      const post = { color: C.timber, uvRot: true };
      for (const x of [2.78, 4.88, 6.98, 9.02]) b.box("wood", [0.14, 2.06, 0.14], [x, 0.5 + 1.03, 7.12], post);
      b.box("wood", [6.5, 0.18, 0.12], [5.9, 2.65, 7.12], { color: C.timber });
      for (let i = 0; i < 14; i++) {
        b.box("wood", [0.055, 0.16, 2.95], [2.95 + i * 0.468, 2.82, 6.08], { color: C.timber, uvRot: true });
      }
    }),
  );

  /* ---- the things people add once they move in ---- */
  b.in("shell", () =>
    b.sketch(false, () => {
      // downpipes at the four corners, with a shoe that kicks out over the plinth
      for (const [x, z, dz] of [[-8.82, 4.66, 1], [8.82, 4.66, 1], [-8.82, -4.66, -1], [8.82, -4.66, -1]]) {
        b.cyl("matte", 0.038, 2.62, [x, 1.56, z], { color: "#2b2d31", seg: 8 });
        b.box("matte", [0.08, 0.08, 0.3], [x, 2.9, z + dz * 0.16], { color: "#2b2d31" });
        b.box("matte", [0.08, 0.08, 0.22], [x, 0.24, z + dz * 0.1], { color: "#2b2d31", rot: [dz * 0.5, 0, 0] });
      }
      // festoon lights swagged between the pergola posts
      const posts = [2.78, 4.88, 6.98, 9.02];
      for (let i = 0; i < posts.length - 1; i++) {
        for (let k = 1; k < 6; k++) {
          const t = k / 6;
          const x = posts[i] + (posts[i + 1] - posts[i]) * t;
          const y = 2.5 - Math.sin(t * Math.PI) * 0.16;
          b.cyl("matte", 0.012, 0.035, [x, y + 0.045, 7.2], { color: "#1c1c1c", seg: 5 });
          b.sph("glow", 0.028, [x, y, 7.2], { color: "#ffd9a0", seg: 6, segH: 4 });
        }
      }
      // doormat, house number, a condenser round the side
      b.box("fabric", [0.95, 0.018, 0.52], [0, FLOOR + 0.009, 7.05], { color: "#6a5d4a" });
      b.box("matte", [0.3, 0.14, 0.012], [1.02, FLOOR + 1.62, 6.612], { color: "#1c1e21" });
      b.box("matte", [0.86, 0.78, 0.36], [9.36, 0.47, -2.6], { color: "#c9ccce" });
      b.box("matte", [0.92, 0.08, 0.42], [9.36, 0.04, -2.6], { color: "#8c8a85" });
      b.cyl("matte", 0.27, 0.012, [9.545, 0.5, -2.6], { color: "#2a2c2e", seg: 18, rot: [0, 0, Math.PI / 2] });
    }),
  );
}
