import { z } from "zod";

const n = z.int().nonnegative(),
  seat = z.enum(["p1", "p2"]),
  bool = z.boolean();
const both = <T extends z.ZodType>(value: T) => z.strictObject({ p1: value, p2: value });
const pair = { you: seat, turn: seat };
const grid = { ...pair, winner: z.union([seat, z.literal("draw")]).nullable() };
const nums = z.array(n),
  points = both(n);
const hop = { from: n.max(63), to: n.max(63) };
const chessMove = { ...hop, promotion: n.max(5) };
const piece = z.strictObject({ ...chessMove, flags: n });
const wall = { orient: z.enum(["flat", "upright"]), row: n.max(5), col: n.max(5) };
const place = z.strictObject({ kind: z.literal("wall"), ...wall });
const walk = z.strictObject({ kind: z.literal("move"), to: n.max(48) });
export const boardActions = [
  z.strictObject(hop),
  z.strictObject(chessMove),
  walk,
  place,
  z.strictObject({ cell: n.max(224) }),
  z.strictObject({ type: z.literal("roll") }),
  z.strictObject({
    type: z.literal("move"),
    from: z.union([n.max(23), z.literal("bar")]),
    die: n.min(1).max(6),
  }),
  z.strictObject({ type: z.literal("shut"), tiles: z.array(n.min(1).max(12)).min(1).max(12) }),
  z.strictObject({ type: z.literal("hold"), die: n.max(4) }),
  z.strictObject({ type: z.literal("score"), row: n.max(20) }),
] as const;
const board = z.strictObject({
  board: nums.length(64),
  turn: n,
  castling: n,
  ep: z.int(),
  halfmove: n,
  fullmove: n,
  hash: z.int(),
  kings: z.array(z.int()).length(2),
  rooks: z.array(z.int()).length(4),
  chess960: bool,
});
const chess = z.strictObject({
  ...grid,
  white: seat,
  position: board,
  legal: z.array(piece),
  plies: n,
  status: z.strictObject({
    kind: z.enum(["playing", "check", "checkmate", "stalemate", "draw"]),
    winner: n.optional(),
    reason: z.string().optional(),
  }),
  last: piece.nullable(),
  captured: both(nums),
});
const checkers = z.strictObject({
  ...grid,
  squares: nums.length(32),
  chain: n.nullable(),
  quiet: n,
  plies: n,
  last: z.strictObject({ ...hop, captured: z.int() }).nullable(),
});
const dash = z.strictObject({
  ...grid,
  pawns: points,
  walls: z.array(z.strictObject({ ...wall, seat })),
  wallsLeft: points,
  turns: points,
  endedBy: z.enum(["goal", "stall"]).nullable(),
  last: z.strictObject({ seat, action: z.union([walk, place]) }).nullable(),
});
const bloom = z.strictObject({
  ...grid,
  owner: z.array(seat.nullable()).length(25),
  dots: nums.length(25),
  moves: n,
  last: n.nullable(),
  waves: z.array(nums),
});
const backgammon = z.strictObject({
  ...grid,
  points: z.array(z.int()).length(24),
  bar: points,
  off: points,
  phase: z.enum(["roll", "move", "over"]),
  remaining: nums,
  roll: z.strictObject({ seat, dice: nums.length(2), blocked: bool }).nullable(),
  moves: n,
  capped: bool,
});
const entries = z.array(n.nullable());
const sheet = z.strictObject({
  ...pair,
  turn: seat.nullable(),
  sheetId: z.string(),
  dice: nums,
  held: z.array(bool),
  rollsLeft: n,
  rolled: bool,
  sheets: both(entries),
  totals: points,
  upper: points,
  preview: entries,
  turnNo: n,
});
const box = z.strictObject({
  ...grid,
  firstSeat: seat,
  phase: z.enum(["roll", "shut", "done"]),
  open: both(nums),
  dice: nums.length(2).nullable(),
  stuck: bool,
  scores: both(n.nullable()),
  target: n.nullable(),
});
const gomoku = z.strictObject({
  you: seat,
  turn: seat.nullable(),
  winner: grid.winner,
  cells: z.array(n.max(2)).length(225),
  moves: n.max(225),
  last: n.max(224).nullable(),
  line: z.array(n.max(224)).nullable(),
});
export const boards = [chess, checkers, dash, bloom, backgammon, sheet, box, gomoku] as const;
