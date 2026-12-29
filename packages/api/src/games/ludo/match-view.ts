/// Pure, storage-shape helpers shared between `service.ts`'s command path
/// and its read paths (`getMatchState`/`getMatchView`/`publishMatchView`):
/// converting a `ludo_events` row into the contract-level `LudoEvent`
/// shape, loading the most recent window of those rows for a match, and
/// reconstructing the wire-level `LudoMatchState` (either directly, for a
/// still-`"waiting"` match, or via full event replay through the pure TS
/// engine). Split out of `service.ts` (task 22) purely to keep that file
/// under the repo's per-file line limit — these functions have no
/// transaction or fan-out concerns of their own.
import { timeSpan } from "@repo/db";
import type {
  LudoEnvironment,
  LudoEvent,
  LudoMatchView,
  LudoMatchState as WireMatchState,
} from "./contracts";
import { LUDO_APP_ID, LUDO_MATCH_VIEW_EVENT_LIMIT } from "./contracts";
import {
  createMatchState,
  type LudoMatchState as EngineMatchState,
  eventFromJson,
  eventToJson,
  LUDO_MIN_SEATS,
  LUDO_RULESETS_BY_ID,
  type LudoReplayEvent,
  ludoColorLayoutFor,
  ludoSeatColors,
  replay,
} from "./engine";
import { LudoMatchNotJoinableError } from "./errors";
import { friendControls } from "./friend-pause";
import { rosterPersonas } from "./seat-identity";
import type { LudoServiceDependencies } from "./service-types";
import {
  type LudoEventRow,
  type LudoMatchRow,
  type LudoPlayerRow,
  type LudoState,
  type LudoStore,
  ludoMatchScope,
} from "./store";

/** Maps an engine replay event's `type` to the `ludo_events.event_type` column value. */
const WIRE_EVENT_TYPE: Record<LudoReplayEvent["type"], string> = {
  diceRolled: "dice_rolled",
  tokenMoved: "token_moved",
  tokenCaptured: "token_captured",
  tokenFinished: "token_finished",
  turnForfeited: "turn_forfeited",
  matchFinished: "match_finished",
  turnTimedOut: "turn_timed_out",
  seatForfeited: "seat_forfeited",
  matchAbandoned: "match_abandoned",
};

/** Maps the engine's internal phase names to the wire contract's phase names. */
export const ENGINE_PHASE_TO_WIRE: Record<EngineMatchState["phase"], WireMatchState["phase"]> = {
  awaitingRoll: "awaiting_roll",
  awaitingMove: "awaiting_move",
  finished: "finished",
};

/**
 * Converts one `ludo_events` row into the contract-level `LudoEvent` shape
 * (task 22). `LudoEventRow` has no durable event id of its own, so one is
 * synthesized as `${matchId}:${sequence}` — stable and unique per match.
 *
 * `token_captured` is a documented simplification: the engine's
 * `tokenCaptured` event (see `engine-model.ts`) does not carry the
 * capturing token's id, only the captured seat/token and the capturing
 * seat (`byseat`) — so `tokenId` here mirrors `capturedTokenId` rather than
 * the capturing token's own id, until a future engine change records it.
 */
function contractEventFromRow(row: LudoEventRow): LudoEvent {
  const base = {
    eventId: `${row.matchId}:${row.sequence}`,
    matchId: row.matchId,
    sequence: row.sequence,
    createdAt: row.createdAt,
  };
  const engineEvent = eventFromJson(row.payload as Record<string, unknown>);
  switch (engineEvent.type) {
    case "diceRolled":
      return { type: "dice_rolled", ...base, seat: engineEvent.seat, roll: engineEvent.roll };
    case "tokenMoved":
      return {
        type: "token_moved",
        ...base,
        seat: engineEvent.seat,
        tokenId: engineEvent.tokenId,
        fromPathPosition: engineEvent.from,
        toPathPosition: engineEvent.to,
      };
    case "tokenCaptured":
      return {
        type: "token_captured",
        ...base,
        seat: engineEvent.byseat,
        tokenId: engineEvent.tokenId,
        capturedSeat: engineEvent.seat,
        capturedTokenId: engineEvent.tokenId,
      };
    case "tokenFinished":
      return {
        type: "token_finished",
        ...base,
        seat: engineEvent.seat,
        tokenId: engineEvent.tokenId,
      };
    case "turnForfeited":
      return {
        type: "turn_forfeited",
        ...base,
        seat: engineEvent.seat,
        reason: engineEvent.reason,
      };
    case "matchFinished":
      return { type: "match_finished", ...base, winnerOrder: [...engineEvent.winnerOrder] };
    case "turnTimedOut":
      return { type: "turn_timed_out", ...base, seat: engineEvent.seat };
    case "seatForfeited":
      return { type: "seat_forfeited", ...base, seat: engineEvent.seat };
    case "matchAbandoned":
      return { type: "match_abandoned", ...base };
  }
}

