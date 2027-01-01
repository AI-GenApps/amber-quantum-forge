import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import type { Scene } from "@babylonjs/core/scene.js";

/** Vertex colours exactly as given: lamps, signs and far silhouettes. */
export function unlit(scene: Scene, name: string): StandardMaterial {
  const material = new StandardMaterial(name, scene);
  material.specularColor = Color3.Black();
  material.disableLighting = true;
  material.diffuseColor = Color3.Black();
  material.emissiveColor = Color3.White();
  return material;
}

/** Added on top of the picture, by the vertex's alpha: glows and light pools. */
export function glow(scene: Scene, name: string): StandardMaterial {
  const material = unlit(scene, name);
  material.alphaMode = 1;
  material.disableDepthWrite = true;
  material.backFaceCulling = false;
  material.zOffset = -6;
  return material;
}
