"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import gsap from "gsap";
import { useHero } from "@/lib/farmhouse/store";
import {
  U,
  rt,
  resetUniforms,
  toned,
  PAPER_SCENE,
  INK_SCENE,
  FOG_LIN,
  SUN_DIR,
  SUN_COLOR,
  EXPOSURE,
  INDOOR_EXPOSURE,
} from "@/lib/farmhouse/runtime";
import { createSkyMaterial } from "@/lib/farmhouse/materials";
import { ROOMS, ROOM_BY_ID, FLOOR, WALL_H, EYE } from "@/lib/farmhouse/plan";
import { SCREEN, FIRE } from "@/lib/farmhouse/interiors";
import { createWalkers } from "@/lib/farmhouse/walkers";
import CameraRig from "./CameraRig";

const FOG_V = new THREE.Vector3(...FOG_LIN);
const SUN = new THREE.Color().setRGB(...SUN_COLOR);
// outdoors: cool sky from above, the lawn's green-brown bounce from below
const SKY_OUT = new THREE.Color().setRGB(0.56, 0.72, 1.0);
const GROUND_OUT = new THREE.Color().setRGB(0.3, 0.3, 0.19);
// indoors both terms stand in for light bounced around warm walls, floors and ceilings
const SKY_IN = new THREE.Color().setRGB(1.0, 0.95, 0.88);
const GROUND_IN = new THREE.Color().setRGB(1.0, 0.92, 0.8);
const _fog = new THREE.Vector3();

/* ------------------------------------------------------------------ sky */
export function Sky({ tier }) {
  const material = useMemo(() => createSkyMaterial({ octaves: tier.sky }), [tier]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <mesh frustumCulled={false} renderOrder={10} material={material}>
      <sphereGeometry args={[1, 24, 12]} />
    </mesh>
  );
}

