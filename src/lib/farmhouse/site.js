import * as THREE from "three";
import { mulberry } from "./builder";
import { FLOOR } from "./plan";
import { P, plant, sideTable } from "./furniture";

/* ---------------------------------------------------------------------------
 * Hardscape: path, planters, deck furniture, paddock fence (merged by Builder)
 * ------------------------------------------------------------------------ */
export function buildSite(b) {
  b.in("site", () => {
    b.sketch(true, () => {
      /* stepping-stone path */
      for (let i = 0; i < 15; i++) {
        const z = 9.15 + i * 0.86;
        const x = Math.sin(i * 0.55) * 0.32;
        b.box("stone", [1.35 - (i % 3) * 0.08, 0.06, 0.64], [x, 0.03, z], { color: "#d9d5cd", rot: [0, Math.sin(i * 1.7) * 0.06, 0] });
      }
      /* planting bed under the bedroom windows */
      b.box("matte", [6.1, 0.1, 0.95], [-5.85, 0.05, 5.15], { color: "#3a2f26" });
      b.box("stone", [6.2, 0.14, 0.08], [-5.85, 0.07, 5.66], { color: "#cfcac1" });
      /* planters flanking the steps */
      for (const s of [-1, 1]) b.box("matte", [0.56, 0.6, 0.56], [s * 1.75, 0.3, 7.25], { color: "#26282a" });
    });

    /* paddock fence on three sides */
    b.sketch(false, () => {
      const rail = { color: "#e9e4d8" };
      const run = (x0, z0, x1, z1) => {
        const L = Math.hypot(x1 - x0, z1 - z0);
        const n = Math.round(L / 2.4);
        const ang = Math.atan2(-(z1 - z0), x1 - x0);
        b.at([x0, 0, z0], ang, () => {
          for (let i = 0; i <= n; i++) b.box("wood", [0.12, 1.25, 0.12], [(L * i) / n, 0.625, 0], { ...rail, uvRot: true });
          for (const y of [0.4, 0.75, 1.1]) b.box("wood", [L, 0.1, 0.035], [L / 2, y, 0.06], rail);
        });
      };
      run(-19, 22, -19, -15);
      run(-19, -15, 19, -15);
      run(19, -15, 19, 22);
      // the front boundary, open at the garden path and at the drive
      run(-19, 22, -1.5, 22);
      run(1.5, 22, 10.4, 22);
      run(14.0, 22, 19, 22);
      for (const x of [-1.5, 1.5, 10.4, 14.0]) {
        b.box("wood", [0.18, 1.5, 0.18], [x, 0.75, 22], { ...rail, uvRot: true });
        b.box("wood", [0.26, 0.05, 0.26], [x, 1.52, 22], rail);
      }
    });

    b.sketch(false, () => {
      /* gravel drive along the right-hand boundary, with a stone kerb */
      b.box("gravel", [3.2, 0.05, 15.6], [12.2, 0.025, 14.3], { color: "#d9d3c8" });
      for (const x of [10.56, 13.84]) b.box("stone", [0.1, 0.09, 15.6], [x, 0.045, 14.3], { color: "#cfcac1" });

      /* low bollard lights down the garden path */
      for (let i = 0; i < 6; i++) {
        const x = i % 2 ? 1.25 : -1.25;
        const z = 10.2 + i * 2.05;
        b.cyl("matte", 0.035, 0.46, [x, 0.23, z], { color: "#232527", seg: 8 });
        b.cyl("glow", 0.04, 0.07, [x, 0.495, z], { color: "#ffe2b0", seg: 8 });
        b.cyl("matte", 0.06, 0.02, [x, 0.54, z], { color: "#232527", seg: 8 });
      }

      /* letterbox at the gate */
      b.box("wood", [0.1, 1.05, 0.1], [2.25, 0.525, 22.35], { color: "#e9e4d8", uvRot: true });
      b.rbox("matte", [0.2, 0.2, 0.46], [2.25, 1.14, 22.35], { color: "#27292c", r: 0.06 });
      b.box("matte", [0.02, 0.14, 0.04], [2.37, 1.2, 22.5], { color: "#b5412f" });

      /* a bench in the shade of the front tree */
      b.at([-12.4, 0, 8.3], 0.95, () => {
        const oak = { color: "#a98f72" };
        for (let i = 0; i < 4; i++) b.box("wood", [1.5, 0.03, 0.09], [0, 0.45, -0.17 + i * 0.115], oak);
        for (let i = 0; i < 3; i++) b.box("wood", [1.5, 0.09, 0.025], [0, 0.6 + i * 0.12, -0.27 - i * 0.03], oak);
        for (const sx of [-0.66, 0.66]) {
          b.box("matte", [0.05, 0.45, 0.4], [sx, 0.225, 0], { color: "#232527" });
          b.box("matte", [0.05, 0.5, 0.04], [sx, 0.66, -0.27], { color: "#232527", rot: [-0.22, 0, 0] });
        }
      });

      /* flowers: drifts in the planting bed, round the steps and along the path */
      const BLOOM = ["#f3efe6", "#b9a3dd", "#e7a3bb", "#f2d375", "#d98a6f", "#c8b4ea"];
      const drift = (x0, z0, x1, z1, n, y0, spread, hBase) => {
        for (let i = 0; i < n; i++) {
          const t = b.rand();
          const x = x0 + (x1 - x0) * t + (b.rand() - 0.5) * spread;
          const z = z0 + (z1 - z0) * t + (b.rand() - 0.5) * spread;
          const h = hBase + b.rand() * 0.22;
          const col = BLOOM[(b.rand() * BLOOM.length) | 0];
          b.cyl("matte", 0.006, h, [x, y0 + h / 2, z], { color: "#4c6b34", seg: 3, open: true });
          // a loose head of three small blooms rather than one ball
          for (let k = 0; k < 3; k++) {
            const r = 0.022 + b.rand() * 0.02;
            const head = new THREE.SphereGeometry(r, 5, 3).scale(1, 0.62, 1);
            b.add("matte", head, { pos: [x + (b.rand() - 0.5) * 0.07, y0 + h - k * 0.018, z + (b.rand() - 0.5) * 0.07], color: col });
          }
        }
      };
      drift(-8.7, 5.5, -3.0, 5.5, 46, 0.1, 0.28, 0.2);
      drift(-2.6, 8.9, -1.6, 7.6, 10, 0.0, 0.3, 0.18);
      drift(1.6, 7.6, 2.5, 8.9, 10, 0.0, 0.3, 0.18);
      drift(-1.35, 9.4, -1.35, 21.4, 34, 0.0, 0.3, 0.16);
      drift(1.35, 9.4, 1.35, 21.4, 34, 0.0, 0.3, 0.16);
      drift(2.6, 8.35, 9.3, 8.35, 30, 0.0, 0.3, 0.2);
    });

    /* deck furniture */
    for (const x of [5.7, 7.5]) {
      b.at([x, FLOOR, 6.05], x < 6 ? 0.18 : -0.18, () => {
        b.shadow(1.0, 1.0, [0, 0.008, 0]);
        for (const sx of [-1, 1]) {
          b.box("wood", [0.05, 0.3, 0.72], [sx * 0.36, 0.2, 0], { color: P.walnut, uvRot: true });
          b.box("wood", [0.05, 0.05, 0.8], [sx * 0.36, 0.42, 0], { color: P.walnut, uvRot: true });
        }
        b.rbox("fabric", [0.66, 0.13, 0.66], [0, 0.32, 0.02], { color: "#e8e2d6", r: 0.05 });
        b.rbox("fabric", [0.66, 0.5, 0.13], [0, 0.56, -0.32], { color: "#e8e2d6", rot: [-0.3, 0, 0], r: 0.05 });
        b.rbox("fabric", [0.36, 0.3, 0.1], [0, 0.56, -0.2], { color: "#a9b6a4", rot: [-0.35, 0, 0], r: 0.045 });
      });
    }
    b.at([6.6, FLOOR, 6.2], 0, () => {
      sideTable(b, { h: 0.42, shadowY: 0.008 });
      b.cyl("gloss", 0.05, 0.1, [0.02, 0.485, 0], { color: "#e9e4da", seg: 10 });
    });
    b.at([8.55, FLOOR, 5.05], 0, () => plant(b, { h: 1.25, spread: 0.36, n: 20, pot: "#2b2d2e", potR: 0.2 }));
    b.at([3.1, FLOOR, 5.05], 0, () => plant(b, { h: 0.8, spread: 0.3, n: 14, pot: "#d6d0c4", potR: 0.17, potH: 0.3, leaf: 0.36 }));
  });
}

