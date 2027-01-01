import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildMap } from "../../tool/map/build";
import type { MapConfig } from "../../tool/map/config";
import { serialise } from "../../tool/map/write";

// A hand-made block of four streets beside a shore, in the shape of both raw sources.
const read = (name: string) =>
  readFileSync(new URL(`../fixtures/${name}`, import.meta.url), "utf8");
const buildings = read("buildings.json");
const streets = read("streets.json");

const config: MapConfig = {
  id: "block",
  title: "Block",
  bounds: [-250, -150, 250, 150],
  circuit: {
    id: "block-loop",
    name: "Block Loop",
    streetNames: ["South Street", "East Street", "North Street", "West Street"],
    waypoints: [
      [-130, -60, "South Street"],
      [130, -60, "East Street"],
      [130, 60, "North Street"],
      [-130, 60, "West Street"],
      [-130, -60, "West Street"],
    ],
    start: [0, -60],
    checkpoints: [0, 150, 320, 480],
  },
  landmarks: { "1000000": "trinity" },
  deckName: "FDR Drive",
};

describe("map tool", () => {
  const map = buildMap(buildings, streets, config);

  it("gives the same bytes for the same input", () => {
    expect(serialise(buildMap(buildings, streets, config))).toBe(serialise(map));
  });

  it("drops tiny footprints, guesses missing heights and keeps courtyards", () => {
    expect(map.buildings).toHaveLength(6);
    expect(map.buildings.every((b) => b.height >= 250)).toBe(true);
    expect(map.buildings.filter((b) => b.holes)).toHaveLength(1);
    expect(map.buildings.filter((b) => b.landmark === "trinity")).toHaveLength(1);
  });

  it("leaves tunnels out and joins a broken coastline", () => {
    expect(map.streets.map((s) => s.name)).not.toContain("Deep Tunnel");
    expect(map.streets.map((s) => s.name)).toContain("Side Street");
    expect(map.shore).toHaveLength(1);
  });

  it("drives the loop in street order with a deck and a pier beside it", () => {
    expect(map.circuit.streets.map((s) => s.name)).toEqual([
      "South Street",
      "East Street",
      "North Street",
      "West Street",
      "South Street",
    ]);
    expect(map.circuit.checkpoints[0]).toBe(0);
    expect(map.decks).toHaveLength(1);
    expect(map.surfaces.pier.tri.length).toBeGreaterThan(0);
    expect(map.sources[0]?.date).toBe("2027-01-01");
  });
});
