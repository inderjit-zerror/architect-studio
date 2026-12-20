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
      for (let i = 0; i < 13; i++) {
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
      run(-19, 13, -19, -15);
      run(-19, -15, 19, -15);
      run(19, -15, 19, 13);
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
  { x: -13.6, z: -2.6, h: 8.6, r: 3.5, hue: 0.0 },
  { x: -12.4, z: 8.4, h: 6.2, r: 2.6, hue: 0.08 },
  { x: 13.8, z: -6.2, h: 9.2, r: 3.7, hue: -0.04 },
  { x: 14.8, z: 5.2, h: 5.6, r: 2.3, hue: 0.1 },
  { x: -4.8, z: -11.6, h: 8.2, r: 3.3, hue: 0.03 },
  { x: 5.8, z: -12.6, h: 9.6, r: 3.7, hue: -0.02 },
  { x: -15.5, z: -11, h: 7.4, r: 3.0, hue: 0.06 },
];

const SHRUBS = [
  { x: -8.2, z: 5.15, r: 0.62 }, { x: -7.0, z: 5.2, r: 0.5 }, { x: -5.9, z: 5.1, r: 0.66 }, { x: -4.7, z: 5.2, r: 0.52 }, { x: -3.6, z: 5.12, r: 0.6 },
  { x: -1.75, z: 7.25, r: 0.42, y: 0.6 }, { x: 1.75, z: 7.25, r: 0.42, y: 0.6 },
  { x: 9.9, z: 3.4, r: 0.75 }, { x: 10.1, z: 1.9, r: 0.6 }, { x: -9.9, z: -3.2, r: 0.7 }, { x: -9.8, z: -1.6, r: 0.55 },
  { x: 9.8, z: -3.4, r: 0.7 },
];

/**
 * Growth delay (0..1 of the grow tween) chosen so a plant starts sprouting just as
 * the colour front sweeping outward across the lawn reaches its roots.
 */
const growDelay = (x, z) => Math.min(1, 0.36 + (0.58 * Math.hypot(x, z)) / 27);

