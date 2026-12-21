import * as THREE from "three";
import { U, SUN_DIR } from "./runtime";
import { patchLife } from "./materials";

/**
 * Someone walking their dog round the garden.
 *
 * Each figure is ONE skinned mesh (one draw call): simple capsules bound rigidly to a
 * small procedural skeleton, posed every frame by a few sines. No model files, no
 * animation clips. They receive the baked sun shadows of the trees they pass under and
 * drop a soft stretched blob of their own, so they never force the shadow map to redraw.
 */

const SPEED = 1.12; // m/s, an unhurried stroll
const LEAD = 1.5; // the dog trots this far ahead
const LOOP = [
  [-12.5, 13.0], [-6.5, 15.6], [0.5, 17.4], [7.0, 15.8], [9.4, 12.6], [6.5, 10.3], [0.4, 11.4], [-6.0, 10.5], [-10.8, 9.7],
];

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

/** translate / scale / rotate helper for placing a primitive in the bind pose */
function at(x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  _q.setFromEuler(_e.set(rx, ry, rz));
  return _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz)).clone();
}
const capsule = (r, len, seg = 8) => new THREE.CapsuleGeometry(r, len, 3, seg);
const ball = (r, seg = 9) => new THREE.SphereGeometry(r, seg, Math.max(5, seg - 3));

/**
 * @param defs  [name, parent | null, [x, y, z]]  joints, in absolute bind-pose coordinates
 * @param parts [bone, geometry, colour, matrix]  primitives, each glued to one joint
 */
function figure(defs, parts, material) {
  const bones = {};
  const abs = {};
  const list = [];
  for (const [name, parent, pos] of defs) {
    const bone = new THREE.Bone();
    bone.name = name;
    const pp = parent ? abs[parent] : [0, 0, 0];
    bone.position.set(pos[0] - pp[0], pos[1] - pp[1], pos[2] - pp[2]);
    if (parent) bones[parent].add(bone);
    bones[name] = bone;
    abs[name] = pos;
    list.push(bone);
  }

  const P = [], N = [], C = [], SI = [], SW = [];
  const col = new THREE.Color();
  for (const [boneName, geo, color, matrix] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (matrix) g.applyMatrix4(matrix);
    col.set(color);
    const idx = list.indexOf(bones[boneName]);
    const p = g.attributes.position;
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      P.push(p.getX(i), p.getY(i), p.getZ(i));
      N.push(n.getX(i), n.getY(i), n.getZ(i));
      C.push(col.r, col.g, col.b);
      SI.push(idx, 0, 0, 0);
      SW.push(1, 0, 0, 0);
    }
    g.dispose();
    geo.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(SI, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(SW, 4));

  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.add(list[0]);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(list));
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return { mesh, bones, rest: Object.fromEntries(list.map((b) => [b.name, b.position.clone()])) };
}

function makePerson(material) {
  const TOP = "#d9d0c1"; // oatmeal jumper
  const LEGS = "#2b3340"; // navy trousers
  const SKIN = "#c6987a";
  const HAIR = "#35271e";
  const SHOE = "#ebe7df";
  const defs = [
    ["hips", null, [0, 0.93, 0]],
    ["spine", "hips", [0, 1.06, 0]],
    ["head", "spine", [0, 1.5, 0]],
    ["armL", "spine", [0.2, 1.42, 0]],
    ["foreL", "armL", [0.215, 1.15, 0]],
    ["armR", "spine", [-0.2, 1.42, 0]],
    ["foreR", "armR", [-0.215, 1.15, 0]],
    ["thighL", "hips", [0.09, 0.9, 0]],
    ["shinL", "thighL", [0.09, 0.5, 0]],
    ["thighR", "hips", [-0.09, 0.9, 0]],
    ["shinR", "thighR", [-0.09, 0.5, 0]],
  ];
  const parts = [
    ["hips", capsule(0.118, 0.07, 10), LEGS, at(0, 0.95, 0, 1.18, 1, 0.86)],
    ["spine", capsule(0.132, 0.27, 10), TOP, at(0, 1.25, 0, 1.2, 1, 0.8)],
    ["spine", new THREE.CylinderGeometry(0.043, 0.05, 0.09, 8), SKIN, at(0, 1.49, 0)],
    ["head", ball(0.104, 12), SKIN, at(0, 1.61, 0.005, 0.9, 1.08, 0.98)],
    ["head", ball(0.11, 12), HAIR, at(0, 1.638, -0.022, 0.95, 0.98, 0.98)],
  ];
  for (const [s, arm, fore, thigh, shin] of [
    [1, "armL", "foreL", "thighL", "shinL"],
    [-1, "armR", "foreR", "thighR", "shinR"],
  ]) {
    parts.push([arm, capsule(0.044, 0.19), TOP, at(s * 0.206, 1.29, 0)]);
    parts.push([fore, capsule(0.037, 0.19), TOP, at(s * 0.215, 1.03, 0)]);
    parts.push([fore, ball(0.04), SKIN, at(s * 0.215, 0.875, 0.005, 0.85, 1.1, 1)]);
    parts.push([thigh, capsule(0.072, 0.27), LEGS, at(s * 0.09, 0.71, 0)]);
    parts.push([shin, capsule(0.053, 0.3), LEGS, at(s * 0.09, 0.3, 0)]);
    parts.push([shin, capsule(0.045, 0.13), SHOE, at(s * 0.09, 0.045, 0.045, 1, 1, 0.85, Math.PI / 2)]);
  }
  return figure(defs, parts, material);
}

