import { join } from "node:path";
import { type GameOptions, parseOptionsKey } from "../../src/types";

export const ROOT = join(import.meta.dirname, "..", "..");
export const CONTENT_DIR = join(ROOT, "src", "content");
export const CHUNK_SIZE = 50;
export const PROVE_BUDGET = 300000;

export interface Target {
  readonly key: string;
  readonly variant: "klondike" | "spider" | "freecell";
  readonly target: number;
  readonly minimum: number;
}

export const TARGETS: readonly Target[] = [
  { key: "klondike-d1", variant: "klondike", target: 400, minimum: 400 },
  { key: "klondike-d3", variant: "klondike", target: 400, minimum: 0 },
  { key: "spider-s1", variant: "spider", target: 400, minimum: 400 },
  { key: "spider-s2", variant: "spider", target: 400, minimum: 200 },
  { key: "freecell", variant: "freecell", target: 400, minimum: 400 },
];

export const ALL_KEYS: readonly Target[] = [
  ...TARGETS,
  { key: "spider-s4", variant: "spider", target: 0, minimum: 0 },
];

export const constName = (key: string): string =>
  `CERTIFIED_${key.toUpperCase().replace(/-/g, "_")}`;

export const optionsOf = (key: string): GameOptions => {
  const options = parseOptionsKey(key);
  if (options === null) throw new Error(`unknown key ${key}`);
  return options;
};
