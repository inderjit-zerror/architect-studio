"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import gsap from "gsap";
import { U, SUN_DIR, SUN_COLOR, FOG_LIN, EXPOSURE, INDOOR_EXPOSURE, toned, resetUniforms } from "@/lib/farmhouse/runtime";
import { Sky, Effects } from "@/components/home/hero/World";
import { useTower, tw } from "@/lib/tower/store";
import { BASE, EYE, FLAT, FLOORS, FLOOR_H, ROOMS, ROOM_BY_ID, TOP, TOWER, BALCONY, floorY } from "@/lib/tower/plan";

const SUN = new THREE.Color().setRGB(...SUN_COLOR);
const SKY_OUT = new THREE.Color().setRGB(0.56, 0.72, 1.0);
const GROUND_OUT = new THREE.Color().setRGB(0.3, 0.3, 0.26);
const SKY_IN = new THREE.Color().setRGB(1.0, 0.95, 0.88);
const GROUND_IN = new THREE.Color().setRGB(1.0, 0.92, 0.8);
const WARM = new THREE.Color().setRGB(1.7, 1.2, 0.6);
const levelY = () => BASE + (tw.level - 1) * FLOOR_H;
const isInside = () => useTower.getState().view === "room";

/* ---------------------------------------------------------------- lights */
function Lights({ tier, hdr, env }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const sun = useRef();
  const hemi = useRef();
  const lamp = useRef();
  const fitted = useRef("");
  const probe = useRef(false);

  useEffect(() => {
    const v = new THREE.Vector3(...FOG_LIN);
    if (!hdr) toned(v, v);
    scene.fog.color.setRGB(v.x, v.y, v.z);
    scene.environment = env?.texture ?? null;
    gl.shadowMap.autoUpdate = false;
    tw.busyUntil = performance.now() + 1500;
    return () => {
      scene.environment = null;
      gl.shadowMap.autoUpdate = true;
    };
  }, [gl, scene, env, hdr]);

  /* a warm lamp and a captured reflection for whichever room is being visited */
  useEffect(() => {
    const L = lamp.current;
    const H = hemi.current;
    const held = new Map();
    let pmrem = null;
    let tween = null;
    let later = null;

    const capture = (id) => {
      if (!env || held.has(id)) return;
      const r = ROOM_BY_ID[id];
      pmrem ??= new THREE.PMREMGenerator(gl);
      const keep = { roof: U.uRoof.value, envI: scene.environmentIntensity, hemi: H.intensity, sky: H.color.clone(), ground: H.groundColor.clone() };
      U.uRoof.value = 0;
      scene.environment = env.texture;
      scene.environmentIntensity = 0.3;
      H.intensity = 0.3;
      H.color.copy(SKY_IN);
      H.groundColor.copy(GROUND_IN);
      const at = new THREE.Vector3(FLAT.x + r.spot[0], levelY() + EYE, FLAT.z + r.spot[1]);
      held.set(id, pmrem.fromScene(scene, 0, 0.05, 400, { size: 128, position: at }));
      U.uRoof.value = keep.roof;
      scene.environmentIntensity = keep.envI;
      H.intensity = keep.hemi;
      H.color.copy(keep.sky);
      H.groundColor.copy(keep.ground);
    };

    const unsub = useTower.subscribe((s, prev) => {
      if (s.room === prev.room) return;
      tween?.kill();
      later?.kill();
      tween = gsap.to(L, { intensity: 0, duration: 0.5, ease: "power2.in" });
      if (!s.room) {
        probe.current = false;
        scene.environment = env?.texture ?? null;
        return;
      }
      const cfg = ROOM_BY_ID[s.room].light;
      later = gsap.delayedCall(prev.room ? 0.7 : 1.25, () => {
        tween?.kill();
        L.intensity = 0;
        L.position.set(FLAT.x + cfg.pos[0], levelY() + 1.55, FLAT.z + cfg.pos[1]); // low enough not to burn a spot into the ceiling
        L.color.set(cfg.color);
        capture(s.room);
        if (held.has(s.room)) {
          scene.environment = held.get(s.room).texture;
          probe.current = true;
        }
        tween = gsap.to(L, { intensity: cfg.intensity * 0.3, duration: 1.2, ease: "power2.out" });
        tw.wake?.(1800);
      });
    });
    return () => {
      unsub();
      tween?.kill();
      later?.kill();
      pmrem?.dispose();
      held.forEach((t) => t.dispose());
    };
  }, [gl, scene, env]);

  useFrame(() => {
    const w = tw.indoor;
    const H = hemi.current;
    H.color.copy(SKY_OUT).lerp(SKY_IN, w);
    H.groundColor.copy(GROUND_OUT).lerp(GROUND_IN, w);
    H.intensity = tier.lite ? 1.15 + w * 0.45 : 0.3 + w * (probe.current ? -0.12 : 0.45);
    scene.environmentIntensity = probe.current ? 0.7 + w * 0.45 : 0.7 - w * 0.25;
    gl.toneMappingExposure = EXPOSURE + (INDOOR_EXPOSURE - EXPOSURE) * w;

    // the sun's shadow map is fitted to the whole tower, or tightly to the open residence
    const onFlat = tw.shadowsOn === "flat";
    const key = onFlat ? `f${levelY().toFixed(2)}` : "t";
    if (key !== fitted.current) {
      fitted.current = key;
      const L = sun.current;
      const c = L.shadow.camera;
      const S = onFlat ? 12.5 : 62;
      if (onFlat) L.target.position.set(FLAT.x, levelY() + 1.4, FLAT.z + 0.8);
      else L.target.position.set(10, 28, -8);
      L.position.copy(L.target.position).addScaledVector(SUN_DIR, 150);
      L.target.updateMatrixWorld();
      c.left = c.bottom = -S;
      c.right = c.top = S;
      c.near = 20;
      c.far = 330;
      c.updateProjectionMatrix();
      L.shadow.normalBias = onFlat ? 0.04 : 0.22;
      L.shadow.radius = tier.shadow / (onFlat ? 560 : 1000);
      tw.busyUntil = Math.max(tw.busyUntil, performance.now() + 300);
    }
    if (performance.now() < tw.busyUntil) gl.shadowMap.needsUpdate = true;
  });

  return (
    <>
      <fog attach="fog" args={["#ffffff", 260, 1600]} />
      <hemisphereLight ref={hemi} args={[SKY_OUT, GROUND_OUT, 0.3]} />
      <directionalLight ref={sun} color={SUN} intensity={tier.lite ? 4.0 : 4.3} castShadow shadow-mapSize={[tier.shadow, tier.shadow]} shadow-bias={-0.0005} />
      <pointLight ref={lamp} intensity={0} distance={11} decay={2} />
    </>
  );
}

