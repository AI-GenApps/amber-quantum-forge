import { z } from "zod";
export const root = "/api/duo/v2/parties";
export const version = "party-1";
export const manifest = {
  game: "snakes-ladders",
  adapter: 1,
  counts: [2, 3, 4, 5],
  visibility: "public",
  transport: "ordered",
  rollout: "local",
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
const pending = z.strictObject({ id, code: z.string().regex(/^\d{4}$/) });
const member = z.strictObject({
  id,
  seat,
  epoch: n,
  online: z.boolean(),
  ready: z.boolean(),
  until: z.int().nonnegative(),
});
const rev = { revision: n, generation: n };
export const roster = z
  .strictObject({
    type: z.literal("roster"),
    ...rev,
    you: id,
    expires: z.int().nonnegative(),
    inviteUntil: z.int().nonnegative(),
    limit: seat,
    phase: z.enum(["lobby", "starting", "playing", "paused", "result"]),
    pending: z.array(pending).max(8),
    members: z.array(member).min(1).max(5),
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
  signal,
  z.strictObject({ type: z.enum(["approve", "remove", "deny"]), id }),
  z.strictObject({ type: z.enum(["ready", "start", "ack", "pause", "result"]), ...rev }),
  z.strictObject({ type: z.enum(["leave", "rotate", "lock", "reset"]) }),
]);
export const event = z.union([
  roster,
  signal,
  z.strictObject({ type: z.literal("pending"), code: pending.shape.code }),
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
