/** Which ways are roads, how wide they are, and the raised highway beside the circuit. */
import type { Circuit } from "./circuit";
import type { MapConfig } from "./config";
import {
  add,
  at,
  clipLine,
  dist,
  leftOf,
  M,
  type Pt,
  round,
  segmentDistance,
  simplifyLine,
  sub,
  walk,
} from "./geom";
import type { Way } from "./input";

const DRIVABLE = new Set([
  "trunk",
  "trunk_link",
  "primary",
  "primary_link",
  "secondary",
  "secondary_link",
  "tertiary",
  "tertiary_link",
  "unclassified",
  "residential",
  "living_street",
]);

export const isDrivable = (tags: Record<string, string>): boolean =>
  DRIVABLE.has(tags.highway ?? "") && tags.tunnel !== "yes" && tags.bridge !== "yes";

/** Road width in metres by class and lane count. */
function roadWidth(tags: Record<string, string>): number {
  const lanes = Number.parseInt(tags.lanes ?? "1", 10) || 1;
  switch ((tags.highway ?? "").replace("_link", "")) {
    case "trunk":
      return lanes * 3.5 + 1;
    case "primary":
      return Math.max(11, lanes * 3.4);
    case "secondary":
      return lanes * 3.3 + 3;
    case "tertiary":
      return 12;
    default:
      return Math.max(7, lanes * 3.2 + 2.5);
  }
}

export interface Street {
  name: string;
  width: number;
  line: Pt[];
}

export function buildStreets(ways: readonly Way[], min: Pt, max: Pt): Street[] {
  return ways
    .filter((w) => isDrivable(w.tags))
    .flatMap((w) =>
      clipLine(w.line, min, max).map((part) => ({
        name: w.tags.name ?? "",
        width: Math.round(roadWidth(w.tags) * M),
        line: simplifyLine(part, 150),
      })),
    );
}

export interface Deck {
  name: string;
  width: number;
  /** x, north and deck height. */
  line: { p: Pt; height: number }[];
  pillars: Pt[];
}

const DECK_HEIGHT = 7.5 * M;
const RAMP = 120 * M;
const DECK_WIDTH = 16 * M;

/** Joins ways that share end points into lines, longest first. */
function chains(lines: Pt[][]): Pt[][] {
  const key = (p: Pt) => p.join(",");
  const ends = new Set(lines.map((l) => key(at(l, -1))));
  const byStart = new Map(lines.map((l) => [key(at(l, 0)), l]));
  return lines
    .filter((l) => !ends.has(key(at(l, 0))))
    .map((head) => {
      const chain = [...head];
      for (let next = byStart.get(key(at(chain, -1))); next; next = byStart.get(key(at(chain, -1))))
        chain.push(...next.slice(1));
      return chain;
    })
    .sort((a, b) => b.length - a.length);
}

const nearestOn = (line: Pt[], p: Pt): number =>
  Math.min(...line.slice(1).map((b, i) => segmentDistance(p, at(line, i), b)));

/** Moves a line sideways until the deck along it stays off the circuit corridor. */
function clearOfTrack(line: Pt[], circuit: Circuit): Pt[] {
  const moved = line.map((p) => {
    let i = 0;
    for (let k = 1; k < circuit.line.length; k++)
      if (dist(p, at(circuit.line, k)) < dist(p, at(circuit.line, i))) i = k;
    const q = at(circuit.line, i);
    const wall = Math.max(at(circuit.left, i), at(circuit.right, i));
    const need = wall + DECK_WIDTH / 2 + 2.5 * M;
    const d = dist(p, q);
    return d > 0 && d < need ? round(add(q, sub(p, q), need / d)) : p;
  });
  return moved;
}

/**
 * One deck along the middle of the two one-way carriageways, ramping up from its south-west end.
 * `clear` says whether a pillar may stand at a point, `blocked` whether a building is within reach.
 */
export function buildDeck(
  ways: readonly Way[],
  circuit: Circuit,
  config: MapConfig,
  min: Pt,
  max: Pt,
  clear: (p: Pt) => boolean,
  blocked: (p: Pt, reach: number) => boolean,
): Deck[] {
  const bridges = ways.filter((w) => w.tags.name === config.deckName && w.tags.bridge === "yes");
  const [first, second] = chains(bridges.map((w) => w.line));
  if (!first) return [];
  // Start both from their south-west end.
  const forward = (l: Pt[]) => (at(l, 0)[0] <= at(l, -1)[0] ? l : [...l].reverse());
  const main = forward(first);
  const other = second && forward(second);
  const middle = walk(main, 8 * M).map(({ p }) => {
    if (!other || nearestOn(other, p) > 25 * M) return p;
    let best: Pt = p;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const q of walk(other, M)) {
      if (dist(p, q.p) < bestDistance) {
        best = q.p;
        bestDistance = dist(p, q.p);
      }
    }
    return [Math.round((p[0] + best[0]) / 2), Math.round((p[1] + best[1]) / 2)] as Pt;
  });
  // The ramp starts beyond any building that stands in the way of its low end.
  const beside = clearOfTrack(middle, circuit);
  let from = 0;
  beside.slice(0, RAMP / (8 * M)).forEach((p, i) => {
    if (blocked(p, DECK_WIDTH / 2)) from = i + 1;
  });
  const [line] = clipLine(beside.slice(from).map(round), min, max);
  if (!line) return [];

  const height = (s: number) => Math.round(DECK_HEIGHT * Math.min(1, s / RAMP));
  const foot = walk(line, M, 0).find((q) => q.s >= RAMP);
  const ramped = foot
    ? [
        { p: at(line, 0), height: 0 },
        ...simplifyLine(
          [
            [Math.round(foot.p[0]), Math.round(foot.p[1])],
            ...line.filter((_, i) => i * 8 * M > RAMP),
          ],
          50,
        ).map((p) => ({ p, height: DECK_HEIGHT })),
      ]
    : line.map((p) => ({ p, height: height(0) }));

  const pillars = walk(line, 18 * M, 18 * M)
    .filter((q) => height(q.s) > 2.5 * M)
    .flatMap((q) => [-5, 5].map((side) => add(q.p, leftOf(q.d), side * M)))
    .map((p): Pt => [Math.round(p[0]), Math.round(p[1])])
    .filter(clear);
  return [{ name: config.deckName, width: DECK_WIDTH, line: ramped, pillars }];
}
