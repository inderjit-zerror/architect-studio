import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** Metres covered by one texture tile, per material. UVs are generated in world units. */
export const TEX_SIZE = {
  siding: 1.6,
  roof: 1.6,
  stone: 1.2,
  plaster: 2,
  planks: 2.4,
  wood: 1.2,
  fabric: 0.6,
  leather: 0.6,
  tile: 0.6,
};

export function mulberry(seed) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _w = new THREE.Matrix4();
const _c = new THREE.Color();
const _c2 = new THREE.Color();

/**
 * Accumulates hundreds of small primitives and merges them into ONE geometry per
 * (group, material) pair. Colour variety comes from vertex colours, so the whole
 * house renders in a couple of dozen draw calls.
 */
export class Builder {
  constructor(seed = 11) {
    this.buckets = new Map();
    this.stack = [new THREE.Matrix4()];
    this.group = "shell";
    this.sketching = false;
    this.lines = [];
    this.rand = mulberry(seed);
  }

  get M() {
    return this.stack[this.stack.length - 1];
  }

  /** run fn inside a local frame (translation + rotation about Y) */
  at(pos, ry, fn) {
    _m.makeRotationY(ry || 0).setPosition(pos[0], pos[1], pos[2]);
    this.stack.push(this.M.clone().multiply(_m));
    try {
      fn(this);
    } finally {
      this.stack.pop();
    }
    return this;
  }

  in(group, fn) {
    const prev = this.group;
    this.group = group;
    try {
      fn(this);
    } finally {
      this.group = prev;
    }
    return this;
  }

  sketch(on, fn) {
    const prev = this.sketching;
    this.sketching = on;
    try {
      fn(this);
    } finally {
      this.sketching = prev;
    }
    return this;
  }