/* ---------------------------------------------------------------------------
 * Trees & shrubs: a trunk plus a few hundred alpha-tested leaf cards whose
 * normals point away from the canopy centre, so the crown shades as a volume.
 * ------------------------------------------------------------------------ */
const NEAR = [
  // broad shade trees framing the house
  { x: -13.6, z: -2.6, h: 9.6, r: 4.3, hue: 0.0, kind: "oak" },
  { x: -14.8, z: 10.2, h: 6.6, r: 3.1, hue: 0.07, kind: "oak" },
  { x: 14.2, z: -6.4, h: 10.4, r: 4.5, hue: -0.03, kind: "oak" },
  { x: 15.6, z: 5.4, h: 5.2, r: 2.3, hue: 0.11, kind: "oak" },
  // a stand of spruce behind the house, and two slender poplars at the back corners
  { x: -4.8, z: -11.6, h: 11.5, r: 2.7, hue: -0.13, kind: "conifer" },
  { x: -7.6, z: -13.2, h: 8.6, r: 2.1, hue: -0.1, kind: "conifer" },
  { x: 5.8, z: -12.6, h: 12.6, r: 2.9, hue: -0.14, kind: "conifer" },
  { x: -16.2, z: -11.4, h: 11.2, r: 2.0, hue: 0.12, kind: "tall" },
  { x: 16.8, z: -12.8, h: 12.0, r: 2.1, hue: 0.1, kind: "tall" },
];