/* ---------------------------------------------------------------- lights */
function Lights({ tier, hdr, env }) {
  const sun = useRef();
  const hemi = useRef();
  const room = useRef();
  const indoors = useRef(0);
  const probes = useRef(new Map()); // room id -> PMREM render target
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);

  useFrame(({ camera, scene, gl }, dt) => {
    // backdrop: drafting paper -> the haze distance fades into, in scene-linear light
    const p = U.uPaper.value.copy(PAPER_SCENE).lerp(FOG_V, U.uSky.value);
    // fog is added after a material's own tone mapping, so without the float buffer it needs the mapped colour
    if (hdr) _fog.copy(p);
    else toned(p, _fog);
    scene.fog?.color.setRGB(_fog.x, _fog.y, _fog.z);

    // Under a ceiling the light is whatever the room itself bounces around (its own probe),
    // and the "camera" opens up like a real one: interiors read bright, windows blow out.
    const c = camera.position;
    const inside = c.y < FLOOR + WALL_H && Math.abs(c.x) < 9 && c.z > -4.5 && c.z < 6.5;
    indoors.current += ((inside ? 1 : 0) - indoors.current) * (1 - Math.exp(-Math.min(dt, 0.05) * 3.5));
    const w = indoors.current;
    const probe = inside ? probes.current.get(useHero.getState().room) : null;
    if (hemi.current) {
      hemi.current.groundColor.copy(GROUND_OUT).lerp(GROUND_IN, w);
      hemi.current.color.copy(SKY_OUT).lerp(SKY_IN, w);
      hemi.current.intensity = tier.lite ? 1.15 + w * 0.4 : 0.26 + w * (probe ? -0.1 : 0.5);
    }
    if (env) {
      const want = probe ? probe.texture : env.texture;
      if (scene.environment !== want) scene.environment = want;
      scene.environmentIntensity = probe ? 0.7 + w * 0.45 : 0.7 - w * 0.25;
    }
    gl.toneMappingExposure = EXPOSURE + (INDOOR_EXPOSURE - EXPOSURE) * w;
  });

  /* one warm lamp that travels to whichever room is being visited */
  useEffect(() => {
    const L = room.current;
    const H = hemi.current;
    const held = probes.current;
    let pmrem = null;
    let tween;

    /**
     * Photograph the room from where the visitor will stand and turn it into an environment
     * map: bright windows, warm floor, the colour of the walls. Lighting the furniture with
     * that is what makes an interior stop looking like a model. One small capture per room.
     */
    const capture = (id) => {
      if (!env || !id || held.has(id)) return;
      const r = ROOM_BY_ID[id];
      pmrem ??= new THREE.PMREMGenerator(gl);
      const keep = { roof: U.uRoof.value, env: scene.environment, envI: scene.environmentIntensity, hemi: H.intensity };
      U.uRoof.value = 0;
      scene.environment = env.texture;
      scene.environmentIntensity = 0.3; // the open sky does not reach indoor surfaces
      H.intensity = 0.3;
      H.color.copy(SKY_IN);
      H.groundColor.copy(GROUND_IN);
      const at = new THREE.Vector3(r.spot[0], FLOOR + EYE, r.spot[1]);
      held.set(id, pmrem.fromScene(scene, 0, 0.05, 80, { size: 128, position: at }));
      U.uRoof.value = keep.roof;
      scene.environment = keep.env;
      scene.environmentIntensity = keep.envI;
      H.intensity = keep.hemi;
    };

    const apply = (id, instant) => {
      const cfg = id ? ROOM_BY_ID[id].light : { color: "#ffd9ad", intensity: 7, pos: [0.4, 1.6] };
      const level = cfg.intensity * 0.3;
      tween?.kill();
      const go = () => {
        L.position.set(cfg.pos[0], FLOOR + 2.15, cfg.pos[1]);
        L.color.set(cfg.color);
        // the lamp has moved: its shadows (rendered once, then kept) and the room probe follow
        L.intensity = level;
        gl.shadowMap.needsUpdate = true;
        if (!instant) capture(id);
        L.intensity = 0;
        tween = gsap.to(L, { intensity: level, duration: instant ? 0.01 : 1.4, ease: "power2.out" });
      };
      if (instant) go();
      else tween = gsap.to(L, { intensity: 0, duration: 0.7, ease: "power2.in", onComplete: go });
    };
    apply(null, true);
    const unsub = useHero.subscribe((s, prev) => s.room !== prev.room && apply(s.room, false));
    return () => {
      unsub();
      tween?.kill();
      pmrem?.dispose();
      held.forEach((t) => t.dispose());
      held.clear();
    };
  }, [gl, scene, env]);

  return (
    <>
      {/* fog colour follows the paper -> sky cross-fade (see useFrame above) */}
      <fog attach="fog" args={["#ffffff", 60, 220]} />
      <hemisphereLight ref={hemi} args={[SKY_OUT, GROUND_OUT, tier.lite ? 1.15 : 0.26]} />
      <directionalLight
        ref={sun}
        position={[SUN_DIR.x * 70, SUN_DIR.y * 70, SUN_DIR.z * 70]}
        color={SUN}
        intensity={tier.lite ? 4.0 : 4.3}
        castShadow
        shadow-mapSize={[tier.shadow, tier.shadow]}
        shadow-radius={tier.shadow / 560}
        shadow-bias={-0.0004}
        shadow-normalBias={0.05}
      >
        <orthographicCamera attach="shadow-camera" args={[-24, 24, 24, -24, 10, 150]} />
      </directionalLight>
      <pointLight
        ref={room}
        intensity={0}
        distance={12}
        decay={2}
        castShadow={!tier.lite}
        shadow-mapSize={[512, 512]}
        shadow-camera-near={0.3}
        shadow-camera-far={12}
        shadow-bias={-0.004}
        shadow-radius={2.5}
      />
    </>
  );
}

/* ----------------------------------------------- screen-space effects */
/**
 * Ambient occlusion (contact shadows under eaves, furniture, in corners) and a little
 * bloom on anything brighter than white. They plug into three's own output pipeline:
 * the scene is rendered once into a float buffer, the effects run, then it is tone-mapped.
 */
