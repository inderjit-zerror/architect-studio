/**
 * Device tiers. Everything expensive scales from here: texture size, normal maps,
 * shadow resolution, leaf / grass counts, pixel ratio and even the material model
 * (the lite tier swaps PBR for Lambert shading and drops the environment map).
 */
const TIERS = {
  // no post-processing, Lambert shading, and frames are only drawn when something changes
  low: {
    name: "low", lite: true, post: false, idle: true, tex: 256, normals: false, aniso: 1, shadow: 1024,
    dpr: [0.7, 1.25], leaves: 210, leavesFar: 50, farTrees: 10, blades: 0, antialias: true, sky: 2,
  },
  // PBR + half-resolution ambient occlusion
  mid: {
    name: "mid", lite: false, post: true, idle: false, tex: 512, normals: true, aniso: 4, shadow: 2048,
    dpr: [0.7, 1.2], leaves: 400, leavesFar: 80, farTrees: 18, blades: 24000, antialias: true, sky: 3,
    ao: { halfRes: true, samples: 8, denoise: 6 }, bloom: false,
  },
  // full-resolution ambient occlusion + bloom
  high: {
    name: "high", lite: false, post: true, idle: false, tex: 512, normals: true, aniso: 8, shadow: 2048,
    dpr: [1, 1.75], leaves: 600, leavesFar: 110, farTrees: 26, blades: 52000, antialias: true, sky: 4,
    ao: { halfRes: false, samples: 12, denoise: 6 }, bloom: true,
  },
};

export function detectTier() {
  if (typeof window === "undefined") return TIERS.mid;
  const forced = new URLSearchParams(window.location.search).get("q");
  if (forced && TIERS[forced]) return TIERS[forced];

  const nav = navigator;
  const cores = nav.hardwareConcurrency || 4;
  const mem = nav.deviceMemory || 4;
  const mobile =
    /Android|iPhone|iPad|iPod/i.test(nav.userAgent) || (nav.maxTouchPoints > 1 && Math.min(window.screen.width, window.screen.height) < 820);

  let gpu = "";
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl");
    const ext = gl && gl.getExtension("WEBGL_debug_renderer_info");
    gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : "";
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    /* ignore */
  }
  const software = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
  const weak = /mali-4|mali-t|adreno \(tm\) [2-5]\d\d|powervr|hd graphics [2-5]\d{3}|gma/i.test(gpu);

  if (software || weak || cores <= 2 || mem <= 2 || (mobile && (cores <= 6 || mem <= 4))) return TIERS.low;
  if (mobile || cores <= 6 || mem <= 4 || (/intel/i.test(gpu) && !/arc|iris xe/i.test(gpu))) return TIERS.mid;
  return TIERS.high;
}
