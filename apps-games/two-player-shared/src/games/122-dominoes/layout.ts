import { ends, isDouble, type Link } from "@web-games/two-player-core/games/122-dominoes";

/** The field is 14 units wide; a unit is half a tile. */
const EDGE = 7;
const MAX_UNIT = 24;

/** One half of a tile: a unit square, by its top left corner. */
export interface Half {
  x: number;
  y: number;
  value: number;
}

export interface Placed {
  tile: number;
  /** In chain order: the left number, then the right. */
  halves: [Half, Half];
}

/** Places one arm running right and then down, snaking at the edges. */
function arm(links: { tile: number; near: number; far: number }[], from: number) {
  let cursor = from,
    way = 1,
    row = 0,
    turned = false;
  return links.map(({ tile, near, far }) => {
    const double = isDouble(tile);
    const room = way > 0 ? EDGE - cursor : cursor + EDGE;
    const corner = !turned && room < (double ? 1 : 2) + 1;
    const x = way > 0 ? cursor : cursor - 1;
    let a: Half, b: Half;
    if (corner) {
      a = { x, y: row - 0.5, value: near };
      b = { x, y: row + 0.5, value: far };
      cursor += way;
      way = -way;
      row += 2;
    } else if (double && !turned) {
      a = { x, y: row - 1, value: near };
      b = { x, y: row, value: far };
      cursor += way;
    } else {
      a = { x, y: row - 0.5, value: near };
      b = { x: x + way, y: row - 0.5, value: far };
      cursor += way * 2;
    }
    turned = corner;
    return { tile, a, b };
  });
}

const turn = ({ x, y, value }: Half): Half => ({ x: -x - 1, y: -y - 1, value });

/** Where every tile of the chain lies. The left arm is the right one turned half a turn. */
export function chainLayout(chain: readonly Link[], opening: number): Placed[] {
  if (!chain.length) return [];
  const links = chain.map(({ tile, flip }) => {
    const [low, high] = ends(tile);
    return { tile, left: flip ? high : low, right: flip ? low : high };
  });
  const first = links[opening] as (typeof links)[number];
  const double = isDouble(first.tile);
  const edge = double ? 0.5 : 1;
  const start: Placed = {
    tile: first.tile,
    halves: double
      ? [
          { x: -0.5, y: -1, value: first.left },
          { x: -0.5, y: 0, value: first.right },
        ]
      : [
          { x: -1, y: -0.5, value: first.left },
          { x: 0, y: -0.5, value: first.right },
        ],
  };
  const right = arm(
    links.slice(opening + 1).map((l) => ({ tile: l.tile, near: l.left, far: l.right })),
    edge,
  ).map(({ tile, a, b }): Placed => ({ tile, halves: [a, b] }));
  const left = arm(
    links
      .slice(0, opening)
      .reverse()
      .map((l) => ({ tile: l.tile, near: l.right, far: l.left })),
    edge,
  ).map(({ tile, a, b }): Placed => ({ tile, halves: [turn(b), turn(a)] }));
  return [...left.reverse(), start, ...right];
}

/** The chain's size in units and the pixels per unit that fit it, centred, into a box. */
export function fit(placed: readonly Placed[], width: number, height: number) {
  const halves = placed.flatMap((p) => p.halves);
  if (!halves.length) return { unit: MAX_UNIT, x: 0, y: 0, width: 2, height: 1 };
  const x = Math.min(...halves.map((h) => h.x)),
    y = Math.min(...halves.map((h) => h.y));
  const across = Math.max(...halves.map((h) => h.x)) + 1 - x,
    down = Math.max(...halves.map((h) => h.y)) + 1 - y;
  const unit = Math.min(MAX_UNIT, width / (EDGE * 2), height / down);
  return { unit, x, y, width: across, height: down };
}
