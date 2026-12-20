/**
 * Device tiers. Everything expensive scales from here: texture size, normal maps,
 * shadow resolution, leaf / grass counts, pixel ratio and even the material model
 * (the lite tier swaps PBR for Lambert shading and drops the environment map).
 */
const TIERS = {
  low: {
    name: "low", lite: true, tex: 256, normals: false, aniso: 1, shadow: 1024,
    dpr: [0.7, 1.25], leaves: 170, leavesFar: 40, farTrees: 8, blades: 0, antialias: true,
  },
  mid: {
    name: "mid", lite: false, tex: 512, normals: true, aniso: 4, shadow: 2048,
    dpr: [0.8, 1.5], leaves: 300, leavesFar: 60, farTrees: 12, blades: 15000, antialias: true,
  },
  high: {
    name: "high", lite: false, tex: 512, normals: true, aniso: 8, shadow: 2048,
    dpr: [1, 2], leaves: 440, leavesFar: 80, farTrees: 16, blades: 30000, antialias: true,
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
