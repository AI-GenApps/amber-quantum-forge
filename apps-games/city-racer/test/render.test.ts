// @vitest-environment node
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import { NullEngine } from "@babylonjs/core/Engines/nullEngine.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { quatFromForward } from "@city-drive/core";
import { RIVALS, TRAFFIC_KINDS, Track, type TrafficState } from "@city-racer/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { RIDE } from "../src/render/carModel";
import { PAINT } from "../src/render/carShapes";
import type { Cells } from "../src/render/cells";
import { buildFurniture } from "../src/render/furniture";
import { Builder } from "../src/render/geometry";
import { buildLandmark } from "../src/render/landmarks";
import { groundOf } from "../src/render/placing";
import { SHADE_AREA, shadeVolume } from "../src/render/shadeMap";
import { inside, toMetres, type XZ } from "../src/render/shapes";
import { prism } from "../src/render/skin";
import { frameStats } from "../src/render/stats";
import { rivalModels, trafficModels } from "../src/render/vehicleModels";
import { buildWorld, DETAIL, type World } from "../src/render/world";
import { city, fixture } from "./fixtures";

const engine = new NullEngine();
let world: World;

beforeAll(() => {
  world = buildWorld(engine, city);
});
afterAll(() => engine.dispose());

function poseAt(x: number, z: number, dx: number, dz: number) {
  return {
    position: { x, y: 0.9, z },
    rotation: quatFromForward(dx, dz),
    speedKmh: 180,
    wheels: [0, 1, 2, 3].map(() => ({ steering: 0, rotation: 0, suspensionLength: 0.3 })),
  };
}

/** Three rivals close ahead and ten vehicles of every kind within 200 m. */
function crowd(index: number) {
  const along = world.track.alongAt(index);
  const rivals = RIVALS.map((id, i) => {
    const p = world.track.at(along + 7 * (i + 1));
    return { id, pose: poseAt(p.x, p.z, p.tx, p.tz), braking: true, ghost: false, shaded: false };
  });
  const traffic: TrafficState[] = Array.from({ length: 10 }, (_, i) => {
    const p = world.track.at(along + 12 + i * 15);
    const kind = TRAFFIC_KINDS[i % TRAFFIC_KINDS.length] as TrafficState["kind"];
    return {
      kind,
      paint: i,
      x: p.x,
      z: p.z,
      fx: p.tx,
      fz: p.tz,
      speed: 8,
      braking: false,
      hazard: false,
    };
  });
  world.vehicles.update(rivals, traffic);
}

/** The car standing on the line at a sample, as the chase camera would see it. */
function renderAt(index: number) {
  const p = world.track.point(index);
  const d = world.track.direction(index);
  const pose = poseAt(p.x, p.z, d.x, d.z);
  world.car.update(pose, false, false);
  world.camera.snap();
  world.camera.update(0, pose, { x: 0, z: 0 }, false);
  world.gates.show(1);
  crowd(index);
  world.update(0);
  world.scene.render();
  return frameStats(world.scene);
}

/** Draws the sun's shadow pass would make. */
function shadowDraws(): number {
  const sun = world.scene.lights[0];
  const map = sun?.getShadowGenerator()?.getShadowMap();
  return (map?.renderList ?? []).filter((m) => m.isEnabled()).length;
}

// The design's new table: draw calls, shadow draws and triangles.
describe.each([
  ["high", 150, 14, 350_000],
  ["medium", 110, 6, 190_000],
  ["low", 80, 0, 110_000],
] as const)("budget on %s", (level, drawCalls, shadows, triangles) => {
  it("stays inside it at every fourth sample of the lap, with rivals and traffic", () => {
    world.setDetail(DETAIL[level]);
    const worst = { drawCalls: 0, shadows: 0, triangles: 0 };
    for (let i = 0; i < world.track.count; i += 4) {
      const stats = renderAt(i);
      worst.drawCalls = Math.max(worst.drawCalls, stats.drawCalls);
      worst.triangles = Math.max(worst.triangles, stats.triangles);
      worst.shadows = Math.max(worst.shadows, shadowDraws());
    }
    console.info(
      `${level} worst pose: ${worst.drawCalls} draws, ${worst.shadows} shadow draws, ${worst.triangles} triangles`,
    );
    expect(worst.drawCalls).toBeGreaterThan(10);
    expect(worst.drawCalls).toBeLessThanOrEqual(drawCalls);
    expect(worst.shadows).toBeLessThanOrEqual(shadows);
    expect(worst.triangles).toBeLessThanOrEqual(triangles);
  });
});

