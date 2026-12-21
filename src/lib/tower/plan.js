import { mulberry } from "@/lib/farmhouse/builder";

/* ---------------------------------------------------------------------------
 * The tower: twenty residential floors on a two-storey podium, by a river.
 * Each floor carries the same corner residence; the visitor picks the floor.
 * All dimensions in metres.
 * ------------------------------------------------------------------------ */
export const FLOORS = 20;
export const FLOOR_H = 3.2; // slab to slab
export const CEIL = 2.8; // clear height inside
export const BASE = 6.4; // top of the podium = floor level of the first residence
export const EYE = 1.55;
export const TOWER = { hw: 14, hd: 10 }; // half width (x) / half depth (z) of the floor plate
export const BALCONY = 1.6;
/** the residence: front-right corner of the plate, in tower coordinates */
export const FLAT = { x: 7, z: 5.5, hw: 7, hd: 4.5, area: 126 };

export const floorY = (n) => BASE + (n - 1) * FLOOR_H;
export const TOP = floorY(FLOORS) + FLOOR_H;

/** street grid: square blocks separated by roads; the tower stands on the block at the origin */
export const GRID = 60;
export const ROAD = 14;
export const RIVER = { z0: 58, z1: 300 }; // wide enough that the opening view looks back across open water

/**
 * Rooms, in the residence's own coordinates (origin at its centre, floor at y = 0).
 *   rect  – [x0, z0, x1, z1] footprint, used for picking and highlights
 *   spot  – where the visitor stands, look – what they face on arrival
 */
export const ROOMS = [
  {
    id: "hall",
    index: "01",
    name: "Living & Dining",
    short: "Hall",
    area: 56,
    rect: [-7, -1.4, 2.5, 4.5],
    pin: [-2.6, 1.8],
    spot: [1.3, -0.55],
    look: [-3.8, 3.4],
    blurb: "Nine and a half metres of glass, a lounge that faces the river and a table for six behind it.",
    light: { color: "#ffe2bd", intensity: 30, pos: [-2.2, 1.2] },
  },
  {
    id: "kitchen",
    index: "02",
    name: "Kitchen",
    short: "Kitchen",
    area: 14,
    rect: [-7, -4.5, -2.4, -1.4],
    pin: [-4.7, -3.0],
    spot: [-2.95, -1.75],
    look: [-5.7, -4.1],
    blurb: "Sage cabinetry, a stone island with three stools and an open line to the dining table.",
    light: { color: "#ffe6c4", intensity: 30, pos: [-4.4, -3.2] },
  },
  {
    id: "bedroom1",
    index: "03",
    name: "Bedroom 01",
    short: "Bedroom 01",
    area: 21,
    rect: [2.5, -0.2, 7, 4.5],
    pin: [4.8, 2.2],
    spot: [3.8, 3.7],
    look: [5.4, 0.4],
    blurb: "The corner room: glass to the river on one side, a window to the morning on the other.",
    light: { color: "#ffdcb4", intensity: 20, pos: [4.8, 2.2] },
  },
  {
    id: "bedroom2",
    index: "04",
    name: "Bedroom 02",
    short: "Bedroom 02",
    area: 19,
    rect: [2.5, -4.5, 7, -0.2],
    pin: [4.8, -2.4],
    spot: [3.7, -0.95],
    look: [5.7, -3.5],
    blurb: "A quieter room on the east side, with a desk under the shelves and a full wall of storage.",
    light: { color: "#ffe0bb", intensity: 20, pos: [4.7, -2.3] },
  },
  {
    id: "washroom",
    index: "05",
    name: "Washroom",
    short: "Washroom",
    area: 9,
    rect: [-0.6, -4.5, 2.5, -1.4],
    pin: [0.95, -3.0],
    spot: [-0.05, -1.85],
    look: [2.2, -3.0], // the vanity and mirror ahead, the shower to the left
    blurb: "Stone-white tile, a walk-in rain shower behind glass and an oak vanity under a round mirror.",
    light: { color: "#fff0dc", intensity: 16, pos: [0.9, -2.8] },
  },
];
export const ROOM_BY_ID = Object.fromEntries(ROOMS.map((r) => [r.id, r]));

/** building tints: concrete, sandstone, pale brick, blue-grey glass */
const TINTS = ["#d8d4cb", "#cbbfae", "#b9a391", "#aab4bd", "#c9ccce", "#9fa9a8", "#d9c9b4", "#8f9aa6"];

/**
 * The city around the tower: one to four buildings on every block of the grid,
 * lower close to the tower so it stands clear, with the odd high-rise further out.
 */
export function cityLots(span = 7) {
  const rand = mulberry(2027);
  const lots = [];
  const block = GRID - ROAD;
  for (let i = -span; i <= span; i++) {
    for (let j = -span; j <= span + 3; j++) {
      const cx = i * GRID;
      const cz = j * GRID;
      if (i === 0 && j === 0) continue; // the tower's own block
      if (cz + block / 2 > RIVER.z0 - 22 && cz - block / 2 < RIVER.z1 + 6) continue; // river and its park
      const dist = Math.hypot(cx, cz);
      const pick = rand();
      const cells = pick < 0.3 ? [[0, 0, 1, 1]] : pick < 0.72 ? [[-0.25, 0, 0.5, 1], [0.25, 0, 0.5, 1]] : [[-0.25, -0.25, 0.5, 0.5], [0.25, -0.25, 0.5, 0.5], [-0.25, 0.25, 0.5, 0.5], [0.25, 0.25, 0.5, 0.5]];
      const turn = rand() > 0.5;
      for (const [ox, oz, sw, sd] of cells) {
        if (rand() < 0.08) continue; // a courtyard or a small square
        const tall = (cz > RIVER.z1 && rand() < 0.3) || (dist > 270 && rand() < 0.1); // a taller skyline across the water
        let h = tall ? 70 + rand() * 60 : 9 + Math.pow(rand(), 2.1) * (dist < 100 ? 22 : 52);
        if (dist < 100 && j <= 0) h = Math.min(h, 26);
        else if (dist < 270 && j <= 0) h = Math.min(h, 46); // nothing nearby outgrows the tower
        const w = block * (turn ? sd : sw) - 5 - rand() * 4;
        const d = block * (turn ? sw : sd) - 5 - rand() * 4;
        lots.push({
          x: cx + block * (turn ? oz : ox),
          z: cz + block * (turn ? ox : oz),
          w: tall ? Math.min(w, 22) : w,
          d: tall ? Math.min(d, 22) : d,
          h,
          tint: TINTS[(rand() * TINTS.length) | 0],
          seed: rand(),
        });
      }
    }
  }
  return lots;
}
