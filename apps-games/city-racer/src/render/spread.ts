import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import "@babylonjs/core/Meshes/thinInstanceMesh.js";

export interface Place {
  x: number;
  z: number;
  y?: number;
  size?: number;
  turn?: number;
  /** Extra values for the instance attribute, when the spread has one. */
  data?: readonly number[];
}

function matrixAt(
  out: Float32Array,
  index: number,
  x: number,
  y: number,
  z: number,
  turn = 0,
  size = 1,
): void {
  Matrix.Compose(
    new Vector3(size, size, size),
    Quaternion.RotationAxis(Vector3.UpReadOnly, turn),
    new Vector3(x, y, z),
  ).copyToArray(out, index * 16);
}

export interface Spread {
  /** Draw those within range of the eye, `share` of them, out to `view` metres. */
  refresh(x: number, z: number, share: number, view: number): void;
}

/**
 * One mesh per distance band, each filled with the places at that distance from the eye. Refreshed
 * only when the eye has moved, so most frames cost nothing.
 */
export function spread(
  layers: readonly { mesh: Mesh; from: number; to: number }[],
  places: readonly Place[],
  attribute?: string,
): Spread {
  const filled = layers.map((layer) => {
    const matrices = new Float32Array(Math.max(1, places.length) * 16);
    const extra = new Float32Array(Math.max(1, places.length) * 4);
    layer.mesh.thinInstanceSetBuffer("matrix", matrices, 16, false);
    if (attribute) layer.mesh.thinInstanceSetBuffer(attribute, extra, 4, false);
    layer.mesh.alwaysSelectAsActiveMesh = true;
    layer.mesh.thinInstanceCount = 0;
    layer.mesh.setEnabled(false);
    return { ...layer, matrices, extra };
  });
  let at: { x: number; z: number; share: number; view: number } | undefined;

  return {
    refresh(x, z, share, view) {
      if (at && at.share === share && at.view === view && Math.hypot(x - at.x, z - at.z) < 12)
        return;
      at = { x, z, share, view };
      for (const layer of filled) {
        let n = 0;
        places.forEach((p, i) => {
          // An even pick of the places, the same at every distance.
          if ((i * 0.6180339) % 1 >= share) return;
          const d = Math.hypot(p.x - x, p.z - z);
          if (d < layer.from || d >= Math.min(layer.to, view)) return;
          matrixAt(layer.matrices, n, p.x, p.y ?? 0, p.z, p.turn, p.size);
          if (p.data) layer.extra.set(p.data, n * 4);
          n++;
        });
        layer.mesh.thinInstanceBufferUpdated("matrix");
        if (attribute) layer.mesh.thinInstanceBufferUpdated(attribute);
        layer.mesh.thinInstanceCount = n;
        layer.mesh.setEnabled(n > 0);
      }
    },
  };
}
