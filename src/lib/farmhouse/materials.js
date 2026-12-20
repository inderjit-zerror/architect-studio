import * as THREE from "three";
import { U, PAPER, HORIZON, ZENITH, srgb, SUN_DIR } from "./runtime";

/* ---------------------------------------------------------------------------
 * Shader patch shared by every surface of the house.
 *
 *  1. SKETCH  – until the reveal front passes a fragment it is drawn as blank
 *               paper with pencil hatching on the faces turned away from the sun.
 *  2. REVEAL  – a noisy front sweeps upward (house) or outward (ground) and the
 *               real lit, textured material appears behind a warm glowing edge.
 *  3. ROOF    – roof + ceiling can dissolve so the camera can drop into a room.
 *
 * It is injected into the stock three.js materials with onBeforeCompile, so we
 * keep their lighting, shadows, fog and tone mapping for free.
 * ------------------------------------------------------------------------ */

const PARS_F = /* glsl */ `
uniform float uReveal;
uniform float uHatch;
uniform float uRoof;
uniform float uPx;
uniform vec3 uPaper;
uniform vec3 uSun;
varying vec3 vWPos;
varying vec3 vWNrm;
float fhHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float fhNoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fhHash(i), fhHash(i + vec2(1.0, 0.0)), f.x),
             mix(fhHash(i + vec2(0.0, 1.0)), fhHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

const ROOF_DISCARD = /* glsl */ `
#ifdef FH_ROOF
  float fhDn = fhNoise(vWPos.xz * 1.35 + vWPos.y * 0.8) * 0.86 + fhHash(floor(gl_FragCoord.xy)) * 0.14;
  if (uRoof > 0.001 && fhDn < uRoof * 1.03) discard;
#endif
`;

const GROUND_TINT = /* glsl */ `
#ifdef FH_GROUND
  diffuseColor.rgb *= 0.84 + 0.3 * fhNoise(vWPos.xz * 0.12);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.05, 0.74), fhNoise(vWPos.xz * 0.04 + 9.0) * 0.55);
#endif
`;

const REVEAL = /* glsl */ `
{
  #ifdef FH_GROUND
    float fhFront = uReveal * uReveal * 210.0 - 1.5;
    float fhCoord = length(vWPos.xz) + (fhNoise(vWPos.xz * 0.5) - 0.5) * 3.0;
    float fhBand = 0.8;
  #else
    float fhFront = uReveal * 11.0 - 0.6;
    float fhCoord = vWPos.y + (fhNoise(vWPos.xz * 2.1 + vWPos.y * 1.3) - 0.5) * 0.55;
    float fhBand = 0.14;
  #endif
  float fhK = smoothstep(0.0, 0.05, fhCoord - fhFront);
  if (fhK > 0.0) {
    #ifdef FH_GLASS
      float fhDark = 0.62;
    #else
      float fhDark = clamp((0.5 - dot(normalize(vWNrm), uSun)) / 1.2, 0.0, 1.0);
    #endif
    vec2 fc = gl_FragCoord.xy / uPx;
    float h1 = 1.0 - smoothstep(0.09, 0.2, abs(fract((fc.x + fc.y) / 7.0) - 0.5));
    float h2 = 1.0 - smoothstep(0.09, 0.2, abs(fract((fc.x - fc.y) / 7.0) - 0.5));
    float fhHatch = (h1 * smoothstep(0.08, 0.5, fhDark) * 0.2 + h2 * smoothstep(0.7, 1.0, fhDark) * 0.15) * uHatch;
    gl_FragColor = vec4(mix(gl_FragColor.rgb, uPaper * (1.0 - fhHatch), fhK), mix(gl_FragColor.a, 1.0, fhK));
  }
  float fhEdge = (1.0 - smoothstep(0.0, fhBand, abs(fhCoord - fhFront))) * step(0.004, uReveal) * step(uReveal, 0.99);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.95, 0.82), fhEdge * 0.8);
  #ifdef FH_ROOF
    float fhRe = (1.0 - smoothstep(uRoof * 1.03, uRoof * 1.03 + 0.07, fhDn)) * step(0.001, uRoof);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.95, 0.85), fhRe * 0.7);
  #endif
}
`;

export function patchReveal(mat, { roof = false, ground = false, glass = false } = {}) {
  mat.defines = mat.defines || {};
  if (roof) mat.defines.FH_ROOF = "";
  if (ground) mat.defines.FH_GROUND = "";
  if (glass) mat.defines.FH_GLASS = "";
  mat.onBeforeCompile = (s) => {
    s.uniforms.uReveal = U.uReveal;
    s.uniforms.uHatch = U.uHatch;
    s.uniforms.uRoof = U.uRoof;
    s.uniforms.uPx = U.uPx;
    s.uniforms.uPaper = U.uPaper;
    s.uniforms.uSun = U.uSun;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNrm;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNrm = normalize(mat3(modelMatrix) * normal);",
      );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\n" + PARS_F)
      .replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\n" + ROOF_DISCARD)
      .replace("#include <map_fragment>", "#include <map_fragment>\n" + GROUND_TINT)
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n" + REVEAL);
  };
  mat.customProgramCacheKey = () => "fh-reveal";
  return mat;
}

/* ---------------------------------------------------------------------------
 * Foliage: grows from its root with uGrow, sways with uTime, and (optionally)
 * dithers away when the camera gets very close so leaves never slap the lens.
 * ------------------------------------------------------------------------ */
export function patchFoliage(mat, { fade = false, up = false } = {}) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uGrow = U.uGrow;
    s.uniforms.uTime = U.uTime;
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 aBase;\nattribute float aSway;\nuniform float uGrow;\nuniform float uTime;\nvarying float vFhDist;",
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        vec3 transformed = vec3(position);
        float fhG = clamp((uGrow * 1.7 - aBase.w) / 0.7, 0.0, 1.0);
        fhG = 1.0 - pow(1.0 - fhG, 3.0);
        transformed = aBase.xyz + (transformed - aBase.xyz) * fhG;
        float fhW = aSway * fhG;
        transformed.x += sin(uTime * 1.25 + position.x * 0.9 + position.y * 1.3) * 0.07 * fhW;
        transformed.z += cos(uTime * 1.05 + position.z * 0.8 + position.y * 1.1) * 0.06 * fhW;
        transformed.y += sin(uTime * 1.7 + position.x * 1.7 + position.z * 1.3) * 0.025 * fhW;
        `,
      )
      .replace("#include <project_vertex>", "#include <project_vertex>\nvFhDist = -mvPosition.z;");
    if (up) {
      // grass blades are lit like the lawn they stand on, whichever way they face
      s.fragmentShader = s.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        "#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n  normal *= faceDirection;\n#endif",
      );
    }
    if (fade) {
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vFhDist;")
        .replace(
          "#include <alphatest_fragment>",
          /* glsl */ `#include <alphatest_fragment>
          if (vFhDist < 3.4) {
            float fhT = (vFhDist - 1.3) / 2.1;
            if (fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) > fhT) discard;
          }`,
        );
    }
  };
  mat.customProgramCacheKey = () => `fh-foliage-${fade}-${up}`;
  return mat;
}