const SHRUBS = [
  { x: -8.2, z: 5.15, r: 0.62 }, { x: -7.0, z: 5.2, r: 0.5 }, { x: -5.9, z: 5.1, r: 0.66 }, { x: -4.7, z: 5.2, r: 0.52 }, { x: -3.6, z: 5.12, r: 0.6 },
  { x: -1.75, z: 7.25, r: 0.42, y: 0.6 }, { x: 1.75, z: 7.25, r: 0.42, y: 0.6 },
  { x: 9.9, z: 3.4, r: 0.75 }, { x: 10.1, z: 1.9, r: 0.6 }, { x: -9.9, z: -3.2, r: 0.7 }, { x: -9.8, z: -1.6, r: 0.55 },
  { x: 9.8, z: -3.4, r: 0.7 },
  // clipped mounds at the gate and loose planting in the corners of the paddock
  { x: -2.5, z: 21.6, r: 0.7 }, { x: 2.6, z: 21.5, r: 0.62 }, { x: -3.7, z: 21.5, r: 0.5 }, { x: 9.5, z: 21.4, r: 0.7 },
  { x: -18.0, z: 20.8, r: 1.0 }, { x: -17.0, z: 21.2, r: 0.75 }, { x: 18.0, z: 20.9, r: 0.95 }, { x: 16.9, z: 21.3, r: 0.7 },
  { x: -18.1, z: 3.0, r: 0.9 }, { x: 18.0, z: -1.0, r: 0.85 }, { x: -11.0, z: 7.0, r: 0.6 },
];

/**
 * Growth delay (0..1 of the grow tween) chosen so a plant starts sprouting just as
 * the colour front sweeping outward across the lawn reaches its roots.
 */
const growDelay = (x, z) => Math.min(1, 0.36 + (0.58 * Math.hypot(x, z)) / 27);