/** Every texture is made in code; these are all there may be, and what each costs in bytes. */
const TEXTURES: Record<string, (size: number) => number> = {
  noise: (n) => (n * n * 4 * 4) / 3,
  shade: (n) => n * n,
  blank: (n) => n * n * 4 * 6,
  "cube-sun": (n) => (n * n * 4 * 6 * 4) / 3,
  "cube-shade": (n) => (n * n * 4 * 6 * 4) / 3,
  sun_shadowMap: (n) => n * n * 4,
};

it.each([
  ["high", 20e6],
  ["medium", 14e6],
  ["low", 6e6],
] as const)("keeps to the allowed textures and their size on %s", (level, most) => {
  world.setDetail(DETAIL[level]);
  let bytes = 0;
  for (const texture of world.scene.textures) {
    const cost = TEXTURES[texture.name];
    expect(cost, texture.name).toBeDefined();
    bytes += cost?.(texture.getSize().width) ?? 0;
  }
  console.info(`${level} textures: ${(bytes / 1e6).toFixed(1)} MB`);
  expect(bytes).toBeLessThanOrEqual(most);
});

it("agrees with the map about where the road is in shade", () => {
  const { positions, indices } = shadeVolume(city.buildings);
  /** What the texture holds at a point: the highest surface of the volume over it. */
  const heightAt = (x: number, z: number) => {
    let top = 0;
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => (indices[i + k] as number) * 3) as [
        number,
        number,
        number,
      ];
      const ax = positions[a] as number;
      const az = positions[a + 2] as number;
      const ux = (positions[b] as number) - ax;
      const uz = (positions[b + 2] as number) - az;
      const vx = (positions[c] as number) - ax;
      const vz = (positions[c + 2] as number) - az;
      const area = ux * vz - uz * vx;
      if (area === 0) continue;
      const u = ((x - ax) * vz - (z - az) * vx) / area;
      const v = (ux * (z - az) - uz * (x - ax)) / area;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const ay = positions[a + 1] as number;
      top = Math.max(
        top,
        ay + u * ((positions[b + 1] as number) - ay) + v * ((positions[c + 1] as number) - ay),
      );
    }
    return Math.min(top, SHADE_AREA.top);
  };
  let agree = 0;
  for (let i = 0; i < world.track.count; i++) {
    const p = world.track.point(i);
    if (heightAt(p.x, p.z) > 1.2 === (city.circuit.shade[i] === 1)) agree++;
  }
  console.info(`shade agrees at ${agree} of ${world.track.count} samples`);
  expect(agree / world.track.count).toBeGreaterThanOrEqual(0.95);
});

it("puts no tree, parked vehicle or furniture inside the walls or a building", () => {
  const track = new Track(city.circuit);
  const ground = groundOf(city, track);
  const placed: { x: number; z: number; what: string }[] = [];
  world.setDetail(DETAIL.high);
  for (let i = 0; i < track.count; i += 10) {
    renderAt(i);
    for (const mesh of world.scene.meshes as Mesh[]) {
      if (!/^(parked|trees)-/.test(mesh.name) || !mesh.isEnabled()) continue;
      for (const m of mesh.thinInstanceGetWorldMatrices()) {
        const { x, z } = m.getTranslation();
        placed.push({ x, z, what: mesh.name });
      }
    }
  }
  expect(placed.length).toBeGreaterThan(100);
  const cells: Cells = new Map();
  const own = new NullEngine();
  const built = buildWorld(own, city);
  buildFurniture(built.scene, city, track, ground, cells);
  for (const builder of cells.values()) {
    const p = builder.positions;
    // Arms and bunting above head height may reach over the road.
    for (let i = 0; i < p.length; i += 3)
      if ((p[i + 1] as number) < 2.5 && (p[i + 1] as number) > -0.5)
        placed.push({ x: p[i] as number, z: p[i + 2] as number, what: "furniture" });
  }
  own.dispose();
  const wrong = placed.filter(({ x, z }) => !ground.beside(x, z, 0) || !ground.open(x, z, 0));
  expect(wrong.slice(0, 5)).toEqual([]);
});

it("keeps every chevron board and post outside the circuit walls", () => {
  const p = world.chevrons.mesh.getVerticesData(VertexBuffer.PositionKind) as number[];
  const indices = world.chevrons.mesh.getIndices() as number[];
  expect(indices.length).toBeGreaterThan(0);
  const inside: number[][] = [];
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => (indices[i + k] as number) * 3) as number[];
    // Corners and points spread over each triangle.
    for (let u = 0; u <= 4; u++)
      for (let v = 0; v <= 4 - u; v++) {
        const mix = (axis: number) => {
          const from = p[(a as number) + axis] as number;
          const toB = (p[(b as number) + axis] as number) - from;
          const toC = (p[(c as number) + axis] as number) - from;
          return from + (toB * u + toC * v) / 4;
        };
        const at = world.track.locate(mix(0), mix(2));
        if (at.offset < at.right && at.offset > -at.left) inside.push([mix(0), mix(1), mix(2)]);
      }
  }
  expect(inside.slice(0, 5)).toEqual([]);
});