export function Effects({ tier, isInside = null }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const fx = useRef(null);

  useEffect(() => {
    let alive = true;
    let ao = null;
    let bloom = null;

    // the effect code is its own chunk: devices on the lite tier never download it
    Promise.all([import("n8ao"), tier.bloom ? import("three/examples/jsm/postprocessing/UnrealBloomPass.js") : null])
      .then(([{ N8AOPostPass }, bloomModule]) => {
        if (!alive) return;
        const size = gl.getDrawingBufferSize(new THREE.Vector2());
        ao = new N8AOPostPass(scene, camera, size.x, size.y);
        const c = ao.configuration;
        c.halfRes = tier.ao.halfRes;
        c.aoSamples = tier.ao.samples;
        c.denoiseSamples = tier.ao.denoise;
        c.denoiseRadius = 10;
        c.aoRadius = 1.15; // metres
        c.distanceFalloff = 1.0;
        c.intensity = 0;
        c.gammaCorrection = false;
        // n8ao speaks the pmndrs pass protocol; three's renderer.setEffects() wants (write, read)
        const pass = ao;
        const aoFx = {
          enabled: false,
          needsSwap: true,
          needsDepthTexture: true,
          setDepthTexture: (t) => pass.setDepthTexture(t),
          setSize: (w, h) => pass.setSize(w, h),
          render: (renderer, write, read) => pass.render(renderer, read, write),
        };
        bloom = bloomModule ? new bloomModule.UnrealBloomPass(size.clone(), 0.13, 0.35, 1.5) : null;
        if (bloom) bloom.enabled = false;
        gl.setEffects(bloom ? [aoFx, bloom] : [aoFx]);
        fx.current = { ao, aoFx, bloom, strength: -1 };
        rt.lean = () => {
          gl.setEffects([]);
          fx.current = null;
        };
        rt.wake?.();
      })
      .catch((err) => console.warn("[farmhouse] screen-space effects unavailable", err));

    return () => {
      alive = false;
      rt.lean = null;
      fx.current = null;
      gl.setEffects([]);
      ao?.dispose();
      bloom?.dispose();
    };
  }, [gl, scene, camera, tier]);

  useFrame(({ camera }) => {
    const f = fx.current;
    if (!f) return;
    // flat drafting paper must stay flat: the effects fade in with the real materials
    const k = THREE.MathUtils.smoothstep(U.uReveal.value, 0.12, 0.85);
    // corners are tighter indoors than under the open sky
    const inside = (isInside ? isInside(camera) : camera.position.y < FLOOR + WALL_H) ? 1 : 0;
    const strength = Math.round(k * (inside ? 3.4 : 2.2) * 50) / 50;
    if (strength !== f.strength) {
      f.strength = strength;
      f.ao.configuration.intensity = strength;
      f.ao.configuration.aoRadius = inside ? 0.8 : 1.15;
      f.aoFx.enabled = strength > 0;
      if (f.bloom) f.bloom.enabled = strength > 0;
    }
  });
  return null;
}