/* ---------------------------------------------------------------------------
 * Material library
 * ------------------------------------------------------------------------ */
const DEFS = {
  siding: { tex: "siding", rough: 0.86, metal: 0, n: 0.9 },
  roof: { tex: "roof", rough: 0.56, metal: 0.35, n: 0.55, env: 1.0 },
  stone: { tex: "stone", rough: 0.93, metal: 0, n: 1.2 },
  plaster: { tex: "plaster", rough: 0.95, metal: 0, n: 0.16 },
  planks: { tex: "planks", rough: 0.5, metal: 0, n: 0.8 },
  wood: { tex: "wood", rough: 0.56, metal: 0, n: 0.6 },
  fabric: { tex: "fabric", rough: 0.97, metal: 0, n: 0.6 },
  leather: { tex: "leather", rough: 0.5, metal: 0, n: 0.26 },
  tile: { tex: "tile", rough: 0.14, metal: 0, n: 0.7 },
  matte: { rough: 0.78, metal: 0 },
  gloss: { rough: 0.1, metal: 0, env: 1.2 },
  metal: { rough: 0.3, metal: 0.92, env: 1.25 },
  mirror: { rough: 0.03, metal: 1, env: 1.5 },
};

export function createMaterials(tier, tex) {
  const cache = new Map();
  const lite = tier.lite;

  const get = (group, key) => {
    const id = `${group}/${key}`;
    if (cache.has(id)) return cache.get(id);
    const roof = group === "roof";
    let m;

    if (key === "decal") {
      m = new THREE.MeshBasicMaterial({
        map: tex.decal.map,
        color: 0x000000,
        transparent: true,
        opacity: 0.4,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      });
      cache.set(id, m);
      return m;
    }

    if (key === "glow") {
      m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    } else if (key === "glass") {
      m = lite
        ? new THREE.MeshBasicMaterial({ color: "#bcd3de", transparent: true, opacity: 0.26, depthWrite: false })
        : new THREE.MeshStandardMaterial({
            color: "#93a8b3",
            metalness: 0.88,
            roughness: 0.05,
            transparent: true,
            opacity: 0.34,
            envMapIntensity: 1.7,
            depthWrite: false,
          });
      patchReveal(m, { roof, glass: true });
      cache.set(id, m);
      return m;
    } else if (key === "leaf") {
      const opts = { map: tex.leaf.map, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true };
      m = lite ? new THREE.MeshLambertMaterial(opts) : new THREE.MeshStandardMaterial({ ...opts, roughness: 0.8 });
    } else {
      const d = DEFS[key];
      if (!d) throw new Error("unknown material " + key);
      const t = d.tex ? tex[d.tex] : null;
      if (lite) {
        m = new THREE.MeshLambertMaterial({ map: t?.map ?? null, vertexColors: true });
      } else {
        m = new THREE.MeshStandardMaterial({
          map: t?.map ?? null,
          normalMap: t?.normalMap ?? null,
          vertexColors: true,
          roughness: d.rough,
          metalness: d.metal,
          envMapIntensity: d.env ?? 1,
        });
        if (t?.normalMap) m.normalScale.setScalar(d.n ?? 1);
      }
    }
    patchReveal(m, { roof });
    cache.set(id, m);
    return m;
  };

  const ground = (() => {
    const opts = { map: tex.grass.map };
    const m = lite
      ? new THREE.MeshLambertMaterial(opts)
      : new THREE.MeshStandardMaterial({ ...opts, normalMap: tex.grass.normalMap, roughness: 1, metalness: 0, envMapIntensity: 0.35 });
    return patchReveal(m, { ground: true });
  })();

  const leaves = (() => {
    // tree cards are emitted with both windings and outward normals, so single-sided is correct here
    const opts = { map: tex.leaf.map, alphaTest: 0.48, vertexColors: true };
    const m = lite
      ? new THREE.MeshLambertMaterial(opts)
      : new THREE.MeshStandardMaterial({ ...opts, roughness: 0.85, metalness: 0, envMapIntensity: 0.5 });
    return patchFoliage(m, { fade: true });
  })();
  const leavesDepth = patchFoliage(new THREE.MeshDepthMaterial(), {});

  const bark = (() => {
    const opts = { map: tex.bark.map, vertexColors: true };
    const m = lite
      ? new THREE.MeshLambertMaterial(opts)
      : new THREE.MeshStandardMaterial({ ...opts, normalMap: tex.bark.normalMap, roughness: 0.95, metalness: 0, envMapIntensity: 0.4 });
    return patchFoliage(m, {});
  })();
  const barkDepth = patchFoliage(new THREE.MeshDepthMaterial(), {});

  const blades = patchFoliage(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { up: true });

  return {
    get,
    ground,
    leaves,
    leavesDepth,
    bark,
    barkDepth,
    blades,
    dispose() {
      for (const m of cache.values()) m.dispose();
      [ground, leaves, leavesDepth, bark, barkDepth, blades].forEach((m) => m.dispose());
    },
  };
}