/* ----------------------------------------------------------------- tower */
function Tower({ assets }) {
  // the floors above the residence reuse the same vertex buffers with their own draw range
  const upper = useMemo(
    () =>
      assets.tower
        .filter((p) => p.group === "towerA")
        .map((p) => {
          const g = new THREE.BufferGeometry();
          for (const k of Object.keys(p.geometry.attributes)) g.setAttribute(k, p.geometry.attributes[k]);
          g.boundingSphere = p.geometry.boundingSphere;
          g.boundingBox = p.geometry.boundingBox;
          return { ...p, geometry: g };
        }),
    [assets],
  );
  const crown = useRef();
  const last = useRef("");
  useEffect(() => () => upper.forEach((p) => p.geometry.dispose()), [upper]);

  useFrame(() => {
    const shown = useTower.getState().floor !== null;
    const cut = Math.min(FLOORS, Math.floor(tw.cut + 0.001));
    const below = shown ? Math.max(0, Math.min(cut, Math.floor(tw.level + 0.001) - 1)) : cut;
    const skip = shown ? Math.min(FLOORS, Math.ceil(tw.level - 0.001)) : FLOORS;
    // standing in a room, all that can be seen of the tower is this floor and the balcony above it
    const inside = shown && tw.indoor > 0.98;
    const key = `${cut}/${below}/${skip}/${inside}`;
    if (key === last.current) return;
    last.current = key;
    if (inside) {
      const top = Math.min(FLOORS, skip + 1);
      for (const p of assets.tower) {
        if (p.group === "tower") p.geometry.setDrawRange(p.marks[skip - 1], p.marks[top] - p.marks[skip - 1]);
        else p.geometry.setDrawRange(0, 0);
      }
      for (const p of upper) p.geometry.setDrawRange(p.marks[skip], p.marks[top] - p.marks[skip]);
    } else {
      for (const p of assets.tower) p.geometry.setDrawRange(0, p.marks[p.group === "tower" ? cut : below]);
      for (const p of upper) p.geometry.setDrawRange(p.marks[skip], Math.max(0, p.marks[Math.max(skip, cut)] - p.marks[skip]));
    }
    crown.current.visible = !inside && cut >= FLOORS;
    tw.busyUntil = Math.max(tw.busyUntil, performance.now() + 250);
  });

  const mesh = (p, k) => <mesh key={k} geometry={p.geometry} material={p.material} castShadow={p.cast} receiveShadow={p.receive} renderOrder={p.order} />;
  return (
    <>
      {assets.tower.map((p) => mesh(p, p.key))}
      {upper.map((p) => mesh(p, "u" + p.key))}
      {assets.site.filter((p) => p.group === "site").map((p) => mesh(p, p.key))}
      <group ref={crown}>{assets.site.filter((p) => p.group === "crown").map((p) => mesh(p, p.key))}</group>
    </>
  );
}

