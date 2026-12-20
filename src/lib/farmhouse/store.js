import { create } from "zustand";

/**
 * UI-level state only. Per-frame values (uniforms, camera) never touch React:
 * they live in `runtime.js` and are driven by GSAP / useFrame.
 */
export const useHero = create((set, get) => ({
  phase: "loading", // loading -> sketch -> reveal -> ready
  view: "exterior", // exterior | interior (where the camera currently rests)
  flying: false,
  room: null, // id of the room being viewed / flown to
  hovered: null,
  lastHovered: null, // keeps the highlight mounted while it fades out
  touched: false, // user has interacted once -> hide the hint
  failed: false,

  setPhase: (phase) => set({ phase }),
  setHovered: (hovered) => {
    const s = get();
    if (s.hovered === hovered) return;
    if (hovered === null) set({ hovered });
    else if (s.phase === "ready" && !s.flying && s.view === "exterior") set({ hovered, lastHovered: hovered });
  },
  setTouched: () => !get().touched && set({ touched: true }),
  setFailed: () => set({ failed: true }),

  enter: (id) => {
    const s = get();
    if (s.phase !== "ready" || s.flying || s.room === id) return;
    set({ room: id, flying: true, hovered: null, touched: true });
  },
  exit: () => {
    const s = get();
    if (s.phase !== "ready" || s.flying || !s.room) return;
    set({ room: null, flying: true, hovered: null });
  },
  landed: () => set((s) => ({ flying: false, view: s.room ? "interior" : "exterior" })),
  reset: () => set({ phase: "loading", view: "exterior", flying: false, room: null, hovered: null }),
}));
