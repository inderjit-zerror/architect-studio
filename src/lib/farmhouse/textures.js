import * as THREE from "three";
import { mulberry } from "./builder";

/**
 * Every texture in the scene is synthesised on a <canvas> at start-up.
 * Nothing is downloaded: the whole material library costs 0 KB over the wire
 * and its resolution scales with the device tier.
 */

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const fract = (x) => x - Math.floor(x);
const lerp = (a, b, t) => a + (b - a) * t;

/** periodic value-noise lattice (period P cells) */
function lattice(seed, P) {
  const r = mulberry(seed);
  const g = new Float32Array(P * P);
  for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const x0 = ((xi % P) + P) % P;
    const y0 = ((yi % P) + P) % P;
    const x1 = (x0 + 1) % P;
    const y1 = (y0 + 1) % P;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = g[y0 * P + x0];
    const b = g[y0 * P + x1];
    const c = g[y1 * P + x0];
    const d = g[y1 * P + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

/** tileable fbm – base frequencies must be multiples of the lattice period */
function fbm(n, x, y, oct) {
  let a = 0.5;
  let s = 0;
  let norm = 0;
  for (let o = 0; o < oct; o++) {
    s += a * n(x, y);
    norm += a;
    a *= 0.5;
    x = x * 2 + 5;
    y = y * 2 + 9;
  }
  return s / norm;
}

const hash = (i) => fract(Math.sin(i * 127.1 + 31.7) * 43758.5453);

function finish(tex, aniso, color) {
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = aniso;
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function heightToNormal(H, size, strength, aniso) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const s = strength * (size / 256);
  for (let y = 0; y < size; y++) {
    const yu = ((y - 1 + size) % size) * size;
    const yd = ((y + 1) % size) * size;
    for (let x = 0; x < size; x++) {
      const xl = (x - 1 + size) % size;
      const xr = (x + 1) % size;
      const dx = (H[y * size + xr] - H[y * size + xl]) * s;
      const dy = (H[yd + x] - H[yu + x]) * s;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      d[i] = (-dx * inv * 0.5 + 0.5) * 255;
      d[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
      d[i + 2] = (inv * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(new THREE.CanvasTexture(c), aniso, false);
}

function synth(size, fn, { normal = 0, aniso = 1 } = {}) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const H = normal ? new Float32Array(size * size) : null;
  const o = [0, 0, 0, 0];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      fn((x + 0.5) / size, (y + 0.5) / size, o);
      const i = (y * size + x) * 4;
      d[i] = o[0];
      d[i + 1] = o[1];
      d[i + 2] = o[2];
      d[i + 3] = 255;
      if (H) H[y * size + x] = o[3];
    }
  }
  ctx.putImageData(img, 0, 0);
  return {
    map: finish(new THREE.CanvasTexture(c), aniso, true),
    normalMap: H ? heightToNormal(H, size, normal, aniso) : null,
  };
}

/* ------------------------------------------------------------------------- */

const makers = {
  /** white board-and-batten cladding: 4 battens per 1.6 m tile */
  siding(size, opt) {
    const n = lattice(11, 4);
    const n2 = lattice(12, 8);
    return synth(
      size,
      (u, v, o) => {
        const d = Math.abs(fract(u * 4) - 0.5);
        const bat = 1 - smooth(0.05, 0.068, d);
        const shade = smooth(0.064, 0.072, d) * (1 - smooth(0.072, 0.15, d));
        const streak = fbm(n, u * 128, v * 4, 3) - 0.5;
        const blotch = fbm(n2, u * 8, v * 8, 3) - 0.5;
        const c = 244 + streak * 9 + blotch * 8 - shade * 26 + bat * 3;
        o[0] = c;
        o[1] = c - 1;
        o[2] = c - 6;
        o[3] = 0.3 + bat * 0.7 + streak * 0.05;
      },
      opt(2.4),
    );
  },

  /** charcoal standing-seam metal */
  roof(size, opt) {
    const n = lattice(21, 4);
    const n2 = lattice(22, 8);
    return synth(
      size,
      (u, v, o) => {
        const d = Math.abs(fract(u * 4) - 0.5);
        const seam = 1 - smooth(0.02, 0.07, d);
        const lip = smooth(0.06, 0.075, d) * (1 - smooth(0.075, 0.16, d));
        const streak = fbm(n, u * 64, v * 4, 3) - 0.5;
        const blotch = fbm(n2, u * 8, v * 8, 3) - 0.5;
        const c = 58 + streak * 8 + blotch * 13 + seam * 11 - lip * 8;
        o[0] = c;
        o[1] = c + 3;
        o[2] = c + 8;
        o[3] = 0.15 + seam * 0.85;
      },
      opt(3),
    );
  },

  /** coursed field stone */
  stone(size, opt) {
    const n = lattice(31, 8);
    const counts = [3, 4, 3, 5, 4, 3];
    return synth(
      size,
      (u, v, o) => {
        const R = 6;
        const r = Math.floor(v * R);
        const fy = fract(v * R);
        const cnt = counts[r];
        const x = u * cnt + hash(r * 7.3) * cnt;
        const i = ((Math.floor(x) % cnt) + cnt) % cnt;
        const fx = fract(x);
        const dist = Math.min(Math.min(fx, 1 - fx) / cnt, Math.min(fy, 1 - fy) / R);
        const mortar = 1 - smooth(0.005, 0.012, dist);
        const bevel = smooth(0.005, 0.04, dist);
        const id = r * 13 + i;
        const tone = hash(id);
        const warm = hash(id + 50) - 0.5;
        const grain = fbm(n, u * 24, v * 24, 4) - 0.5;
        let c = 148 + tone * 58 + grain * 46;
        let cr = c + warm * 16 + 6;
        let cg = c + 2;
        let cb = c - warm * 14 - 8;
        cr = lerp(cr, 132, mortar);
        cg = lerp(cg, 127, mortar);
        cb = lerp(cb, 118, mortar);
        o[0] = cr;
        o[1] = cg;
        o[2] = cb;
        o[3] = bevel * (0.75 + grain * 0.5);
      },
      opt(3.2),
    );
  },

  plaster(size, opt) {
    const n = lattice(41, 8);
    const n2 = lattice(42, 16);
    return synth(
      size,
      (u, v, o) => {
        const a = fbm(n, u * 8, v * 8, 3) - 0.5;
        const b = fbm(n2, u * 64, v * 64, 2) - 0.5;
        const c = 247 + a * 9 + b * 5;
        o[0] = c;
        o[1] = c - 1;
        o[2] = c - 3;
        o[3] = 0.5 + b;
      },
      opt(0.5),
    );
  },

  /** oak floor: 16 boards per 2.4 m tile, two staggered lengths per row */
  planks(size, opt) {
    const n = lattice(51, 4);
    const n2 = lattice(52, 8);
    return synth(
      size,
      (u, v, o) => {
        const R = 16;
        const r = Math.floor(v * R);
        const fy = fract(v * R);
        const x = u * 2 + hash(r * 3.7);
        const k = Math.floor(x) & 1;
        const fx = fract(x);
        const id = r * 5 + k * 3;
        const tone = hash(id);
        const hue = hash(id + 90) - 0.5;
        const grain = fbm(n, u * 4 + id, v * 256 + id, 3) - 0.5;
        const wave = fbm(n2, u * 8 + id, v * 32, 2) - 0.5;
        const ring = Math.sin((fy * 3 + wave * 2.2) * 6.2832) * 0.5;
        const gap = Math.max(1 - smooth(0, 0.045, Math.min(fy, 1 - fy)), 1 - smooth(0, 0.004, Math.min(fx, 1 - fx) / 2));
        const k2 = (0.86 + tone * 0.22) * (1 + grain * 0.26 + ring * 0.05) * (1 - gap * 0.6);
        o[0] = (206 + hue * 14) * k2;
        o[1] = 171 * k2;
        o[2] = (126 - hue * 12) * k2;
        o[3] = (1 - gap) * (0.82 + grain * 0.3);
      },
      opt(2.2),
    );
  },

  /** continuous timber grain for furniture, beams and doors */
  wood(size, opt) {
    const n = lattice(61, 4);
    const n2 = lattice(62, 4);
    return synth(
      size,
      (u, v, o) => {
        const grain = fbm(n, u * 4, v * 128, 4) - 0.5;
        const wave = fbm(n2, u * 4, v * 8, 2) - 0.5;
        const ring = Math.sin((v * 20 + wave * 3) * 6.2832) * 0.5;
        const k = 1 + grain * 0.3 + ring * 0.07;
        o[0] = 208 * k;
        o[1] = 173 * k;
        o[2] = 128 * k;
        o[3] = 0.5 + grain * 0.8 + ring * 0.15;
      },
      opt(1.1),
    );
  },

  /** plain-weave cloth */
  fabric(size, opt) {
    const N = size / 4;
    const n = lattice(71, 8);
    return synth(
      size,
      (u, v, o) => {
        const x = u * N;
        const y = v * N;
        const par = (Math.floor(x) + Math.floor(y)) & 1;
        const h = Math.sin(Math.PI * (par ? fract(x) : fract(y)));
        const slub = fbm(n, u * 8, v * 128, 2) - 0.5;
        const blotch = fbm(n, u * 8 + 3, v * 8 + 5, 3) - 0.5;
        const c = 228 + (h - 0.6) * 16 + slub * 12 + blotch * 9;
        o[0] = c;
        o[1] = c - 1;
        o[2] = c - 3;
        o[3] = 0.3 + h * 0.7;
      },
      opt(0.9),
    );
  },

  /** pebbled leather grain (Worley cells) */
  leather(size, opt) {
    const K = 56;
    const r = mulberry(81);
    const px = new Float32Array(K * K);
    const py = new Float32Array(K * K);
    for (let i = 0; i < K * K; i++) {
      px[i] = r();
      py[i] = r();
    }
    const n = lattice(82, 8);
    return synth(
      size,
      (u, v, o) => {
        const x = u * K;
        const y = v * K;
        const xi = Math.floor(x);
        const yi = Math.floor(y);
        let f1 = 9;
        let f2 = 9;
        for (let j = -1; j <= 1; j++) {
          for (let i = -1; i <= 1; i++) {
            const cx = (((xi + i) % K) + K) % K;
            const cy = (((yi + j) % K) + K) % K;
            const dx = xi + i + px[cy * K + cx] - x;
            const dy = yi + j + py[cy * K + cx] - y;
            const d = dx * dx + dy * dy;
            if (d < f1) {
              f2 = f1;
              f1 = d;
            } else if (d < f2) f2 = d;
          }
        }
        const crease = smooth(0.0, 0.26, Math.sqrt(f2) - Math.sqrt(f1));
        const cloud = fbm(n, u * 8, v * 8, 3) - 0.5;
        const c = 232 * (0.95 + 0.05 * crease) + cloud * 14;
        o[0] = c;
        o[1] = c;
        o[2] = c;
        o[3] = crease;
      },
      opt(0.7),
    );
  },

  /** 300 mm glazed tile with grout lines */
  tile(size, opt) {
    const n = lattice(91, 8);
    return synth(
      size,
      (u, v, o) => {
        const fx = fract(u * 2);
        const fy = fract(v * 2);
        const d = Math.min(Math.min(fx, 1 - fx), Math.min(fy, 1 - fy)) / 2;
        const grout = 1 - smooth(0.003, 0.007, d);
        const tone = hash(Math.floor(u * 2) + 2 * Math.floor(v * 2));
        const cloud = fbm(n, u * 8, v * 8, 4) - 0.5;
        const c = lerp(238 + tone * 8 + cloud * 12, 188, grout);
        o[0] = c;
        o[1] = c;
        o[2] = c - 2;
        o[3] = smooth(0.003, 0.016, d);
      },
      opt(1.6),
    );
  },

  /** mown meadow */
  grass(size, opt) {
    const n = lattice(101, 8);
    const n2 = lattice(102, 32);
    const r = mulberry(103);
    return synth(
      size,
      (u, v, o) => {
        const a = fbm(n, u * 8, v * 8, 4);
        const b = fbm(n2, u * 64, v * 64, 3);
        const blade = fbm(n2, u * 128 + 9, v * 32 + 3, 2);
        const t = clamp01(a * 0.5 + b * 0.3 + blade * 0.3 + (r() - 0.5) * 0.22 - 0.05);
        let cr, cg, cb;
        if (t < 0.5) {
          const k = t * 2;
          cr = lerp(56, 88, k);
          cg = lerp(78, 114, k);
          cb = lerp(40, 56, k);
        } else {
          const k = (t - 0.5) * 2;
          cr = lerp(88, 134, k);
          cg = lerp(114, 152, k);
          cb = lerp(56, 84, k);
        }
        o[0] = cr;
        o[1] = cg;
        o[2] = cb;
        o[3] = b * 0.6 + blade * 0.4;
      },
      opt(1.4),
    );
  },

  bark(size, opt) {
    const n = lattice(111, 8);
    return synth(
      size,
      (u, v, o) => {
        const f = fbm(n, u * 24, v * 8, 4);
        const ridge = Math.pow(1 - Math.abs(2 * f - 1), 1.4);
        const c = lerp(52, 128, ridge);
        o[0] = c;
        o[1] = c * 0.84;
        o[2] = c * 0.68;
        o[3] = ridge;
      },
      opt(3),
    );
  },
};

/** cluster of leaves on a transparent card (alpha-tested) */
function leafTexture(size, aniso) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const r = mulberry(121);
  const count = 64;
  for (let i = 0; i < count; i++) {
    const ang = r() * Math.PI * 2;
    const rad = Math.sqrt(r()) * size * 0.38;
    const L = size * (0.11 + r() * 0.08);
    const W = L * (0.34 + r() * 0.14);
    const g = 78 + r() * 62;
    ctx.save();
    ctx.translate(size / 2 + Math.cos(ang) * rad, size / 2 + Math.sin(ang) * rad);
    ctx.rotate(r() * Math.PI * 2);
    ctx.fillStyle = `rgb(${(g * 0.66 + r() * 18) | 0},${g | 0},${(g * 0.42) | 0})`;
    ctx.beginPath();
    ctx.moveTo(-L / 2, 0);
    ctx.quadraticCurveTo(0, -W, L / 2, 0);
    ctx.quadraticCurveTo(0, W, -L / 2, 0);
    ctx.fill();
    ctx.strokeStyle = "rgba(190,205,140,0.3)";
    ctx.lineWidth = Math.max(1, size / 256);
    ctx.beginPath();
    ctx.moveTo(-L / 2, 0);
    ctx.lineTo(L / 2, 0);
    ctx.stroke();
    ctx.restore();
  }
  // un-premultiplied copy with a green bleed so mip levels never fringe to black
  const src = ctx.getImageData(0, 0, size, size).data;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const a = src[i * 4 + 3];
    if (a > 20) {
      data[i * 4] = src[i * 4];
      data[i * 4 + 1] = src[i * 4 + 1];
      data[i * 4 + 2] = src[i * 4 + 2];
    } else {
      data[i * 4] = 72;
      data[i * 4 + 1] = 104;
      data[i * 4 + 2] = 46;
    }
    data[i * 4 + 3] = a;
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/** soft rounded-rectangle used for fake contact shadows under furniture */
function decalTexture() {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = Math.abs((x + 0.5) / size - 0.5) * 2;
      const py = Math.abs((y + 0.5) / size - 0.5) * 2;
      const d = Math.hypot(Math.max(px - 0.42, 0), Math.max(py - 0.42, 0)) / 0.58;
      const a = Math.pow(clamp01(1 - d), 2.2);
      data[(y * size + x) * 4 + 3] = a * 255;
    }
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

const tick = () => new Promise((r) => setTimeout(r, 0));

/**
 * @param {{tex:number, normals:boolean, aniso:number}} tier
 * Yields to the browser between textures so the loading UI never freezes.
 */
export async function createTextures(tier, alive = () => true) {
  const out = {};
  for (const key of Object.keys(makers)) {
    if (!alive()) return out;
    const opt = (strength) => ({ normal: tier.normals ? strength : 0, aniso: tier.aniso });
    out[key] = makers[key](tier.tex, opt);
    await tick();
  }
  out.leaf = { map: leafTexture(Math.min(tier.tex, 256), tier.aniso) };
  out.decal = { map: decalTexture() };
  return out;
}

export function disposeTextures(tex) {
  for (const k of Object.keys(tex)) {
    tex[k].map?.dispose();
    tex[k].normalMap?.dispose();
  }
}
