import type { Material } from "@babylonjs/core/Materials/material.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Rgb } from "./palette";

export type P3 = readonly [number, number, number];

/** What the facade shader needs on a wall: metres along and up, the style and the roof height. */
export interface Facade {
  style: number;
  top: number;
  seed: number;
}

/** A pile of flat-shaded triangles that becomes one mesh. Faces are given anticlockwise. */
export class Builder {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly colors: number[] = [];
  readonly facadeUv: number[] = [];
  readonly facadeInfo: number[] = [];
  readonly indices: number[] = [];
  private facade = false;

  get triangles(): number {
    return this.indices.length / 3;
  }

  private vertex(p: P3, n: P3, c: Rgb, alpha: number, u: number, v: number, f?: Facade): number {
    this.positions.push(p[0], p[1], p[2]);
    this.normals.push(n[0], n[1], n[2]);
    this.colors.push(c[0], c[1], c[2], alpha);
    this.facadeUv.push(u, v);
    this.facadeInfo.push(f?.style ?? -1, f?.top ?? 0, f?.seed ?? 0);
    return this.positions.length / 3 - 1;
  }

  /**
   * One triangle. `uv` gives each corner's metres along and up a facade. Babylon's front face in a
   * right-handed scene is the reverse of the anticlockwise order taken here.
   */
  tri(
    a: P3,
    b: P3,
    c: P3,
    color: Rgb,
    facade?: Facade,
    uv: readonly number[] = [0, 0, 0, 0, 0, 0],
    alpha = 1,
  ): void {
    const n = normal(a, b, c);
    if (facade) this.facade = true;
    const i = this.vertex(a, n, color, alpha, uv[0] ?? 0, uv[1] ?? 0, facade);
    const j = this.vertex(b, n, color, alpha, uv[2] ?? 0, uv[3] ?? 0, facade);
    const k = this.vertex(c, n, color, alpha, uv[4] ?? 0, uv[5] ?? 0, facade);
    this.indices.push(i, k, j);
  }

  quad(a: P3, b: P3, c: P3, d: P3, color: Rgb, alpha = 1): void {
    this.tri(a, b, c, color, undefined, undefined, alpha);
    this.tri(a, c, d, color, undefined, undefined, alpha);
  }

  /** An upright wall from (ax, az) to (bx, bz), facing the right of that direction. */
  wall(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    y0: number,
    y1: number,
    color: Rgb,
    facade?: Facade,
  ): void {
    const length = Math.hypot(bx - ax, bz - az);
    const a: P3 = [ax, y0, az];
    const b: P3 = [bx, y0, bz];
    const c: P3 = [bx, y1, bz];
    const d: P3 = [ax, y1, az];
    this.tri(a, b, c, color, facade, [0, y0, length, y0, length, y1]);
    this.tri(a, c, d, color, facade, [0, y0, length, y1, 0, y1]);
  }

  /** A box turned so that its length (`hz`) runs along the unit direction (dx, dz). */
  box(
    x: number,
    y: number,
    z: number,
    hx: number,
    hy: number,
    hz: number,
    color: Rgb,
    dx = 0,
    dz = 1,
  ): void {
    const at = (sx: number, sz: number): [number, number] => [
      x + dz * sx * hx + dx * sz * hz,
      z - dx * sx * hx + dz * sz * hz,
    ];
    const ring = [at(-1, -1), at(-1, 1), at(1, 1), at(1, -1)];
    for (let i = 0; i < 4; i++) {
      const [ax, az] = ring[i] as [number, number];
      const [bx, bz] = ring[(i + 1) % 4] as [number, number];
      this.wall(ax, az, bx, bz, y - hy, y + hy, color);
    }
    const [a, b, c, d] = ring as [
      [number, number],
      [number, number],
      [number, number],
      [number, number],
    ];
    this.quad(
      [a[0], y + hy, a[1]],
      [b[0], y + hy, b[1]],
      [c[0], y + hy, c[1]],
      [d[0], y + hy, d[1]],
      color,
    );
    this.quad(
      [d[0], y - hy, d[1]],
      [c[0], y - hy, c[1]],
      [b[0], y - hy, b[1]],
      [a[0], y - hy, a[1]],
      color,
    );
  }

  mesh(name: string, scene: Scene, material: Material, updatable = false): Mesh {
    const mesh = new Mesh(name, scene);
    const data = new VertexData();
    data.positions = this.positions;
    data.normals = this.normals;
    data.colors = this.colors;
    data.indices = this.indices;
    data.applyToMesh(mesh, updatable);
    if (this.facade) {
      mesh.setVerticesData("facadeUv", this.facadeUv, false, 2);
      mesh.setVerticesData("facadeInfo", this.facadeInfo, false, 3);
    }
    mesh.material = material;
    mesh.isPickable = false;
    return mesh;
  }
}

function normal(a: P3, b: P3, c: P3): P3 {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  const x = uy * vz - uz * vy;
  const y = uz * vx - ux * vz;
  const z = ux * vy - uy * vx;
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}
