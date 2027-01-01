import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";

export interface FrameStats {
  drawCalls: number;
  triangles: number;
}

/**
 * What the last `scene.render()` selected: one draw call per active mesh (every mesh here has one
 * material), and its triangles times its thin instances. NullEngine has no real GPU counters.
 */
export function frameStats(scene: Scene): FrameStats {
  const active = scene.getActiveMeshes();
  let drawCalls = 0;
  let triangles = 0;
  for (let i = 0; i < active.length; i++) {
    const mesh = active.data[i] as Mesh | undefined;
    if (!mesh) continue;
    drawCalls++;
    triangles += (mesh.getTotalIndices() / 3) * Math.max(1, mesh.thinInstanceCount);
  }
  return { drawCalls, triangles };
}