/* ---------------------------------------------------------- sketch lines */
const LINE_VERT = /* glsl */ `
  attribute vec2 aSeg;
  attribute float aRand;
  uniform float uSeed;
  uniform float uWobble;
  varying float vStart;
  varying float vT;
  varying float vY;
  float h3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  void main() {
    vec3 p = position;
    vec3 j = vec3(h3(p + uSeed), h3(p.yzx + uSeed * 1.7), h3(p.zxy + uSeed * 2.3)) - 0.5;
    p += j * uWobble;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    mv.xyz *= 0.9962; // pull the stroke a hair toward the lens so it sits on top of its own surface
    gl_Position = projectionMatrix * mv;
    vStart = aSeg.x;
    vT = aSeg.y;
    vY = position.y;
  }
`;
const LINE_FRAG = /* glsl */ `
  uniform float uDraw;
  uniform float uReveal;
  uniform vec3 uColor;
  varying float vStart;
  varying float vT;
  varying float vY;
  void main() {
    const float W = 0.05;
    float reach = (uDraw * (1.0 + W) - vStart) / W;
    if (vT > reach) discard;
    if (vY < uReveal * 11.0 - 0.85) discard; // the reveal front erases the pencil work
    gl_FragColor = vec4(uColor, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function SketchLines({ geometry }) {
  const mats = useMemo(() => {
    const ink = INK_SCENE;
    const soft = ink.clone().lerp(PAPER_SCENE, 0.3);
    const make = (seed, wobble, color) =>
      new THREE.ShaderMaterial({
        vertexShader: LINE_VERT,
        fragmentShader: LINE_FRAG,
        uniforms: { uDraw: U.uDraw, uReveal: U.uReveal, uSeed: { value: seed }, uWobble: { value: wobble }, uColor: { value: color } },
        fog: false,
      });
    return [make(1.0, 0.012, ink), make(7.3, 0.05, soft)];
  }, []);
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  const group = useRef();
  useFrame(() => {
    if (group.current) group.current.visible = U.uReveal.value < 0.999;
  });
  return (
    <group ref={group}>
      {mats.map((m, i) => (
        <lineSegments key={i} geometry={geometry} material={m} frustumCulled={false} />
      ))}
    </group>
  );
}

/* ------------------------------------------------------- the big screen */
function GameScreen() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: U.uTime },
        fog: false,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv * 2.0 - 1.0;
            p.x *= 1.7778;
            float hor = 0.06;
            vec3 col;
            if (p.y > hor) {
              float t = (p.y - hor) / (1.0 - hor);
              col = mix(vec3(0.98, 0.38, 0.52), vec3(0.07, 0.03, 0.24), pow(t, 0.55));
              vec2 sp = p - vec2(0.0, hor + 0.36);
              float d = length(sp);
              float bands = mix(1.0, step(0.0, sin((sp.y - uTime * 0.035) * 52.0)), smoothstep(0.12, -0.3, sp.y));
              vec3 sun = mix(vec3(1.0, 0.22, 0.5), vec3(1.0, 0.86, 0.3), smoothstep(-0.34, 0.3, sp.y));
              col = mix(col, sun, smoothstep(0.345, 0.335, d) * bands);
              col += vec3(1.0, 0.35, 0.6) * 0.22 * exp(-d * 3.2);
              float ridge = hor + (0.05 + 0.08 * abs(sin(p.x * 2.3 + 0.7)) + 0.04 * abs(sin(p.x * 6.1 + 1.3))) * smoothstep(0.22, 1.0, abs(p.x));
              col = mix(col, vec3(0.06, 0.02, 0.17), step(p.y, ridge));
            } else {
              float z = 1.0 / (hor - p.y + 0.015);
              float x = p.x * z;
              vec2 gv = vec2(x * 0.55, (z + uTime * 2.4) * 0.55);
              vec2 fw = fwidth(gv) * 1.4;
              vec2 gl = 1.0 - smoothstep(vec2(0.0), fw, abs(fract(gv - 0.5) - 0.5));
              float fade = exp(-z * 0.085);
              col = mix(vec3(0.03, 0.01, 0.08), vec3(0.16, 0.02, 0.22), fade);
              col += vec3(1.0, 0.24, 0.86) * max(gl.x, gl.y) * fade * 1.25;
              float road = smoothstep(1.0, 0.86, abs(x));
              col = mix(col, vec3(0.025, 0.015, 0.05), road * 0.85);
              float dash = step(0.5, fract((z + uTime * 2.4) * 0.2)) * smoothstep(0.07, 0.035, abs(x));
              col += vec3(1.0, 0.9, 0.5) * dash * fade;
            }
            // the car
            vec2 c = p - vec2(0.1 * sin(uTime * 0.6), -0.6);
            float body = step(abs(c.x), 0.2) * step(abs(c.y), 0.065);
            float cabin = step(abs(c.x), 0.125) * step(abs(c.y - 0.09), 0.05);
            col = mix(col, vec3(0.02, 0.02, 0.05), max(body, cabin));
            col += vec3(1.0, 0.08, 0.2) * step(abs(abs(c.x) - 0.15), 0.035) * step(abs(c.y - 0.02), 0.014) * 1.6;
            // HUD
            float bar = step(abs(p.y + 0.86), 0.022) * step(-1.6, p.x) * step(p.x, -1.6 + 0.7 * (0.72 + 0.2 * sin(uTime * 0.9)));
            col = mix(col, vec3(0.35, 0.95, 1.0), bar);
            float frame = step(abs(p.y + 0.86), 0.03) * step(abs(p.x + 1.25), 0.36) * (1.0 - step(abs(p.y + 0.86), 0.024) * step(abs(p.x + 1.25), 0.354));
            col = mix(col, vec3(0.9), frame * 0.7);
            float tag = step(abs(p.y - 0.84), 0.035) * step(abs(p.x - 1.38), 0.2);
            col = mix(col, vec3(1.0, 0.85, 0.3), tag * 0.9);
            col *= 0.93 + 0.07 * sin(vUv.y * 620.0);
            col *= 1.0 - 0.22 * dot(p * 0.5, p * 0.5);
            // an emissive panel: brighter than anything lit by the room around it
            gl_FragColor = vec4(pow(col, vec3(2.2)) * 2.4, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    [],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <mesh position={SCREEN.pos} rotation={[0, SCREEN.ry, 0]} material={mat}>
      <planeGeometry args={SCREEN.size} />
    </mesh>
  );
}

/* ------------------------------------------------------ the hearth fire */
function Fire() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: U.uTime, uReveal: U.uReveal },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uReveal;
          varying vec2 vUv;
          float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float n(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
            return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y);
          }
          void main() {
            float x = (vUv.x - 0.5) * 2.0;
            float y = vUv.y;
            float t = uTime * 1.5;
            float nz = n(vec2(x * 3.2, y * 2.6 - t * 1.3)) * 0.62 + n(vec2(x * 7.5 + 4.0, y * 6.0 - t * 2.4)) * 0.38;
            float tongues = 0.5 + 0.5 * sin(x * 9.0 + nz * 5.0);
            float body = 1.0 - (abs(x) * (1.25 + y * 1.9) + y * (1.25 - tongues * 0.4) - nz * 0.8 + 0.12);
            float a = smoothstep(0.0, 0.42, body) * smoothstep(0.0, 0.07, y) * smoothstep(0.9, 1.0, uReveal);
            vec3 col = mix(vec3(1.0, 0.27, 0.03), vec3(1.0, 0.83, 0.4), smoothstep(0.22, 0.85, body));
            gl_FragColor = vec4(pow(col, vec3(2.2)) * a * 3.4, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    [],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <mesh position={FIRE.pos} material={mat} renderOrder={3}>
      <planeGeometry args={FIRE.size} />
    </mesh>
  );
}

/* ----------------------------------------- clickable room volumes + x-ray */
const GLOW_OPACITY = { value: 0 };

function RoomVolumes() {
  const glow = useRef();
  const glowMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        uniforms: { uOpacity: GLOW_OPACITY },
        vertexShader: /* glsl */ `
          varying vec3 vP;
          void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: /* glsl */ `
          uniform float uOpacity;
          varying vec3 vP;
          void main() {
            vec3 a = abs(vP);
            float second = a.x + a.y + a.z - max(a.x, max(a.y, a.z)) - min(a.x, min(a.y, a.z));
            float edge = smoothstep(0.468, 0.497, second);
            gl_FragColor = vec4(vec3(1.25, 0.62, 0.2), (0.085 + edge * 0.75) * uOpacity);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }
        `,
      }),
    [],
  );
  const hidden = useMemo(() => new THREE.MeshBasicMaterial({ visible: false }), []);
  const box = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  useEffect(
    () => () => {
      glowMat.dispose();
      hidden.dispose();
      box.dispose();
    },
    [glowMat, hidden, box],
  );

  const volumes = useMemo(
    () =>
      ROOMS.flatMap((r) =>
        r.boxes.map(([x0, z0, x1, z1], i) => ({
          key: r.id + i,
          id: r.id,
          position: [(x0 + x1) / 2, FLOOR + WALL_H / 2, (z0 + z1) / 2],
          scale: [x1 - x0, WALL_H, z1 - z0],
        })),
      ),
    [],
  );

  const hovered = useHero((s) => s.hovered);
  // the last hovered room stays mounted so its glow can fade out after the pointer leaves
  const lastHovered = useHero((s) => s.lastHovered);
  const shown = volumes.filter((v) => v.id === lastHovered);
  useFrame((_, dt) => {
    const target = hovered ? 1 : 0;
    GLOW_OPACITY.value += (target - GLOW_OPACITY.value) * (1 - Math.exp(-dt * 10));
    if (glow.current) glow.current.visible = GLOW_OPACITY.value > 0.01;
  });

  useEffect(() => {
    document.body.style.cursor = hovered ? "pointer" : "";
    return () => {
      document.body.style.cursor = "";
    };
  }, [hovered]);

  const over = (id) => (e) => {
    e.stopPropagation();
    if (!rt.dragging) useHero.getState().setHovered(id);
  };
  const out = () => useHero.getState().setHovered(null);
  const click = (id) => (e) => {
    e.stopPropagation();
    const s = useHero.getState();
    if (e.delta > 6 || s.view !== "exterior") return;
    s.enter(id);
  };

  return (
    <>
      {volumes.map((v) => (
        <mesh
          key={v.key}
          geometry={box}
          material={hidden}
          position={v.position}
          scale={v.scale}
          onPointerMove={over(v.id)}
          onPointerOut={out}
          onClick={click(v.id)}
        />
      ))}
      <group ref={glow} visible={false} renderOrder={50}>
        {shown.map((v) => (
          <mesh key={v.key} geometry={box} material={glowMat} position={v.position} scale={[v.scale[0] - 0.1, v.scale[1], v.scale[2] - 0.1]} renderOrder={50} />
        ))}
      </group>
    </>
  );
}

