import { z } from "zod";
import { pilots } from "./games";

export { pilots };
export const version = "duo-1.3";
export const game = z.enum(pilots);
export type Game = z.infer<typeof game>;
export const token = z.string().regex(/^[a-f0-9]{64}$/);
export const seat = z.enum(["p1", "p2"]);
export type Seat = z.infer<typeof seat>;
export const count = z.int().nonnegative();
export const errors = [
  "invalid",
  "forbidden",
  "closed",
  "expired",
  "claimed",
  "incompatible",
  "limited",
  "unavailable",
] as const;
export type Problem = (typeof errors)[number];
export const create = z.strictObject({ version: z.literal(version), game: game.nullable() });
export const join = z.strictObject({ version: z.literal(version), invite: token });
export const session = z.strictObject({
  room: token,
  secret: token,
  seat,
  game: game.nullable(),
  invite: token.optional(),
  games: z.array(game).max(pilots.length),
  expires: count,
});
export type Session = z.infer<typeof session>;
export const ticket = z.strictObject({ ticket: token });
export const signal = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("auth"), ticket: token }),
  z.strictObject({
    type: z.enum(["offer", "answer"]),
    epoch: count,
    sdp: z.string().min(1).max(65536),
  }),
  z.strictObject({
    type: z.literal("candidate"),
    epoch: count,
    candidate: z.string().max(4096),
    sdpMid: z.string().max(64).nullable(),
    sdpMLineIndex: count.nullable(),
  }),
  z.strictObject({ type: z.enum(["restart", "paired", "left"]) }),
]);
export type Signal = z.infer<typeof signal>;
const run = { row: count.max(5), from: count.max(5), to: count.max(5) };
const ordered = ({ from, to }: { from: number; to: number }) => from <= to;
const square = count.max(63);
const small = count.max(8);
const mark = z.strictObject({ board: small, cell: small });
const pit = count.max(5);
const edge = count.max(59);
export const action = z.union([
  mark,
  z.strictObject({ pit }),
  z.strictObject({ line: edge }),
  z.strictObject({ cell: square }),
  z.strictObject({ column: count.max(6) }),
  z.strictObject(run).refine(ordered),
  z.strictObject({ type: z.enum(["tap", "release"]) }),
  z.strictObject({
    type: z.literal("move"),
    x: z.number().min(-500).max(500),
    y: z.number().min(-500).max(500),
  }),
]);
export type Action = z.infer<typeof action>;
export function accepts(slug: Game, input: Action) {
  if ("board" in input) return slug === "super-tic-tac-toe";
  if ("pit" in input) return slug === "mancala";
  if ("line" in input) return slug === "dots-and-boxes";
  if ("cell" in input) return slug === "reversi" || (slug === "tic-tac-toe" && input.cell <= 8);
  if ("column" in input) return slug === "four-in-a-row";
  if ("row" in input) return slug === "bubble-nim";
  return input.type === "tap" ? slug === "palm-slap" : slug === "air-hockey";
}
export const scores = z.strictObject({ p1: count, p2: count });
export const winner = z.enum(["p1", "p2", "draw"]).nullable();
export const snapshot = z.strictObject({
  phase: z.enum(["setup", "countdown", "playing", "round-end", "match-end"]),
  round: count,
  tick: count,
  revision: count,
  scores,
  countdown: count,
  winner,
  view: z.unknown(),
});
export type Snapshot = z.infer<typeof snapshot>;
export const profile = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1)
    .max(20)
    .regex(/^[\p{L}\p{N}\p{M} ._’-]+$/u),
  avatar: z.enum(["☀", "★", "☾", "♥", "◆"]),
  color: z.enum(["coral", "sky", "gold", "mint", "lilac"]),
});
export type Profile = z.infer<typeof profile>;
export const standings = z.strictObject({
  p1: count,
  p2: count,
  draws: count,
  streak: z.int(),
  recent: z.array(z.strictObject({ game, winner: winner.unwrap() })).max(5),
});
export type Standings = z.infer<typeof standings>;
const base = { generation: count };
export const frame = z.discriminatedUnion("type", [
  z.strictObject({
    ...base,
    type: z.literal("hello"),
    version: z.literal(version),
    profile,
    room: z.strictObject({ game: game.nullable(), paused: z.boolean(), standings }).optional(),
    games: z.array(game).min(1).max(pilots.length),
  }),
  z.strictObject({ ...base, type: z.literal("select"), game: game.nullable() }),
  z.strictObject({ ...base, type: z.literal("profile"), profile }),
  z.strictObject({ ...base, type: z.literal("suggest"), game }),
  z.strictObject({ ...base, type: z.literal("finishMatch") }),
  z.strictObject({ ...base, type: z.enum(["ready", "pause", "leave", "resume", "ackStart"]) }),
  z.strictObject({ ...base, type: z.literal("start"), at: z.number() }),
  z.strictObject({ ...base, type: z.enum(["ping", "pong"]), at: z.number(), remote: z.number() }),
  z.strictObject({
    ...base,
    type: z.literal("input"),
    seq: count,
    round: count,
    revision: count,
    at: z.number(),
    action,
  }),
  z.strictObject({ ...base, type: z.literal("ack"), seq: count, ok: z.boolean() }),
  z.strictObject({ ...base, type: z.literal("state"), seq: count, state: snapshot }),
]);
export type Frame = z.infer<typeof frame>;
export type Send = (message: Frame, motion?: boolean) => void;
export type Clock = () => number;
export type RoomClient = (path: string, body: unknown, secret?: string) => Promise<unknown>;
export function decode<T>(schema: z.ZodType<T>, raw: unknown, max = 16384): T | null {
  if (typeof raw !== "string" || raw.length > max) return null;
  try {
    return schema.safeParse(JSON.parse(raw)).data ?? null;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}
const point = { x: z.number(), y: z.number() };
const disc = z.strictObject({ x: count.max(6), y: count.max(5) });
const grid = (width: number, height: number) =>
  z.strictObject({
    width: z.literal(width),
    height: z.literal(height),
    cells: z.array(seat.nullable()).length(width * height),
  });
const stones = count.max(48);
const rowOfPits = z.array(stones).length(6);
export const views = {
  "super-tic-tac-toe": z.strictObject({
    you: seat,
    turn: seat,
    winner,
    cells: z.array(seat.nullable()).length(81),
    owners: z.array(z.union([seat, z.literal("none")]).nullable()).length(9),
    forced: small.nullable(),
    line: z.array(small).length(3).nullable(),
    last: mark.nullable(),
    moves: count.max(81),
  }),
  mancala: z.strictObject({
    you: seat,
    turn: seat,
    winner,
    pits: z.strictObject({ p1: rowOfPits, p2: rowOfPits }),
    stores: z.strictObject({ p1: stones, p2: stones }),
    last: z
      .strictObject({
        seat,
        pit,
        stones,
        path: z.array(count.max(12)).max(48),
        captured: stones,
        extraTurn: z.boolean(),
      })
      .nullable(),
  }),
  "dots-and-boxes": z.strictObject({
    you: seat,
    turn: seat,
    winner: seat.nullable(),
    lines: z.array(seat.nullable()).length(60),
    owners: z.array(seat.nullable()).length(25),
    sides: z.array(count.max(4)).length(25),
    score: scores,
    drawn: count.max(60),
    last: edge.nullable(),
    completed: z.array(count.max(24)).max(2),
  }),
  "bubble-nim": z.strictObject({
    you: seat,
    turn: seat,
    winner: seat.nullable(),
    pressed: z.array(z.boolean()).length(36),
    last: z
      .strictObject({ ...run, seat })
      .refine(ordered)
      .nullable(),
    left: count.max(36),
  }),
  "four-in-a-row": z.strictObject({
    you: seat,
    turn: seat,
    winner,
    board: grid(7, 6),
    moves: count.max(42),
    last: disc.nullable(),
    line: z.array(disc).min(4).max(7).nullable(),
  }),
  reversi: z.strictObject({
    you: seat,
    turn: seat,
    winner,
    board: grid(8, 8),
    moves: count.max(60),
    last: square.nullable(),
    legal: z.array(square).max(64),
    flipped: z.array(square).max(64),
    passed: seat.nullable(),
    counts: scores,
  }),
  "tic-tac-toe": z.strictObject({
    you: seat,
    turn: seat,
    winner,
    line: z.array(count.max(8)).length(3).nullable(),
    board: grid(3, 3),
  }),
  "palm-slap": z.strictObject({
    you: seat,
    tick: count,
    phase: z.enum(["ready", "live", "result"]),
    role: z.enum(["attacker", "defender"]),
    t: count,
    ringLeft: z.number(),
    slapAt: count.nullable(),
    dodgeAt: count.nullable(),
    flight: z.number().nullable(),
    dodgeActive: z.boolean(),
    canAct: z.boolean(),
    scores,
    exchange: count,
    verdict: z.enum(["hit", "miss", "flinch", "freeze"]).nullable(),
    scorer: seat.nullable(),
    winner,
  }),
  "air-hockey": z.strictObject({
    you: seat,
    tick: count,
    puck: z.strictObject({ ...point, vx: z.number(), vy: z.number() }),
    own: z.strictObject({ ...point, held: z.boolean() }),
    rival: z.strictObject(point),
    serve: seat,
    lastTouch: seat.nullable(),
    scorer: seat.nullable(),
    events: z.array(z.enum(["wall", "paddle", "goal", "reserve"])).max(32),
  }),
};