it("hides a chevron board that comes between the camera and the car, then shows it", () => {
  const { mesh, clear } = world.chevrons;
  const read = () => [...(mesh.getVerticesData(VertexBuffer.PositionKind) as number[])];
  const all = read();
  // The first board's front face: its first two corners are its ends.
  const a = { x: all[0] as number, z: all[2] as number };
  const b = { x: all[3] as number, z: all[5] as number };
  const c = { x: all[6] as number, z: all[8] as number };
  const ends = [a, b, c];
  const middle = {
    x: (Math.min(...ends.map((e) => e.x)) + Math.max(...ends.map((e) => e.x))) / 2,
    z: (Math.min(...ends.map((e) => e.z)) + Math.max(...ends.map((e) => e.z))) / 2,
  };
  const tx = world.track.locate(middle.x, middle.z);
  const eye = { x: middle.x - tx.tx * 4, z: middle.z - tx.tz * 4 };
  const car = { x: middle.x + tx.tx * 4, z: middle.z + tx.tz * 4 };
  clear(eye, car);
  const moved = () =>
    read().reduce((most, v, i) => Math.max(most, Math.abs(v - (all[i] as number))), 0);
  expect(moved()).toBeGreaterThan(1);
  clear({ x: 0, z: 0 }, { x: 1, z: 1 });
  expect(moved()).toBeLessThan(0.001);
});

describe("prisms", () => {
  /** Hollow at the bonnet, as the van's side is. */
  const hollow: [number, number][] = [
    [-2.6, 0.42],
    [2.6, 0.42],
    [2.6, 1.14],
    [2.1, 1.36],
    [1.58, 2.2],
    [-2.6, 2.2],
  ];
  it.each([
    ["one way", hollow],
    ["the other way", [...hollow].reverse()],
  ])("faces every side outward along its edge, outline given %s", (_name, outline) => {
    const b = new Builder();
    prism(b, outline, 1, 0.09, PAINT);
    const holds = (z: number, y: number) =>
      outline.reduce((odd, [az, ay], i) => {
        const [bz, by] = outline[(i + 1) % outline.length] as [number, number];
        const crosses = ay > y !== by > y && z < az + ((y - ay) / (by - ay)) * (bz - az);
        return crosses ? !odd : odd;
      }, false);
    let faces = 0;
    for (let i = 0; i < b.indices.length; i += 3) {
      const corners = [0, 1, 2].map((k) => (b.indices[i + k] as number) * 3);
      const [x, y, z] = [0, 1, 2].map(
        (axis) => corners.reduce((sum, c) => sum + (b.positions[c + axis] as number), 0) / 3,
      ) as [number, number, number];
      const first = corners[0] as number;
      const [nx, ny, nz] = [0, 1, 2].map((axis) => b.normals[first + axis] as number) as [
        number,
        number,
        number,
      ];
      faces++;
      // The two flat sides face away from the middle of the car.
      if (Math.abs(nx) > 0.999) expect(Math.sign(nx)).toBe(Math.sign(x));
      // Any other face looks out of the side view.
      // A bevel lies up to its width inside the outline, so step clear of that.
      else {
        const far = 0.1 / (Math.hypot(ny, nz) || 1);
        expect(holds(z + nz * far, y + ny * far), `at ${[x, y, z]}`).toBe(false);
      }
    }
    expect(faces).toBeGreaterThan(outline.length * 6);
  });
});

