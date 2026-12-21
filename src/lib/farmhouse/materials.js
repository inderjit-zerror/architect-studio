import * as THREE from "three";
import { U, HORIZON_LIN, ZENITH_LIN, FOG_LIN, SUN_DIR, SUN_COLOR } from "./runtime";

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
 * keep their lighting, shadows, fog and tone mapping for free. The paper is written
 * in scene-linear light just before tone mapping, so it looks identical whether the
 * material tone-maps itself (lite tier) or the frame is tone-mapped at the very end.
 * ------------------------------------------------------------------------ */

const PARS_F = /* glsl */ `
uniform float uReveal;
uniform float uHatch;
uniform float uRoof;
uniform float uPx;
uniform vec3 uPaper;
uniform vec3 uPaperDark;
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
  {
    // a lawn is never one green: broad patches, drier spots, and darker damp ground near the walls
    vec2 gp = vWPos.xz;
    float gBroad = fhNoise(gp * 0.045 + 3.1);
    float gMid = fhNoise(gp * 0.17 + 11.0);
    float gFine = fhNoise(gp * 1.9);
    diffuseColor.rgb *= 0.74 + 0.34 * gMid + 0.16 * gFine;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.34, 1.14, 0.62), smoothstep(0.52, 0.86, gBroad) * 0.55);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.86, 0.78), smoothstep(0.5, 0.12, gBroad) * 0.5);
    // inside the paddock the lawn is mown in alternating passes; outside it is left rough
    vec2 gIn = smoothstep(vec2(19.6, 18.9), vec2(18.4, 17.7), abs(gp - vec2(0.0, 3.5)));
    float gMown = gIn.x * gIn.y;
    float gStripe = smoothstep(-0.25, 0.25, sin((gp.x * 0.86 + gp.y * 0.5) * 2.2));
    diffuseColor.rgb *= 1.0 + gMown * (gStripe - 0.5) * 0.2;
    diffuseColor.rgb = mix(diffuseColor.rgb * vec3(1.12, 1.04, 0.8), diffuseColor.rgb, 0.45 + 0.55 * gMown);
    // soft contact darkening where the lawn meets the house and the deck
    vec2 gq = abs(gp - vec2(0.0, 1.0)) - vec2(9.15, 5.6);
    float gd = length(max(gq, 0.0)) + min(max(gq.x, gq.y), 0.0);
    diffuseColor.rgb *= 0.5 + 0.5 * smoothstep(-0.2, 1.5, gd);
    // the lawn thins out into rougher, paler field grass far from the house
    float gFar = smoothstep(24.0, 60.0, length(gp));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.08, 0.74), gFar * 0.6);
    // beyond the trees the land is a patchwork of pasture, some of it cut, some left long
    float gField = sin(gp.x * 0.023 + 1.3) * sin(gp.y * 0.019 + 0.4) + 0.5 * sin(gp.x * 0.011 - gp.y * 0.015);
    diffuseColor.rgb *= 1.0 + smoothstep(45.0, 110.0, length(gp)) * gField * 0.16;
  }
#endif
`;

