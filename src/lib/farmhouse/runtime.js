import * as THREE from "three";

/* Display-space (sRGB) colours used by both CSS and the sketch phase. */
export const PAPER = "#f2efe7";
export const INK = "#1b1e22";

/* Scene-referred (linear) light and sky colours. Everything in the canvas is rendered in
   scene-linear light and goes through one tone curve, so these are "real" radiances. */
export const HORIZON_LIN = [0.62, 0.71, 0.82];
export const ZENITH_LIN = [0.085, 0.215, 0.56];
// what distance fades to: a hazy far tree line rather than bare sky, so the land has depth
export const FOG_LIN = [0.36, 0.46, 0.47];
export const SUN_COLOR = [1.0, 0.9, 0.76];
export const EXPOSURE = 1.0;
export const INDOOR_EXPOSURE = 1.2; // a camera indoors opens up: windows blow out, rooms read bright

/** hex -> raw display-space rgb (no linearisation) */
export const srgb = (hex) => {
  const v = parseInt(hex.slice(1), 16);
  return new THREE.Vector3(((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255);
};

/** afternoon sun from the front-left: raking light on the facade, long soft shadows */
export const SUN_DIR = new THREE.Vector3(-0.6, 0.52, 0.61).normalize();

/* ---------------------------------------------------------------------------
 * Tone curve (Khronos PBR Neutral – the same maths as THREE.NeutralToneMapping).
 * Having it in JS lets the sketch phase ask "which scene value ends up as this
 * exact paper colour on screen?", so the drawing and the lit model share one pipeline.
 * ------------------------------------------------------------------------ */
function tone(r, g, b, out) {
  const x = Math.min(r, g, b);
  const offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
  r -= offset;
  g -= offset;
  b -= offset;
  const peak = Math.max(r, g, b);
  if (peak >= 0.76) {
    const d = 0.24;
    const newPeak = 1 - (d * d) / (peak + d - 0.76);
    const s = newPeak / peak;
    const gm = 1 - 1 / (0.15 * (peak - newPeak) + 1);
    r = r * s + (newPeak - r * s) * gm;
    g = g * s + (newPeak - g * s) * gm;
    b = b * s + (newPeak - b * s) * gm;
  }
  return out.set(r, g, b);
}

const _a = new THREE.Vector3();

/** scene-linear -> tone-mapped linear (what a fog colour must be when materials tone-map themselves) */
export function toned(v, out = new THREE.Vector3()) {
  return tone(v.x * EXPOSURE, v.y * EXPOSURE, v.z * EXPOSURE, out);
}

/** display colour (hex) -> the scene-linear value that the tone curve maps onto it */
export function sceneOf(hex) {
  const t = new THREE.Color(hex); // linear target
  const x = new THREE.Vector3(t.r, t.g, t.b);
  for (let i = 0; i < 120; i++) {
    tone(x.x, x.y, x.z, _a);
    x.x += t.r - _a.x;
    x.y += t.g - _a.y;
    x.z += t.b - _a.z;
  }
  return x.divideScalar(EXPOSURE);
}

export const PAPER_SCENE = sceneOf(PAPER);
export const INK_SCENE = sceneOf(INK);

/**
 * One uniform object shared by every material in the scene.
 * GSAP tweens these `.value`s directly, so nothing re-renders in React.
 */
export const U = {
  uDraw: { value: 0 }, // 0..1 sketch lines drawn
  uInk: { value: 1 }, // line opacity
  uHatch: { value: 0 }, // pencil hatching on the paper model
  uReveal: { value: 0 }, // 0..1 paper -> real materials
  uSky: { value: 0 }, // 0..1 paper background -> sky
  uGrow: { value: 0 }, // 0..1 trees / grass growth
  uRoof: { value: 0 }, // 0..1 roof + ceiling dissolve
  uTime: { value: 0 },
  uWind: { value: 1 }, // 0 on devices that only render on demand
  uLife: { value: 0 }, // 0..1 the people in the garden fade in once the house is built
  uPx: { value: 1 }, // device pixel ratio
  uPaper: { value: PAPER_SCENE.clone() }, // current backdrop colour (scene-linear)
  uPaper0: { value: PAPER_SCENE.clone() }, // the drafting paper itself (never changes)
  uPaperDark: { value: sceneOf("#a9a69e").divide(PAPER_SCENE) }, // multiplier for paper under full pencil hatching
  uSun: { value: SUN_DIR.clone() },
  uSunColor: { value: new THREE.Vector3(...SUN_COLOR) },
};

/** Non-reactive handles shared between the DOM overlay and the canvas. */
export const rt = {
  pins: new Map(), // id -> HTMLElement
  doorPins: new Map(),
  progressEl: null,
  skip: null, // () => void, set by the intro timeline
  replay: null,
  dragging: false,
  hdr: false, // the renderer has a float output buffer (tone mapping happens at the very end)
  idle: false, // this device renders on demand
  strolling: false, // the garden figures are moving: on-demand devices tick over at ~30 fps
  lean: null, // () => void: drop the screen-space effects (set by the canvas while they are on)
  awakeUntil: 0, // demand rendering: keep drawing frames until this timestamp (ms)
  wake: null, // (ms?) => void, set by the canvas
  freecam: null, // dev only: { pos: [x,y,z], look: [x,y,z], fov } pins the camera for inspection
  intro: { theta: -0.42, phi: 1.2, zoom: 0.52 }, // camera orbit driven by the intro timeline
};

export function resetUniforms() {
  U.uDraw.value = 0;
  U.uInk.value = 1;
  U.uHatch.value = 0;
  U.uReveal.value = 0;
  U.uSky.value = 0;
  U.uGrow.value = 0;
  U.uRoof.value = 0;
  U.uLife.value = 0;
  U.uPaper.value.copy(PAPER_SCENE);
}