function makeDog(material) {
  const COAT = "#c79b63"; // golden retriever
  const DARK = "#a97f4c";
  const defs = [
    ["body", null, [0, 0.46, 0]],
    ["neck", "body", [0, 0.53, 0.25]],
    ["head", "neck", [0, 0.66, 0.37]],
    ["tail", "body", [0, 0.54, -0.31]],
    ["fl", "body", [0.085, 0.42, 0.2]],
    ["fl2", "fl", [0.085, 0.22, 0.2]],
    ["fr", "body", [-0.085, 0.42, 0.2]],
    ["fr2", "fr", [-0.085, 0.22, 0.2]],
    ["hl", "body", [0.09, 0.42, -0.24]],
    ["hl2", "hl", [0.09, 0.22, -0.26]],
    ["hr", "body", [-0.09, 0.42, -0.24]],
    ["hr2", "hr", [-0.09, 0.22, -0.26]],
  ];
  const parts = [
    ["body", capsule(0.125, 0.4, 10), COAT, at(0, 0.47, -0.02, 1, 1, 1.04, Math.PI / 2)],
    ["body", ball(0.14, 10), COAT, at(0, 0.465, 0.19, 0.95, 1.02, 1)],
    ["neck", capsule(0.078, 0.1), COAT, at(0, 0.6, 0.31, 1, 1, 1, 0.75)],
    ["neck", new THREE.CylinderGeometry(0.086, 0.09, 0.03, 10), "#a8402f", at(0, 0.595, 0.305, 1, 1, 1, 0.75)],
    ["head", ball(0.088, 10), COAT, at(0, 0.69, 0.41, 1, 0.94, 1.08)],
    ["head", capsule(0.043, 0.07), COAT, at(0, 0.662, 0.51, 1, 0.9, 1, Math.PI / 2)],
    ["head", ball(0.021, 6), "#1c1917", at(0, 0.668, 0.575)],
    ["tail", capsule(0.026, 0.25), COAT, at(0, 0.6, -0.42, 1, 1, 1, -1.05)],
  ];
  for (const s of [1, -1]) parts.push(["head", ball(0.052, 8), DARK, at(s * 0.08, 0.675, 0.385, 0.34, 1.15, 0.72, 0, 0, s * -0.25)]);
  for (const [up, lo, x, z, z2] of [
    ["fl", "fl2", 0.085, 0.2, 0.2],
    ["fr", "fr2", -0.085, 0.2, 0.2],
    ["hl", "hl2", 0.09, -0.24, -0.26],
    ["hr", "hr2", -0.09, -0.24, -0.26],
  ]) {
    parts.push([up, capsule(0.042, 0.13), COAT, at(x, 0.33, (z + z2) / 2)]);
    parts.push([lo, capsule(0.03, 0.15), COAT, at(x, 0.12, z2)]);
    parts.push([lo, ball(0.036, 7), COAT, at(x, 0.03, z2 + 0.018, 1, 0.8, 1.25)]);
  }
  return figure(defs, parts, material);
}

/** leg flexes while it swings forward, stays straight while it carries weight */
const flex = (p) => Math.pow(Math.max(0, Math.cos(p + 0.35)), 1.5);

function posePerson({ bones: b, rest }, p) {
  const s = Math.sin(p);
  b.hips.position.y = rest.hips.y + Math.cos(2 * p) * 0.017;
  b.hips.rotation.set(0, s * 0.07, Math.cos(p) * 0.02);
  b.spine.rotation.set(0.05, -s * 0.14, 0);
  b.head.rotation.set(0.03, s * 0.06 - 0.12, 0);
  b.thighL.rotation.x = -s * 0.5;
  b.shinL.rotation.x = flex(p) * 0.95 + 0.04;
  b.thighR.rotation.x = s * 0.5;
  b.shinR.rotation.x = flex(p + Math.PI) * 0.95 + 0.04;
  // the free arm swings against its leg; the other holds the lead, bent at the elbow
  b.armL.rotation.set(s * 0.42, 0, 0.04);
  b.foreL.rotation.x = -0.22 - Math.max(0, -s) * 0.3;
  b.armR.rotation.set(-0.3 - s * 0.07, 0, -0.05);
  b.foreR.rotation.x = -0.82 + Math.sin(2 * p) * 0.04;
}

