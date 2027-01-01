import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Level } from "./cityPlugin";

/** Metres across the square the moving shadows cover, and how far ahead of the eye its centre is. */
const SPAN = 60;
const AHEAD = 15;
const BACK = 90;

/** Who casts: the racers on Medium, and near traffic too on High. */
const RACERS = /^(car-body|car-wheels|car-blur|rival-)/;
const ALL = /^(car-body|car-wheels|car-blur|rival-|traffic-\w+-near)/;

export interface Shadows {
  setLevel(level: Level): void;
  follow(eye: Vector3, forward: Vector3): void;
}

export function createShadows(scene: Scene, sun: DirectionalLight): Shadows {
  let generator: ShadowGenerator | undefined;
  let made: Level = 0;
  const dir = sun.direction.normalizeToNew();
  const right = Vector3.Cross(dir, Vector3.Up()).normalize();
  const up = Vector3.Cross(right, dir);
  sun.autoUpdateExtends = false;
  sun.autoCalcShadowZBounds = false;
  sun.shadowMinZ = 1;
  sun.shadowMaxZ = 200;
  sun.shadowFrustumSize = SPAN;

  return {
    setLevel(level) {
      if (level === made) return;
      made = level;
      generator?.dispose();
      generator = undefined;
      if (level === 0) return;
      const size = level === 2 ? 1024 : 512;
      generator = new ShadowGenerator(size, sun);
      generator.usePercentageCloserFiltering = true;
      generator.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
      generator.bias = 0.004;
      generator.frustumEdgeFalloff = 0.15;
      const casters = level === 2 ? ALL : RACERS;
      for (const mesh of scene.meshes)
        if (casters.test(mesh.name)) generator.addShadowCaster(mesh, false);
    },
    follow(eye, forward) {
      if (made === 0) return;
      // Snapped to whole texels, so the edges do not crawl as the car moves.
      const texel = SPAN / (made === 2 ? 1024 : 512);
      const at = new Vector3(eye.x + forward.x * AHEAD, 0, eye.z + forward.z * AHEAD);
      const snap = (v: number) => Math.round(v / texel) * texel;
      const u = snap(Vector3.Dot(at, right));
      const v = snap(Vector3.Dot(at, up));
      const w = Vector3.Dot(at, dir) - BACK;
      sun.position.copyFrom(right.scale(u)).addInPlace(up.scale(v)).addInPlace(dir.scale(w));
    },
  };
}
