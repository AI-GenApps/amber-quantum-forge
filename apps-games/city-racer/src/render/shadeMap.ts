import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture.js";
import "@babylonjs/core/Engines/Extensions/engine.renderTarget.js";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";
import { Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { CM, type MapBuilding } from "@city-racer/core/map";
import { SUN_TRAVEL } from "./palette";

/** The ground the texture covers, and the tallest shade it can hold. Matches the shader. */
export const SHADE_AREA = { width: 1800, depth: 1600, top: 320 } as const;

/** Shadow run along the ground for each metre of height. */
const RUN = [SUN_TRAVEL[0] / -SUN_TRAVEL[1], SUN_TRAVEL[2] / -SUN_TRAVEL[1]] as const;

/**
 * The solid the sun cannot see into: every roof, and under each wall edge a slope down to where its
 * shadow ends on the ground. Seen from above, its height is how high the shade reaches.
 */
export function shadeVolume(buildings: readonly MapBuilding[]): {
  positions: number[];
  indices: number[];
} {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const b of buildings) {
    const h = b.height * CM;
    const rings = [b.ring, ...(b.holes ?? [])];
    const base = positions.length / 3;
    for (const ring of rings)
      for (let i = 0; i < ring.length; i += 2)
        positions.push((ring[i] as number) * CM, h, (ring[i + 1] as number) * CM);
    for (const i of b.roof) indices.push(i + base);
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i += 2) {
        const j = (i + 2) % ring.length;
        const ax = (ring[i] as number) * CM;
        const az = (ring[i + 1] as number) * CM;
        const bx = (ring[j] as number) * CM;
        const bz = (ring[j + 1] as number) * CM;
        const at = positions.length / 3;
        positions.push(ax, h, az, bx, h, bz);
        positions.push(bx + RUN[0] * h, 0, bz + RUN[1] * h, ax + RUN[0] * h, 0, az + RUN[1] * h);
        indices.push(at, at + 1, at + 2, at, at + 2, at + 3);
      }
    }
  }
  return { positions, indices };
}

const VERTEX = `
precision highp float;
attribute vec3 position;
varying float h;
void main() {
  h = position.y / ${SHADE_AREA.top}.0;
  gl_Position = vec4(position.x / ${SHADE_AREA.width / 2}.0, position.z / ${SHADE_AREA.depth / 2}.0, 1.0 - 2.0 * min(1.0, position.y / 600.0), 1.0);
}
`;

const FRAGMENT = `
precision highp float;
varying float h;
void main() {
  gl_FragColor = vec4(min(h, 1.0), 0.0, 0.0, 1.0);
}
`;

export interface ShadeMap {
  texture: RenderTargetTexture;
  /** Enable the volume so the next render draws it. */
  redraw(): void;
  dispose(): void;
}

/** The texture is drawn once, by the first render after `redraw`. */
export function shadeMap(scene: Scene, buildings: readonly MapBuilding[], size: number): ShadeMap {
  const volume = new Mesh("shade-volume", scene);
  const data = new VertexData();
  Object.assign(data, shadeVolume(buildings));
  data.applyToMesh(volume);
  const material = new ShaderMaterial(
    "shade-volume",
    scene,
    { vertexSource: VERTEX, fragmentSource: FRAGMENT },
    { attributes: ["position"], uniforms: [] },
  );
  material.backFaceCulling = false;
  volume.material = material;
  volume.isPickable = false;
  // Only its own camera sees it, never the main view.
  volume.layerMask = 0x10000000;
  const camera = new FreeCamera("shade-camera", new Vector3(0, 900, 0), scene, false);
  camera.layerMask = 0x10000000;

  const texture = new RenderTargetTexture("shade", size, scene, {
    generateMipMaps: false,
    type: Constants.TEXTURETYPE_UNSIGNED_BYTE,
    format: Constants.TEXTUREFORMAT_R,
  });
  texture.wrapU = texture.wrapV = Constants.TEXTURE_CLAMP_ADDRESSMODE;
  texture.renderList = [volume];
  texture.activeCamera = camera;
  texture.clearColor = new Color4(0, 0, 0, 1);
  texture.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  texture.onAfterUnbindObservable.add(() => volume.setEnabled(false));

  return {
    texture,
    redraw() {
      volume.setEnabled(true);
      texture.resetRefreshCounter();
    },
    dispose() {
      texture.dispose();
      volume.dispose(false, true);
      camera.dispose();
    },
  };
}