const REVEAL = /* glsl */ `
{
  #ifdef FH_GROUND
    // same pace across the garden as before, then it races out to the horizon
    float fhFront = uReveal * uReveal * 210.0 + pow(uReveal, 8.0) * 380.0 - 1.5;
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
    float fhHatch = (h1 * smoothstep(0.08, 0.5, fhDark) * 0.57 + h2 * smoothstep(0.7, 1.0, fhDark) * 0.43) * uHatch;
    gl_FragColor = vec4(mix(gl_FragColor.rgb, uPaper * mix(vec3(1.0), uPaperDark, fhHatch), fhK), mix(gl_FragColor.a, 1.0, fhK));
  }
  float fhEdge = (1.0 - smoothstep(0.0, fhBand, abs(fhCoord - fhFront))) * step(0.004, uReveal) * step(uReveal, 0.99);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(2.3, 2.0, 1.45), fhEdge * 0.8);
  #ifdef FH_ROOF
    float fhRe = (1.0 - smoothstep(uRoof * 1.03, uRoof * 1.03 + 0.07, fhDn)) * step(0.001, uRoof);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(2.0, 1.75, 1.3), fhRe * 0.7);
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
    s.uniforms.uPaperDark = U.uPaperDark;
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
      .replace("#include <tonemapping_fragment>", REVEAL + "\n#include <tonemapping_fragment>");
  };
  mat.customProgramCacheKey = () => "fh-reveal";
  return mat;
}

/* ---------------------------------------------------------------------------
 * Foliage: grows from its root with uGrow, sways with uTime, and (optionally)
 * dithers away when the camera gets very close so leaves never slap the lens.
 * ------------------------------------------------------------------------ */
export function patchFoliage(mat, { fade = false, up = false, leaf = false } = {}) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uGrow = U.uGrow;
    s.uniforms.uTime = U.uTime;
    s.uniforms.uWind = U.uWind;
    s.uniforms.uSunColor = U.uSunColor;
    s.vertexShader = s.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nattribute vec4 aBase;\nattribute float aSway;\nuniform float uGrow;\nuniform float uTime;\nuniform float uWind;\nvarying float vFhDist;",
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `
        vec3 transformed = vec3(position);
        float fhG = clamp((uGrow * 1.7 - aBase.w) / 0.7, 0.0, 1.0);
        fhG = 1.0 - pow(1.0 - fhG, 3.0);
        transformed = aBase.xyz + (transformed - aBase.xyz) * fhG;
        float fhW = aSway * fhG * uWind;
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
    if (leaf) {
      // thin leaves let sunlight through: lift the side facing away from the sun with a warm, saturated glow
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uSunColor;")
        .replace(
          "#include <lights_fragment_end>",
          /* glsl */ `#include <lights_fragment_end>
          #if NUM_DIR_LIGHTS > 0
          {
            float fhBackLit = clamp(-dot(normal, directionalLights[0].direction) * 0.6 + 0.4, 0.0, 1.0);
            float fhThrough = pow(clamp(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.0, 1.0), 2.0);
            vec3 fhTint = diffuseColor.rgb * vec3(1.25, 1.2, 0.5);
            reflectedLight.directDiffuse += fhTint * uSunColor * fhBackLit * (0.16 + 0.7 * fhThrough);
          }
          #endif`,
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
  mat.customProgramCacheKey = () => `fh-foliage-${fade}-${up}-${leaf}`;
  return mat;
}

/** Figures in the garden appear with a fine dither once the model is fully revealed. */
export function patchLife(mat) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uLife = U.uLife;
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uLife;")
      .replace(
        "#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\nif (fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) >= uLife) discard;",
      );
  };
  mat.customProgramCacheKey = () => "fh-life";
  return mat;
}

/* ---------------------------------------------------------------------------
 * Material library
 * ------------------------------------------------------------------------ */
const DEFS = {
  siding: { tex: "siding", rough: 0.86, metal: 0, n: 0.9 },
  roof: { tex: "roof", rough: 0.46, metal: 0.22, n: 0.6, env: 0.75 },
  gravel: { tex: "gravel", rough: 1, metal: 0, n: 1.1, env: 0.3 },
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
      // emitters (bulbs, LED strips): well above 1.0 so they clip to white and feed the bloom
      m = new THREE.MeshBasicMaterial({ vertexColors: true });
      m.color.setScalar(2.4);
    } else if (key === "glass") {
      m = lite
        ? new THREE.MeshBasicMaterial({ color: "#bcd3de", transparent: true, opacity: 0.26, depthWrite: false })
        : new THREE.MeshStandardMaterial({
            color: "#93a8b3",
            metalness: 0.7,
            roughness: 0.09,
            transparent: true,
            opacity: 0.46,
            envMapIntensity: 2.3,
            depthWrite: false,
          });
      patchReveal(m, { roof, glass: true });
      cache.set(id, m);
      return m;
    } else if (key === "leaf") {
      const opts = { map: tex.leaf.map, alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true };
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
    // alpha-to-coverage lets the MSAA samples resolve leaf edges instead of hard-cutting them
    const opts = { map: tex.leaf.map, alphaTest: 0.36, alphaToCoverage: true, vertexColors: true };
    const m = lite
      ? new THREE.MeshLambertMaterial(opts)
      : new THREE.MeshStandardMaterial({ ...opts, roughness: 0.85, metalness: 0, envMapIntensity: 0.5 });
    return patchFoliage(m, { fade: true, leaf: true });
  })();
  // shadows are cast by the leaves themselves, not by the cards they are painted on
  const leavesDepth = patchFoliage(new THREE.MeshDepthMaterial({ map: tex.leaf.map, alphaTest: 0.36 }), {});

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
 * Sky: a scene-linear dome (gradient, sun glow, drifting cloud, far tree line)
 * that cross-fades from drafting paper. The same shader, without the paper and
 * with the ground below the horizon, is baked once into the environment map.
 * ------------------------------------------------------------------------ */