/** @param custom optional `{ near, far, shrubs }` lists, for scenes other than the farmhouse garden */
export function buildTrees(tier, custom = null) {
  const rand = mulberry(77);
  const far = custom ? [...custom.far] : [];
  for (let i = 0; i < (custom ? 0 : tier.farTrees); i++) {
    const a = 0.8 + (i / tier.farTrees) * (Math.PI * 2 - 1.6) + (rand() - 0.5) * 0.3; // leave the front open
    const d = 30 + Math.pow(rand(), 0.85) * (tier.farTrees > 12 ? 62 : 40);
    const pick = rand();
    const kind = pick < 0.4 ? "conifer" : pick < 0.62 ? "tall" : "oak";
    const h = kind === "oak" ? 7.5 + rand() * 5 : 9 + rand() * 6;
    const r = kind === "oak" ? 3.0 + rand() * 1.8 : 1.9 + rand() * 1.0;
    far.push({ x: Math.sin(a) * d, z: Math.cos(a) * d, h, r, hue: (kind === "conifer" ? -0.12 : 0.03) + (rand() - 0.5) * 0.12, kind, far: true });
  }

  const lp = [], ln = [], lu = [], lc = [], lb = [], ls = [];
  const bp = [], bn = [], bu = [], bc = [], bb = [], bs = [];
  const lines = [];

  const q = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const yAxis = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const v = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const one = new THREE.Vector3(1, 1, 1);
  const CORNERS = [[-0.5, -0.5, 0, 0], [0.5, -0.5, 1, 0], [0.5, 0.5, 1, 1], [-0.5, 0.5, 0, 1]];
  const TRI = [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]; // both windings, same outward normal

  const pushSolid = (geo, color, base, mat) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(mat);
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      bp.push(p.getX(i), p.getY(i), p.getZ(i));
      bn.push(n.getX(i), n.getY(i), n.getZ(i));
      bu.push(u.getX(i), u.getY(i));
      bc.push(color[0], color[1], color[2]);
      bb.push(base[0], base[1], base[2], base[3]);
      bs.push(0);
    }
  };

  /** a tapering trunk with a flared foot and a slight lean, so no two stand the same */
  const trunk = (t, height, r0, r1, color, base) => {
    const g = new THREE.CylinderGeometry(r1, r0, height, 9, 5, true);
    g.translate(0, height / 2, 0);
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    const leanA = rand() * Math.PI * 2;
    const lean = t.kind === "conifer" ? 0.01 : 0.035 + rand() * 0.035;
    for (let i = 0; i < p.count; i++) {
      const k = p.getY(i) / height;
      const flare = 1 + 0.75 * Math.pow(1 - k, 7);
      const bend = Math.sin(k * Math.PI * 0.9) * lean * height * 0.5 + k * k * lean * height;
      p.setX(i, p.getX(i) * flare + Math.cos(leanA) * bend);
      p.setZ(i, p.getZ(i) * flare + Math.sin(leanA) * bend);
      uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * height * 0.6);
    }
    g.computeVertexNormals();
    m.makeTranslation(t.x, 0, t.z);
    pushSolid(g, color, base, m);
    return { x: t.x + Math.cos(leanA) * lean * height * 1.45, z: t.z + Math.sin(leanA) * lean * height * 1.45 };
  };

  /** a bough from one point to another */
  const limb = (a, b2, r0, r1, color, base) => {
    dir.set(b2[0] - a[0], b2[1] - a[1], b2[2] - a[2]);
    const len = dir.length();
    q.setFromUnitVectors(yAxis, dir.normalize());
    v.set((a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2, (a[2] + b2[2]) / 2);
    m.compose(v, q, one);
    pushSolid(new THREE.CylinderGeometry(r1, r0, len, 6, 1, true), color, base, m);
  };

  /**
   * Scatter leaf cards over one lobe of a crown. Normals point away from the
   * crown centre (not the card), so the whole crown shades like one soft volume.
   */
  const canopy = (lobe, crown, count, size, hue, base, swayK, tone = 1) => {
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const t = Math.acos(1 - rand() * 1.72); // biased to the top and sides
      dir.set(Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a));
      // most cards form the outer shell; a third sit deeper and darker so the crown has an inside
      const inner = i % 3 === 0;
      const rr = inner ? 0.25 + rand() * 0.45 : 0.74 + Math.pow(rand(), 0.7) * 0.34;
      const px = lobe.x + dir.x * lobe.rx * rr;
      const py = lobe.y + dir.y * lobe.ry * rr;
      const pz = lobe.z + dir.z * lobe.rx * rr;
      const s = size * (0.7 + rand() * 0.65);
      nrm.set((px - crown.x) / crown.rx, ((py - crown.y) / crown.ry) * 0.85 + 0.3, (pz - crown.z) / crown.rx).normalize();
      // cards face roughly outward, with plenty of scatter
      v.set(nrm.x + (rand() - 0.5) * 1.5, nrm.y + (rand() - 0.5) * 1.5, nrm.z + (rand() - 0.5) * 1.5).normalize();
      q.setFromUnitVectors(zAxis, v);
      const spin = rand() * Math.PI * 2;
      const cs = Math.cos(spin), sn = Math.sin(spin);
      const heightK = Math.min(1, Math.max(0, (py - crown.y) / (crown.ry * 2) + 0.5)); // 0 bottom .. 1 top
      // depth inside the whole crown darkens a card: the leaves around it block the sky
      const depth = Math.min(1, Math.hypot((px - crown.x) / crown.rx, (py - crown.y) / crown.ry, (pz - crown.z) / crown.rx));
      const k = (0.5 + heightK * 0.34 + (rand() - 0.5) * 0.2) * (0.42 + 0.58 * depth * depth) * (inner ? 0.72 : 1) * tone;
      const warm = (rand() - 0.5) * 0.14;
      const col = [k * (0.96 + hue + warm), k, k * (0.74 - hue * 0.8 - warm * 0.5)];
      const P4 = CORNERS.map(([x, y, uu, vv]) => {
        const lx = (x * cs - y * sn) * s;
        const ly = (x * sn + y * cs) * s;
        v.set(lx, ly, 0).applyQuaternion(q);
        return [px + v.x, py + v.y, pz + v.z, uu, vv];
      });
      for (const idx of TRI) {
        const c = P4[idx];
        lp.push(c[0], c[1], c[2]);
        ln.push(nrm.x, nrm.y, nrm.z);
        lu.push(c[3], c[4]);
        lc.push(col[0], col[1], col[2]);
        lb.push(base[0], base[1], base[2], base[3]);
        ls.push(swayK * (0.5 + heightK));
      }
    }
  };

  /** a crown is a handful of overlapping lobes rather than one ball */
  const lobesOf = (crown, n) => {
    const out = [{ x: crown.x, y: crown.y + crown.ry * 0.22, z: crown.z, rx: crown.rx * 0.66, ry: crown.ry * 0.8 }];
    const a0 = rand() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.7;
      const d = crown.rx * (0.42 + rand() * 0.2);
      out.push({
        x: crown.x + Math.cos(a) * d,
        y: crown.y + (rand() - 0.7) * crown.ry * 0.62,
        z: crown.z + Math.sin(a) * d,
        rx: crown.rx * (0.4 + rand() * 0.2),
        ry: crown.ry * (0.42 + rand() * 0.22),
      });
    }
    return out;
  };

  const BARK = { oak: [1.0, 0.92, 0.84], tall: [1.65, 1.62, 1.55], conifer: [0.72, 0.6, 0.52] };
  const all = [...(custom ? custom.near : NEAR), ...far];
  all.forEach((t) => {
    const base = [t.x, 0, t.z, growDelay(t.x, t.z)];
    const rb = 0.036 * t.h + 0.07;
    const bark = BARK[t.kind];
    const cards = (t.far ? tier.leavesFar : tier.leaves) * (t.r / 3.2);

    if (t.kind === "conifer") {
      // spruce: a straight leader with drooping tiers that narrow to a point
      trunk(t, t.h * 0.96, rb * 0.8, 0.02, bark, base);
      const crown = { x: t.x, y: t.h * 0.56, z: t.z, rx: t.r, ry: t.h * 0.5 };
      const tiers = t.far ? 5 : 8;
      let weight = 0;
      const rows = [];
      for (let i = 0; i < tiers; i++) {
        const k = i / (tiers - 1);
        const rx = t.r * (1 - 0.86 * Math.pow(k, 0.85)) * (0.92 + rand() * 0.16);
        rows.push({ x: t.x, y: t.h * (0.2 + 0.74 * k), z: t.z, rx, ry: t.h * (t.far ? 0.12 : 0.09) });
        weight += rx;
      }
      for (const row of rows) canopy(row, crown, Math.round((cards * 1.25 * row.rx) / weight), t.r * (t.far ? 0.62 : 0.44), t.hue, base, 0.6, 0.72);
    } else if (t.kind === "tall") {
      // poplar / birch: pale stem, narrow column of foliage
      const top = trunk(t, t.h * 0.8, rb * 0.62, 0.03, bark, base);
      const crown = { x: (t.x + top.x) / 2, y: t.h * 0.6, z: (t.z + top.z) / 2, rx: t.r * 0.74, ry: t.h * 0.4 };
      const n = t.far ? 4 : 6;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1);
        // lobes overlap generously so the foliage reads as one column, widest below the middle
        const lobe = {
          x: crown.x + (rand() - 0.5) * t.r * 0.3,
          y: t.h * (0.3 + 0.56 * k),
          z: crown.z + (rand() - 0.5) * t.r * 0.3,
          rx: crown.rx * (0.7 + 0.42 * Math.sin((0.25 + 0.75 * k) * Math.PI)),
          ry: t.h * (t.far ? 0.2 : 0.17),
        };
        canopy(lobe, crown, Math.round(cards / n), t.r * (t.far ? 0.7 : 0.48), t.hue, base, 1.2, 1.08);
      }
    } else {
      // oak: short bole that forks into boughs, each carrying a mass of leaves
      const trunkH = t.h * 0.36;
      const top = trunk(t, trunkH, rb, rb * 0.62, bark, base);
      const crown = { x: top.x, y: t.h * 0.66, z: top.z, rx: t.r, ry: t.h * 0.3 };
      if (t.far) {
        limb([top.x, trunkH * 0.96, top.z], [crown.x, crown.y, crown.z], rb * 0.6, rb * 0.2, bark, base);
        for (const l of lobesOf(crown, 2)) canopy(l, crown, Math.round(cards / 3), t.r * 0.62, t.hue, base, 1);
      } else {
        const lobes = lobesOf(crown, 7);
        const area = lobes.reduce((a, l) => a + l.rx * l.rx, 0);
        lobes.forEach((l, i) => {
          limb([top.x, trunkH * 0.95, top.z], [l.x, l.y - l.ry * 0.2, l.z], rb * (i ? 0.42 : 0.58), rb * 0.12, bark, base);
          canopy(l, crown, Math.round((cards * l.rx * l.rx) / area), t.r * 0.36, t.hue, base, 1);
        });
      }
    }
    if (!t.far) treeScribble(lines, t, rand);
  });

  (custom ? custom.shrubs : SHRUBS).forEach((s) => {
    const y0 = s.y ?? 0.08;
    const base = [s.x, y0, s.z, Math.min(1, growDelay(s.x, s.z)) - 0.12];
    const crown = { x: s.x, y: y0 + s.r * 0.6, z: s.z, rx: s.r, ry: s.r * 0.74 };
    const lobes = lobesOf(crown, 3);
    const n = Math.round((tier.leaves * 0.13 * Math.max(0.8, s.r / 0.6)) / lobes.length);
    for (const l of lobes) canopy(l, crown, n, s.r * 0.62, 0.02, base, 0.3);
  });

  const mk = (p, n, u, c, b4, s) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
    g.setAttribute("aBase", new THREE.Float32BufferAttribute(b4, 4));
    g.setAttribute("aSway", new THREE.Float32BufferAttribute(s, 1));
    g.computeBoundingSphere();
    return g;
  };
  return { leaves: mk(lp, ln, lu, lc, lb, ls), bark: mk(bp, bn, bu, bc, bb, bs), lines: new Float32Array(lines) };
}