/* ---------------------------------------------------------------------------
 * Sky: an infinite gradient dome that cross-fades from drafting paper.
 * The same shader (in linear mode) is baked once into the environment map.
 * ------------------------------------------------------------------------ */
export function createSkyMaterial({ linear = false } = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    uniforms: {
      uSky: linear ? { value: 1 } : U.uSky,
      uLinear: { value: linear ? 1 : 0 },
      uPaper0: { value: srgb(PAPER) },
      uHorizon: { value: srgb(HORIZON) },
      uZenith: { value: srgb(ZENITH) },
      uSun: { value: SUN_DIR.clone() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uSky; uniform float uLinear;
      uniform vec3 uPaper0; uniform vec3 uHorizon; uniform vec3 uZenith; uniform vec3 uSun;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 col = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.7, h), 0.75));
        float sd = max(dot(d, uSun), 0.0);
        col += vec3(1.0, 0.9, 0.72) * (pow(sd, 18.0) * 0.16 + pow(sd, 220.0) * 0.35);
        if (uLinear > 0.5) {
          vec3 ground = vec3(0.42, 0.46, 0.34);
          col = mix(col, ground, smoothstep(0.0, -0.25, d.y));
          col = pow(col, vec3(2.2));
          col += vec3(1.0, 0.92, 0.78) * pow(sd, 400.0) * 14.0;
          gl_FragColor = vec4(col, 1.0);
        } else {
          gl_FragColor = vec4(mix(uPaper0, col, uSky), 1.0);
        }
      }
    `,
  });
}

/** PMREM environment generated from the procedural sky (no HDR download). */
export function createEnvironment(renderer) {
  const scene = new THREE.Scene();
  const mat = createSkyMaterial({ linear: true });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), mat);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rtg = pmrem.fromScene(scene, 0.03);
  pmrem.dispose();
  mesh.geometry.dispose();
  mat.dispose();
  return rtg;
}
