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
        o[0] = c + 10;
        o[1] = c + 10;
        o[2] = c + 11;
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
        const k2 = (0.92 + tone * 0.12) * (1 + grain * 0.22 + ring * 0.05) * (1 - gap * 0.42);
        o[0] = (200 + hue * 12) * k2;
        o[1] = 174 * k2;
        o[2] = (140 - hue * 10) * k2;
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
        o[0] = 202 * k;
        o[1] = 176 * k;
        o[2] = 144 * k;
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
  /** pea gravel for the drive */
  gravel(size, opt) {
    const n = lattice(131, 64);
    const n2 = lattice(132, 8);
    return synth(
      size,
      (u, v, o) => {
        const peb = n(u * 64, v * 64);
        const fine = n(u * 64 * 3 + 7, v * 64 * 3 + 3);
        const patch = fbm(n2, u * 8, v * 8, 3) - 0.5;
        const c = 150 + (peb - 0.5) * 78 + (fine - 0.5) * 34 + patch * 26;
        o[0] = c * 1.02;
        o[1] = c * 0.97;
        o[2] = c * 0.88;
        o[3] = peb * 0.7 + fine * 0.3;
      },
      opt(1.6),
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

/**
 * Top-down lawn: thousands of short blade strokes over shaded thatch, back-to-front
 * from dark to light like the real thing. Strokes wrap, so the tile repeats seamlessly.
 */
function grassTexture(size, opt) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const r = mulberry(103);
  const n = lattice(101, 8);
  ctx.fillStyle = "rgb(58,74,34)";
  ctx.fillRect(0, 0, size, size);
  ctx.lineCap = "round";
  const total = Math.round((size * size) / 20);
  const px = size / 512;
  for (let i = 0; i < total; i++) {
    const t = i / total; // 0 = deep in the thatch, 1 = blade tips catching the light
    const x = r() * size;
    const y = r() * size;
    const patch = fbm(n, (x / size) * 8, (y / size) * 8, 3);
    const ang = (patch - 0.5) * 2.2 + (r() - 0.5) * 2.4;
    const len = (5 + r() * 11) * px;
    const lum = 76 + t * 92 + (r() - 0.5) * 36 + (patch - 0.5) * 30;
    const dry = r() > 0.95 ? 0.26 : 0;
    ctx.strokeStyle = `rgb(${(lum * (0.8 + dry)) | 0},${lum | 0},${(lum * (0.4 - dry * 0.2)) | 0})`;
    ctx.lineWidth = (0.9 + r() * 1.3) * px;
    const dx = Math.cos(ang) * len;
    const dy = Math.sin(ang) * len;
    for (const ox of x + dx > size || x + dx < 0 ? [0, x + dx > size ? -size : size] : [0]) {
      for (const oy of y + dy > size || y + dy < 0 ? [0, y + dy > size ? -size : size] : [0]) {
        ctx.beginPath();
        ctx.moveTo(x + ox, y + oy);
        ctx.lineTo(x + ox + dx, y + oy + dy);
        ctx.stroke();
      }
    }
  }
  const o = opt(1.1);
  let normalMap = null;
  if (o.normal) {
    const d = ctx.getImageData(0, 0, size, size).data;
    const H = new Float32Array(size * size);
    for (let i = 0; i < H.length; i++) H[i] = d[i * 4 + 1] / 255;
    normalMap = heightToNormal(H, size, o.normal, o.aniso);
  }
  return { map: finish(new THREE.CanvasTexture(c), o.aniso, true), normalMap };
}

/**
 * A spray of small leaves on twigs, on a transparent card. Leaves are painted back-to-front
 * from shaded to sunlit, so one flat card already reads as a little volume of foliage.
 */
function leafTexture(size, aniso) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d");
  const r = mulberry(121);
  const mid = size / 2;

  // twigs
  ctx.strokeStyle = "rgb(58,47,36)";
  ctx.lineCap = "round";
  const tips = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + r() * 0.5;
    const L = size * (0.26 + r() * 0.16);
    const bend = (r() - 0.5) * 0.9;
    const ex = mid + Math.cos(a) * L;
    const ey = mid + Math.sin(a) * L;
    const cx = mid + Math.cos(a + bend) * L * 0.55;
    const cy = mid + Math.sin(a + bend) * L * 0.55;
    ctx.lineWidth = Math.max(1, size / 150);
    ctx.beginPath();
    ctx.moveTo(mid, mid);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();
    tips.push([mid, mid, cx, cy, ex, ey]);
  }

  const count = 210;
  for (let i = 0; i < count; i++) {
    const t = i / count;
    // leaves hang off the twigs, with a few strays filling the gaps
    let x, y;
    if (r() < 0.8) {
      const [x0, y0, cx, cy, x1, y1] = tips[(r() * tips.length) | 0];
      const k = 0.18 + r() * 0.86;
      x = (1 - k) * (1 - k) * x0 + 2 * (1 - k) * k * cx + k * k * x1 + (r() - 0.5) * size * 0.1;
      y = (1 - k) * (1 - k) * y0 + 2 * (1 - k) * k * cy + k * k * y1 + (r() - 0.5) * size * 0.1;
    } else {
      const a = r() * Math.PI * 2;
      const d = Math.sqrt(r()) * size * 0.4;
      x = mid + Math.cos(a) * d;
      y = mid + Math.sin(a) * d;
    }
    const L = size * (0.062 + r() * 0.05);
    const W = L * (0.4 + r() * 0.16);
    const lum = 52 + Math.pow(t, 1.25) * 86 + (r() - 0.5) * 30;
    const yellow = r() > 0.94 ? 0.22 : 0;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(r() * Math.PI * 2);
    ctx.fillStyle = `rgb(${(lum * (0.7 + yellow) + r() * 10) | 0},${lum | 0},${(lum * (0.36 - yellow * 0.3) + r() * 8) | 0})`;
    ctx.beginPath();
    ctx.moveTo(-L / 2, 0);
    ctx.quadraticCurveTo(-L * 0.1, -W, L / 2, 0);
    ctx.quadraticCurveTo(-L * 0.1, W, -L / 2, 0);
    ctx.fill();
    // one half of every leaf folds away from the light
    ctx.fillStyle = "rgba(0,0,0,0.16)";
    ctx.beginPath();
    ctx.moveTo(-L / 2, 0);
    ctx.quadraticCurveTo(-L * 0.1, W, L / 2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(205,215,150,0.28)";
    ctx.lineWidth = Math.max(0.75, size / 420);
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
      data[i * 4] = 66;
      data[i * 4 + 1] = 92;
      data[i * 4 + 2] = 38;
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
  if (!alive()) return out;
  out.grass = grassTexture(tier.tex, (strength) => ({ normal: tier.normals ? strength : 0, aniso: tier.aniso }));
  await tick();
  out.leaf = { map: leafTexture(tier.tex, tier.aniso) };
  out.decal = { map: decalTexture() };
  return out;
}

export function disposeTextures(tex) {
  for (const k of Object.keys(tex)) {
    tex[k].map?.dispose();
    tex[k].normalMap?.dispose();
  }
}