/** the architect's tree symbol: a trunk and three loose rings */
function treeScribble(out, t, rand) {
  const cy = t.h * (t.kind === "oak" ? 0.66 : 0.58);
  const ry = t.h * (t.kind === "oak" ? 0.3 : 0.4);
  const seg = 26;
  const ring = (fn) => {
    let prev = null;
    const wob = 0.05 + rand() * 0.05;
    const ph = rand() * 6;
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const k = 1 + Math.sin(a * 5 + ph) * wob + Math.sin(a * 9 + ph * 2) * wob * 0.5;
      const p = fn(a, k);
      if (prev) out.push(prev[0], prev[1], prev[2], p[0], p[1], p[2]);
      prev = p;
    }
  };
  ring((a, k) => [t.x + Math.cos(a) * t.r * k, cy, t.z + Math.sin(a) * t.r * k]);
  ring((a, k) => [t.x + Math.cos(a) * t.r * k, cy + Math.sin(a) * ry * k, t.z]);
  ring((a, k) => [t.x, cy + Math.sin(a) * ry * k, t.z + Math.cos(a) * t.r * k]);
  const rb = 0.035 * t.h + 0.06;
  for (const s of [-1, 1]) out.push(t.x + s * rb, 0, t.z, t.x + s * rb * 0.6, cy - ry * 0.8, t.z);
}

