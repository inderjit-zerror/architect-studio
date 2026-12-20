import { Builder } from "./builder";
import { createTextures, disposeTextures } from "./textures";
import { createMaterials, createEnvironment } from "./materials";
import { buildShell } from "./shell";
import { buildInteriors } from "./interiors";
import { buildSite, buildTrees, buildBlades, buildGround } from "./site";

const tick = () => new Promise((r) => setTimeout(r, 0));

/**
 * Builds everything the scene needs, yielding to the browser between stages so
 * the page stays responsive while the model is generated.
 */
export async function createFarmhouse(tier, renderer, alive = () => true) {
  const textures = await createTextures(tier, alive);
  if (!alive()) {
    disposeTextures(textures);
    return null;
  }
  const materials = createMaterials(tier, textures);
  const env = tier.lite ? null : createEnvironment(renderer);
  await tick();

  const b = new Builder(11);
  buildShell(b);
  await tick();
  buildInteriors(b);
  await tick();
  buildSite(b);
  const trees = buildTrees(tier);
  b.lines.push(trees.lines);
  const { parts, lines } = b.build();
  await tick();

  const blades = buildBlades(tier);
  const ground = buildGround();

  const meshes = parts.map((p) => ({
    key: p.key,
    group: p.group,
    mat: p.mat,
    geometry: p.geometry,
    material: materials.get(p.group, p.mat),
    cast: !["glass", "glow", "decal"].includes(p.mat),
    receive: !["glow", "decal"].includes(p.mat),
    transparent: p.mat === "glass" || p.mat === "decal",
  }));

  const tris = parts.reduce((a, p) => a + p.tris, 0);

  return {
    tier,
    meshes,
    lines,
    trees,
    blades,
    ground,
    materials,
    env,
    stats: { tris, draws: meshes.length },
    dispose() {
      parts.forEach((p) => p.geometry.dispose());
      lines.dispose();
      trees.leaves.dispose();
      trees.bark.dispose();
      blades?.dispose();
      ground.dispose();
      materials.dispose();
      disposeTextures(textures);
      env?.dispose();
    },
  };
}
