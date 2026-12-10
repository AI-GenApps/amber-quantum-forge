import { LudoApi, type LudoMode } from "./api";
import { flagInt, flagString, type ParsedArgs } from "./args";
import { PlayerAuth, signUpPlayer } from "./auth";
import type { Ctx } from "./context";
import { DriveError, drive } from "./play";
import { parseStrategy } from "./strategy";

export interface SmokeResult {
  ok: boolean;
  matchId?: string;
  winnerSeat?: number;
  actions?: number;
  rolls?: number;
}

/**
 * Headless end-to-end check against a live backend: two fresh anonymous players
 * create + join a 2-seat room and play it to a finished match with a winner.
 * Throws (so the CLI exits non-zero) on any failure.
 */
export async function runSmoke(ctx: Ctx, parsed: ParsedArgs): Promise<SmokeResult> {
  const mode = (flagString(parsed, "mode") ?? "classic") as LudoMode;
  const strategy = parseStrategy(flagString(parsed, "strategy") ?? "aggressive");
  const verbose = parsed.flags.verbose === true;
  const suffix = Math.floor(ctx.rng() * 36 ** 4).toString(36);
  const step = (line: string) => ctx.out(`[smoke] ${line}`);

  step(`base=${ctx.baseUrl} env=${ctx.env} mode=${mode} strategy=${strategy}`);
  const names = [`smoke-a-${suffix}`, `smoke-b-${suffix}`];
  const apis: LudoApi[] = [];
  for (const name of names) {
    const player = await signUpPlayer(ctx, name);
    const api = new LudoApi(ctx, new PlayerAuth(ctx, name));
    await api.auth.gameToken(ctx.env);
    apis.push(api);
    step(`player ${name} created (subject ${player.subject.slice(0, 6)}..., session ok)`);
  }
  const wallets = await Promise.all(apis.map((api) => api.wallet()));
  step(
    `wallets readable: ${wallets.map((wallet) => `${wallet.coins}c/${wallet.diamonds}d`).join(", ")}`,
  );

  const created = await apis[0].createRoom(mode, 2);
  step(`room ${created.room.room_code} created by ${names[0]} (status=${created.room.status})`);
  const joined = await apis[1].joinRoom(created.room.room_code);
  const matchId = joined.match_state.match_id;
  if (joined.match_state.status !== "active") {
    throw new Error(`Expected an active match after join, got ${joined.match_state.status}`);
  }
  step(
    `${names[1]} joined; match ${matchId} active with ${joined.match_state.players.length} seats`,
  );
  const room = await apis[0].getRoom(created.room.room_code);
  if (room.status !== "matched" || room.match_id !== matchId) {
    throw new Error(`Room did not report matched/${matchId} (status=${room.status})`);
  }
  step("room reports matched with the same match id");

  const every = flagInt(parsed, "progress-every") ?? 25;
  const result = await drive(
    ctx,
    matchId,
    apis.map((api) => ({ api, strategy })),
    {
      until: { kind: "end" },
      maxSeconds: flagInt(parsed, "max-seconds") ?? 900,
      pollMs: 500,
      onAction: (line, number) => {
        if (verbose || number % every === 0) step(`#${number} ${line}`);
      },
    },
  ).catch((error: unknown) => {
    if (error instanceof DriveError) {
      const mover = error.state.players[error.state.current_player_index];
      const finished = mover?.tokens.filter((token) => token.path_position >= 57).length ?? 0;
      step(
        `FAIL match ${matchId} after ${error.actions} actions; last command: ${error.lastCommand}; state before it: phase=${error.state.phase} mover tokens=${JSON.stringify(mover?.tokens.map((token) => token.path_position))} (${finished} already finished), winner_order=${JSON.stringify(error.state.winner_order)}; deadline_at=${error.state.deadline_at ?? "-"} updated_at=${error.state.updated_at} now=${new Date(ctx.now()).toISOString()}`,
      );
    }
    throw error;
  });
  if (result.reason !== "finished") {
    throw new Error(`Match did not finish (${result.reason}) after ${result.actions} actions`);
  }
  const winnerSeat = result.state.winner_order[0];
  if (winnerSeat === undefined) throw new Error("Match finished without a winner");
  const winner = result.state.players.find((player) => player.seat === winnerSeat);
  step(
    `match ${matchId} finished: winner seat ${winnerSeat} (${winner?.color}) = ${names[winnerSeat] ?? "?"}; winner order ${result.state.winner_order.join(" > ")}; ${result.actions} actions, ${result.rolls} rolls`,
  );
  const reread = await apis[1].getMatch(matchId);
  if (reread.status !== "finished") throw new Error(`Re-read shows status ${reread.status}`);
  step("re-read by the second player confirms status=finished");
  step("PASS");
  return { ok: true, matchId, winnerSeat, actions: result.actions, rolls: result.rolls };
}
