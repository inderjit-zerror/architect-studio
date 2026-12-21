"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import * as THREE from "three";
import { detectTier } from "@/lib/farmhouse/quality";
import { rt, FOG_LIN, EXPOSURE, toned } from "@/lib/farmhouse/runtime";
import { createTower } from "@/lib/tower/assets";
import { useTower, tw } from "@/lib/tower/store";
import TowerWorld from "./TowerWorld";

/** generates the tower off the first paint, then mounts the scene */
function Stage({ tier, hdr }) {
  const gl = useThree((s) => s.gl);
  const [assets, setAssets] = useState(null);

  useEffect(() => {
    let alive = true;
    let made = null;
    createTower(tier, gl, () => alive)
      .then((a) => {
        if (!alive) return a?.dispose();
        made = a;
        setAssets(a);
      })
      .catch((err) => {
        console.error("[tower] failed to build scene", err);
        useTower.getState().setFailed();
      });
    return () => {
      alive = false;
      made?.dispose();
    };
  }, [tier, gl]);

  return assets ? <TowerWorld assets={assets} hdr={hdr} /> : null;
}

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

/** on-demand devices draw a frame only when something changes; this is how anything asks for frames */
function Wake() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    tw.wake = (ms = 1200) => {
      tw.awakeUntil = Math.max(tw.awakeUntil, performance.now() + ms);
      invalidate();
    };
    rt.wake = tw.wake;
    tw.wake(2500);
    const unsub = useTower.subscribe(() => tw.wake?.(2600));
    return () => {
      unsub();
      tw.wake = null;
      rt.wake = null;
    };
  }, [invalidate]);
  return null;
}

export default function TowerCanvas() {
  const [caps] = useState(probe);
  const [tier] = useState(() => detectTier());
  const hdr = tier.post && caps.float;
  const [range] = useState(() => {
    const max = Math.min(window.devicePixelRatio || 1, tier.dpr[1]);
    return [Math.min(max, tier.dpr[0]), max];
  });
  const [dpr, setDpr] = useState(range[1]);
  const [inView, setInView] = useState(true);
  const wrap = useRef(null);

  useEffect(() => {
    if (!caps.webgl2) useTower.getState().setFailed();
  }, [caps]);

  useEffect(() => {
    rt.hdr = hdr;
    rt.idle = tier.idle;
  }, [hdr, tier]);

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
        camera={{ fov: 34, near: 1.5, far: 2600, position: [60, 48, 130] }}
        style={{ touchAction: "none" }}
        onCreated={({ gl }) => {
          const v = new THREE.Vector3(...FOG_LIN);
          if (!hdr) toned(v, v);
          gl.setClearColor(new THREE.Color().setRGB(v.x, v.y, v.z), 1);
          gl.toneMapping = THREE.NeutralToneMapping;
          gl.toneMappingExposure = EXPOSURE;
        }}
      >
        <PerformanceMonitor
          ms={300}
          iterations={8}
          factor={1}
          step={0.2}
          flipflops={4}
          onChange={({ factor }) => setDpr(Math.round((range[0] + (range[1] - range[0]) * factor) * 20) / 20)}
          onFallback={() => {
            setDpr(range[0]);
            rt.lean?.();
          }}
        />
        <Wake />
        <Stage tier={tier} hdr={hdr} />
      </Canvas>
    </div>
  );
}
