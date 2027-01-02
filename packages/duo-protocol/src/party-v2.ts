import { z } from "zod";
import { pairGames, tables } from "./games";
import { frame as pairFrame, profile } from "./index";
import { move, tableView } from "./table";
export const grace = 300000;
export const root = "/api/duo/v2/parties";
export const version = "party-2";
export const manifest = {
  game: "snakes-ladders",
  adapter: 1,
  counts: [2, 3, 4, 5],
  visibility: "public",
  transport: "ordered",
  rollout: "hosted",
} as const;
export const players = ["☀ Sun", "★ Star", "☾ Moon", "♥ Heart", "◆ Gem"];
export const colors = ["#ffbc47", "#61d1ff", "#b7a0ff", "#ff8c9b", "#61dfaa"];
const id = z.string().regex(/^[a-f0-9]{64}$/);
const n = z.int().min(0).max(2147483647);
const seat = z.int().min(1).max(5);
const seats = z
  .array(seat)
  .min(2)
  .max(5)
  .refine((a) => a[0] === 1 && a.every((v, i) => !i || v > (a[i - 1] ?? 0)));
export const capability = {
  version: z.literal(version),
  game: z.literal(manifest.game),
  adapter: z.literal(manifest.adapter),
};
export const support = { version, game: manifest.game, adapter: manifest.adapter };
export const createParty = z.strictObject(capability);
export const credentials = z.strictObject({ room: id, secret: id, invite: id.optional() });
export const auth = z.strictObject({
  ...capability,
  type: z.literal("auth"),
  secret: id,
  invite: id.optional(),
});
export const choice = z.enum([
  ...pairGames,
  ...tables,
  "ludo",
  "housie",
  "sketch-guess",
  "quiz-night",
  "crazy-eights",
  "impostor",
  "charades",
  manifest.game,
]);
export type Choice = z.infer<typeof choice>;
export const introduction = z.strictObject({ type: z.literal("introduce"), profile });
const pending = z.strictObject({
  id,
  profile: profile.optional(),
  code: z.string().regex(/^\d{4}$/),
});
const member = z.strictObject({
  id,
  seat,
  epoch: n,
  online: z.boolean(),
  ready: z.boolean(),
  until: z.int().nonnegative(),
});
const rev = { revision: n, generation: n };
export const legacyRoster = z.strictObject({
  type: z.literal("roster"),
  table: tableView.optional(),
  ...rev,
  you: id,
  expires: z.int().nonnegative(),
  inviteUntil: z.int().nonnegative(),
  limit: seat,
  selected: choice.nullable(),
  suggestion: choice.nullable(),
  phase: z.enum(["lobby", "starting", "playing", "paused", "result"]),
  pending: z.array(pending).max(8),
  members: z.array(member).min(1).max(5),
});
export const roster = legacyRoster
  .extend({
    coordinated: z.boolean().optional(),
    pausedBy: seat.optional(),
    ended: z.literal(true).optional(),
  })
  .refine(
    (r) =>
      r.members[0]?.seat === 1 &&
      r.members.length <= r.limit &&
      r.members.some((m) => m.id === r.you) &&
      new Set(r.members.map((m) => m.id)).size === r.members.length &&
      new Set(r.members.map((m) => m.seat)).size === r.members.length,
  );
export type Roster = z.infer<typeof roster>;
export const signal = z.strictObject({
  type: z.literal("signal"),
  peer: id,
  epoch: n,
  kind: z.enum(["offer", "answer"]),
  sdp: z.string().min(1).max(48000),
});
export type Signal = z.infer<typeof signal>;
export const command = z.discriminatedUnion("type", [
  move,
  signal,
  z.strictObject({
    type: z.enum(["select", "suggest"]),
    game: choice.exclude([
      "ludo",
      "housie",
      "sketch-guess",
      "quiz-night",
      "crazy-eights",
      "impostor",
      "charades",
    ]),
    ...rev,
  }),
  z.strictObject({ type: z.enum(["approve", "remove", "deny"]), id }),
  z.strictObject({ type: z.enum(["ready", "start", "ack", "pause", "result", "abort"]), ...rev }),
  z.strictObject({ type: z.enum(["leave", "rotate", "lock", "reset"]) }),
]);
export const pendingEvent = z.strictObject({
  type: z.literal("pending"),
  code: pending.shape.code,
  introduce: z.literal(true).optional(),
  waiting: z.boolean(),
});
export const event = z.union([
  roster,
  signal,
  pendingEvent,
  z.strictObject({ type: z.literal("invite"), invite: id }),
]);
export const board = z
  .strictObject({
    seats,
    positions: z.array(n.max(100)).min(2).max(5),
    turn: seat,
    winner: seat.nullable(),
    die: n.max(6),
    move: n,
  })
  .refine(
    (b) =>
      b.positions.length === b.seats.length &&
      b.seats.includes(b.turn) &&
      (b.winner === null
        ? !b.positions.includes(100)
        : b.winner === b.turn && b.positions[b.seats.indexOf(b.turn)] === 100),
  );
export type Board = z.infer<typeof board>;
const base = { ...rev, epoch: n, seq: n, game: z.literal(manifest.game) };
export const frame = z.discriminatedUnion("type", [
  z.strictObject({ ...base, type: z.literal("roll"), move: n }),
  z
    .strictObject({ ...base, type: z.enum(["snapshot", "result"]), you: seat, board, ack: n })
    .refine(
      (f) => f.board.seats.includes(f.you) && (f.type === "result") === (f.board.winner !== null),
    ),
]);
export type Frame = z.infer<typeof frame>;
export function parse<T>(schema: z.ZodType<T>, raw: unknown, max = 4096) {
  if (typeof raw !== "string" || raw.length > max) return null;
  try {
    return schema.safeParse(JSON.parse(raw)).data ?? null;
  } catch {
    return null;
  }
}

const points = z.int().nonnegative();
const card = z.strictObject({
  seat,
  profile,
  wins: points,
  losses: points,
  draws: points,
  streak: z.int(),
});
const summary = z.strictObject({
  cards: z.array(card).max(5),
  recent: z.array(z.strictObject({ game: choice, winner: seat.nullable() })).max(5),
});
export type Summary = z.infer<typeof summary>;
export const packet = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("identity"), profile }),
  z.strictObject({ type: z.literal("scores"), summary }),
  z.strictObject({ type: z.literal("pair"), revision: points, frame: pairFrame }),
]);
export type Packet = z.infer<typeof packet>;
