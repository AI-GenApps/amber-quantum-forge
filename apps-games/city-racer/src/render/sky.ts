import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { cityMaterial } from "./cityPlugin";

export function buildSky(scene: Scene): Mesh {
  const material = cityMaterial(scene, "sky", "sky");
  material.disableLighting = true;
  material.backFaceCulling = false;
  material.fogEnabled = false;
  const sky = CreateSphere("sky", { diameter: 4800, segments: 16 }, scene);
  sky.material = material;
  sky.infiniteDistance = true;
  sky.isPickable = false;
  sky.alwaysSelectAsActiveMesh = true;
  return sky;
}