/* ------------------------------------------------------- the residence */
function Residence({ assets }) {
  const group = useRef();
  const roofs = useRef([]);
  const glow = useRef();
  const casting = useRef(true);
  const view = useTower((s) => s.view);
  const flying = useTower((s) => s.flying);
  const hitMat = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), []);
  const glowMat = useMemo(() => new THREE.MeshBasicMaterial({ color: WARM, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  useEffect(
    () => () => {
      hitMat.dispose();
      glowMat.dispose();
    },
    [hitMat, glowMat],
  );

  useFrame(() => {
    const s = useTower.getState();
    const g = group.current;
    g.visible = s.floor !== null;
    g.position.y = levelY();
    // a dissolved ceiling must not keep shading the rooms below it
    const cast = U.uRoof.value < 0.5;
    if (cast !== casting.current) {
      casting.current = cast;
      roofs.current.forEach((m) => m && (m.castShadow = cast));
      tw.busyUntil = Math.max(tw.busyUntil, performance.now() + 250);
    }
    const r = s.hoverRoom && s.view === "plan" ? ROOM_BY_ID[s.hoverRoom] : null;
    glow.current.visible = !!r;
    if (r) {
      glow.current.position.set((r.rect[0] + r.rect[2]) / 2, 0.07, (r.rect[1] + r.rect[3]) / 2);
      glow.current.scale.set(r.rect[2] - r.rect[0], r.rect[3] - r.rect[1], 1);
    }
  });

  const pickable = view === "plan" && !flying;
  return (
    <group ref={group} visible={false}>
      {assets.flat.map((p, i) => (
        <mesh
          key={p.key}
          ref={p.group === "roof" ? (m) => void (roofs.current[i] = m) : undefined}
          geometry={p.geometry}
          material={p.material}
          castShadow={p.cast}
          receiveShadow={p.receive}
          renderOrder={p.order}
        />
      ))}
      <group position={[FLAT.x, 0, FLAT.z]}>
        <mesh ref={glow} rotation-x={-Math.PI / 2} material={glowMat} renderOrder={2} visible={false}>
          <planeGeometry args={[1, 1]} />
        </mesh>
        {pickable &&
          ROOMS.map((r) => (
            <mesh
              key={r.id}
              material={hitMat}
              position={[(r.rect[0] + r.rect[2]) / 2, 1.2, (r.rect[1] + r.rect[3]) / 2]}
              onPointerOver={(e) => {
                e.stopPropagation();
                if (!tw.dragging) useTower.getState().setHoverRoom(r.id);
              }}
              onPointerOut={() => useTower.getState().hoverRoom === r.id && useTower.getState().setHoverRoom(null)}
              onClick={(e) => {
                e.stopPropagation();
                if (e.delta < 6) useTower.getState().enter(r.id);
              }}
            >
              <boxGeometry args={[r.rect[2] - r.rect[0], 2.4, r.rect[3] - r.rect[1]]} />
            </mesh>
          ))}
      </group>
    </group>
  );
}

/* ------------------------------------------- choosing a floor on the tower */
function FloorPicker() {
  const box = useRef();
  const view = useTower((s) => s.view);
  const flying = useTower((s) => s.flying);
  const phase = useTower((s) => s.phase);
  const size = useMemo(() => [TOWER.hw + 0.7, FLOOR_H - 0.3, FLAT.hd * 2 + BALCONY + 0.5], []);
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(...size)), [size]);
  const fill = useMemo(() => new THREE.MeshBasicMaterial({ color: WARM, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  const line = useMemo(() => new THREE.LineBasicMaterial({ color: WARM, transparent: true, opacity: 0.9 }), []);
  const hit = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), []);
  useEffect(
    () => () => {
      edges.dispose();
      fill.dispose();
      line.dispose();
      hit.dispose();
    },
    [edges, fill, line, hit],
  );

  useFrame(() => {
    const s = useTower.getState();
    const on = s.hover !== null && s.view === "tower" && !s.flying;
    box.current.visible = on;
    if (on) box.current.position.set(TOWER.hw / 2 + 0.2, floorY(s.hover) + FLOOR_H / 2 - 0.25, TOWER.hd - FLAT.hd + BALCONY / 2 + 0.1);
  });

  const floorAt = (y) => Math.max(1, Math.min(FLOORS, Math.floor((y - BASE) / FLOOR_H) + 1));
  const active = phase === "ready" && view === "tower" && !flying;
  return (
    <>
      <group ref={box} visible={false}>
        <mesh material={fill} renderOrder={4}>
          <boxGeometry args={size} />
        </mesh>
        <lineSegments geometry={edges} material={line} renderOrder={5} />
      </group>
      {active && (
        <mesh
          material={hit}
          position={[TOWER.hw / 2 + 0.2, (BASE + TOP) / 2, TOWER.hd - FLAT.hd + BALCONY / 2 + 0.1]}
          onPointerMove={(e) => !tw.dragging && useTower.getState().setHover(floorAt(e.point.y))}
          onPointerOut={() => useTower.getState().setHover(null)}
          onClick={(e) => e.delta < 6 && useTower.getState().select(floorAt(e.point.y))}
        >
          <boxGeometry args={[TOWER.hw + 0.8, TOP - BASE, FLAT.hd * 2 + BALCONY + 0.6]} />
        </mesh>
      )}
    </>
  );
}

/* ------------------------------------------------------------ camera */
const DEF = { tower: [0.36, 1.515], plan: [0.6, 0.8] };
const ARC = 1.25; // the tower is orbited from over the water, never from among the buildings behind it
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function fit(aspect) {
  const portrait = aspect < 0.85;
  const fov = portrait ? 44 : 34;
  const t = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  return {
    fov,
    room: portrait ? 80 : 68,
    tower: clamp(Math.max((TOP * 1.05) / t, 34 / (t * aspect)), 150, 330),
    plan: clamp(Math.max(26, 9.6 / (t * aspect)), 24, 56),
  };
}

function Rig({ tier }) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const ref = useRef({
    fit: fit(1.6),
    tower: { t: DEF.tower[0], p: DEF.tower[1], r: 150, gt: DEF.tower[0], gp: DEF.tower[1], gr: 150 },
    plan: { t: DEF.plan[0], p: DEF.plan[1], r: 28, gt: DEF.plan[0], gp: DEF.plan[1], gr: 28 },
    yaw: 0,
    pitch: 0,
    gy: 0,
    gpi: 0,
    fov: 68,
    gfov: 68,
    fly: null,
    look: new THREE.Vector3(0, TOP * 0.42, 0),
    pos: new THREE.Vector3(),
    to: new THREE.Vector3(),
    ptr: new Map(),
    pinch: 0,
    moved: 0,
    near: 0,
    v: new THREE.Vector3(),
  });

  // keep the framing when the viewport changes
  useEffect(() => {
    const st = ref.current;
    const prev = st.fit;
    st.fit = fit(size.width / size.height);
    for (const k of ["tower", "plan"]) {
      st[k].gr = clamp((st[k].gr / prev[k]) * st.fit[k], st.fit[k] * 0.3, st.fit[k] * 1.2);
      if (!useTower.getState().touched) st[k].gr = st.fit[k];
    }
    st.gfov = st.fit.room;
    tw.wake?.();
  }, [size]);

  useEffect(() => {
    const st = ref.current;
    st.tower.r = st.tower.gr = st.fit.tower;
    st.plan.r = st.plan.gr = st.fit.plan;

    const unsub = useTower.subscribe((s, prev) => {
      if (!s.flying || (s.view === prev.view && s.floor === prev.floor && s.room === prev.room)) return;
      if (s.view === "plan" && prev.view === "plan") return; // riding between floors: the orbit target simply follows
      if (s.view === "plan" && prev.view === "tower") Object.assign(st.plan, { t: DEF.plan[0], p: DEF.plan[1], r: st.fit.plan, gt: DEF.plan[0], gp: DEF.plan[1], gr: st.fit.plan });
      if (s.view === "room") {
        const r = ROOM_BY_ID[s.room];
        st.yaw = st.gy = Math.atan2(r.look[0] - r.spot[0], r.look[1] - r.spot[1]);
        st.pitch = st.gpi = -0.04;
        st.fov = st.gfov = st.fit.room;
      }
      const far = s.view === "tower" || prev.view === "tower";
      st.fly = { pos: camera.position.clone(), look: st.look.clone(), fov: camera.fov, t: 0, dur: far ? 2.7 : prev.view === "room" && s.view === "room" ? 1.7 : 2.3, lift: far ? 7 : 0 };
    });

    const el = gl.domElement;
    const busy = () => useTower.getState().flying || useTower.getState().phase !== "ready";
    const zoom = (f) => {
      const s = useTower.getState();
      if (s.view === "room") st.gfov = clamp(st.gfov * f, 42, 86);
      else st[s.view].gr = clamp(st[s.view].gr * f, st.fit[s.view] * 0.3, st.fit[s.view] * 1.2);
    };
    const down = (e) => {
      st.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY });
      st.moved = 0;
      st.pinch = 0;
      el.setPointerCapture?.(e.pointerId);
    };
    const move = (e) => {
      tw.wake?.();
      const p = st.ptr.get(e.pointerId);
      if (!p || busy()) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (st.ptr.size >= 2) {
        const [a, b] = [...st.ptr.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (st.pinch) zoom(st.pinch / d);
        st.pinch = d;
        tw.dragging = true;
        return;
      }
      st.moved += Math.abs(dx) + Math.abs(dy);
      if (st.moved < 5) return;
      tw.dragging = true;
      const s = useTower.getState();
      s.setTouched();
      if (s.hover !== null) s.setHover(null);
      if (s.view === "room") {
        st.gy += dx * 0.0042;
        st.gpi = clamp(st.gpi + dy * 0.0034, -1.0, 1.0);
      } else {
        const o = st[s.view];
        o.gt -= dx * 0.0052;
        if (s.view === "tower") o.gt = clamp(o.gt, -ARC, ARC);
        o.gp = s.view === "tower" ? clamp(o.gp - dy * 0.003, 1.1, 1.545) : clamp(o.gp - dy * 0.004, 0.22, 1.25);
      }
    };
    const up = (e) => {
      st.ptr.delete(e.pointerId);
      st.pinch = 0;
      setTimeout(() => (tw.dragging = false), 0);
    };
    const wheel = (e) => {
      e.preventDefault();
      if (busy()) return;
      useTower.getState().setTouched();
      zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0012));
      tw.wake?.();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      unsub();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
    };
  }, [camera, gl]);

  useFrame((state, dt) => {
    const st = ref.current;
    const cam = state.camera;
    const s = useTower.getState();
    const d = Math.min(dt, 0.05);
    const k = 1 - Math.exp(-d * 7);
    let moving = 0;
    const ease = (o, a, g) => {
      const step = (o[g] - o[a]) * k;
      o[a] += step;
      moving += Math.abs(step);
    };
    if (s.view === "tower" && s.phase === "ready" && !s.touched && !tier.idle && !s.flying) st.tower.gt = DEF.tower[0] + Math.sin(U.uTime.value * 0.07) * 0.2;
    for (const o of [st.tower, st.plan]) {
      ease(o, "t", "gt");
      ease(o, "p", "gp");
      ease(o, "r", "gr");
    }
    ease(st, "yaw", "gy");
    ease(st, "pitch", "gpi");
    ease(st, "fov", "gfov");

    // where the current view wants the camera
    const y = levelY();
    let fov = st.fit.fov;
    if (s.view === "room" && s.room) {
      const r = ROOM_BY_ID[s.room];
      st.pos.set(FLAT.x + r.spot[0], y + EYE, FLAT.z + r.spot[1]);
      st.to.set(Math.sin(st.yaw) * Math.cos(st.pitch), Math.sin(st.pitch), Math.cos(st.yaw) * Math.cos(st.pitch)).add(st.pos);
      fov = st.fov;
    } else {
      const o = s.view === "plan" ? st.plan : st.tower;
      if (s.view === "plan") st.to.set(FLAT.x - 0.3, y + 0.4, FLAT.z + 0.9);
      else st.to.set(0, TOP * 0.42, 0);
      st.pos.set(Math.sin(o.p) * Math.sin(o.t), Math.cos(o.p), Math.sin(o.p) * Math.cos(o.t)).multiplyScalar(o.r).add(st.to);
    }

    const f = st.fly;
    if (f) {
      f.t = Math.min(1, f.t + d / f.dur);
      const e = f.t * f.t * f.t * (f.t * (f.t * 6 - 15) + 10);
      st.pos.lerpVectors(f.pos, st.pos, e);
      st.pos.y += Math.sin(Math.PI * e) * f.lift;
      st.to.lerpVectors(f.look, st.to, e);
      fov = f.fov + (fov - f.fov) * e;
      if (f.t >= 1) {
        st.fly = null;
        s.landed();
      }
    }
    cam.position.copy(st.pos);
    cam.lookAt(st.to);
    st.look.copy(st.to);
    const near = s.view === "tower" && !f ? 1.5 : 0.15;
    if (Math.abs(cam.fov - fov) > 0.01 || near !== st.near) {
      st.near = near;
      cam.fov = fov;
      cam.near = near;
      cam.updateProjectionMatrix();
    }

    // room labels over the open plan
    if (s.view === "plan") {
      for (const r of ROOMS) {
        const el = tw.pins[r.id];
        if (!el) continue;
        st.v.set(FLAT.x + r.pin[0], y + 1.5, FLAT.z + r.pin[1]).project(cam);
        el.style.transform = `translate3d(${((st.v.x + 1) / 2) * size.width}px, ${((1 - st.v.y) / 2) * size.height}px, 0) translate(-50%, -50%)`;
      }
    }
    U.uTime.value += d;
    if (f || moving > 1e-4 || performance.now() < tw.awakeUntil) invalidate();
  });
  return null;
}

