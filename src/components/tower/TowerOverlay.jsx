"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useTower, tw } from "@/lib/tower/store";
import { EYE, FLAT, FLOORS, ROOMS, ROOM_BY_ID, floorY } from "@/lib/tower/plan";

const pad = (n) => String(n).padStart(2, "0");
const height = (n) => Math.round(floorY(n) + EYE);
const LEVELS = Array.from({ length: FLOORS }, (_, i) => FLOORS - i);

function Rooms({ room, enter }) {
  return (
    <div className="flex flex-wrap gap-2 sm:flex-col sm:items-end sm:gap-1.5">
      {ROOMS.map((r) => (
        <button key={r.id} type="button" onClick={() => enter(r.id)} data-on={room === r.id} className="tw-chip tw-mono cursor-pointer !text-[10px]">
          {r.short}
        </button>
      ))}
    </div>
  );
}

export default function TowerOverlay() {
  const phase = useTower((s) => s.phase);
  const view = useTower((s) => s.view);
  const floor = useTower((s) => s.floor);
  const hover = useTower((s) => s.hover);
  const room = useTower((s) => s.room);
  const hoverRoom = useTower((s) => s.hoverRoom);
  const flying = useTower((s) => s.flying);
  const touched = useTower((s) => s.touched);
  const failed = useTower((s) => s.failed);
  const { select, enter, toPlan, toTower, setHover, setHoverRoom } = useTower.getState();

  useEffect(() => {
    const key = (e) => {
      if (e.key !== "Escape") return;
      const s = useTower.getState();
      if (s.view === "room") s.toPlan();
      else if (s.view === "plan") s.toTower();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const ready = phase === "ready";
  const onTower = ready && view === "tower";
  const onPlan = ready && view === "plan";
  const onRoom = ready && view === "room";
  const shown = floor ?? hover;
  const r = room ? ROOM_BY_ID[room] : null;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none">
      <div className="tw-shade absolute inset-0" />

      {/* top bar */}
      <header className="pointer-events-auto absolute inset-x-0 top-0 flex items-center justify-between px-5 py-5 sm:px-9 sm:py-7">
        <Link href="/" className="tw-mono flex items-center gap-2.5 whitespace-nowrap">
          <span className="inline-block h-2.5 w-2.5 border border-current" />
          Architect Studio
        </Link>
        <span className="tw-mono hidden opacity-80 sm:block">A2 — Riverside Tower</span>
        <div className="flex items-center gap-2">
          {onRoom && (
            <button type="button" onClick={toPlan} className="tw-chip tw-mono cursor-pointer whitespace-nowrap !text-[10px]">
              ← <span className="hidden sm:inline">Floor </span>plan
            </button>
          )}
          {(onPlan || onRoom) && (
            <button type="button" onClick={toTower} className="tw-chip tw-mono cursor-pointer whitespace-nowrap !text-[10px]">
              ← Tower
            </button>
          )}
        </div>
      </header>

      {/* 1 — the whole tower: pick a floor */}
      <div className="tw-panel absolute bottom-0 left-0 max-w-xl px-5 pb-7 sm:px-9 sm:pb-10" data-on={onTower} inert={!onTower}>
        <p className="tw-mono mb-3 opacity-85">
          {hover ? `Floor ${pad(hover)} · ${height(hover)} m above the river` : `${FLOORS} floors · 2 bed · ${FLAT.area} m²`}
        </p>
        <h1 className="tw-serif text-[42px] leading-[0.98] sm:text-[68px]">
          Twenty floors.
          <br />
          <em>Choose your horizon.</em>
        </h1>
        <p className="mt-4 max-w-[17rem] text-[14px] leading-relaxed opacity-90 sm:max-w-sm">
          Every floor carries the same corner residence. Pick one, open it from above, then walk through it and see what that height does to the view.
        </p>
        <p className="tw-mono mt-6 !text-[10px] opacity-75" style={{ opacity: touched ? 0.45 : 0.8 }}>
          <span className="sm:hidden">Drag to orbit · tap a floor</span>
          <span className="hidden sm:inline">Drag to orbit · scroll to zoom · click a floor</span>
        </p>
      </div>
      <nav className="tw-panel absolute right-4 top-1/2 -translate-y-1/2 sm:right-9" data-on={onTower} inert={!onTower} aria-label="Floors">
        <p className="tw-mono mb-2 text-right !text-[10px] opacity-70">Floor</p>
        {LEVELS.map((n) => (
          <button
            key={n}
            type="button"
            className="tw-floor tw-mono w-full cursor-pointer !text-[10px]"
            data-on={hover === n}
            onPointerEnter={() => setHover(n)}
            onPointerLeave={() => setHover(null)}
            onFocus={() => setHover(n)}
            onBlur={() => setHover(null)}
            onClick={() => select(n)}
            aria-label={`Open the residence on floor ${n}`}
          >
            {pad(n)}
            <i />
          </button>
        ))}
      </nav>

      {/* 2 — the residence opened from above */}
      <div className="tw-panel absolute bottom-0 left-0 max-w-xl px-5 pb-[168px] sm:px-9 sm:pb-10" data-on={onPlan} inert={!onPlan}>
        <p className="tw-mono mb-3 opacity-85">
          Residence {pad(shown ?? 1)}B · floor {pad(shown ?? 1)} of {FLOORS}
        </p>
        <h2 className="tw-serif text-[38px] leading-none sm:text-[58px]">
          Two bedrooms,
          <br />
          <em>{height(shown ?? 1)} metres up.</em>
        </h2>
        <p className="tw-mono mt-4 flex flex-wrap gap-x-5 gap-y-1 !text-[10px] opacity-85">
          <span>{FLAT.area} m²</span>
          <span>2 bed</span>
          <span>1 bath</span>
          <span>River + east light</span>
        </p>
        <p className="tw-mono mt-6 hidden !text-[10px] opacity-70 sm:block">Drag to turn · scroll to zoom · click a room to step inside</p>
      </div>
      <div className="tw-panel absolute inset-x-5 bottom-6 flex flex-col gap-3 sm:inset-x-auto sm:bottom-10 sm:right-9 sm:items-end sm:gap-4" data-on={onPlan} inert={!onPlan}>
        <div className="flex items-center gap-2">
          <button type="button" className="tw-chip tw-mono cursor-pointer !px-3 !text-[10px]" onClick={() => select((floor ?? 1) - 1)} disabled={flying || floor <= 1} aria-label="One floor down">
            ↓
          </button>
          <span className="tw-mono w-24 text-center whitespace-nowrap">Floor {pad(floor ?? 1)}</span>
          <button type="button" className="tw-chip tw-mono cursor-pointer !px-3 !text-[10px]" onClick={() => select((floor ?? 1) + 1)} disabled={flying || floor >= FLOORS} aria-label="One floor up">
            ↑
          </button>
        </div>
        <Rooms room={null} enter={enter} />
      </div>
      {ROOMS.map((p) => (
        <button
          key={p.id}
          type="button"
          ref={(el) => void (tw.pins[p.id] = el)}
          className="tw-pin tw-chip tw-mono cursor-pointer !px-3 !py-1.5 !text-[10px]"
          style={{ opacity: onPlan && !flying ? 1 : 0, pointerEvents: onPlan && !flying ? "auto" : "none", transition: "opacity .35s ease" }}
          data-on={hoverRoom === p.id}
          onPointerEnter={() => setHoverRoom(p.id)}
          onPointerLeave={() => setHoverRoom(null)}
          onClick={() => enter(p.id)}
          tabIndex={onPlan ? 0 : -1}
        >
          {p.short}
          <span className="hidden sm:inline"> · {p.area} m²</span>
        </button>
      ))}

      {/* 3 — standing in a room */}
      <div className="tw-panel absolute bottom-0 left-0 max-w-lg px-5 pb-[116px] sm:px-9 sm:pb-10" data-on={onRoom} inert={!onRoom}>
        <p className="tw-mono mb-3 opacity-85">
          {r?.index} / {pad(ROOMS.length)} · {r?.area} m² · floor {pad(floor ?? 1)}
        </p>
        <h2 className="tw-serif text-[40px] leading-none sm:text-[60px]">{r?.name}</h2>
        <p className="mt-4 max-w-sm text-[14px] leading-relaxed opacity-90">{r?.blurb}</p>
        <p className="tw-mono mt-6 hidden !text-[10px] opacity-70 sm:block">Drag to look around · scroll to zoom</p>
      </div>
      <div className="tw-panel absolute inset-x-5 bottom-6 sm:inset-x-auto sm:bottom-10 sm:right-9" data-on={onRoom} inert={!onRoom}>
        <Rooms room={room} enter={enter} />
      </div>

      {/* loading / unsupported */}
      <div className="tw-veil absolute inset-0 flex items-end px-5 pb-7 sm:px-9 sm:pb-10" style={{ opacity: ready ? 0 : 1 }}>
        <div>
          <p className="tw-mono mb-3 opacity-70">A2 — Riverside Tower</p>
          <p className="tw-serif text-[38px] leading-none sm:text-[56px]">
            <em>{failed ? "This device cannot draw the tower." : "Raising the tower…"}</em>
          </p>
        </div>
      </div>
    </div>
  );
}