/**
 * The most recent `LUDO_MATCH_VIEW_EVENT_LIMIT` `ludo_events` rows for
 * `matchId` in `state`, oldest first, converted to the contract-level
 * `LudoEvent` shape. Shared by `publishMatchView` and `getMatchView` so the
 * Firestore mirror and the polling fallback always carry the identical
 * event window.
 */
export function recentEventsFrom(
  state: { events: readonly LudoEventRow[] },
  matchId: string,
): LudoEvent[] {
  return state.events
    .filter((e) => e.matchId === matchId)
    .sort((a, b) => a.sequence - b.sequence)
    .slice(-LUDO_MATCH_VIEW_EVENT_LIMIT)
    .map(contractEventFromRow);
}

/** `recentEventsFrom` over a fresh match-scoped read of `matchId`. */
export async function loadRecentEvents(
  store: LudoStore,
  environment: LudoEnvironment,
  matchId: string,
): Promise<LudoEvent[]> {
  return store.read(
    environment,
    async (state) => recentEventsFrom(state, matchId),
    ludoMatchScope(matchId),
  );
}

/**
 * Builds the wire-shaped `LudoMatchState` for a match row: while `"waiting"`
 * (roster incomplete), reports the joined seats with empty token lists;
 * once seats are full, reconstructs the full engine state by replay and
 * projects it onto the wire shape (which is a superset of the engine's:
 * `matchId`/`environment`/`mode`/`status`/`deadlineAt`/`updatedAt` come from
 * the row, everything else from the reconstructed state).
 */
