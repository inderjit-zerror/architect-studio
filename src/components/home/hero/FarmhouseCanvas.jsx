"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { detectTier } from "@/lib/farmhouse/quality";
import { createFarmhouse } from "@/lib/farmhouse/assets";
import { useHero } from "@/lib/farmhouse/store";
import { PAPER } from "@/lib/farmhouse/runtime";
import World from "./World";

/** generates the model off the first paint, then mounts the scene */
function Stage({ tier }) {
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

  return assets ? <World assets={assets} /> : null;
}

function hasWebGL2() {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

export default function FarmhouseCanvas() {
  const [supported] = useState(hasWebGL2);
  const [tier] = useState(() => detectTier());
  const [range] = useState(() => {
    const max = Math.min(window.devicePixelRatio || 1, tier.dpr[1]);
    return [Math.min(max, tier.dpr[0]), max];
  });
  const [dpr, setDpr] = useState(range[1]);
  const [inView, setInView] = useState(true);
  const wrap = useRef(null);

  useEffect(() => {
    if (!supported) useHero.getState().setFailed();
  }, [supported]);

  // stop rendering entirely when the hero is scrolled out of view
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.02 });
    io.observe(wrap.current);
    return () => io.disconnect();
  }, []);

  if (!supported) return <div ref={wrap} className="absolute inset-0" />;

  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas
        shadows="percentage"
        dpr={dpr}
        frameloop={inView ? "always" : "never"}
        gl={{ antialias: tier.antialias, powerPreference: "high-performance", stencil: false, alpha: false }}
        camera={{ fov: 34, near: 0.1, far: 700, position: [-14, 10, 30] }}
        style={{ touchAction: "none" }}
        onCreated={({ gl }) => {
          gl.setClearColor(PAPER, 1);
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.02;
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
          onFallback={() => setDpr(range[0])}
        />
        <Stage tier={tier} />
      </Canvas>
    </div>
  );
}
