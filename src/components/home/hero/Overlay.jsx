"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useHero } from "@/lib/farmhouse/store";
import { rt } from "@/lib/farmhouse/runtime";
import { ROOMS, ROOM_BY_ID } from "@/lib/farmhouse/plan";

const NAV = [
  { label: "Studio", href: "/about" },
  { label: "Contact", href: "/contact" },
];

const STATUS = {
  loading: "Preparing the paper",
  sketch: "Drafting the elevation",
  reveal: "Raising the walls",
};

function Mark() {
  return (
    <svg viewBox="0 0 28 24" className="h-[1.35rem] w-auto" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 22V11.5L10 4l8 7.5V22" />
      <path d="M18 14.5 22 11l4 3.5V22H2" />
      <path d="M8 22v-6h4v6" />
    </svg>
  );
}

export default function Overlay() {
  const phase = useHero((s) => s.phase);
  const view = useHero((s) => s.view);
  const flying = useHero((s) => s.flying);
  const roomId = useHero((s) => s.room);
  const hovered = useHero((s) => s.hovered);
  const touched = useHero((s) => s.touched);
  const failed = useHero((s) => s.failed);
  const enter = useHero((s) => s.enter);
  const exit = useHero((s) => s.exit);
  const setHovered = useHero((s) => s.setHovered);

  const ready = phase === "ready";
  const intro = !ready;
  const exterior = ready && view === "exterior" && !flying;
  const interior = ready && view === "interior" && !flying;
  const room = roomId ? ROOM_BY_ID[roomId] : null;
  // header + scrims follow what is behind them: drafting paper, daylight, or a room
  const tone = intro && phase !== "reveal" ? "paper" : view === "interior" || (flying && roomId) ? "room" : "day";

  useEffect(() => {
    const onKey = (e) => {
      const s = useHero.getState();
      if (s.phase !== "ready" || s.flying) return;
      if (e.key === "Escape" && s.room) s.exit();
      if (s.view === "interior" && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
        const i = ROOMS.findIndex((r) => r.id === s.room);
        const n = ROOMS[(i + (e.key === "ArrowRight" ? 1 : ROOMS.length - 1)) % ROOMS.length];
        s.enter(n.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="fh-ui pointer-events-none absolute inset-0 select-none" data-tone={tone}>
      {/* drafting sheet: grid, margin frame and title block. Fades as the house becomes real */}
      <div className="fh-sheet absolute inset-0" data-on={intro && phase !== "reveal"} aria-hidden>
        <div className="fh-grid absolute inset-0" />
        <div className="absolute inset-[1.1rem] border border-[color:var(--fh-ink)]/15 md:inset-[1.6rem]" />
      </div>

      {/* legibility scrims */}
      <div className="fh-scrim-top absolute inset-x-0 top-0 h-[9rem]" aria-hidden />
      <div className="fh-scrim-bottom absolute inset-x-0 bottom-0 h-[22rem]" aria-hidden />
      <div className="fh-scrim-corner absolute bottom-0 right-0 hidden h-[26rem] w-[30rem] md:block" aria-hidden />

      {/* ------------------------------------------------ top bar */}
      <header className="fh-fg absolute inset-x-0 top-0 flex items-center justify-between px-[1.5rem] pt-[1.5rem] md:px-[2.75rem] md:pt-[2.1rem]">
        <Link href="/" className="pointer-events-auto flex items-center gap-[0.7rem]">
          <Mark />
          <span className="fh-mono text-[0.78rem] uppercase tracking-[0.22em]">Architect Studio</span>
        </Link>
        <nav className="pointer-events-auto hidden items-center gap-[2.2rem] md:flex">
          {NAV.map((n) => (
            <Link key={n.label} href={n.href} className="fh-link text-[0.92rem]">
              {n.label}
            </Link>
          ))}
          <Link href="/contact" className="fh-pill text-[0.88rem]">
            Start a project
          </Link>
        </nav>
        <Link href="/contact" className="fh-pill pointer-events-auto text-[0.85rem] md:hidden">
          Enquire
        </Link>
      </header>

      {/* ------------------------------------------------ intro status */}
      <div className="fh-layer absolute bottom-[1.9rem] left-[1.5rem] md:bottom-[2.9rem] md:left-[2.75rem]" data-on={intro}>
        <p className="fh-mono mb-[0.9rem] text-[0.72rem] uppercase tracking-[0.24em] opacity-60">Farmhouse No. 07 — Sheet A-201</p>
        <p className="fh-serif text-[2.3rem] italic leading-none md:text-[3rem]">{failed ? "This device can’t draw the model" : STATUS[phase] ?? STATUS.reveal}</p>
        <div className="mt-[1.2rem] flex items-center gap-[0.9rem]">
          <span className="fh-mono w-[2.2ch] text-[0.8rem] tabular-nums" ref={(el) => void (rt.progressEl = el)}>
            00
          </span>
          <span className="fh-mono text-[0.8rem] opacity-50">/ 100</span>
          <span className="fh-mono ml-[0.6rem] text-[0.72rem] uppercase tracking-[0.2em] opacity-50">Scale 1:100</span>
        </div>
      </div>
      <button
        type="button"
        className="fh-layer fh-link fh-mono pointer-events-auto absolute bottom-[1.9rem] right-[1.5rem] text-[0.74rem] uppercase tracking-[0.2em] md:bottom-[2.9rem] md:right-[2.75rem]"
        data-on={phase === "sketch" || phase === "reveal"}
        onClick={() => rt.skip?.()}
      >
        Skip intro
      </button>

      {/* ------------------------------------------------ exterior: headline */}
      <div className="fh-layer fh-light absolute bottom-[1.9rem] left-[1.5rem] max-w-[34rem] md:bottom-[2.9rem] md:left-[2.75rem]" data-on={exterior}>
        <p className="fh-mono fh-rise mb-[1.1rem] text-[0.72rem] uppercase tracking-[0.24em] opacity-80" style={{ "--d": "0.05s" }}>
          Farmhouse No. 07 — 173 m² · 2 bed · 2026
        </p>
        <h1 className="fh-serif fh-rise text-[3rem] leading-[0.95] md:text-[4.6rem]" style={{ "--d": "0.12s" }}>
          Drawn by hand.
          <br />
          <em>Built to be lived in.</em>
        </h1>
        <p className="fh-rise mt-[1.3rem] max-w-[27rem] text-[0.98rem] leading-[1.55] opacity-90" style={{ "--d": "0.22s" }}>
          Every home we design starts as a pencil line. Turn this one around, look closer, then step through the door of any room.
        </p>
        <p className="fh-mono fh-hint mt-[1.4rem] hidden text-[0.72rem] uppercase tracking-[0.2em] md:block" data-on={!touched}>
          Drag to orbit · Scroll to zoom · Click a room to enter
        </p>
      </div>

      {/* ------------------------------------------------ exterior: room index */}
      <nav
        className="fh-layer fh-light fh-index absolute bottom-[1.9rem] right-[1.5rem] hidden md:bottom-[2.9rem] md:right-[2.75rem] md:block"
        data-on={exterior}
        aria-label="Rooms"
      >
        <p className="fh-mono mb-[0.7rem] text-right text-[0.7rem] uppercase tracking-[0.24em] opacity-70">Step inside</p>
        <ul className="flex flex-col items-end">
          {ROOMS.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className="fh-room pointer-events-auto"
                data-active={hovered === r.id}
                onMouseEnter={() => setHovered(r.id)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(r.id)}
                onBlur={() => setHovered(null)}
                onClick={() => enter(r.id)}
              >
                <span className="fh-room-name">{r.name}</span>
                <span className="fh-mono fh-room-no">{r.no}</span>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="fh-link fh-mono pointer-events-auto mt-[1rem] block w-full text-right text-[0.68rem] uppercase tracking-[0.2em] opacity-70" onClick={() => rt.replay?.()}>
          ↺ Replay the drawing
        </button>
      </nav>

      {/* mobile: horizontal room strip */}
      <div className="fh-layer fh-light fh-strip absolute inset-x-0 top-[4.6rem] md:hidden" data-on={exterior || interior}>
        <div className="scroller_none pointer-events-auto flex gap-[0.5rem] overflow-x-auto px-[1.5rem]">
          {ROOMS.map((r) => (
            <button key={r.id} type="button" className="fh-chip" data-active={roomId === r.id} onClick={() => enter(r.id)}>
              {r.name}
            </button>
          ))}
        </div>
      </div>

      {/* ------------------------------------------------ exterior: pins on the model */}
      <div className="fh-layer absolute inset-0" data-on={exterior}>
        {ROOMS.map((r) => (
          <div key={r.id} className="fh-anchor" ref={(el) => void (el ? rt.pins.set(r.id, el) : rt.pins.delete(r.id))}>
            <button
              type="button"
              className="fh-pin pointer-events-auto"
              data-active={hovered === r.id}
              aria-label={`Enter ${r.name}`}
              tabIndex={-1}
              onMouseEnter={() => setHovered(r.id)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => enter(r.id)}
            >
              <span className="fh-pin-dot" />
              <span className="fh-pin-label">
                <span className="fh-mono opacity-60">{r.no}</span> {r.name}
              </span>
            </button>
          </div>
        ))}
      </div>

      {/* ------------------------------------------------ interior */}
      <button
        type="button"
        className="fh-layer fh-back pointer-events-auto absolute left-[1.5rem] top-[8.2rem] md:left-[2.75rem] md:top-[6.4rem]"
        data-on={interior}
        onClick={() => exit()}
      >
        <span aria-hidden>←</span> Back outside
      </button>

      <div className="fh-layer fh-light absolute bottom-[1.9rem] left-[1.5rem] max-w-[30rem] md:bottom-[2.9rem] md:left-[2.75rem]" data-on={interior}>
        {room && (
          <div key={room.id}>
            <p className="fh-mono fh-rise mb-[0.9rem] text-[0.72rem] uppercase tracking-[0.24em] opacity-80" style={{ "--d": "0.05s" }}>
              {room.no} / 07 — {room.area} m²
            </p>
            <h2 className="fh-serif fh-rise text-[2.8rem] leading-[0.95] md:text-[4rem]" style={{ "--d": "0.12s" }}>
              {room.name}
            </h2>
            <p className="fh-rise mt-[1rem] max-w-[25rem] text-[0.98rem] leading-[1.55] opacity-90" style={{ "--d": "0.2s" }}>
              {room.blurb}
            </p>
            <p className="fh-mono fh-rise mt-[1.2rem] hidden text-[0.7rem] uppercase tracking-[0.2em] opacity-70 md:block" style={{ "--d": "0.3s" }}>
              Drag to look around · Scroll to zoom · Esc to leave
            </p>
          </div>
        )}
      </div>

      <nav className="fh-layer fh-light absolute bottom-[1.9rem] right-[1.5rem] hidden md:bottom-[2.9rem] md:right-[2.75rem] md:block" data-on={interior} aria-label="Other rooms">
        <ul className="flex max-w-[30rem] flex-wrap justify-end gap-[0.45rem]">
          {ROOMS.map((r) => (
            <li key={r.id}>
              <button type="button" className="fh-chip pointer-events-auto" data-active={roomId === r.id} onClick={() => enter(r.id)}>
                <span className="fh-mono mr-[0.45rem] opacity-60">{r.no}</span>
                {r.name}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* doorways you can walk through from where you stand */}
      <div className="fh-layer absolute inset-0" data-on={interior}>
        {room?.doors.map((d) => (
          <div key={room.id + d.to} className="fh-anchor" ref={(el) => void (el ? rt.doorPins.set(d.to, el) : rt.doorPins.delete(d.to))}>
            <button type="button" className="fh-door pointer-events-auto" onClick={() => enter(d.to)}>
              {ROOM_BY_ID[d.to].name} <span aria-hidden>→</span>
            </button>
          </div>
        ))}
      </div>

      {/* while the camera is travelling */}
      <p className="fh-layer fh-light fh-mono absolute inset-x-0 bottom-[2.9rem] text-center text-[0.74rem] uppercase tracking-[0.26em]" data-on={ready && flying}>
        {roomId ? `Entering — ${ROOM_BY_ID[roomId].name}` : "Stepping back outside"}
      </p>
    </div>
  );
}
