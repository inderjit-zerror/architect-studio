import * as THREE from "three";

/* Display-space (sRGB) colours used by both CSS and shaders. */
export const PAPER = "#f2efe7";
export const INK = "#1b1e22";
export const HORIZON = "#e9eeec";
export const ZENITH = "#9fc3e4";

/** hex -> raw display-space rgb (no linearisation), for shaders that write after colour conversion */
export const srgb = (hex) => {
  const v = parseInt(hex.slice(1), 16);
  return new THREE.Vector3(((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255);
};

export const SUN_DIR = new THREE.Vector3(-0.5, 0.72, 0.52).normalize();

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
  uPx: { value: 1 }, // device pixel ratio
  uPaper: { value: srgb(PAPER) }, // current backdrop colour (display space)
  uSun: { value: SUN_DIR.clone() },
};

/** Non-reactive handles shared between the DOM overlay and the canvas. */
export const rt = {
  pins: new Map(), // id -> HTMLElement
  doorPins: new Map(),
  progressEl: null,
  skip: null, // () => void, set by the intro timeline
  replay: null,
  dragging: false,
  intro: { theta: -0.42, phi: 1.2, zoom: 1.14 }, // camera orbit driven by the intro timeline
};

export function resetUniforms() {
  U.uDraw.value = 0;
  U.uInk.value = 1;
  U.uHatch.value = 0;
  U.uReveal.value = 0;
  U.uSky.value = 0;
  U.uGrow.value = 0;
  U.uRoof.value = 0;
  U.uPaper.value.copy(srgb(PAPER));
}