describe("vehicle models", () => {
  /** Length, width and height the design gives, metres. */
  const SIZES = {
    taxi: [4.6, 1.8, 1.45],
    saloon: [4.6, 1.8, 1.45],
    van: [5.2, 2.0, 2.2],
    truck: [6.8, 2.3, 2.9],
    bus: [10.5, 2.5, 3.1],
  } as const;
  const extent = (p: readonly number[], axis: number) =>
    p.reduce((most, v, i) => (i % 3 === axis ? Math.max(most, Math.abs(v)) : most), 0);
  const fits = (model: ReturnType<typeof trafficModels>["taxi"], near: number, far: number) => {
    const wheels = new NullEngine();
    // Near wheels are instances of one 10-sided wheel.
    const tyre = buildWorld(wheels, fixture).scene.getMeshByName("rival-wheels");
    const each = (tyre?.getTotalIndices() ?? 0) / 3;
    wheels.dispose();
    expect(each).toBeGreaterThan(0);
    expect(model.near.triangles + each * model.wheels.length).toBeLessThanOrEqual(near);
    expect(model.far.triangles).toBeLessThanOrEqual(far);
    for (const w of model.wheels) {
      expect(Math.abs(w.x)).toBeLessThanOrEqual(model.width / 2);
      expect(Math.abs(w.z) + w.radius).toBeLessThanOrEqual(model.length / 2);
    }
  };

  it.each(TRAFFIC_KINDS)("keeps the %s to its size and triangles", (kind) => {
    const model = trafficModels()[kind];
    const [length, width, height] = SIZES[kind];
    const big = kind === "truck" || kind === "bus";
    fits(model, big ? 2200 : 1600, 600);
    const p = model.near.positions;
    expect(extent(p, 2)).toBeLessThanOrEqual(length / 2 + 0.05);
    expect(extent(p, 0)).toBeLessThanOrEqual(width / 2 + 0.05);
    // The taxi's roof box and the bus's roof unit stand above the body.
    expect(extent(p, 1)).toBeLessThanOrEqual(
      height + (kind === "taxi" || kind === "bus" ? 0.25 : 0.05),
    );
  });

  it.each(RIVALS)("keeps %s to its size and triangles", (id) => {
    const model = rivalModels()[id];
    fits(model, 4500, 1200);
    const p = model.near.positions;
    expect(extent(p, 2)).toBeLessThanOrEqual(2.35);
    expect(extent(p, 0)).toBeLessThanOrEqual(1.05);
    expect(extent(p, 1)).toBeLessThanOrEqual(1.65);
  });

  it("keeps the player's car within 7,000 triangles, standing on the road", () => {
    expect(world.car.triangles).toBeGreaterThan(1000);
    expect(world.car.triangles).toBeLessThanOrEqual(7000);
    const body = world.scene.getMeshByName("car-body") as Mesh;
    const p = body.getVerticesData(VertexBuffer.PositionKind) as number[];
    expect(Math.min(...p.filter((_, i) => i % 3 === 1))).toBeGreaterThan(0.1);
    expect(RIDE).toBeGreaterThan(0.5);
  });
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
      /^(ground|marking|buildings|barriers|viaduct)/.test(m.name),
    );
    expect(checked.length).toBeGreaterThan(4);
    for (const mesh of checked) expect(anticlockwise(mesh), mesh.name).toBe(0);
    // The flat shade overlay is gone with the design's shade map, so only paint is flat.
    for (const mesh of meshes.filter((m) => m.name === "marking")) {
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

  it("keeps every normal finite and of length 1", () => {
    const own = new NullEngine();
    const built = buildWorld(own, map);
    for (const mesh of built.scene.meshes as Mesh[]) {
      expect(mesh.getTotalVertices(), mesh.name).toBeGreaterThan(0);
      const n = mesh.getVerticesData(VertexBuffer.NormalKind);
      if (!n) continue;
      let wrong = 0;
      for (let i = 0; i < n.length; i += 3) {
        const length = Math.hypot(n[i] as number, n[i + 1] as number, n[i + 2] as number);
        if (!(Math.abs(length - 1) < 1e-3)) wrong++;
      }
      expect(wrong, mesh.name).toBe(0);
    }
    own.dispose();
  });
});

describe("landmarks", () => {
  const away = ([x, z]: XZ, ring: readonly XZ[]) =>
    inside(ring, [x, z])
      ? 0
      : Math.min(
          ...ring.map(([ax, az], i) => {
            const [bx, bz] = ring[(i + 1) % ring.length] as XZ;
            const [dx, dz] = [bx - ax, bz - az];
            const t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz);
            const k = Math.min(1, Math.max(0, t));
            return Math.hypot(x - ax - dx * k, z - az - dz * k);
          }),
        );

  const named = city.buildings.filter((b) => b.landmark);

  it.each(
    named.map((b) => [b.landmark as string, b] as const),
  )("keeps the street level of %s on its own plot, clear of the road", (name, building) => {
    const ring = toMetres(building.ring, 0.01);
    const holes = (building.holes ?? []).map((hole) => toMetres(hole, 0.01));
    const b = new Builder();
    buildLandmark(b, name, ring, building.roof, holes, building.height * 0.01);
    let out = 0;
    for (let i = 0; i < b.positions.length; i += 3) {
      const [x, y, z] = b.positions.slice(i, i + 3) as [number, number, number];
      if (y < 12) out = Math.max(out, away([x, z], ring));
    }
    expect(out).toBeLessThan(1.6);
  });
});
