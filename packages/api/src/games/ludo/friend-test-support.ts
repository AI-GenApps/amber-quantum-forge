import { randomUUID } from "node:crypto";
import { applyMove, type LudoReplayEvent, pathLength, rollDice } from "./engine";
import { friendAction } from "./friend-actions";
import { friendsTable, type TableInput } from "./friends-table-service";
import { appendEvents, reconstructEngineState } from "./match-view";
import { reclaimSeat } from "./reclaim";
import { surrenderMatch } from "./seat-commands";
import { getMatchState, processCommand } from "./service";
import type { LudoServiceDependencies } from "./service-types";
import { type LudoStore, ludoMatchScope } from "./store";

export async function tableGame(store: LudoStore, count = 2) {
  const id = randomUUID(),
    host = randomUUID();
  const call = async (subject: string, action: string, extra: Partial<TableInput> = {}) =>
    (await friendsTable(store, "debug", subject, { ...extra, action, id })).tables[0];
  let view = await call(host, "create");
  const people = [host, ...Array.from({ length: count - 1 }, () => randomUUID())];
  for (const guest of people.slice(1)) {
    const pending = await call(guest, "request", { code: view.code });
    view = await call(host, "approve", { ...(await call(host, "read")), key: pending.key });
  }
  for (const person of people) view = await call(person, "ready", view);
  const { matchId } = await call(host, "start", view);
  if (!matchId) throw new Error("Missing match");
  const read = async () => (await getMatchState(store, "debug", host, matchId)).matchState;
  const seats = (await read()).players.map((p) => p.subject);
  return {
    matchId,
    read,
    seats,
    table: () => call(host, "read"),
    act: (seat: number, action: string, revision?: number, target?: number) =>
      friendAction(store, "debug", seats[seat], matchId, { action, revision, seat: target }),
    leave: (seat: number) => surrenderMatch(store, "debug", seats[seat], matchId, randomUUID()),
    back: (seat: number) => reclaimSeat(store, "debug", seats[seat], matchId, randomUUID(), {}),
    roll: (seat: number, roll = 1) =>
      processCommand(
        store,
        "debug",
        seats[seat],
        { matchId, type: "roll_dice", idempotencyKey: randomUUID() },
        { diceSource: { rollDie: () => roll } },
      ),
  };
}

export async function lastMove(
  store: LudoStore,
  matchId: string,
  winner: string,
  deps: LudoServiceDependencies = {},
  stopAtFirst = false,
) {
  const { subject, tokenId } = await store.transact(
    "debug",
    async (state) => {
      const row = state.matches.find((m) => m.matchId === matchId);
      if (!row) throw new Error("Missing match");
      const players = state.players
        .filter((s) => s.matchId === matchId)
        .sort((a, b) => a.seat - b.seat);
      let game = reconstructEngineState(row, players, state.events);
      const events: LudoReplayEvent[] = [];
      const home = pathLength(game.ruleset);
      for (let i = 0; i < 1000; i++) {
        const player = game.players[game.currentPlayerIndex];
        const token = player.tokens.find((t) => t.pathPosition < home);
        if (!token) {
          const pass = rollDice(game, { rollDie: () => 1 });
          events.push(...pass.events);
          game = pass.state;
          continue;
        }
        const roll =
          !game.winnerOrder.length && player.subject !== winner
            ? 1
            : token.pathPosition < 0
              ? 6
              : Math.min(5, home - token.pathPosition);
        const rolled = rollDice(game, { rollDie: () => roll });
        events.push(...rolled.events);
        game = rolled.state;
        if (game.phase !== "awaitingMove") continue;
        const moved = applyMove(game, token.id);
        if (moved.state.phase === "finished" || (stopAtFirst && moved.state.winnerOrder.length)) {
          row.currentTurnSeat = player.seat;
          row.phase = "awaiting_move";
          row.revision++;
          appendEvents(state, row, events, new Date().toISOString());
          return { subject: player.subject, tokenId: token.id };
        }
        events.push(...moved.events);
        game = moved.state;
      }
      throw new Error("No finish");
    },
    ludoMatchScope(matchId),
  );
  const idempotencyKey = randomUUID();
  return () =>
    processCommand(
      store,
      "debug",
      subject,
      { matchId, type: "move_token", tokenId, idempotencyKey },
      deps,
    );
}

export async function placedGame(store: LudoStore, count: number) {
  const game = await tableGame(store, count);
  await (await lastMove(store, game.matchId, game.seats[0], {}, true))();
  await game.leave(0);
  await store.transact(
    "debug",
    async (state) => {
      const p = state.matches.find((m) => m.matchId === game.matchId)?.friendPause;
      if (!p) throw new Error("Missing presence");
      p.seen[0] = 0;
    },
    ludoMatchScope(game.matchId),
  );
  return game;
}