/* -------------------------------------------- DOM pins follow 3D anchors */
function PinProjector() {
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, size }) => {
    const s = useHero.getState();
    if (s.phase !== "ready" || s.flying) return;
    camera.updateMatrixWorld();
    const place = (el, x, y, z) => {
      if (!el) return;
      v.set(x, y, z).project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) {
        el.style.display = "none";
        return;
      }
      el.style.display = "";
      el.style.transform = `translate3d(${((v.x * 0.5 + 0.5) * size.width).toFixed(1)}px, ${((-v.y * 0.5 + 0.5) * size.height).toFixed(1)}px, 0)`;
    };
    if (s.view === "exterior") {
      for (const r of ROOMS) place(rt.pins.get(r.id), r.pin[0], FLOOR + 3.1, r.pin[1]);
    } else if (s.room) {
      for (const d of ROOM_BY_ID[s.room].doors) place(rt.doorPins.get(d.to), d.at[0], FLOOR + 1.25, d.at[1]);
    }
  });
  return null;
}

/* ------------------------------------------- life in the garden */
function Walkers({ tier, decal }) {
  const group = useRef();
  const walkers = useRef(null);

  useEffect(() => {
    const g = group.current;
    const w = createWalkers(tier, decal);
    g.add(w.root);
    walkers.current = w;
    return () => {
      walkers.current = null;
      rt.strolling = false;
      g.remove(w.root);
      w.dispose();
    };
  }, [tier, decal]);

  useFrame((_, dt) => {
    const w = walkers.current;
    if (!w) return;
    const s = useHero.getState();
    // on-demand devices only keep them walking while the garden is what is on screen
    const moving = U.uLife.value > 0 && (!rt.idle || (s.view === "exterior" && !s.flying));
    rt.strolling = moving;
    w.update(Math.min(dt, 0.1), moving);
  });
  return <group ref={group} />;
}