/* ---------------------------------------- what each change of view sets off */
function Director() {
  useEffect(() => {
    let tl = null;
    const busy = (sec) => {
      tw.busyUntil = performance.now() + sec * 1000 + 400;
      tw.wake?.(sec * 1000 + 800);
    };
    const unsub = useTower.subscribe((s, prev) => {
      if (!s.flying || (s.view === prev.view && s.floor === prev.floor && s.room === prev.room)) return;
      tl?.kill();
      tl = gsap.timeline();
      const from = prev.view;
      if (s.view === "plan" && from === "tower") {
        // the floors above lift away, then the ceiling dissolves
        tw.level = s.floor;
        tw.cut = FLOORS + 0.5;
        U.uRoof.value = 0;
        tl.to(tw, { cut: s.floor, duration: 1.1, ease: "power2.inOut" }, 0.45)
          .call(() => void (tw.shadowsOn = "flat"), null, 1.25)
          .to(U.uRoof, { value: 1, duration: 0.9, ease: "power1.inOut" }, 1.5);
        busy(2.8);
      } else if (s.view === "plan" && from === "plan") {
        // the residence rides to another floor; the view outside changes with it
        tl.to(tw, { level: s.floor, duration: 1.6, ease: "power2.inOut", onUpdate: () => void (tw.cut = tw.level) }, 0).call(() => useTower.getState().landed(), null, 1.65);
        busy(1.9);
      } else if (s.view === "room" && from === "plan") {
        // the ceiling closes once the visitor is under it, and the tower above returns
        tl.to(U.uRoof, { value: 0, duration: 0.65, ease: "power1.inOut" }, 1.55)
          .call(() => void (tw.cut = FLOORS + 0.5), null, 2.2)
          .to(tw, { indoor: 1, duration: 1.0, ease: "power1.inOut" }, 1.3);
        busy(2.6);
      } else if (s.view === "room") {
        busy(2.0);
      } else if (s.view === "plan") {
        tw.cut = tw.level;
        tl.to(tw, { indoor: 0, duration: 0.6 }, 0).to(U.uRoof, { value: 1, duration: 0.45, ease: "power1.in" }, 0);
        busy(2.5);
      } else {
        tl.to(tw, { indoor: 0, duration: 0.6 }, 0)
          .to(U.uRoof, { value: 0, duration: 0.7, ease: "power1.inOut" }, 0)
          .to(tw, { cut: FLOORS + 0.5, duration: 1.0, ease: "power2.inOut" }, 0.5)
          .call(() => void (tw.shadowsOn = "tower"), null, 1.3);
        busy(2.9);
      }
    });
    return () => {
      unsub();
      tl?.kill();
    };
  }, []);
  return null;
}

