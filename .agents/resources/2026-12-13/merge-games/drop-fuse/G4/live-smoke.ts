/**
 * Drives the real drop-fuse online wiring (createGameOnline) against the real arcade routes of
 * packages/api/scripts/arcade-dev-server.ts (in-memory store, fake e2e.<uid> auth).
 *   bun .agents/resources/2026-12-13/merge-games/drop-fuse/G4/live-smoke.ts http://127.0.0.1:4119
 */
import { applyMove, dailySeed, encodeMoves, newGame } from "@web-games/drop-fuse-core";
import { createMemoryAdapter } from "@web-games/kit";
import { createGameOnline } from "../../../../../apps-games/drop-fuse/src/online/create";
import { createServices } from "../../../../../apps-games/drop-fuse/src/state/services";
import { dropInto } from "../../../../../apps-games/drop-fuse/src/game/run";
import { watchFinishedRuns } from "../../../../../apps-games/drop-fuse/src/online/daily";

const base = process.argv[2] ?? "http://127.0.0.1:4119";
const clock = () => Date.parse("2026-12-13T12:00:00Z");
const services = createServices({ adapter: createMemoryAdapter(), now: clock, randomSeed: () => 1 });
await services.start();
const online = createGameOnline({
  services,
  env: { VITE_API_BASE_URL: base, VITE_ONLINE_FAKE_AUTH: "1" },
  now: clock,
});
console.log("configured:", online.configured);
watchFinishedRuns(services.runs, online);
await online.start();
console.log("sync after start:", online.sync.state.get().status);

let run = services.runs.startDaily();
if (run === null) throw new Error("no daily");
let x = 7;
for (let i = 0; i < 4000 && !run.state.over; i += 1) {
  x = (x * 1103515245 + 12345) & 0x7fffffff;
  run = dropInto(run, x % 5).run;
  services.runs.keep(run);
}
console.log("finished:", run.state.over, "moves:", run.moves.length, "score:", run.state.score);
// Same score as a fresh replay, so the number the server computes can be compared.
let state = newGame(dailySeed("2026-12-13"));
for (const move of run.moves) state = applyMove(state, move).state;
services.runs.finish(run);
await new Promise((resolve) => setTimeout(resolve, 1500));
console.log("daily state:", JSON.stringify(online.daily.state.get()));
const board = await online.leaderboard.fetch("2026-12-13");
console.log("leaderboard:", JSON.stringify(board));
console.log("encoded length:", encodeMoves(run.moves).length, "client score:", state.score);
await online.sync.run();
console.log("sync:", online.sync.state.get().status);
const second = await online.api.getSave();
console.log("cloud save revision:", second?.revision, JSON.stringify(second?.payload));
await online.account.deleteAccount();
console.log("deleted; local bestScore kept:", services.profile.get().save.bestScore);
process.exit(0);
