import "@babylonjs/core/Engines/Extensions/engine.renderTargetCube.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import { ReflectionProbe } from "@babylonjs/core/Probes/reflectionProbe.js";
import type { Scene } from "@babylonjs/core/scene.js";

/** One by the water and one in the canyon of Maiden Lane. */
const PLACES = [
  ["cube-sun", -69, 6, 553],
  ["cube-shade", 321, 6, 40],
] as const;

/**
 * One of the two reflection cubes. Nothing else asks for them, so they are drawn only when pushed
 * into the scene's targets.
 */
export function cubeProbe(
  scene: Scene,
  place: number,
  meshes: readonly AbstractMesh[],
): ReflectionProbe {
  const [name, x, y, z] = PLACES[place as 0 | 1];
  const probe = new ReflectionProbe(name, 128, scene, true, false);
  probe.position.set(x, y, z);
  probe.renderList?.push(...meshes);
  probe.cubeTexture.name = name;
  return probe;
}