/* ---------------------------------------------------------------------------
 * Grass tufts: one triangle per blade, three blades per tuft, in a single
 * geometry. Skipped entirely on the lite tier.
 * ------------------------------------------------------------------------ */
function blocked(x, z) {
  if (x > -9.5 && x < 9.5 && z > -4.9 && z < 4.9) return true; // house
  if (x > -3.0 && x < 3.0 && z >= 4.9 && z < 8.8) return true; // entry
  if (x > 2.4 && x < 9.4 && z >= 4.9 && z < 8.1) return true; // deck
  if (x > -9.1 && x < -2.6 && z >= 4.6 && z < 5.75) return true; // planting bed
  if (Math.abs(x) < 0.95 && z >= 8.8 && z < 22.1) return true; // path
  if (x > 10.5 && x < 13.9 && z > 6.5 && z < 22.1) return true; // drive
  return false;
}

/** places where grass meets something solid: unmown fringes are what make a lawn look real */
const EDGES = [
  // house perimeter (left, back, right) and the front runs either side of the entry
  [-9.25, 4.75, -9.25, -4.75], [-9.25, -4.75, 9.25, -4.75], [9.25, -4.75, 9.25, 4.75],
  [-9.25, 5.82, -2.8, 5.82], [-2.8, 5.82, -2.8, 8.9], [2.75, 8.2, 2.75, 8.95], [2.75, 8.2, 9.5, 8.2], [9.5, 8.2, 9.5, 4.75],
  // stepping-stone path
  [-1.0, 8.9, -1.0, 21.8], [1.0, 8.9, 1.0, 21.8],
  // drive
  [10.45, 6.6, 10.45, 22], [13.95, 6.6, 13.95, 22],
  // paddock fence
  [-19, 22, -19, -15], [-19, -15, 19, -15], [19, -15, 19, 22], [-19, 22, -1.5, 22], [1.5, 22, 10.4, 22], [14, 22, 19, 22],
];

