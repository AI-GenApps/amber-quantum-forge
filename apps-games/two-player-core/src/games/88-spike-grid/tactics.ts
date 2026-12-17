import type { Rng } from "@web-games/kit";
import type { BotLevel } from "../../bot/types";
import { DIRS, hasTile, inGrid, sameTile, stepTile } from "./floor";
import type { Dir, SpikeView, Tile } from "./types";

/** The tile the bot will stand on once its hop (if any) lands. */
export const settled = (view: SpikeView): Tile => view.own.hop ?? view.own;

export const dangerOf = (view: SpikeView): readonly Tile[] =>
  view.waves.flatMap((wave) => wave.danger);

/** The wave that threatens the tile the bot stands on (or is hopping from or to), if any. */
export const threat = (view: SpikeView): number | null => {
  for (const wave of view.waves) {
    if (hasTile(wave.danger, view.own) || (view.own.hop && hasTile(wave.danger, view.own.hop))) {
      return wave.id;
    }
  }
  return null;
};

/** True when a stone sits between this tile and the floor's edge on that side. */
const shielded = (view: SpikeView, tile: Tile, dir: Dir): boolean => {
  let at = stepTile(tile, dir);
  while (inGrid(at)) {
    if (hasTile(view.stones, at)) return true;
    at = stepTile(at, dir);
  }
  return false;
};

/** How many of the four sides a stone shields this tile from (0 to 4). */
export const coverOf = (view: SpikeView, tile: Tile): number =>
  DIRS.filter((dir) => shielded(view, tile, dir)).length;

const manhattan = (a: Tile, b: Tile): number => Math.abs(a.col - b.col) + Math.abs(a.row - b.row);

interface Node {
  readonly tile: Tile;
  readonly first: Dir | null;
  readonly hops: number;
}

/** Every tile reachable in `depth` hops over open floor the rival does not hold, with the first hop. */
const reachable = (view: SpikeView, depth: number): readonly Node[] => {
  const blocked = view.rival.hop ? [view.rival, view.rival.hop] : [view.rival];
  const nodes: Node[] = [{ tile: settled(view), first: null, hops: 0 }];
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i] as Node;
    if (node.hops >= depth) continue;
    for (const dir of DIRS) {
      const next = stepTile(node.tile, dir);
      if (!inGrid(next) || hasTile(view.stones, next) || hasTile(blocked, next)) continue;
      if (nodes.some((other) => sameTile(other.tile, next))) continue;
      nodes.push({ tile: next, first: node.first ?? dir, hops: node.hops + 1 });
    }
  }
  return nodes;
};

const HOP_COST = 4;
const SAFE = 100;

/** The tile that most hurts the rival to lose: the covered tile nearest to it. */
const rivalCover = (view: SpikeView): Tile | null => {
  let best: Tile | null = null;
  let bestValue = 0;
  for (const node of reachableFrom(view)) {
    const value = coverOf(view, node) * 3 - manhattan(node, view.rival);
    if (best === null || value > bestValue) {
      best = node;
      bestValue = value;
    }
  }
  return best;
};

const reachableFrom = (view: SpikeView): readonly Tile[] =>
  Array.from({ length: view.size * view.size }, (_, i) => ({
    col: i % view.size,
    row: Math.floor(i / view.size),
  })).filter((tile) => !hasTile(view.stones, tile));

/** Value of standing on `node` for a bot of `level`: safety first, then cover, then keeping clear of the rival. */
const worth = (
  view: SpikeView,
  node: Node,
  danger: readonly Tile[],
  level: BotLevel,
  deny: Tile | null,
): number => {
  let value = (hasTile(danger, node.tile) ? 0 : SAFE) - node.hops * HOP_COST;
  if (level >= 2) {
    value += coverOf(view, node.tile) * 3;
    if (manhattan(node.tile, view.rival) >= 2) value += 2;
  }
  if (level === 3 && deny !== null && sameTile(deny, node.tile)) value += 2;
  return value;
};

/**
 * The first hop toward the best tile within reach: one hop at easy (the nearest safe tile), two at
 * medium and hard, where covered tiles and distance from the rival count too. Null means stay.
 * Easy sometimes hops anywhere open instead, whether the next wave hits it or not.
 */
export const chooseHop = (view: SpikeView, level: BotLevel, rng: Rng): Dir | null => {
  const nodes = reachable(view, level === 1 ? 1 : 2);
  if (level === 1 && rng.chance(0.15)) {
    const moves = nodes.filter((node) => node.first !== null);
    return moves.length === 0 ? null : (rng.pick(moves).first as Dir);
  }
  const danger = dangerOf(view);
  const deny = level === 3 ? rivalCover(view) : null;
  let best: Node | null = null;
  let bestValue = Number.NEGATIVE_INFINITY;
  for (const node of nodes) {
    const value = worth(view, node, danger, level, deny) + rng.float(0, 0.01);
    if (value > bestValue) {
      best = node;
      bestValue = value;
    }
  }
  return (best as Node).first;
};