/* ------------------------------------------------------- intro timeline */
function Intro({ tier }) {
  const frames = useRef(0);
  const tl = useRef(null);
  const shadows = useRef(null); // "live" | "frozen" – applied on the next frame

  useEffect(() => {
    const hero = useHero.getState();
    const setup = () => {
      resetUniforms();
      Object.assign(rt.intro, { theta: -0.42, phi: 1.2, zoom: 0.52 });
      shadows.current = "live";
    };
    setup();

    const t = gsap.timeline({ paused: true });
    t.call(() => useHero.getState().setPhase("sketch"), null, 0);
    t.to(U.uDraw, { value: 1, duration: 4.6, ease: "power1.inOut" }, 0.2);
    t.to(U.uHatch, { value: 1, duration: 1.5, ease: "power1.inOut" }, 3.1);
    // drawn up close, then the camera pulls back to show the house in its garden
    t.to(rt.intro, { theta: -0.16, phi: 1.26, zoom: 0.6, duration: 5.4, ease: "power1.inOut" }, 0);
    t.to(rt.intro, { theta: 0.1, phi: 1.44, zoom: 1, duration: 4.4, ease: "power2.inOut" }, 5.0);
    t.addLabel("reveal", 5.2);
    t.call(() => useHero.getState().setPhase("reveal"), null, "reveal");
    t.to(U.uReveal, { value: 1, duration: 3.7, ease: "power2.inOut" }, "reveal");
    t.to(U.uSky, { value: 1, duration: 2.7, ease: "sine.inOut" }, "reveal+=0.7");
    t.to(U.uGrow, { value: 1, duration: 3.1, ease: "power1.out" }, "reveal+=0.6");
    t.to(U.uLife, { value: 1, duration: 1.5, ease: "power1.inOut" }, "reveal+=2.9");
    t.call(
      () => {
        useHero.getState().setPhase("ready");
        shadows.current = "frozen"; // the scene is static from here on
      },
      null,
      "reveal+=4.45",
    );
    t.eventCallback("onUpdate", () => {
      if (rt.progressEl) rt.progressEl.textContent = String(Math.round(U.uDraw.value * 100)).padStart(2, "0");
    });
    tl.current = t;
    rt.timeline = t;

    rt.skip = () => t.timeScale(9);
    rt.replay = () => {
      hero.reset();
      setup();
      t.timeScale(1).restart();
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      frames.current = -1e9;
      t.progress(1);
    }

    return () => {
      t.kill();
      rt.skip = rt.replay = rt.timeline = null;
    };
  }, []);

  useFrame(({ gl }) => {
    // let a few frames render (shader compile, texture upload) before the pencil moves
    if (frames.current++ === 3) tl.current?.play();
    // The shadow map only needs redrawing while things grow, and even then every other frame
    // is plenty (every third on the lite tier). Afterwards it is rendered once and kept.
    gl.shadowMap.autoUpdate = false;
    if (shadows.current === "live") {
      if (frames.current % (tier.lite ? 3 : 2) === 0) gl.shadowMap.needsUpdate = true;
    } else if (shadows.current === "frozen") {
      gl.shadowMap.needsUpdate = true;
      shadows.current = null;
    }
  });
  return null;
}

