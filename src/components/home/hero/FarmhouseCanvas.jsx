"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { detectTier } from "@/lib/farmhouse/quality";
import { createFarmhouse } from "@/lib/farmhouse/assets";
import { useHero } from "@/lib/farmhouse/store";
import { rt, U, PAPER, PAPER_SCENE, EXPOSURE } from "@/lib/farmhouse/runtime";
import World from "./World";

/** generates the model off the first paint, then mounts the scene */
function Stage({ tier, hdr }) {
  const gl = useThree((s) => s.gl);
  const [assets, setAssets] = useState(null);

  useEffect(() => {
    let alive = true;
    let made = null;
    createFarmhouse(tier, gl, () => alive)
      .then((a) => {
        if (!alive) return a?.dispose();
        made = a;
        setAssets(a);
      })
      .catch((err) => {
        console.error("[farmhouse] failed to build scene", err);
        useHero.getState().setFailed();
      });
    return () => {
      alive = false;
      made?.dispose();
    };
  }, [tier, gl]);

  return assets ? <World assets={assets} hdr={hdr} /> : null;
}

/** one throw-away context tells us whether WebGL2 exists and whether it can render to float buffers */
function probe() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    const float = !!gl && !!gl.getExtension("EXT_color_buffer_float");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return { webgl2: !!gl, float };
  } catch {
    return { webgl2: false, float: false };
  }
}

/**
 * Devices on the idle tier only draw a frame when something actually changes
 * (pointer, camera still easing, a flight, the intro). At rest the GPU does nothing.
 */
function Pump({ idle }) {
  const invalidate = useThree((s) => s.invalidate);
  const timer = useRef(0);

  useEffect(() => {
    rt.wake = (ms = 1200) => {
      rt.awakeUntil = Math.max(rt.awakeUntil, performance.now() + ms);
      invalidate();
    };
    rt.wake(2000);
    // any UI state change (hover, room, phase) needs a few fresh frames
    const unsub = useHero.subscribe(() => rt.wake(2600));
    return () => {
      unsub();
      rt.wake = null;
      clearTimeout(timer.current);
    };
  }, [invalidate]);

  useFrame(() => {
    if (!idle) return;
    const s = useHero.getState();
    const live = s.phase !== "ready" || s.flying || (s.view === "interior" && (s.room === "lobby" || s.room === "gaming"));
    if (live || performance.now() < rt.awakeUntil) invalidate();
    else if (rt.strolling && !timer.current) {
      // nothing but the stroll in the garden is moving: half frame rate is plenty for that
      timer.current = setTimeout(() => {
        timer.current = 0;
        invalidate();
      }, 30);
    }
  });
  return null;
}

export default function FarmhouseCanvas() {
  const [caps] = useState(probe);
  const [tier] = useState(() => detectTier());
  // float output buffer: the frame is lit in linear light and tone-mapped once, after the effects
  const hdr = tier.post && caps.float;
  const [range] = useState(() => {
    const max = Math.min(window.devicePixelRatio || 1, tier.dpr[1]);
    return [Math.min(max, tier.dpr[0]), max];
  });
  const [dpr, setDpr] = useState(range[1]);
  const [inView, setInView] = useState(true);
  const wrap = useRef(null);

  useEffect(() => {
    if (!caps.webgl2) useHero.getState().setFailed();
  }, [caps]);

  useEffect(() => {
    rt.hdr = hdr;
    rt.idle = tier.idle;
    U.uWind.value = tier.idle ? 0 : 1;
  }, [hdr, tier]);

  // stop rendering entirely when the hero is scrolled out of view
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.02 });
    io.observe(wrap.current);
    return () => io.disconnect();
  }, []);

  if (!caps.webgl2) return <div ref={wrap} className="absolute inset-0" />;

  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas
        shadows="percentage"
        dpr={dpr}
        frameloop={!inView ? "never" : tier.idle ? "demand" : "always"}
        gl={{
          antialias: tier.antialias,
          powerPreference: "high-performance",
          stencil: false,
          alpha: false,
          outputBufferType: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
        }}
        camera={{ fov: 34, near: 0.1, far: 700, position: [-14, 10, 30] }}
        style={{ touchAction: "none" }}
        onCreated={({ gl }) => {
          if (hdr) gl.setClearColor(new THREE.Color().setRGB(PAPER_SCENE.x, PAPER_SCENE.y, PAPER_SCENE.z), 1);
          else gl.setClearColor(PAPER, 1);
          gl.toneMapping = THREE.NeutralToneMapping;
          gl.toneMappingExposure = EXPOSURE;
        }}
      >
        {/* trade resolution for frame rate automatically on slower GPUs */}
        <PerformanceMonitor
          ms={300}
          iterations={8}
          factor={1}
          step={0.2}
          flipflops={4}
          onChange={({ factor }) => setDpr(Math.round((range[0] + (range[1] - range[0]) * factor) * 20) / 20)}
          onFallback={() => {
            setDpr(range[0]);
            rt.lean?.(); // still struggling at the lowest resolution: drop the screen-space effects too
          }}
        />
        <Pump idle={tier.idle} />
        <Stage tier={tier} hdr={hdr} />
      </Canvas>
    </div>
  );
}
