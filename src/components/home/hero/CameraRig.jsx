"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import gsap from "gsap";
import { useHero } from "@/lib/farmhouse/store";
import { U, rt } from "@/lib/farmhouse/runtime";
import { ROOM_BY_ID, FLOOR, EYE, HOUSE_CENTER } from "@/lib/farmhouse/plan";

const { clamp, lerp } = THREE.MathUtils;
const smooth = (t) => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};

const INTERIOR_FOV = 66;
const R_MIN = 7.5;
const TARGET_BOX = { x: [-9, 9], y: [1.2, 5], z: [-5, 7.5] };

/** frame the whole house for the current aspect ratio */
function fit(aspect) {
  const portrait = aspect < 0.85;
  const fov = portrait ? 44 : 34;
  const t = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  // an establishing shot: the house sits in its garden, roughly a third of the frame wide
  // (portrait screens stay closer so the house is still a decent size on phones)
  const radius = clamp(Math.max((portrait ? 30 : 62) / (2 * t * aspect), 26 / (2 * t)), 30, 64);
  return { fov, radius };
}
const R_MAX = 1.3; // how far past the default view the wheel can pull back

const _v = new THREE.Vector3();
const _t = new THREE.Vector3();
const _r = new THREE.Vector3();
const _u = new THREE.Vector3();

function orbitPosition(o, out) {
  const s = Math.sin(o.phi);
  return out.set(o.tx + o.radius * s * Math.sin(o.theta), o.ty + o.radius * Math.cos(o.phi), o.tz + o.radius * s * Math.cos(o.theta));
}

const insideHouse = (p) => p.x > -10.8 && p.x < 10.8 && p.z > -6.3 && p.z < 9.6 && p.y < 8;

/**
 * A small purpose-built camera controller:
 *  - exterior: damped orbit / dolly / pan around the house
 *  - flight:   GSAP-driven spline into (or out of) a room while the roof dissolves
 *  - interior: stand at the room's centre, drag to look around, scroll to zoom
 */