/* ---------------------------------------------------------------- world */
export default function World({ assets, hdr }) {
  const { tier, meshes, lines, trees, blades, ground, materials, env } = assets;
  const get = useThree((s) => s.get);

  // dev-only handle for poking at the scene from the console
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    window.__fh = { U, rt, useHero, get, assets, gsap };
    return () => {
      delete window.__fh;
    };
  }, [get, assets]);

  return (
    <>
      {/* image-based light baked from the procedural sky (skipped on the lite tier) */}
      {env && <primitive attach="environment" object={env.texture} />}
      <Sky tier={tier} />
      <Lights tier={tier} hdr={hdr} env={env} />
      {hdr && <Effects tier={tier} />}

      {/* ground */}
      <mesh geometry={ground} material={materials.ground} receiveShadow />
      {blades && <mesh geometry={blades} material={materials.blades} receiveShadow frustumCulled={false} />}

      {/* trees + shrubs */}
      <mesh geometry={trees.bark} material={materials.bark} customDepthMaterial={materials.barkDepth} castShadow receiveShadow frustumCulled={false} />
      <mesh geometry={trees.leaves} material={materials.leaves} customDepthMaterial={materials.leavesDepth} castShadow receiveShadow frustumCulled={false} />

      {/* the farmhouse: one mesh per (group, material) */}
      {meshes.map((m) => (
        <mesh key={m.key} geometry={m.geometry} material={m.material} castShadow={m.cast} receiveShadow={m.receive} renderOrder={m.transparent ? 2 : 0} />
      ))}

      <GameScreen />
      <Fire />
      <SketchLines geometry={lines} />
      <RoomVolumes />
      <CameraRig />
      <PinProjector />
      <Walkers tier={tier} decal={materials.get("site", "decal").map} />
      <Intro tier={tier} />
    </>
  );
}
