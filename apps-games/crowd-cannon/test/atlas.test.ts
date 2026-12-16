import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  GATE_ADD,
  GATE_HALF,
  GATE_MUL,
  GATE_SPLIT,
  GATE_SUB,
  type GateDef,
} from "@web-games/crowd-cannon-core";
import { describe, expect, it } from "vitest";
import { gateFrame } from "../src/arena/gateViews";
import { atlasIdOf, atlasOf } from "../src/art/files";
import { BUILDING_COPY, CHAMPION_COPY, SKIN_FRAMES } from "../src/copy/text";

const arenaDir = join(import.meta.dirname, "..", "src", "arena");

/** Every art frame name written as a string literal in the renderer's source (fallback.ts only draws them). */
const literalFrames = (): string[] => {
  const names = new Set<string>();
  for (const file of readdirSync(arenaDir).filter(
    (f) => f.endsWith(".ts") && f !== "fallback.ts",
  )) {
    const source = readFileSync(join(arenaDir, file), "utf8");
    for (const match of source.matchAll(
      /"((?:unit|enemy|champion|cannon|tower|gate|building|icon)-[a-z0-9-]+|barrier)"/g,
    )) {
      names.add(match[1] as string);
    }
  }
  return [...names];
};

const gate = (kind: number, tint: -1 | 0 | 1): GateDef => ({ kind, tint }) as unknown as GateDef;

/** The names the renderer builds at run time: a tower per world and a frame per gate kind and tint. */
const computedFrames = (): string[] => {
  const names = [1, 2, 3, 4].map((world) => `tower-w${world}`);
  for (const kind of [GATE_MUL, GATE_ADD, GATE_SUB, GATE_HALF, GATE_SPLIT]) {
    for (const tint of [-1, 0, 1] as const) names.push(gateFrame(gate(kind, tint)));
  }
  return names;
};

describe("the art atlases hold every frame the renderer asks for", () => {
  const known = (name: string): boolean => {
    const atlas = atlasOf(atlasIdOf(name));
    return atlas !== null && name in atlas.frames;
  };

  it("loads both atlases", () => {
    expect(atlasOf("arena")).not.toBeNull();
    expect(atlasOf("meta")).not.toBeNull();
  });

  it("finds the frame names the arena source requests", () => {
    const names = literalFrames();
    expect(names.length).toBeGreaterThanOrEqual(15);
    const missing = names.filter((name) => !known(name));
    expect(missing).toEqual([]);
  });

  it("has the frames built at run time (towers, gates)", () => {
    const missing = computedFrames().filter((name) => !known(name));
    expect(missing).toEqual([]);
  });

  it("has the frames of the champions, cannon skins and buildings shown in the menus", () => {
    const names = [
      ...CHAMPION_COPY.map((c) => c.frame),
      ...SKIN_FRAMES,
      ...Object.values(BUILDING_COPY).map((b) => b.frame),
      "icon-coin",
      "icon-gem",
    ];
    expect(names.filter((name) => !known(name))).toEqual([]);
  });
});