function poseDog({ bones: b, rest }, q, time) {
  const a = Math.sin(q);
  b.body.position.y = rest.body.y + Math.sin(2 * q) * 0.011;
  b.body.rotation.set(Math.sin(2 * q + 0.5) * 0.02, 0, a * 0.02);
  // trot: diagonal pairs move together
  b.fl.rotation.x = -a * 0.56;
  b.fl2.rotation.x = flex(q) * 0.85;
  b.hr.rotation.x = -a * 0.5;
  b.hr2.rotation.x = flex(q) * 0.8;
  b.fr.rotation.x = a * 0.56;
  b.fr2.rotation.x = flex(q + Math.PI) * 0.85;
  b.hl.rotation.x = a * 0.5;
  b.hl2.rotation.x = flex(q + Math.PI) * 0.8;
  b.tail.rotation.set(Math.sin(2 * q) * 0.08, Math.sin(time * 7.5) * 0.5, 0);
  b.neck.rotation.x = Math.sin(2 * q + 1.0) * 0.04;
  b.head.rotation.set(0.08 + Math.sin(time * 0.9) * 0.06, Math.sin(time * 0.6) * 0.3, 0);
}

export function createWalkers(tier, decalMap) {
  const material = patchLife(
    tier.lite
      ? new THREE.MeshLambertMaterial({ vertexColors: true })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0, envMapIntensity: 0.6 }),
  );
  const person = makePerson(material);
  const dog = makeDog(material);

  // soft stretched shadows that point away from the sun
  const away = new THREE.Vector2(-SUN_DIR.x, -SUN_DIR.z).normalize();
  const reach = Math.hypot(SUN_DIR.x, SUN_DIR.z) / SUN_DIR.y; // shadow length per metre of height
  const blobGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const blobMat = new THREE.MeshBasicMaterial({ map: decalMap, color: 0x000000, transparent: true, opacity: 0, depthWrite: false });
  const blob = (w, len) => {
    const mesh = new THREE.Mesh(blobGeo, blobMat);
    mesh.scale.set(w, 1, len);
    mesh.rotation.y = Math.atan2(away.x, away.y);
    mesh.renderOrder = 1;
    return mesh;
  };
  const personBlob = blob(0.62, 1.7 * reach + 0.5);
  const dogBlob = blob(0.62, 0.55 * reach + 0.75);

  // the lead
  const leadGeo = new THREE.BufferGeometry();
  const leadPos = new Float32Array(8 * 3);
  leadGeo.setAttribute("position", new THREE.BufferAttribute(leadPos, 3));
  const leadMat = new THREE.LineBasicMaterial({ color: 0x15171a });
  const lead = new THREE.Line(leadGeo, leadMat);
  lead.frustumCulled = false;

  const root = new THREE.Group();
  root.add(person.mesh, dog.mesh, personBlob, dogBlob, lead);
  root.visible = false;

  const curve = new THREE.CatmullRomCurve3(
    LOOP.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    true,
    "catmullrom",
    0.5,
  );
  const length = curve.getLength();
  const P = new THREE.Vector3();
  const T = new THREE.Vector3();
  const hand = new THREE.Vector3();
  const collar = new THREE.Vector3();
  let dist = length * 0.08;
  let time = 0;

  const place = (fig, shadow, u, side, shadowLen) => {
    curve.getPointAt(u, P);
    curve.getTangentAt(u, T);
    const x = P.x - T.z * side;
    const z = P.z + T.x * side;
    fig.mesh.position.set(x, 0, z);
    fig.mesh.rotation.y = Math.atan2(T.x, T.z);
    shadow.position.set(x + away.x * shadowLen * 0.42, 0.035, z + away.y * shadowLen * 0.42);
  };

  return {
    root,
    /** @param {boolean} moving  false = keep the pose, just follow the fade */
    update(dt, moving) {
      const life = U.uLife.value;
      root.visible = life > 0.001;
      if (!root.visible) return;
      blobMat.opacity = 0.3 * life;
      lead.visible = life > 0.6;
      if (moving) {
        dist += dt * SPEED;
        time += dt;
      }
      const u = (dist / length) % 1;
      place(person, personBlob, u, 0, personBlob.scale.z);
      place(dog, dogBlob, (u + LEAD / length) % 1, 0.4, dogBlob.scale.z);
      posePerson(person, (dist / 1.46) * Math.PI * 2);
      poseDog(dog, (dist / 0.78) * Math.PI * 2, time);

      person.mesh.updateMatrixWorld(true);
      dog.mesh.updateMatrixWorld(true);
      person.bones.foreR.localToWorld(hand.set(0, -0.28, 0.01));
      dog.bones.neck.localToWorld(collar.set(0, 0.11, 0.04));
      for (let i = 0; i < 8; i++) {
        const k = i / 7;
        leadPos[i * 3] = hand.x + (collar.x - hand.x) * k;
        leadPos[i * 3 + 1] = hand.y + (collar.y - hand.y) * k - Math.sin(k * Math.PI) * 0.11;
        leadPos[i * 3 + 2] = hand.z + (collar.z - hand.z) * k;
      }
      leadGeo.attributes.position.needsUpdate = true;
    },
    dispose() {
      person.mesh.geometry.dispose();
      dog.mesh.geometry.dispose();
      person.mesh.skeleton.dispose();
      dog.mesh.skeleton.dispose();
      material.dispose();
      blobGeo.dispose();
      blobMat.dispose();
      leadGeo.dispose();
      leadMat.dispose();
    },
  };
}
