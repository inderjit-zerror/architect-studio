import * as THREE from "three";
import { createTextures, disposeTextures } from "@/lib/farmhouse/textures";
import { createMaterials, createEnvironment } from "@/lib/farmhouse/materials";
import { buildTrees } from "@/lib/farmhouse/site";
import { buildTower, buildSite, buildFlat, treeLists, streetTexture, facadeTexture } from "./build";
import { GRID, ROAD, RIVER, cityLots } from "./plan";

const tick = () => new Promise((r) => setTimeout(r, 0));

/** the skyline: every building is one instance of a unit box, textured in world metres */
function createCity(tier, map) {
  const lots = cityLots(tier.lite ? 5 : 7);
  const geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const material = tier.lite
    ? new THREE.MeshLambertMaterial({ map })
    : new THREE.MeshStandardMaterial({ map, roughness: 0.62, metalness: 0.08, envMapIntensity: 0.7 });
  material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      "#include <uv_vertex>",
      /* glsl */ `#include <uv_vertex>
      #if defined( USE_MAP ) && defined( USE_INSTANCING )
        vec3 twS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec3 twP = position * twS;
        vMapUv = abs(normal.y) > 0.5 ? vec2(0.004) : (abs(normal.x) > 0.5 ? twP.zy : twP.xy) / vec2(27.2, 25.6) + vec2(twS.x * 0.37, 0.0);
      #endif`,
    );
  };
  material.customProgramCacheKey = () => "tw-city";
  const mesh = new THREE.InstancedMesh(geometry, material, lots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  lots.forEach((l, i) => {
    mesh.setMatrixAt(i, m.compose(p.set(l.x, 0, l.z), q, s.set(l.w, l.h, l.d)));
    mesh.setColorAt(i, c.set(l.tint).multiplyScalar(0.82 + l.seed * 0.3));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return { mesh, geometry, material };
}

/**
 * Builds everything for the tower scene, yielding between stages so the page stays
 * responsive. Reuses the farmhouse's procedural textures, PBR materials and sky.
 */
export async function createTower(tier, renderer, alive = () => true) {
  const textures = await createTextures(tier, alive);
  if (!alive()) {
    disposeTextures(textures);
    return null;
  }
  const materials = createMaterials(tier, textures);
  // reflections pick up water and paving from below, not the farmhouse lawn
  const env = tier.lite ? null : createEnvironment(renderer, [0.15, 0.19, 0.22]);
  const lite = tier.lite;

  // exterior glazing mirrors the sky; the residence's own glass stays clear so the view reads from inside
  const towerGlass = lite
    ? new THREE.MeshLambertMaterial({ color: "#8fb0c4", transparent: true, opacity: 0.9 })
    : new THREE.MeshStandardMaterial({ color: "#a9c0cc", metalness: 0.9, roughness: 0.06, envMapIntensity: 1.7, transparent: true, opacity: 0.86 });
  const flatGlass = lite
    ? new THREE.MeshBasicMaterial({ color: "#d5e6ee", transparent: true, opacity: 0.12, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color: "#cfe0e8", metalness: 0.35, roughness: 0.05, envMapIntensity: 1.5, transparent: true, opacity: 0.14, depthWrite: false });
  const lawn = lite
    ? new THREE.MeshLambertMaterial({ map: textures.grass.map })
    : new THREE.MeshStandardMaterial({ map: textures.grass.map, normalMap: textures.grass.normalMap, roughness: 1, metalness: 0, envMapIntensity: 0.35 });
  const water = lite
    ? new THREE.MeshLambertMaterial({ color: "#58788c" })
    : new THREE.MeshStandardMaterial({ color: "#2d4656", metalness: 0.6, roughness: 0.1, envMapIntensity: 2.1 });
  const street = streetTexture(tier.tex * 2, tier.aniso * 2, GRID, ROAD);
  const ground = lite ? new THREE.MeshLambertMaterial({ map: street }) : new THREE.MeshStandardMaterial({ map: street, roughness: 0.94, metalness: 0, envMapIntensity: 0.4 });
  const facade = facadeTexture(tier.aniso);
  await tick();

  const pick = (p, glass) => (p.mat === "glass" ? glass : materials.get(p.group === "roof" ? "roof" : "shell", p.mat));
  const wrap = (p, glass) => ({
    ...p,
    material: pick(p, glass),
    cast: !["glass", "glow", "decal"].includes(p.mat),
    receive: !["glow", "decal"].includes(p.mat),
    order: p.mat === "glass" ? 3 : p.mat === "decal" ? 1 : 0,
  });

  const tower = buildTower().map((p) => wrap(p, towerGlass));
  await tick();
  const site = buildSite().map((p) => wrap(p, towerGlass));
  await tick();
  const flat = buildFlat().map((p) => wrap(p, flatGlass));
  await tick();
  const trees = buildTrees(tier, treeLists());
  const city = createCity(tier, facade);

  // flat ground out to the haze, the river, and the park along its near bank
  const groundGeo = new THREE.CircleGeometry(1800, 48).rotateX(-Math.PI / 2);
  {
    const p = groundGeo.attributes.position;
    const uv = groundGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / GRID + 0.5, p.getZ(i) / GRID + 0.5);
  }
  const plane = (w, d, x, y, z, tile) => {
    const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z);
    const p = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / tile, p.getZ(i) / tile);
    return g;
  };
  const riverGeo = plane(3000, RIVER.z1 - RIVER.z0, 0, 0.12, (RIVER.z0 + RIVER.z1) / 2, 1);
  const parkGeo = plane(640, RIVER.z0 - 39.5, 0, 0.1, (RIVER.z0 + 37.5) / 2 - 0.3, 4);

  const all = [...tower, ...site, ...flat];
  const own = [towerGlass, flatGlass, lawn, water, ground, city.material];
  return {
    tier,
    env,
    materials,
    tower,
    site,
    flat,
    trees,
    city,
    ground: { geometry: groundGeo, material: ground },
    river: { geometry: riverGeo, material: water },
    park: { geometry: parkGeo, material: lawn },
    decal: textures.decal.map,
    stats: { tris: all.reduce((a, p) => a + p.tris, 0) },
    dispose() {
      all.forEach((p) => p.geometry.dispose());
      [groundGeo, riverGeo, parkGeo, city.geometry, trees.leaves, trees.bark].forEach((g) => g.dispose());
      city.mesh.dispose();
      own.forEach((m) => m.dispose());
      street.dispose();
      facade.dispose();
      materials.dispose();
      disposeTextures(textures);
      env?.dispose();
    },
  };
}
