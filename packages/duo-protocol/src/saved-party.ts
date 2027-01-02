import { contentLanguage, roomStyle, trucoRules } from "./room-settings";
import { publicBoard } from "./tv";

export {
  type ContentLanguage,
  contentLanguage,
  type RoomStyle,
  roomName,
  roomStyle,
  type TrucoRules,
  trucoRules,
} from "./room-settings";

import { z } from "zod";
import { pairGames } from "./games";
import {
  choice,
  credentials,
  introduction,
  pendingEvent,
  roster,
  signal,
  support,
  version,
} from "./party-v2";
import { move, tableView } from "./table";

const { profile } = introduction.shape;

const id = z.string().regex(/^[a-f0-9]{64}$/);
const count = z.int().nonnegative();
const seat = count.min(1).max(5);
const requestId = id;
const rev = { revision: count, generation: count };
export function nextChangeId(last?: string) {
  return (BigInt("0x" + (last ?? "0")) + 1n).toString(16).padStart(64, "0");
}
export const savedSupport = { ...support, version: "party-4" } as const;
export const createSaved = z.strictObject({
  version: z.literal(savedSupport.version),
  game: z.literal(support.game),
  adapter: z.literal(support.adapter),
});
const offeredVersion = z.enum([savedSupport.version, version]);
export const partyOffer = {
  versions: [savedSupport.version, version],
  game: support.game,
  adapter: support.adapter,
} as const;
export const createOffer = createSaved.omit({ version: true }).extend({
  versions: z
    .array(z.enum([savedSupport.version, version, "party-3"]))
    .min(1)
    .max(2)
    .refine((v) => new Set(v).size === v.length),
});
export const offeredCredentials = credentials.extend({ version: offeredVersion, invite: id });
export const savedAuth = createSaved.extend({
  type: z.literal("auth"),
  secret: id,
  invite: id.optional(),
  durable: z.boolean().optional(),
  resumePermit: id.optional(),
  profile,
});
const totals = z.strictObject({ wins: count, losses: count, draws: count, streak: count });
export type Totals = z.infer<typeof totals>;
const status = z.enum(["saved", "pending", "unconfirmed", "disputed"]);
const result = z
  .strictObject({
    matchId: id,
    status,
    ordinal: count.positive(),
    game: choice,
    finishedAt: count,
    playerIds: z.array(id).min(2).max(5),
    winnerId: id.nullable(),
    source: z.enum(["table", "confirmed", "unconfirmed", "disputed"]),
  })
  .refine(
    (r) =>
      (r.source === "unconfirmed"
        ? r.status === "pending" || r.status === "unconfirmed"
        : r.status === (r.source === "disputed" ? "disputed" : "saved")) &&
      new Set(r.playerIds).size === r.playerIds.length &&
      (r.winnerId === null ||
        (["table", "confirmed"].includes(r.source) && r.playerIds.includes(r.winnerId))),
  );