  add(mat, geo, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.attributes.position;
    const nrm = g.attributes.normal;
    const n = pos.count;
    const sc = o.scale || [1, 1, 1];

    // --- UVs: box projection in the primitive's own space, in metres ---------
    if (o.uv !== "native") {
      const ts = TEX_SIZE[mat] || 1;
      const arr = new Float32Array(n * 2);
      const ou = o.uvOff ? o.uvOff[0] : this.rand() * 5;
      const ov = o.uvOff ? o.uvOff[1] : this.rand() * 5;
      const rot = !!o.uvRot;
      for (let i = 0; i < n; i++) {
        const ax = Math.abs(nrm.getX(i));
        const ay = Math.abs(nrm.getY(i));
        const az = Math.abs(nrm.getZ(i));
        const px = pos.getX(i) * sc[0];
        const py = pos.getY(i) * sc[1];
        const pz = pos.getZ(i) * sc[2];
        let u, v;
        if (ax >= ay && ax >= az) {
          u = pz;
          v = py;
        } else if (ay >= az) {
          u = px;
          v = pz;
        } else {
          u = px;
          v = py;
        }
        if (rot) {
          const t = u;
          u = v;
          v = t;
        }
        arr[i * 2] = u / ts + ou;
        arr[i * 2 + 1] = v / ts + ov;
      }
      g.setAttribute("uv", new THREE.BufferAttribute(arr, 2));
    } else if (o.uvScale) {
      const uv = g.attributes.uv;
      for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) * o.uvScale[0], uv.getY(i) * o.uvScale[1]);
    }

    // --- transform ------------------------------------------------------------
    const r = o.rot || [0, 0, 0];
    _e.set(r[0], r[1], r[2], o.order || "XYZ");
    _q.setFromEuler(_e);
    const p = o.pos || [0, 0, 0];
    _p.set(p[0], p[1], p[2]);
    _s.set(sc[0], sc[1], sc[2]);
    _m.compose(_p, _q, _s);
    _w.multiplyMatrices(this.M, _m);
    g.applyMatrix4(_w);

    // --- vertex colours (optionally a vertical gradient) -----------------------
    const col = new Float32Array(n * 3);
    _c.set(o.color ?? "#ffffff");
    if (o.color2) {
      _c2.set(o.color2);
      g.computeBoundingBox();
      const y0 = g.boundingBox.min.y;
      const dy = Math.max(1e-4, g.boundingBox.max.y - y0);
      const P = g.attributes.position;
      for (let i = 0; i < n; i++) {
        const t = (P.getY(i) - y0) / dy;
        col[i * 3] = _c.r + (_c2.r - _c.r) * t;
        col[i * 3 + 1] = _c.g + (_c2.g - _c.g) * t;
        col[i * 3 + 2] = _c.b + (_c2.b - _c.b) * t;
      }
    } else {
      for (let i = 0; i < n; i++) {
        col[i * 3] = _c.r;
        col[i * 3 + 1] = _c.g;
        col[i * 3 + 2] = _c.b;
      }
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));

    const key = `${o.group || this.group}/${mat}`;
    let list = this.buckets.get(key);
    if (!list) this.buckets.set(key, (list = []));
    list.push(g);

    if (o.sketch ?? this.sketching) {
      const e = new THREE.EdgesGeometry(g, o.edgeAngle ?? 30);
      this.lines.push(e.attributes.position.array);
    }
    return this;
  }

  box(mat, size, pos, o) {
    return this.add(mat, new THREE.BoxGeometry(size[0], size[1], size[2]), { ...o, pos });
  }

  /** soft-edged box: upholstery, cushions, ceramics */
  rbox(mat, size, pos, o = {}) {
    const r = o.r ?? Math.min(size[0], size[1], size[2]) * 0.3;
    return this.add(mat, new RoundedBoxGeometry(size[0], size[1], size[2], o.seg ?? 2, r), { ...o, pos });
  }

  cyl(mat, r, h, pos, o = {}) {
    return this.add(mat, new THREE.CylinderGeometry(o.rTop ?? r, r, h, o.seg ?? 14, 1, !!o.open), {
      edgeAngle: 40,
      ...o,
      pos,
    });
  }

  sph(mat, r, pos, o = {}) {
    return this.add(mat, new THREE.SphereGeometry(r, o.seg ?? 12, o.segH ?? 8), { ...o, pos });
  }

  /** soft contact-shadow decal lying on a floor */
  shadow(w, d, pos, o = {}) {
    const g = new THREE.PlaneGeometry(w, d);
    return this.add("decal", g, {
      uv: "native",
      pos: [pos[0], pos[1] ?? 0.006, pos[2]],
      rot: [-Math.PI / 2, 0, o.ry || 0],
      color: "#000000",
      sketch: false,
    });
  }

  build() {
    const parts = [];
    for (const [key, list] of this.buckets) {
      let total = 0;
      for (const g of list) total += g.attributes.position.count;
      const P = new Float32Array(total * 3);
      const N = new Float32Array(total * 3);
      const C = new Float32Array(total * 3);
      const T = new Float32Array(total * 2);
      let o = 0;
      for (const g of list) {
        const c = g.attributes.position.count;
        P.set(g.attributes.position.array, o * 3);
        N.set(g.attributes.normal.array, o * 3);
        C.set(g.attributes.color.array, o * 3);
        T.set(g.attributes.uv.array, o * 2);
        o += c;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(P, 3));
      geometry.setAttribute("normal", new THREE.BufferAttribute(N, 3));
      geometry.setAttribute("color", new THREE.BufferAttribute(C, 3));
      geometry.setAttribute("uv", new THREE.BufferAttribute(T, 2));
      geometry.computeBoundingSphere();
      geometry.computeBoundingBox();
      const [group, mat] = key.split("/");
      parts.push({ key, group, mat, geometry, tris: total / 3 });
    }
    this.buckets.clear();
    return { parts, lines: buildLineGeometry(this.lines, this.rand) };
  }
}