export function buildTrees(tier) {
  const rand = mulberry(77);
  const far = [];
  for (let i = 0; i < tier.farTrees; i++) {
    const a = 0.95 + (i / tier.farTrees) * (Math.PI * 2 - 1.9) + (rand() - 0.5) * 0.25; // leave the front open
    const d = 34 + rand() * 30;
    far.push({ x: Math.sin(a) * d, z: Math.cos(a) * d, h: 7 + rand() * 5, r: 2.8 + rand() * 1.6, hue: (rand() - 0.5) * 0.14, far: true });
  }

  const lp = [], ln = [], lu = [], lc = [], lb = [], ls = [];
  const bp = [], bn = [], bu = [], bc = [], bb = [], bs = [];
  const lines = [];

  const q = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const dir = new THREE.Vector3();
  const v = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const CORNERS = [[-0.5, -0.5, 0, 0], [0.5, -0.5, 1, 0], [0.5, 0.5, 1, 1], [-0.5, 0.5, 0, 1]];
  const TRI = [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]; // both windings, same outward normal

  const pushSolid = (geo, color, base, m) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.applyMatrix4(m);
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

  /**
   * Scatter leaf cards over one lobe of a crown. Normals point away from the
   * crown centre (not the card), so the whole crown shades like one soft volume.
   */
  const canopy = (lobe, crown, count, size, hue, base, swayK) => {
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2;
      const t = Math.acos(1 - rand() * 1.72); // biased to the top and sides
      dir.set(Math.sin(t) * Math.cos(a), Math.cos(t), Math.sin(t) * Math.sin(a));
      const rr = 0.7 + Math.pow(rand(), 0.7) * 0.36;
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
      const k = 0.44 + heightK * 0.5 + (rand() - 0.5) * 0.22;
      const warm = (rand() - 0.5) * 0.16;
      const col = [k * (0.9 + hue + warm), k, k * (0.66 - hue * 0.8 - warm * 0.5)];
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
    const out = [{ x: crown.x, y: crown.y + crown.ry * 0.18, z: crown.z, rx: crown.rx * 0.7, ry: crown.ry * 0.82 }];
    const a0 = rand() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2 + (rand() - 0.5) * 0.6;
      const d = crown.rx * (0.4 + rand() * 0.14);
      out.push({
        x: crown.x + Math.cos(a) * d,
        y: crown.y + (rand() - 0.62) * crown.ry * 0.5,
        z: crown.z + Math.sin(a) * d,
        rx: crown.rx * (0.46 + rand() * 0.14),
        ry: crown.ry * (0.5 + rand() * 0.16),
      });
    }
    return out;
  };

  // inner shadow volume: a dark green core inside every lobe (bark texture x green tint)
  const CORE = [0.34, 0.8, 0.3];
  const core = (lobe, k, base) => {
    m.makeScale(lobe.rx * k, lobe.ry * k, lobe.rx * k).setPosition(lobe.x, lobe.y, lobe.z);
    pushSolid(new THREE.IcosahedronGeometry(1, 1), CORE, base, m);
  };

  const m = new THREE.Matrix4();
  const e = new THREE.Euler();
  const all = [...NEAR, ...far];
  all.forEach((t) => {
    const base = [t.x, 0, t.z, growDelay(t.x, t.z)];
    const trunkH = t.h * 0.5;
    const rb = 0.035 * t.h + 0.06;
    // trunk
    m.makeTranslation(t.x, trunkH / 2, t.z);
    const tg = new THREE.CylinderGeometry(rb * 0.55, rb, trunkH, 9, 1, true);
    const tu = tg.attributes.uv;
    for (let i = 0; i < tu.count; i++) tu.setXY(i, tu.getX(i) * 3, tu.getY(i) * trunkH * 0.6);
    pushSolid(tg, [1.0, 0.94, 0.86], base, m);
    // a few limbs reaching into the crown
    if (!t.far) {
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2 + rand();
        const len = t.r * 0.9;
        e.set(0, 0, 0.75 + rand() * 0.25);
        const mr = new THREE.Matrix4().makeRotationFromEuler(e);
        const my = new THREE.Matrix4().makeRotationY(a);
        m.makeTranslation(t.x, trunkH * (0.82 + k * 0.05), t.z).multiply(my).multiply(mr).multiply(new THREE.Matrix4().makeTranslation(0, len / 2, 0));
        pushSolid(new THREE.CylinderGeometry(rb * 0.16, rb * 0.36, len, 6, 1, true), [0.95, 0.88, 0.8], base, m);
      }
    }

    const crown = { x: t.x, y: t.h * 0.69, z: t.z, rx: t.r, ry: t.h * 0.33 };
    const total = Math.round((t.far ? tier.leavesFar : tier.leaves) * (t.r / 3.2));
    if (t.far) {
      core(crown, 0.7, base);
      canopy(crown, crown, total, t.r * 0.5, t.hue, base, 1);
    } else {
      const lobes = lobesOf(crown, 5);
      const area = lobes.reduce((a, l) => a + l.rx * l.rx, 0);
      for (const l of lobes) {
        core(l, 0.68, base);
        canopy(l, crown, Math.round((total * l.rx * l.rx) / area), t.r * 0.33, t.hue, base, 1);
      }
      treeScribble(lines, t, rand);
    }
  });

  SHRUBS.forEach((s) => {
    const y0 = s.y ?? 0.08;
    const base = [s.x, y0, s.z, growDelay(s.x, s.z) - 0.12];
    const crown = { x: s.x, y: y0 + s.r * 0.6, z: s.z, rx: s.r, ry: s.r * 0.74 };
    const lobes = lobesOf(crown, 3);
    const n = Math.round((tier.leaves * 0.2) / lobes.length);
    for (const l of lobes) {
      core(l, 0.74, base);
      canopy(l, crown, n, s.r * 0.4, 0.02, base, 0.3);
    }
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
  const cy = t.h * 0.69;
  const ry = t.h * 0.33;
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
  if (Math.abs(x) < 0.95 && z >= 8.8 && z < 20.4) return true; // path
  return false;
}

export function buildBlades(tier) {
  if (!tier.blades) return null;
  const rand = mulberry(303);
  const R = 27;
  const tufts = Math.floor(tier.blades / 3);
  const P3 = new Float32Array(tier.blades * 9);
  const N = new Float32Array(tier.blades * 9);
  const C = new Float32Array(tier.blades * 9);
  const B = new Float32Array(tier.blades * 12);
  const S = new Float32Array(tier.blades * 3);
  let k = 0;
  for (let i = 0; i < tufts; i++) {
    const a = rand() * Math.PI * 2;
    const d = 3 + Math.sqrt(rand()) * (R - 3);
    const x = Math.sin(a) * d;
    const z = Math.cos(a) * d + 1.5;
    if (blocked(x, z)) continue;
    const tone = 0.75 + rand() * 0.5;
    const dry = rand() > 0.9 ? 0.14 : 0;
    const delay = growDelay(x, z);
    for (let j = 0; j < 3; j++) {
      const ang = rand() * Math.PI;
      const w = 0.016 + rand() * 0.018;
      const h = 0.1 + rand() * 0.2;
      const lean = (rand() - 0.5) * 0.16;
      const ox = (rand() - 0.5) * 0.14;
      const oz = (rand() - 0.5) * 0.14;
      const cx = Math.cos(ang) * w;
      const cz = Math.sin(ang) * w;
      const v = [
        [x + ox - cx, 0, z + oz - cz, 0],
        [x + ox + cx, 0, z + oz + cz, 0],
        [x + ox + lean, h, z + oz + lean * 0.6, 1],
      ];
      for (let q = 0; q < 3; q++) {
        const o = k * 3 + q;
        P3[o * 3] = v[q][0];
        P3[o * 3 + 1] = v[q][1];
        P3[o * 3 + 2] = v[q][2];
        N[o * 3 + 1] = 1;
        const tip = v[q][3];
        const g = (0.2 + tip * 0.26) * tone;
        C[o * 3] = g * (0.62 + dry);
        C[o * 3 + 1] = g * 0.72;
        C[o * 3 + 2] = g * 0.24;
        B[o * 4] = x + ox;
        B[o * 4 + 1] = 0;
        B[o * 4 + 2] = z + oz;
        B[o * 4 + 3] = delay;
        S[o] = tip * 0.9;
      }
      k++;
    }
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
  const g = new THREE.CircleGeometry(190, 72);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4);
  return g;
}