export default function CameraRig() {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);

  const ref = useRef(null);
  if (ref.current === null) {
    const f = fit(1.7);
    const o = { theta: rt.intro.theta, phi: rt.intro.phi, radius: f.radius * rt.intro.zoom, tx: HOUSE_CENTER[0], ty: HOUSE_CENTER[1], tz: HOUSE_CENTER[2] };
    ref.current = {
      mode: "intro",
      fit: f,
      aspect: 1.7,
      cur: { ...o },
      goal: { ...o },
      look: { yaw: 0, pitch: 0, fov: INTERIOR_FOV },
      lookGoal: { yaw: 0, pitch: 0, fov: INTERIOR_FOV },
      spot: new THREE.Vector3(),
      saved: null,
      flight: null,
      tween: null,
      roofBlend: 0,
      pointers: new Map(),
      pinch: 0,
    };
  }

  /* ------------------------------------------------------------ flights */
  useEffect(() => {
    const st = ref.current;

    const land = () => {
      const f = st.flight;
      if (!f) return;
      if (f.room) {
        const d = _v.copy(f.keys[f.keys.length - 1].v).sub(f.end).normalize();
        st.spot.copy(f.end);
        st.look.yaw = st.lookGoal.yaw = Math.atan2(-d.x, -d.z);
        st.look.pitch = st.lookGoal.pitch = Math.asin(clamp(d.y, -1, 1));
        st.look.fov = st.lookGoal.fov = INTERIOR_FOV;
        st.mode = "interior";
      } else {
        Object.assign(st.cur, st.saved);
        Object.assign(st.goal, st.saved);
        st.roofBlend = 0;
        st.mode = "orbit";
      }
      st.flight = null;
      useHero.getState().landed();
    };

    const fly = (roomId) => {
      const from = camera.position.clone();
      const dirNow = camera.getWorldDirection(new THREE.Vector3());
      const t0 = from.clone().addScaledVector(dirNow, st.mode === "interior" ? 3 : st.cur.radius);
      if (st.mode === "orbit" || st.mode === "intro") st.saved = { ...st.goal };

      let pts;
      let keys;
      let fov1;
      let duration;
      let roof; // (u) => 0..1
      const wasInside = st.mode === "interior";

      if (roomId) {
        const room = ROOM_BY_ID[roomId];
        const spot = new THREE.Vector3(room.spot[0], FLOOR + EYE, room.spot[1]);
        const d = new THREE.Vector3(room.look[0], 0, room.look[1]);
        const above = spot.clone().addScaledVector(d, -1.8).setY(FLOOR + 6.1);
        const floorPt = spot.clone().addScaledVector(d, 0.6).setY(FLOOR + 0.7);
        const finalLook = spot.clone().addScaledVector(d, 3).setY(spot.y - 0.14);
        if (wasInside) {
          const lift = from.clone().lerp(above, 0.18).setY(FLOOR + 6.3);
          pts = [from, lift, above, spot];
          duration = 3.0;
          roof = () => 1;
        } else {
          pts = [from, above, spot];
          duration = 3.4;
          roof = (u) => smooth(u / 0.2);
        }
        fov1 = INTERIOR_FOV;
        keys = { floorPt, finalLook };
      } else {
        const end = orbitPosition(st.saved, new THREE.Vector3());
        const lift = from.clone().lerp(end, 0.1).setY(FLOOR + 7.4);
        pts = [from, lift, end];
        duration = 3.0;
        fov1 = st.fit.fov;
        roof = (u) => 1 - smooth((u - 0.32) / 0.4);
        keys = { centre: new THREE.Vector3(...HOUSE_CENTER), finalLook: new THREE.Vector3(st.saved.tx, st.saved.ty, st.saved.tz) };
      }

      const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
      const lengths = curve.getLengths(200);
      const total = lengths[200];
      const uAt = (i) => lengths[Math.round((200 * i) / (pts.length - 1))] / total;

      let k;
      if (roomId && wasInside) k = [{ u: 0, v: t0 }, { u: uAt(1), v: keys.floorPt }, { u: uAt(2), v: keys.floorPt }, { u: 1, v: keys.finalLook }];
      else if (roomId) k = [{ u: 0, v: t0 }, { u: uAt(1), v: keys.floorPt }, { u: 1, v: keys.finalLook }];
      else k = [{ u: 0, v: t0 }, { u: Math.max(0.3, uAt(1)), v: keys.centre }, { u: 1, v: keys.finalLook }];

      st.flight = { curve, keys: k, u: 0, fov0: camera.fov, fov1, room: roomId, end: pts[pts.length - 1].clone(), roof };
      st.mode = "flight";
      st.pointers.clear();
      rt.dragging = false;
      st.tween?.kill();
      st.tween = gsap.to(st.flight, { u: 1, duration, ease: "power3.inOut", onComplete: land });
    };

    const unsub = useHero.subscribe((s, prev) => {
      if (s.room !== prev.room && s.flying) fly(s.room);
      if (s.phase !== prev.phase) {
        if (s.phase === "sketch" && st.mode !== "intro") {
          st.tween?.kill();
          st.flight = null;
          st.roofBlend = 0;
          st.mode = "intro";
        }
        if (s.phase === "ready" && st.mode === "intro") {
          // settle on the intro's final pose (also correct when the intro was skipped in one jump)
          Object.assign(st.goal, st.cur, { theta: rt.intro.theta, phi: rt.intro.phi, radius: st.fit.radius * rt.intro.zoom });
          st.mode = "orbit";
        }
      }
    });
    return () => {
      unsub();
      st.tween?.kill();
    };
  }, [camera]);

  /* ------------------------------------------------------------ input */
  useEffect(() => {
    const el = gl.domElement;
    const st = ref.current;
    const active = () => st.mode === "orbit" || st.mode === "interior";
    const hero = () => useHero.getState();

    const pan = (dx, dy) => {
      const k = st.cur.radius * 0.0011;
      _r.setFromMatrixColumn(camera.matrixWorld, 0);
      _u.setFromMatrixColumn(camera.matrixWorld, 1);
      st.goal.tx = clamp(st.goal.tx - _r.x * dx * k + _u.x * dy * k, ...TARGET_BOX.x);
      st.goal.ty = clamp(st.goal.ty - _r.y * dx * k + _u.y * dy * k, ...TARGET_BOX.y);
      st.goal.tz = clamp(st.goal.tz - _r.z * dx * k + _u.z * dy * k, ...TARGET_BOX.z);
    };
    const zoom = (factor) => {
      if (st.mode === "orbit") {
        const next = clamp(st.goal.radius * factor, R_MIN, st.fit.radius * R_MAX);
        const changed = next !== st.goal.radius;
        st.goal.radius = next;
        return changed;
      }
      st.lookGoal.fov = clamp(st.lookGoal.fov * factor, 26, 82);
      return true;
    };

    const down = (e) => {
      rt.wake?.();
      if (!active()) return;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* pointer already gone (synthetic or cancelled) – dragging still works without capture */
      }
      st.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button, moved: 0 });
      st.pinch = 0;
      hero().setTouched();
    };
    const move = (e) => {
      const p = st.pointers.get(e.pointerId);
      if (!p || !active()) return;
      rt.wake?.();
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      p.moved += Math.abs(dx) + Math.abs(dy);
      if (p.moved > 5) rt.dragging = true;

      if (st.pointers.size === 1) {
        if (st.mode === "orbit") {
          if (p.button === 2 || e.shiftKey) pan(dx, dy);
          else {
            st.goal.theta -= dx * 0.0052;
            st.goal.phi = clamp(st.goal.phi - dy * 0.004, 0.3, 1.46);
          }
        } else {
          const k = 0.0036 * (st.look.fov / INTERIOR_FOV);
          st.lookGoal.yaw += dx * k;
          st.lookGoal.pitch = clamp(st.lookGoal.pitch + dy * k, -1.2, 1.2);
        }
      } else if (st.pointers.size === 2) {
        const [a, b] = [...st.pointers.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (st.pinch > 0 && dist > 0) zoom(st.pinch / dist);
        st.pinch = dist;
        if (st.mode === "orbit") pan(dx * 0.5, dy * 0.5);
      }
    };
    const up = (e) => {
      st.pointers.delete(e.pointerId);
      st.pinch = 0;
      if (st.pointers.size === 0) requestAnimationFrame(() => (rt.dragging = false));
    };
    const wheel = (e) => {
      if (!active()) return;
      rt.wake?.();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      const changed = zoom(Math.exp(clamp(dy, -240, 240) * 0.0011));
      // at the far limit let the page scroll on instead of trapping the wheel
      if (changed || dy < 0 || st.mode === "interior") e.preventDefault();
      hero().setTouched();
    };
    const menu = (e) => e.preventDefault();

    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("contextmenu", menu);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("contextmenu", menu);
    };
  }, [gl, camera]);

  /* ------------------------------------------------------------ frame */
  useFrame(({ camera, scene, gl, size }, dtRaw) => {
    const st = ref.current;
    const dt = Math.min(dtRaw, 0.05);
    U.uTime.value += dt;
    U.uPx.value = gl.getPixelRatio();

    const aspect = size.width / Math.max(1, size.height);
    if (Math.abs(aspect - st.aspect) > 0.001) {
      const prev = st.fit.radius;
      st.aspect = aspect;
      st.fit = fit(aspect);
      // keep the same relative zoom when the viewport changes shape
      st.goal.radius = clamp((st.goal.radius / prev) * st.fit.radius, R_MIN, st.fit.radius * R_MAX);
      if (st.mode === "intro") st.cur.radius = st.goal.radius;
    }

    let fov = camera.fov;
    let fogNear = 40;
    let fogFar = 200;
    let moving = 0;

    if (rt.freecam) {
      // dev inspection: pin the camera wherever the console asks
      const f = rt.freecam;
      camera.position.set(...f.pos);
      camera.lookAt(_t.set(...f.look));
      if (f.fov && Math.abs(f.fov - camera.fov) > 0.001) {
        camera.fov = f.fov;
        camera.updateProjectionMatrix();
      }
      U.uRoof.value = f.roof ?? 0;
      return;
    }

    if (st.mode === "intro" || st.mode === "orbit") {
      const g = st.goal;
      const c = st.cur;
      if (st.mode === "intro") {
        g.theta = rt.intro.theta;
        g.phi = rt.intro.phi;
        g.radius = st.fit.radius * rt.intro.zoom;
        Object.assign(c, g);
      } else {
        if (!rt.idle && !useHero.getState().touched) g.theta += dt * 0.022; // idle drift until first touch
        const k = 1 - Math.exp(-dt * 7.5);
        c.theta += (g.theta - c.theta) * k;
        c.phi += (g.phi - c.phi) * k;
        c.radius += (g.radius - c.radius) * k;
        c.tx += (g.tx - c.tx) * k;
        c.ty += (g.ty - c.ty) * k;
        c.tz += (g.tz - c.tz) * k;
        moving = Math.abs(g.theta - c.theta) + Math.abs(g.phi - c.phi) + Math.abs(g.radius - c.radius) * 0.03 + Math.abs(g.tx - c.tx) + Math.abs(g.ty - c.ty) + Math.abs(g.tz - c.tz);
        // never let the lens end up inside the building
        let n = 0;
        while (insideHouse(orbitPosition(c, _v)) && n++ < 60) c.radius += 0.25;
        if (n) g.radius = Math.max(g.radius, c.radius);
      }
      orbitPosition(c, camera.position);
      camera.lookAt(_t.set(c.tx, c.ty, c.tz));
      fov = lerp(camera.fov, st.fit.fov, 1 - Math.exp(-dt * 6));
      fogNear = c.radius + 34;
      fogFar = c.radius + 430;
    } else if (st.mode === "interior") {
      const k = 1 - Math.exp(-dt * 9);
      const l = st.look;
      const g = st.lookGoal;
      l.yaw += (g.yaw - l.yaw) * k;
      l.pitch += (g.pitch - l.pitch) * k;
      l.fov += (g.fov - l.fov) * k;
      moving = Math.abs(g.yaw - l.yaw) + Math.abs(g.pitch - l.pitch) + Math.abs(g.fov - l.fov) * 0.02;
      camera.position.copy(st.spot);
      camera.rotation.set(l.pitch, l.yaw, 0, "YXZ");
      fov = l.fov;
    } else if (st.mode === "flight" && st.flight) {
      const f = st.flight;
      f.curve.getPointAt(clamp(f.u, 0, 1), camera.position);
      const ks = f.keys;
      let i = 0;
      while (i < ks.length - 2 && f.u > ks[i + 1].u) i++;
      const a = ks[i];
      const b = ks[i + 1];
      _t.lerpVectors(a.v, b.v, smooth((f.u - a.u) / Math.max(1e-4, b.u - a.u)));
      camera.lookAt(_t);
      fov = lerp(f.fov0, f.fov1, smooth(f.u));
      st.roofBlend = f.roof(f.u);
    }

    if (Math.abs(fov - camera.fov) > 0.001) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (scene.fog) {
      const k = 1 - Math.exp(-dt * 4);
      moving += Math.abs(fogNear - scene.fog.near) * 0.002;
      scene.fog.near += (fogNear - scene.fog.near) * k;
      scene.fog.far += (fogFar - scene.fog.far) * k;
    }
    // on-demand devices keep drawing only while the view is still easing into place
    if (moving > 0.0004) rt.wake?.(120);

    // roof + ceiling are only ever open while the camera is above ceiling height
    U.uRoof.value = st.roofBlend * THREE.MathUtils.smoothstep(camera.position.y, FLOOR + 2.1, FLOOR + 2.65);
  });

  return null;
}
