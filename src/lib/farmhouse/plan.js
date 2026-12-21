/**
 * Floor plan of the farmhouse (metres, +z is the front, +x is the right).
 *
 *            back  z = -4.5
 *   ┌──────────────┬───────┬───────────┬──────────────┐
 *   │              │ wash  │  office   │              │
 *   │  bedroom 01  │       │  studio   │  gaming room │
 *   │              ├───────┴───────────┤              │
 *   ├──────────────┤                   ├──────────────┤
 *   │              │       lobby       │              │
 *   │  bedroom 02  │                   │   kitchen    │
 *   │              │    ┌─────────┐    │              │
 *   └──────────────┴────┤  entry  ├────┴──(pergola)───┘
 *  x = -9             -2.5       2.5                  9
 */

export const FLOOR = 0.5; // finished floor level above grade
export const WALL_H = 2.8;
export const TOP = FLOOR + WALL_H;
export const EYE = 1.55;

export const HOUSE_CENTER = [0, 2.3, 0.6];

const dir = (x, z) => {
  const l = Math.hypot(x, z);
  return [x / l, z / l];
};

export const ROOMS = [
  {
    id: "lobby",
    no: "01",
    name: "Lobby",
    area: 50,
    blurb: "A double-aspect living hall anchored by a field-stone hearth.",
    boxes: [
      [-3.5, -1.2, 3.5, 4.5],
      [-2.5, 4.5, 2.5, 6.5],
    ],
    pin: [0, 1.9],
    spot: [0.55, 3.55],
    look: dir(1.0, -4.6),
    light: { color: "#ffd9ad", intensity: 16, pos: [0, 1.8] },
    doors: [
      { to: "kitchen", at: [3.5, 2.5] },
      { to: "gaming", at: [3.5, -0.5] },
      { to: "office", at: [-0.15, -1.2] },
      { to: "washroom", at: [-2.3, -1.2] },
      { to: "bedroom1", at: [-3.5, -0.5] },
      { to: "bedroom2", at: [-3.5, 2.05] },
    ],
  },
  {
    id: "kitchen",
    no: "02",
    name: "Kitchen",
    area: 24,
    blurb: "Sage cabinetry, a quartz island and a door straight onto the pergola deck.",
    boxes: [[3.5, 0.2, 9, 4.5]],
    pin: [6.25, 2.35],
    spot: [4.45, 3.45],
    look: dir(3.2, -1.6),
    light: { color: "#fff1dc", intensity: 15, pos: [6.3, 2.4] },
    doors: [{ to: "lobby", at: [3.5, 2.5] }],
  },
  {
    id: "bedroom1",
    no: "03",
    name: "Bedroom 01",
    area: 26,
    blurb: "The principal suite — oak slat wall, linen bed and a reading corner to the garden.",
    boxes: [[-9, -4.5, -3.5, 0.2]],
    pin: [-6.25, -2.15],
    spot: [-4.75, -3.05],
    look: dir(-2.85, 2.15),
    light: { color: "#ffd6a6", intensity: 13, pos: [-6.25, -2.3] },
    doors: [{ to: "lobby", at: [-3.5, -0.5] }],
  },
  {
    id: "bedroom2",
    no: "04",
    name: "Bedroom 02",
    area: 24,
    blurb: "A calm guest room facing the morning sun, with a writing desk at the window.",
    boxes: [[-9, 0.2, -3.5, 4.5]],
    pin: [-6.25, 2.35],
    spot: [-4.9, 3.55],
    look: dir(-2.4, -2.7),
    light: { color: "#ffdcb4", intensity: 13, pos: [-6.25, 2.5] },
    doors: [{ to: "lobby", at: [-3.5, 2.05] }],
  },
  {
    id: "washroom",
    no: "05",
    name: "Washroom",
    area: 9,
    blurb: "Walk-in rain shower behind glass, floating oak vanity, brushed brass.",
    boxes: [[-3.5, -4.5, -0.8, -1.2]],
    pin: [-2.15, -2.85],
    spot: [-2.45, -1.9],
    look: dir(0.8, -1),
    light: { color: "#fff4e6", intensity: 9, pos: [-2.15, -2.7] },
    doors: [{ to: "lobby", at: [-2.3, -1.2] }],
  },
  {
    id: "office",
    no: "06",
    name: "Office Studio",
    area: 14,
    blurb: "Where the drawings happen: a long desk at the window and a drafting board beside it.",
    boxes: [[-0.8, -4.5, 3.5, -1.2]],
    pin: [1.35, -2.85],
    spot: [0.55, -1.95],
    look: dir(0.45, -1),
    light: { color: "#fff0dc", intensity: 11, pos: [1.35, -2.8] },
    doors: [{ to: "lobby", at: [-0.15, -1.2] }],
  },
  {
    id: "gaming",
    no: "07",
    name: "Gaming Room",
    area: 26,
    blurb: "A 135-inch screen, a three-seat reclining sofa and acoustic walls. Lights down.",
    boxes: [[3.5, -4.5, 9, 0.2]],
    pin: [6.25, -2.15],
    spot: [4.1, -0.45],
    look: dir(4.4, -2.2),
    light: { color: "#c3b6ff", intensity: 120, pos: [6.0, -2.15] },
    doors: [{ to: "lobby", at: [3.5, -0.5] }],
  },
];

export const ROOM_BY_ID = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
