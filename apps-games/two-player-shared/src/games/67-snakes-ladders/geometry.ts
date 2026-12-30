import {
  BOARD_SIZE,
  type BoardJump,
  JUMPS,
  squareCell,
} from "@web-games/two-player-core/games/67-snakes-ladders";

export interface Pt {
  readonly x: number;
  readonly y: number;
}

/** The board is 100 units square; a strip below it holds the start slots. */
export const CELL = 10;
export const BOARD_VIEW = { width: 100, height: 108 } as const;

/** Centre of a board square (1 to 100). */
export const squareCentre = (square: number): Pt => {
  const { col, row } = squareCell(square);
  return { x: col * CELL + CELL / 2, y: (BOARD_SIZE - 1 - row) * CELL + CELL / 2 };
};

/** Where a token rests: on its square, nudged so two tokens on one square both show. */
export const tokenPoint = (seat: "p1" | "p2", square: number): Pt => {
  const side = seat === "p1" ? -1 : 1;
  if (square <= 0) return { x: 19 + (seat === "p1" ? 0 : 9), y: 103.2 };
  const centre = squareCentre(square);
  return { x: centre.x + side * 1.9, y: centre.y + 1.1 };
};

export interface LadderShape {
  readonly rails: readonly [Pt, Pt][];
  readonly rungs: readonly [Pt, Pt][];
}

const along = (a: Pt, b: Pt): { d: Pt; n: Pt; length: number } => {
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const d = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
  return { d, n: { x: -d.y, y: d.x }, length };
};

/** Two rails and evenly spaced rungs between the foot and the top square. */
export const ladderShape = (from: number, to: number): LadderShape => {
  const a = squareCentre(from);
  const b = squareCentre(to);
  const { d, n, length } = along(a, b);
  const half = 1.5;
  const at = (t: number, side: number): Pt => ({
    x: a.x + d.x * t + n.x * half * side,
    y: a.y + d.y * t + n.y * half * side,
  });
  const count = Math.max(2, Math.floor(length / 4.4));
  const rungs: [Pt, Pt][] = [];
  for (let i = 0; i < count; i += 1) {
    const t = ((i + 0.5) / count) * length;
    rungs.push([at(t, -1), at(t, 1)]);
  }
  return {
    rails: [
      [at(0, -1), at(length, -1)],
      [at(0, 1), at(length, 1)],
    ],
    rungs,
  };
};

export interface SnakeShape {
  readonly centre: readonly Pt[];
  /** Closed outline of the tapered body. */
  readonly outline: string;
  /** Centres of the diamond pattern with their size. */
  readonly diamonds: readonly { readonly at: Pt; readonly size: number }[];
  readonly head: Pt;
  /** Heading of the head, degrees, pointing away from the body. */
  readonly headAngle: number;
}

const SAMPLES = 30;

/** A wavy tapered ribbon from the head square down to the tail square. */
export const snakeShape = (head: number, tail: number, index: number): SnakeShape => {
  const a = squareCentre(head);
  const b = squareCentre(tail);
  const { d, n } = along(a, b);
  const centre: Pt[] = [];
  const widths: number[] = [];
  for (let i = 0; i <= SAMPLES; i += 1) {
    const t = i / SAMPLES;
    const sway = 3 * Math.sin(t * Math.PI * 3 + index * 1.3) * Math.sqrt(Math.sin(Math.PI * t));
    centre.push({
      x: a.x + (b.x - a.x) * t + n.x * sway,
      y: a.y + (b.y - a.y) * t + n.y * sway,
    });
    widths.push(2.1 * (1 - t) + 0.4);
  }
  const side = (sign: number): Pt[] =>
    centre.map((p, i) => {
      const prev = centre[Math.max(0, i - 1)] ?? p;
      const next = centre[Math.min(SAMPLES, i + 1)] ?? p;
      const tan = along(prev, next);
      const w = widths[i] ?? 0.4;
      return { x: p.x + tan.n.x * w * sign, y: p.y + tan.n.y * w * sign };
    });
  const left = side(1);
  const right = side(-1).reverse();
  const outline = `M${[...left, ...right].map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" L")} Z`;
  const diamonds = centre
    .map((at, i) => ({ at, size: (widths[i] ?? 0.4) * 0.62, i }))
    .filter(({ i }) => i % 3 === 1 && i < SAMPLES - 2)
    .map(({ at, size }) => ({ at, size }));
  return {
    outline,
    centre,
    diamonds,
    head: centre[0] ?? a,
    headAngle: (Math.atan2(-d.y, -d.x) * 180) / Math.PI,
  };
};

export interface JumpArt {
  readonly jump: BoardJump;
  readonly index: number;
}

/** Every ladder and snake, with the index inside its own kind for colouring. */
export const JUMP_ART: readonly JumpArt[] = (() => {
  const seen = { ladder: 0, snake: 0 };
  return JUMPS.map((jump) => {
    const index = seen[jump.kind];
    seen[jump.kind] += 1;
    return { jump, index };
  });
})();