/* ----------------------------------------------------------------- scene */
export default function TowerWorld({ assets, hdr }) {
  const { tier, env, trees, materials, city, ground, river, park } = assets;
  const get = useThree((s) => s.get);

  useEffect(() => {
    // the shared materials were written for the farmhouse's drawing intro: hold them at "fully built"
    resetUniforms();
    U.uReveal.value = 20;
    U.uSky.value = 1;
    U.uGrow.value = 1;
    U.uHatch.value = 0;
    U.uRoof.value = 0;
    U.uWind.value = tier.idle ? 0 : 1;
    Object.assign(tw, { level: 1, cut: FLOORS + 0.5, indoor: 0, shadowsOn: "tower" });
    const id = requestAnimationFrame(() => useTower.getState().setReady());
    if (process.env.NODE_ENV !== "production") window.__tw = { useTower, tw, U, get, gsap, assets };
    return () => {
      cancelAnimationFrame(id);
      useTower.getState().reset();
      resetUniforms();
    };
  }, [tier, get, assets]);

  return (
    <>
      <Sky tier={tier} />
      <Lights tier={tier} hdr={hdr} env={env} />
      {hdr && <Effects tier={tier} isInside={isInside} />}
      <mesh geometry={ground.geometry} material={ground.material} receiveShadow />
      <mesh geometry={river.geometry} material={river.material} receiveShadow />
      <mesh geometry={park.geometry} material={park.material} receiveShadow />
      <primitive object={city.mesh} />
      <mesh geometry={trees.leaves} material={materials.leaves} customDepthMaterial={materials.leavesDepth} castShadow receiveShadow />
      <mesh geometry={trees.bark} material={materials.bark} customDepthMaterial={materials.barkDepth} castShadow receiveShadow />
      <Tower assets={assets} />
      <Residence assets={assets} />
      <FloorPicker />
      <Rig tier={tier} />
      <Director />
    </>
  );
}