export type Result = z.infer<typeof result>;
const identity = { sequence: count, hostId: id, ownerId: id };
export const lobbyData = z
  .strictObject({
    type: z.literal("standings"),
    settings: roomStyle.extend({ eligible: z.array(id).max(5), seats: z.record(id, seat) }),
    ...identity,
    lastPlayedAt: count.nullable(),
    expiresAt: count,
    lastGame: choice.nullable(),
    players: z.array(z.strictObject({ id, seat, profile, totals })).min(1).max(5),
    headToHead: z
      .strictObject({ playerIds: z.tuple([id, id]), wins: z.tuple([count, count]), draws: count })
      .nullable(),
    recent: z.array(result.refine((r) => r.status === "saved")).max(5),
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
  status,
  ordinal: count.positive().optional(),
});
export type Receipt = z.infer<typeof receipt>;
export const savedRoster = roster.safeExtend({
  participants: z.array(id).min(2).max(5).optional(),
  finalTable: tableView.optional(),
  screen: publicBoard.optional(),
  tv: z.strictObject({ id, canDisconnect: z.boolean() }).optional(),
  lineup: z
    .strictObject({
      players: z.tuple([id, id]),
      waiting: z.array(id).max(3),
      turn: seat.nullable(),
      scores: z.tuple([z.number(), z.number()]).optional(),
    })
    .optional(),
  successorId: id.nullable().optional(),
  ...identity,
  matchId: id.nullable(),
  authorityEpoch: count,
  afterMatchId: id.nullable(),
});
export type SavedRoster = z.infer<typeof savedRoster>;
export const savedCommand = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("sketch"),
    matchId: z.string().length(64),
    round: z.int().min(1).max(10),
    action: z.union([
      z.strictObject({ pick: z.int().min(0).max(2) }),
      z.strictObject({ guess: z.string().min(1).max(40) }),
      z.strictObject({
        base: z.int().nonnegative(),
        ops: z.array(z.int().min(-29).max(1048575)).min(1).max(32),
      }),
    ]),
  }),
  signal,
  z.strictObject({ type: z.literal("pickPlayers"), players: z.tuple([id, id]), ...rev }),
  z.strictObject({
    type: z.literal("editRoom"),
    patch: roomStyle,
    requestId,
    authorityEpoch: count,
  }),
  z.strictObject({ type: z.literal("editMember"), profile, requestId }),
  move.extend({ matchId: id }),
  history,
  z.strictObject({ type: z.literal("gameScores"), requestId, scope: history.shape.scope }),
  z.strictObject({ type: z.enum(["askChange", "keepPlaying"]), matchId: id, requestId, ...rev }),
  z.strictObject({ type: z.literal("profile"), profile }),
  z.strictObject({
    type: z.literal("pairReady"),
    game: z.enum(pairGames),
    revision: count,
    afterMatchId: id.nullable(),
  }),
  z.strictObject({ type: z.literal("noReport"), matchId: id }),
  z.strictObject({
    type: z.literal("finish"),
    matchId: id,
    game: choice,
    winnerId: id.nullable(),
    feed: z.unknown().optional(),
  }),
  z.strictObject({
    type: z.literal("progress"),
    matchId: id,
    move: count.positive(),
    feed: z.unknown().optional(),
  }),
  z.strictObject({
    type: z.enum(["select", "suggest"]),
    game: choice,
    content: contentLanguage.optional(),
    truco: trucoRules.optional(),
    ...rev,
  }),
  z.strictObject({ type: z.enum(["approve", "deny", "remove"]), id }),
  z.strictObject({ type: z.enum(["rotate", "lock", "resync"]) }),
  z.strictObject({ type: z.enum(["ready", "start", "ack", "pause", "abort", "reset"]), ...rev }),
  z.strictObject({ type: z.literal("abandon"), matchId: id, ...rev }),
  z.strictObject({
    type: z.literal("prepareExit"),
    action: z.enum(["leaveRoom", "deleteRoom", "makeHost"]),
    sequence: count.optional(),
    revision: count,
    successorId: id.nullable(),
    requestId,
  }),
  z.strictObject({
    type: z.enum(["leaveRoom", "deleteRoom", "makeHost"]),
    revision: count,
    requestId,
    permit: id,
  }),
]);
export type SavedCommand = z.infer<typeof savedCommand>;
export const inkFrame = z.strictObject({
  type: z.literal("ink"),
  round: z.int(),
  matchId: z.string(),
  seq: z.int(),
  ops: z.array(z.int()).max(6000),
  snapshot: z.boolean(),
  /** A code; each phone words it in its own language. */
  feedback: z.enum(["close", "wrong", "slow"]).optional(),
});
export type InkFrame = z.infer<typeof inkFrame>;
export const savedEvent = z.union([
  inkFrame,
  savedRoster,
  lobbyData,
  z.strictObject({ type: z.literal("settingsResult"), requestId, ok: z.boolean() }),
  signal,
  historyPage,
  z.strictObject({ type: z.literal("readLimited"), requestId, retryMs: count.max(65000) }),
  z.strictObject({
    type: z.literal("roomTools"),
    streaming: z.boolean().optional(),
    hostReady: z.boolean(),
    matchId: id.nullable(),
    change: z.strictObject({ requestId, from: id, declined: z.boolean() }).nullable(),
  }),
  z.strictObject({
    type: z.literal("gameScores"),
    requestId,
    games: z
      .array(
        z.strictObject({
          game: choice,
          wins: z.array(count).max(5),
          draws: count,
          formerWins: z.array(count).optional(),
        }),
      )
      .max(150),
    players: z.array(id).max(5),
  }),
  receipt,
  pendingEvent,
  z.strictObject({ type: z.literal("invite"), invite: id }),
  z.strictObject({ type: z.enum(["left", "deleted"]), requestId }),
  z.strictObject({ type: z.literal("exitPermit"), requestId, permit: id, closes: z.boolean() }),
  z.strictObject({ type: z.literal("exitRejected"), requestId }),
  z.strictObject({ type: z.literal("retryFinish"), matchId: id }),
  z.strictObject({ type: z.literal("answerClosed"), question: z.int().min(1).max(10) }),
  z.strictObject({ type: z.literal("capacity") }),
]);
export type SavedEvent = z.infer<typeof savedEvent>;