const SKY_FRAG = /* glsl */ `
  uniform float uSky; uniform float uTime;
  uniform vec3 uPaper0; uniform vec3 uHorizon; uniform vec3 uZenith; uniform vec3 uFog; uniform vec3 uBounce; uniform vec3 uSun; uniform vec3 uSunColor;
  varying vec3 vDir;
  float sHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float sNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(sHash(i), sHash(i + vec2(1.0, 0.0)), f.x), mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float sFbm(vec2 p) {
    float a = 0.5; float v = 0.0;
    for (int i = 0; i < SKY_OCTAVES; i++) { v += a * sNoise(p); p = p * 2.03 + 17.0; a *= 0.5; }
    return v;
  }
  void main() {
    vec3 d = normalize(vDir);
    float h = max(d.y, 0.0);
    float sd = max(dot(d, uSun), 0.0);

    // clear-sky gradient: pale and hazy at the horizon, deep overhead, brighter toward the sun
    vec3 col = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.62, h), 0.52));
    col *= 1.0 + 0.3 * pow(sd, 3.0);
    col += uSunColor * (pow(sd, 24.0) * 0.16 + pow(sd, 260.0) * 1.1);

    // high thin cloud on a flat layer, lit by the sun, thinning toward the zenith and horizon
    vec2 cp = d.xz / (d.y + 0.11) * 1.15 + vec2(uTime * 0.004, uTime * 0.0015);
    float cl = sFbm(cp) * 0.62 + sFbm(cp * 2.7 + 4.0) * 0.38;
    float cover = smoothstep(0.5, 0.78, cl) * smoothstep(0.015, 0.16, d.y) * (1.0 - 0.45 * smoothstep(0.5, 1.0, d.y));
    vec3 cloud = mix(vec3(0.82, 0.86, 0.93), vec3(1.12, 1.07, 0.98), smoothstep(0.55, 0.9, cl)) * (0.86 + 0.5 * pow(sd, 2.0));
    col = mix(col, cloud, cover * 0.9);

    #ifdef SKY_ENV
      // what the lawn sends back up: this is the bounce light under eaves and on ceilings
      col = mix(col, uBounce, smoothstep(0.02, -0.12, d.y));
      col += uSunColor * smoothstep(0.9988, 0.9996, sd) * 9.0;
      gl_FragColor = vec4(col, 1.0);
    #else
      // the land beyond the paddock, in three receding layers: blue hills, a wooded ridge,
      // then the near tree line that the lawn's own haze runs into
      float az = atan(d.z, d.x);
      float hills = 0.03 + 0.032 * sNoise(vec2(az * 4.0, 2.0)) + 0.012 * sNoise(vec2(az * 15.0, 9.0));
      float fHills = smoothstep(hills + 0.003, hills - 0.003, d.y);
      col = mix(col, mix(vec3(0.2, 0.29, 0.4), uHorizon, 0.5), fHills * 0.9);
      float ridge = 0.016 + 0.014 * sNoise(vec2(az * 11.0, 1.0)) + 0.008 * sNoise(vec2(az * 37.0, 7.0)) + 0.003 * sNoise(vec2(az * 140.0, 3.0));
      float fRidge = smoothstep(ridge + 0.002, ridge - 0.002, d.y);
      col = mix(col, mix(vec3(0.07, 0.13, 0.1), uHorizon, 0.42), fRidge * 0.95);
      float trees = 0.007 + 0.014 * sNoise(vec2(az * 60.0, 4.0)) + 0.008 * sNoise(vec2(az * 210.0, 8.0)) + 0.003 * sNoise(vec2(az * 600.0, 2.0));
      float fTrees = smoothstep(trees + 0.0012, trees - 0.0012, d.y);
      col = mix(col, mix(vec3(0.035, 0.07, 0.035), uFog, 0.45 + 0.25 * sNoise(vec2(az * 31.0, 5.0))), fTrees);
      col = mix(col, uFog, smoothstep(0.003, -0.004, d.y));
      float tree = max(fHills, max(fRidge, fTrees));
      col += uSunColor * smoothstep(0.99935, 0.9997, sd) * 14.0 * (1.0 - tree);
      gl_FragColor = vec4(mix(uPaper0, col, uSky), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    #endif
  }
`;

export function createSkyMaterial({ env = false, octaves = 4, bounce = [0.085, 0.105, 0.05] } = {}) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    defines: env ? { SKY_ENV: "", SKY_OCTAVES: 3 } : { SKY_OCTAVES: octaves },
    uniforms: {
      uSky: env ? { value: 1 } : U.uSky,
      uTime: env ? { value: 0 } : U.uTime,
      uPaper0: U.uPaper0,
      uHorizon: { value: new THREE.Vector3(...HORIZON_LIN) },
      uZenith: { value: new THREE.Vector3(...ZENITH_LIN) },
      uFog: { value: new THREE.Vector3(...FOG_LIN) },
      uBounce: { value: new THREE.Vector3(...bounce) }, // what the ground sends back up into the reflections
      uSun: { value: SUN_DIR.clone() },
      uSunColor: { value: new THREE.Vector3(...SUN_COLOR) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0);
        gl_Position = p.xyww;
      }
    `,
    fragmentShader: SKY_FRAG,
  });
}

/** PMREM environment generated from the procedural sky (no HDR download). */
export function createEnvironment(renderer, bounce) {
  const scene = new THREE.Scene();
  const mat = createSkyMaterial(bounce ? { env: true, bounce } : { env: true });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 12), mat);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rtg = pmrem.fromScene(scene, 0.02);
  pmrem.dispose();
  mesh.geometry.dispose();
  mat.dispose();
  return rtg;
}