export function buildBlades(tier) {
  if (!tier.blades) return null;
  const rand = mulberry(303);
  const R = 30;
  const count = tier.blades;
  const P3 = new Float32Array(count * 9);
  const N = new Float32Array(count * 9);
  const C = new Float32Array(count * 9);
  const B = new Float32Array(count * 12);
  const S = new Float32Array(count * 3);
  let k = 0;

  const tuft = (x, z, n, tall) => {
    const tone = 0.78 + rand() * 0.44;
    const dry = rand() > 0.93 ? 0.5 : 0;
    const delay = growDelay(x, z);
    for (let j = 0; j < n && k < count; j++) {
      const ang = rand() * Math.PI;
      const w = (0.007 + rand() * 0.009) * (1 + tall * 0.35);
      const h = (0.07 + rand() * 0.13) * (1 + tall * 1.15);
      const lean = (rand() - 0.5) * h * 0.9;
      const lean2 = (rand() - 0.5) * h * 0.9;
      const ox = (rand() - 0.5) * 0.16;
      const oz = (rand() - 0.5) * 0.16;
      const cx = Math.cos(ang) * w;
      const cz = Math.sin(ang) * w;
      const v = [
        [x + ox - cx, 0, z + oz - cz, 0],
        [x + ox + cx, 0, z + oz + cz, 0],
        [x + ox + lean, h, z + oz + lean2, 1],
      ];
      for (let q = 0; q < 3; q++) {
        const o = k * 3 + q;
        P3[o * 3] = v[q][0];
        P3[o * 3 + 1] = v[q][1];
        P3[o * 3 + 2] = v[q][2];
        N[o * 3 + 1] = 1;
        const tip = v[q][3];
        // linear albedo: shaded root -> sunlit tip, a few straw-coloured blades
        const g = (0.075 + tip * 0.2) * tone;
        C[o * 3] = g * (0.56 + dry * 0.5 + tip * 0.1);
        C[o * 3 + 1] = g;
        C[o * 3 + 2] = g * (0.17 + dry * 0.1);
        B[o * 4] = x + ox;
        B[o * 4 + 1] = 0;
        B[o * 4 + 2] = z + oz;
        B[o * 4 + 3] = delay;
        S[o] = tip * (0.5 + tall);
      }
      k++;
    }
  };

  // 1. taller, denser fringes along walls, the path and the fence
  const fringe = Math.floor(count * 0.3);
  const lens = EDGES.map(([x0, z0, x1, z1]) => Math.hypot(x1 - x0, z1 - z0));
  const totalLen = lens.reduce((a, b) => a + b, 0);
  EDGES.forEach(([x0, z0, x1, z1], i) => {
    const tufts = Math.floor(((fringe / 6) * lens[i]) / totalLen);
    const nx = -(z1 - z0) / lens[i];
    const nz = (x1 - x0) / lens[i];
    for (let j = 0; j < tufts; j++) {
      const t = rand();
      const off = (rand() - 0.5) * 0.5;
      const x = x0 + (x1 - x0) * t + nx * off;
      const z = z0 + (z1 - z0) * t + nz * off;
      if (!blocked(x, z)) tuft(x, z, 6, 0.35 + rand() * 0.65);
    }
  });

  // 2. the open lawn, densest around the house where the camera gets close
  let guard = 0;
  while (k < count && guard++ < count) {
    const a = rand() * Math.PI * 2;
    const d = 3 + Math.pow(rand(), 0.75) * (R - 3);
    const x = Math.sin(a) * d;
    const z = Math.cos(a) * d + 4;
    if (blocked(x, z)) continue;
    tuft(x, z, 3, rand() > 0.96 ? 0.5 : 0);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(P3.subarray(0, k * 9), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(N.subarray(0, k * 9), 3));
  g.setAttribute("color", new THREE.BufferAttribute(C.subarray(0, k * 9), 3));
  g.setAttribute("aBase", new THREE.BufferAttribute(B.subarray(0, k * 12), 4));
  g.setAttribute("aSway", new THREE.BufferAttribute(S.subarray(0, k * 3), 1));
  g.computeBoundingSphere();
  return g;
}

export function buildGround() {
  // runs out to the haze, so the land meets the far tree line instead of stopping short of it
  const g = new THREE.CircleGeometry(520, 72);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4);
  return g;
}
