import { create } from "zustand";
import { FLOORS } from "./plan";

/**
 * UI-level state for the tower. `view` is where the camera rests or is heading:
 *   tower – the whole building, pick a floor
 *   plan  – that floor's residence opened from above
 *   room  – standing inside one of its rooms
 */
export const useTower = create((set, get) => ({
  phase: "loading", // loading -> ready
  view: "tower",
  floor: null,
  room: null,
  hover: null, // floor under the pointer
  hoverRoom: null,
  flying: false,
  touched: false,
  failed: false,

  setReady: () => set({ phase: "ready" }),
  setFailed: () => set({ failed: true }),
  setTouched: () => !get().touched && set({ touched: true }),
  setHover: (hover) => {
    const s = get();
    if (s.hover === hover) return;
    if (hover === null || (s.phase === "ready" && s.view === "tower" && !s.flying)) set({ hover });
  },
  setHoverRoom: (hoverRoom) => {
    const s = get();
    if (s.hoverRoom === hoverRoom) return;
    if (hoverRoom === null || (s.view === "plan" && !s.flying)) set({ hoverRoom });
  },

  select: (n) => {
    const s = get();
    const floor = Math.max(1, Math.min(FLOORS, n));
    if (s.phase !== "ready" || s.flying || s.view === "room" || (s.view === "plan" && s.floor === floor)) return;
    set({ floor, view: "plan", room: null, hover: null, hoverRoom: null, flying: true, touched: true });
  },
  enter: (id) => {
    const s = get();
    if (s.flying || s.floor === null || s.view === "tower" || (s.view === "room" && s.room === id)) return;
    set({ view: "room", room: id, hoverRoom: null, flying: true });
  },
  toPlan: () => {
    const s = get();
    if (s.flying || s.view !== "room") return;
    set({ view: "plan", room: null, flying: true });
  },
  toTower: () => {
    const s = get();
    if (s.flying || s.view === "tower") return;
    set({ view: "tower", room: null, hoverRoom: null, flying: true });
  },
  landed: () => set((s) => ({ flying: false, floor: s.view === "tower" ? null : s.floor })),
  reset: () => set({ phase: "loading", view: "tower", floor: null, room: null, hover: null, hoverRoom: null, flying: false }),
}));

/** per-frame values shared between the scene's components; never touches React */
export const tw = {
  level: 1, // floor the residence currently sits on (fractional while it rides between floors)
  cut: FLOORS + 0.5, // floors above this are hidden
  indoor: 0, // 0 outside .. 1 standing in a room
  shadowsOn: "tower", // what the sun's shadow map is fitted to
  busyUntil: 0, // shadows are redrawn every frame until then
  awakeUntil: 0,
  wake: null,
  dragging: false,
  pins: {}, // room id -> DOM element positioned every frame
};
