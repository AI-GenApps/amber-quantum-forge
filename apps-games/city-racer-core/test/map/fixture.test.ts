import { describe, expect, it } from "vitest";
import fixture from "../../content/maps/fixture-loop.json";
import { type CityMap, MAP_FORMAT, SURFACE_KINDS } from "../../src/index";

const map = fixture as unknown as CityMap;

function signedArea(ring: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    sum += (ring[j] ?? 0) * (ring[i + 1] ?? 0) - (ring[i] ?? 0) * (ring[j + 1] ?? 0);
  }
  return sum / 2;
}

describe("fixture map", () => {
  it("has whole centimetres and the current format", () => {
    expect(map.format).toBe(MAP_FORMAT);
    for (const b of map.buildings) expect(b.ring.every(Number.isInteger)).toBe(true);
    expect(map.circuit.line.every(Number.isInteger)).toBe(true);
  });

  it("winds rings and triangles anticlockwise seen from above", () => {
    for (const b of map.buildings) expect(signedArea(b.ring)).toBeGreaterThan(0);
    for (const kind of SURFACE_KINDS) {
      const { xz, tri } = map.surfaces[kind];
      expect(tri.length % 3).toBe(0);
      for (let i = 0; i < tri.length; i += 3) {
        const corners = tri.slice(i, i + 3).flatMap((v) => xz.slice(v * 2, v * 2 + 2));
        expect(corners).toHaveLength(6);
        expect(signedArea(corners)).toBeGreaterThan(0);
      }
    }
  });

  it("gives every circuit sample a width, edges and shade", () => {
    const { circuit } = map;
    const n = circuit.line.length / 2;
    for (const key of ["left", "right", "leftEdge", "rightEdge", "shade"] as const)
      expect(circuit[key]).toHaveLength(n);
    expect(circuit.checkpoints.every((i) => i >= 0 && i < n)).toBe(true);
    expect(circuit.streets[0]?.from).toBe(0);
  });
});