export function publicStateFor(
  state: { players: readonly LudoPlayerRow[]; events: readonly LudoEventRow[] },
  row: LudoMatchRow,
): WireMatchState {
  const playerRows = state.players
    .filter((p) => p.matchId === row.matchId)
    .sort((a, b) => a.seat - b.seat);
  const personas = rosterPersonas(playerRows);

  if (row.status === "waiting") {
    const seatColors = ludoSeatColors(row.seatCount, ludoColorLayoutFor(row.createdAt));
    return {
      matchId: row.matchId,
      environment: row.environment,
      mode: row.mode,
      status: row.status,
      players: playerRows.map((p) => ({
        seat: p.seat,
        subject: p.subject ?? "",
        displayName: personas.get(p.seat)?.name ?? null,
        avatarId: personas.get(p.seat)?.avatarId ?? null,
        color: seatColors[p.seat],
        tokens: [],
        captureCount: 0,
      })),
      currentPlayerIndex: 0,
      phase: "awaiting_roll",
      currentRoll: null,
      consecutiveSixes: 0,
      winnerOrder: [],
      deadlineAt: row.turnDeadlineAt,
      updatedAt: row.updatedAt,
    };
  }

  const engineState = reconstructEngineState(row, playerRows, state.events);
  return {
    matchId: row.matchId,
    environment: row.environment,
    mode: row.mode,
    status: row.status as WireMatchState["status"],
    players: engineState.players.map((p) => {
      const persona = personas.get(p.seat);
      return {
        seat: p.seat,
        subject: p.subject,
        displayName: persona?.name ?? null,
        avatarId: persona?.avatarId ?? null,
        color: p.color,
        tokens: p.tokens.map((t) => ({ id: t.id, pathPosition: t.pathPosition })),
        captureCount: p.captureCount,
      };
    }),
    currentPlayerIndex: engineState.currentPlayerIndex,
    phase: ENGINE_PHASE_TO_WIRE[engineState.phase],
    currentRoll: engineState.currentRoll,
    consecutiveSixes: engineState.consecutiveSixes,
    ...(row.friendTableId
      ? { friendTableId: row.friendTableId, friendControls: friendControls(row, playerRows) }
      : {}),
    winnerOrder: [...engineState.winnerOrder],
    deadlineAt: row.turnDeadlineAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Reconstructs the current engine `LudoMatchState` for an active/finished
 * match: the initial roster/ruleset (colors and pre-released tokens are a
 * pure function of the ruleset, seat order and the match's creation time) replayed through every
 * `ludo_events` row recorded so far, in `sequence` order. This — not a
 * persisted state blob — is the source of truth for token positions,
 * mirroring `parity.test.ts`'s use of `replay()` against fixture event
 * logs.
 */
export function reconstructEngineState(
  row: LudoMatchRow,
  sortedPlayerRows: readonly LudoPlayerRow[],
  eventRows: readonly LudoEventRow[],
): EngineMatchState {
  const base = LUDO_RULESETS_BY_ID[row.mode];
  const ruleset = row.friendTableId ? { ...base, skipPlacedBonus: true } : base;
  const subjects = sortedPlayerRows.map((p) => p.subject);
  if (subjects.length < LUDO_MIN_SEATS || subjects.some((s) => s === null)) {
    throw new LudoMatchNotJoinableError("Match roster is incomplete");
  }
  // Colors are not persisted per player: they are re-derived from the roster
  // on every read, so a match must be dealt the layout it was created under
  // (a 2-player match created before the opposite-corner change stays
  // red/green; its replayed captures depend on it).
  const initial = createMatchState({
    ruleset,
    subjects: subjects as string[],
    layout: ludoColorLayoutFor(row.createdAt),
  });
  const events = eventRows
    .filter((e) => e.matchId === row.matchId)
    .sort((a, b) => a.sequence - b.sequence)
    .map((e) => eventFromJson(e.payload as Record<string, unknown>));
  return replay(events, { ruleset, initialPlayers: initial.players });
}

/**
 * Seats that have left `matchId`, from its `seat_forfeited` events:
 * `forfeited` holds all of them, `surrendered` only those that quit.
 */
export function seatExits(
  events: readonly LudoEventRow[],
  matchId: string,
): { forfeited: Set<number>; surrendered: Set<number> } {
  const forfeited = new Set<number>();
  const surrendered = new Set<number>();
  for (const event of events) {
    if (event.matchId !== matchId || event.eventType !== "seat_forfeited") continue;
    const payload = event.payload as { seat: number; reason?: string };
    forfeited.add(payload.seat);
    if (payload.reason === "surrender") surrendered.add(payload.seat);
  }
  return { forfeited, surrendered };
}

/** Appends `events` to `ludo_events` starting at the next unused `sequence` for this match. */
export function appendEvents(
  state: LudoState,
  row: LudoMatchRow,
  events: readonly LudoReplayEvent[],
  nowIso: string,
): void {
  const existingSequences = state.events
    .filter((e) => e.matchId === row.matchId)
    .map((e) => e.sequence);
  let sequence = existingSequences.length ? Math.max(...existingSequences) + 1 : 0;
  for (const event of events) {
    state.events.push({
      matchId: row.matchId,
      environment: row.environment,
      sequence,
      eventType: WIRE_EVENT_TYPE[event.type],
      payload: eventToJson(event),
      createdAt: nowIso,
    });
    sequence += 1;
  }
}

/**
 * Fetches a fresh `LudoMatchView` and calls `dependencies.matchViewPublisher`
 * (task 22) — a strict no-op when no publisher was supplied, matching
 * `NullMatchViewPublisher` without needing to construct one. Always called
 * *after* the triggering `store.transact()` has already resolved (returned
 * or thrown past this point means the state change already committed), and
 * always catches and logs its own errors: a fanout failure (Firestore outage,
 * network error, ...) must never surface as a command error — the polling
 * route (`getMatchView`) remains the ground truth regardless of whether
 * this publish ever lands.
 */
export async function publishMatchView(
  store: LudoStore,
  environment: LudoEnvironment,
  matchState: WireMatchState,
  dependencies: LudoServiceDependencies,
  knownRecentEvents?: LudoEvent[],
): Promise<void> {
  const publisher = dependencies.matchViewPublisher;
  if (!publisher) return;
  try {
    // Callers that already hold the post-commit event window pass it in,
    // saving a second database round trip per published change.
    const recentEvents =
      knownRecentEvents ?? (await loadRecentEvents(store, environment, matchState.matchId));
    const view: LudoMatchView = {
      matchId: matchState.matchId,
      environment,
      matchState,
      recentEvents,
      publishedAt: new Date().toISOString(),
    };
    await timeSpan("publish", () =>
      publisher.publish(LUDO_APP_ID, environment, matchState.matchId, view),
    );
  } catch (error) {
    // Best-effort fan-out only — see this function's doc comment. Reported, never swallowed
    // silently: a failing mirror (Firestore outage, wrong credentials) must show up in the logs.
    console.error(
      JSON.stringify({
        event: "ludo_match_view_publish_failed",
        environment,
        matchId: matchState.matchId,
        name: error instanceof Error ? error.name : typeof error,
        message: (error instanceof Error ? error.message : String(error)).slice(0, 500),
      }),
    );
  }
}
