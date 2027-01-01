// @vitest-environment node
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { quatFromForward } from "@city-drive/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { frameStats } from "../src/render/stats";
import { buildWorld, DETAIL, type World } from "../src/render/world";
import { city, fixture } from "./fixtures";

const engine = new NullEngine();
let world: World;

beforeAll(() => {
  world = buildWorld(engine, city);
});
afterAll(() => engine.dispose());

/** The car standing on the line at a sample, as the chase camera would see it. */
function renderAt(index: number) {
  const p = world.track.point(index);
  const d = world.track.direction(index);
  const pose = {
    position: { x: p.x, y: 0.9, z: p.z },
    rotation: quatFromForward(d.x, d.z),
    speedKmh: 180,
    wheels: [0, 1, 2, 3].map(() => ({ steering: 0, rotation: 0, suspensionLength: 0.3 })),
  };
  world.car.update(pose, false, false);
  world.camera.snap();
  world.camera.update(0, pose, { x: 0, z: 0 }, false);
  world.gates.show(1);
  world.update(0);
  world.scene.render();
  return frameStats(world.scene);
}

describe.each([
  ["high", 110, 220_000],
  ["low", 70, 120_000],
] as const)("budget on %s", (level, drawCalls, triangles) => {
  it("stays inside it at every fourth sample of the lap", () => {
    world.setDetail(DETAIL[level]);
    const worst = { drawCalls: 0, triangles: 0 };
    for (let i = 0; i < world.track.count; i += 4) {
      const stats = renderAt(i);
      worst.drawCalls = Math.max(worst.drawCalls, stats.drawCalls);
      worst.triangles = Math.max(worst.triangles, stats.triangles);
    }
    console.info(`${level} worst pose: ${worst.drawCalls} draws, ${worst.triangles} triangles`);
    expect(worst.drawCalls).toBeGreaterThan(10);
    expect(worst.drawCalls).toBeLessThanOrEqual(drawCalls);
    expect(worst.triangles).toBeLessThanOrEqual(triangles);
  });
});

it("uses no textures", () => {
  expect(world.scene.textures).toHaveLength(0);
});

it("keeps the camera between the walls", () => {
  for (let i = 0; i < world.track.count; i += 5) {
    renderAt(i);
    const { x, z } = world.camera.camera.position;
    const at = world.track.locate(x, z);
    expect(at.offset).toBeLessThan(at.right);
    expect(at.offset).toBeGreaterThan(-at.left);
  }
});

/** Share of triangles wound anticlockwise about their stored normals. */
function anticlockwise(mesh: Mesh): number {
  const p = mesh.getVerticesData(VertexBuffer.PositionKind) as number[];
  const n = mesh.getVerticesData(VertexBuffer.NormalKind) as number[];
  const indices = mesh.getIndices() as number[];
  let agree = 0;
  let counted = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => (indices[i + k] as number) * 3) as [
      number,
      number,
      number,
    ];
    const u = [0, 1, 2].map((k) => (p[b + k] as number) - (p[a + k] as number)) as [
      number,
      number,
      number,
    ];
    const v = [0, 1, 2].map((k) => (p[c + k] as number) - (p[a + k] as number)) as [
      number,
      number,
      number,
    ];
    const dot =
      (u[1] * v[2] - u[2] * v[1]) * (n[a] as number) +
      (u[2] * v[0] - u[0] * v[2]) * (n[a + 1] as number) +
      (u[0] * v[1] - u[1] * v[0]) * (n[a + 2] as number);
    if (Math.abs(dot) < 1e-9) continue;
    counted++;
    if (dot > 0) agree++;
  }
  return agree / (counted || 1);
}

describe.each([
  ["fixture", fixture],
  ["city", city],
])("faces on the %s map", (_name, map) => {
  it("winds ground and walls the way Babylon's own meshes are wound", () => {
    const own = new NullEngine();
    const built = buildWorld(own, map);
    const meshes = built.scene.meshes as Mesh[];
    const checked = meshes.filter((m) =>
      /^(ground|marking|shade|buildings|barriers|viaduct)/.test(m.name),
    );
    expect(checked.length).toBeGreaterThan(4);
    for (const mesh of checked) expect(anticlockwise(mesh), mesh.name).toBe(0);
    for (const mesh of meshes.filter((m) => /^(marking|shade)$/.test(m.name))) {
      const normals = mesh.getVerticesData(VertexBuffer.NormalKind) as number[];
      for (let i = 1; i < normals.length; i += 3) expect(normals[i]).toBeCloseTo(1, 5);
    }
    // Every part of the map's ground faces up; only the sea wall faces sideways.
    const ground = meshes.find((m) => m.name === "ground") as Mesh;
    const up = (ground.getVerticesData(VertexBuffer.NormalKind) as number[]).filter(
      (v, i) => i % 3 === 1 && v < -0.01,
    );
    expect(up).toHaveLength(0);
    own.dispose();
  });
});