/**
 * Turns raw edge segments into a line geometry that can be "drawn" over time.
 * Every segment gets a start time and a 0..1 coordinate along itself; the
 * shader discards whatever the pen has not reached yet. Ends overshoot a little,
 * the way a hand-drawn construction line crosses its corner.
 */
function buildLineGeometry(chunks, rand) {
  let count = 0;
  for (const c of chunks) count += c.length / 6;
  const P = new Float32Array(count * 6);
  const S = new Float32Array(count * 4); // per vertex: start, t
  const R = new Float32Array(count * 2); // per vertex: random
  let k = 0;
  const seen = new Set();
  for (const c of chunks) {
    for (let i = 0; i < c.length; i += 6) {
      let ax = c[i], ay = c[i + 1], az = c[i + 2];
      let bx = c[i + 3], by = c[i + 4], bz = c[i + 5];
      let dx = bx - ax, dy = by - ay, dz = bz - az;
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.035) continue;
      // de-duplicate edges shared by touching pieces
      const ka = `${Math.round(ax * 50)},${Math.round(ay * 50)},${Math.round(az * 50)}`;
      const kb = `${Math.round(bx * 50)},${Math.round(by * 50)},${Math.round(bz * 50)}`;
      const key = ka < kb ? ka + "|" + kb : kb + "|" + ka;
      if (seen.has(key)) continue;
      seen.add(key);
      dx /= len; dy /= len; dz /= len;
      const e1 = Math.min(0.09, len * 0.1) * (0.3 + rand());
      const e2 = Math.min(0.09, len * 0.1) * (0.3 + rand());
      ax -= dx * e1; ay -= dy * e1; az -= dz * e1;
      bx += dx * e2; by += dy * e2; bz += dz * e2;
      // draw each stroke in a random direction
      const flip = rand() > 0.5;
      P.set(flip ? [bx, by, bz, ax, ay, az] : [ax, ay, az, bx, by, bz], k * 6);
      const rr = rand();
      R[k * 2] = rr;
      R[k * 2 + 1] = rr;
      k++;
    }
  }
  const n = k;
  for (let i = 0; i < n; i++) {
    const start = i / n;
    S[i * 4] = start;
    S[i * 4 + 1] = 0;
    S[i * 4 + 2] = start;
    S[i * 4 + 3] = 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(P.subarray(0, n * 6), 3));
  g.setAttribute("aSeg", new THREE.BufferAttribute(S.subarray(0, n * 4), 2));
  g.setAttribute("aRand", new THREE.BufferAttribute(R.subarray(0, n * 2), 1));
  g.computeBoundingSphere();
  return g;
}

/* ---------------------------------------------------------------------------
 * Flat panels with openings (walls) and arbitrary outlines (roof planes)
 * ------------------------------------------------------------------------ */

/** Rectangle L x H with door notches (y == 0) and window holes, extruded by t along +z. */
export function wallGeometry(L, H, openings = [], t = 0.1) {
  const s = new THREE.Shape();
  const doors = openings.filter((o) => o.y <= 0.001).sort((a, b) => a.u - b.u);
  s.moveTo(0, 0);
  for (const d of doors) {
    s.lineTo(d.u, 0);
    s.lineTo(d.u, d.h);
    s.lineTo(d.u + d.w, d.h);
    s.lineTo(d.u + d.w, 0);
  }
  s.lineTo(L, 0);
  s.lineTo(L, H);
  s.lineTo(0, H);
  s.closePath();
  for (const w of openings) {
    if (w.y <= 0.001) continue;
    const h = new THREE.Path();
    h.moveTo(w.u, w.y);
    h.lineTo(w.u + w.w, w.y);
    h.lineTo(w.u + w.w, w.y + w.h);
    h.lineTo(w.u, w.y + w.h);
    h.closePath();
    s.holes.push(h);
  }
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
}

export function polyGeometry(points, t) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
}

/** rotation about Y that maps local +x onto the direction a -> b (in the xz plane) */
export function wallAngle(a, b) {
  return Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
}
