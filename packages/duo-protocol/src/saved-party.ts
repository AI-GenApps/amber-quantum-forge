import { z } from "zod";
import { pairGames } from "./games";
import { choice, introduction, pendingEvent, roster, signal, support } from "./party-v2";
import { move } from "./table";

const { profile } = introduction.shape;

const id = z.string().regex(/^[a-f0-9]{64}$/);
const count = z.int().nonnegative();
const seat = count.min(1).max(5);
const requestId = id;
const rev = { revision: count, generation: count };
export const savedSupport = { ...support, version: "party-3" } as const;
export const createSaved = z.strictObject({
  version: z.literal(savedSupport.version),
  game: z.literal(support.game),
  adapter: z.literal(support.adapter),
});
export const savedAuth = createSaved.extend({
  type: z.literal("auth"),
  secret: id,
  invite: id.optional(),
  profile,
});
const totals = z.strictObject({ wins: count, losses: count, draws: count, streak: count });
export type Totals = z.infer<typeof totals>;
const result = z
  .strictObject({
    ordinal: count.positive(),
    game: choice,
    finishedAt: count,
    playerIds: z.array(id).min(2).max(5),
    winnerId: id.nullable(),
    source: z.enum(["table", "confirmed", "unconfirmed", "disputed"]),
  })
  .refine(
    (r) =>
      new Set(r.playerIds).size === r.playerIds.length &&
      (r.winnerId === null ||
        (["table", "confirmed"].includes(r.source) && r.playerIds.includes(r.winnerId))),
  );
export type Result = z.infer<typeof result>;
const identity = { sequence: count, hostId: id, ownerId: id };
export const lobbyData = z
  .strictObject({
    type: z.literal("standings"),
    ...identity,
    lastPlayedAt: count.nullable(),
    expiresAt: count,
    lastGame: choice.nullable(),
    players: z.array(z.strictObject({ id, seat, profile, totals })).min(1).max(5),
    headToHead: z
      .strictObject({ playerIds: z.tuple([id, id]), wins: z.tuple([count, count]), draws: count })
      .nullable(),
    recent: z.array(result).max(5),
  })
  .refine((l) => {
    const ids = new Set(l.players.map((p) => p.id));
    return (
      ids.size === l.players.length &&
      ids.has(l.hostId) &&
      ids.has(l.ownerId) &&
      new Set(l.players.map((p) => p.seat)).size === ids.size &&
      (ids.size === 2
        ? l.headToHead?.playerIds.every((v, i) => l.players[i]?.id === v)
        : l.headToHead === null)
    );
  });
export type LobbyData = z.infer<typeof lobbyData>;
const history = z.strictObject({
  type: z.literal("history"),
  requestId,
  scope: z.enum(["room", "pair"]),
  game: choice.optional(),
  before: count.positive().optional(),
});
const historyPage = z.strictObject({
  type: z.literal("historyPage"),
  requestId,
  results: z.array(result).max(20),
  nextBefore: count.positive().nullable(),
});
const receipt = z.strictObject({
  type: z.literal("receipt"),
  matchId: id,
  status: z.enum(["saved", "pending", "expired", "disputed"]),
  ordinal: count.positive().optional(),
});
export type Receipt = z.infer<typeof receipt>;
export const savedRoster = roster.safeExtend({
  ...identity,
  matchId: id.nullable(),
  authorityEpoch: count,
  afterMatchId: id.nullable(),
});
export type SavedRoster = z.infer<typeof savedRoster>;
export const savedCommand = z.discriminatedUnion("type", [
  signal,
  move.extend({ matchId: id }),
  history,
  z.strictObject({ type: z.literal("profile"), profile }),
  z.strictObject({
    type: z.literal("pairReady"),
    game: z.enum(pairGames),
    revision: count,
    afterMatchId: id.nullable(),
  }),
  z.strictObject({ type: z.literal("finish"), matchId: id, game: choice, winnerId: id.nullable() }),
  z.strictObject({ type: z.literal("progress"), matchId: id, move: count.positive() }),
  z.strictObject({ type: z.enum(["select", "suggest"]), game: choice, ...rev }),
  z.strictObject({ type: z.enum(["approve", "deny", "remove"]), id }),
  z.strictObject({ type: z.enum(["rotate", "lock", "resync"]) }),
  z.strictObject({ type: z.enum(["ready", "start", "ack", "pause", "abort", "reset"]), ...rev }),
  z.strictObject({ type: z.literal("abandon"), matchId: id, ...rev }),
  z.strictObject({ type: z.enum(["leaveRoom", "deleteRoom"]), revision: count, requestId }),
]);
export type SavedCommand = z.infer<typeof savedCommand>;
export const savedEvent = z.union([
  savedRoster,
  lobbyData,
  signal,
  historyPage,
  receipt,
  pendingEvent,
  z.strictObject({ type: z.literal("invite"), invite: id }),
  z.strictObject({ type: z.enum(["left", "deleted"]), requestId }),
  z.strictObject({ type: z.literal("capacity") }),
]);
export type SavedEvent = z.infer<typeof savedEvent>;
