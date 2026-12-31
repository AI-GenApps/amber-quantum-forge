import { readdirSync } from "node:fs";
import { pairGames, validateView, views } from "@repo/duo-protocol";
import {
  decode,
  type PictureFrame,
  pictureKey,
  project,
  type StreamGame,
  streams,
} from "@repo/duo-protocol/stream";
import { createRng } from "@web-games/kit";
import { createMatchRunner, type GameCore } from "@web-games/two-player-core";

export const liveGames = pairGames.filter(streams);
const ids = readdirSync("../two-player-core/src/games");
function merit(f: PictureFrame) {
  switch (f.game) {
    case "splat-race":
      return -Math.abs(f.view.remaining - 900);
    case "spot-kicks":
      return f.view.phase === "result" ? 2 : 0;
    case "hammer-strike":
      return f.view.p1.phase === "result" ? 1 : 0;
    case "snow-fight":
    case "cannon-duel":
    case "putt-shot":
    case "mini-golf":
    case "power-kick-golf":
      return f.view.stage === "flight" && f.view.trail.length > 5 ? 1 : 0;
    case "sling-puck":
      return f.view.stage === "slide" ? 1 : 0;
    case "flick-soccer":
      return f.view.phase === "slide" ? 1 : 0;
    case "hoop-flap":
      return f.view.p1.ring.active && f.view.p2.ring.active ? 1 : 0;
    case "castle-smash":
      return f.view.p1.incoming.length + f.view.p2.incoming.length;
    case "critter-stack":
    case "wobble-stack":
      return f.view.phase === "turn" ? f.view.pieces.length : -1;
    case "bag-toss":
      return f.view.bags.filter((b) => !b.hole).length;
    case "block-hop":
      return f.view.pads.p1.points + f.view.pads.p2.points;
    case "rock-paper-scissors":
      return f.view.revealed ? 1 : 0;
    case "table-tennis":
      return f.view.ball ? 100 - Math.abs(f.view.ball.y - 54) : 0;
    case "beetle-ball":
      return -Math.abs(f.view.ball.y - 80);
    default:
      return 0;
  }
}
export async function play(game: StreamGame) {
  const id = ids.find((name) => name.replace(/^\d+-/, "") === game);
  const module: { core: GameCore<unknown, unknown, unknown>; [key: string]: unknown } =
    await import(`@web-games/two-player-core/games/${id}`);
  const { core } = module;
  const factory = Object.entries(module).find(([key]) => /^create\w+Bot$/.test(key))?.[1];
  const bot: typeof core.bot =
    typeof factory === "function" && factory !== module.createPuttBot ? factory() : core.bot;
  const runner = createMatchRunner({ core, seed: 4, mode: "bot", level: 1, makeRng: createRng });
  const rng = createRng(7);
  const samples: PictureFrame[] = [];
  let last = "",
    bytes = 0,
    phaseBefore = "";
  runner.begin();
  for (let i = 0; i < 36000; i++) {
    const { match, tick } = runner.state();
    const { phase, round, countdown, scores, winner } = match;
    const view = runner.view("p1");
    if (tick % 6 === 0 || phase !== phaseBefore) {
      phaseBefore = phase;
      const validated = validateView(game, view, views);
      if (!validated.success) throw Error(`Invalid phone view for ${game} at ${tick}`);
      const frame = project(
        game,
        "0".repeat(64),
        { phase, round, countdown, scores, winner, revision: 0, tick, view: validated.data },
        () => runner.view("p2"),
      );
      if (!frame) throw Error(`Invalid ${game} at ${tick}`);
      const raw = JSON.stringify(frame);
      if (
        /"(seed|sequence|press|sight|rivalSight|throwSeed|pull|charge|preview|aims|telegraphs|queued|stick|want|hover|targetX|aimAngle|lastOwn|past|history|secret)":/.test(
          raw,
        )
      )
        throw Error(`Private field in ${game}`);
      if (
        frame.game === "splat-race" &&
        view &&
        typeof view === "object" &&
        "board" in view &&
        view.board instanceof Uint8Array &&
        view.board.join("") !== frame.view.board
      )
        throw Error("Paint grid changed");
      if (raw.length + 3 > 8192 || JSON.stringify(decode(JSON.parse(raw))) !== raw)
        throw Error(`Invalid wire frame ${game} at ${tick}`);
      if (phase === "playing") {
        const key = pictureKey(frame);
        {
          const dirty = {
            ...frame,
            view: JSON.parse(
              JSON.stringify(frame.view, (_, v: unknown) =>
                v && typeof v === "object" && !Array.isArray(v) ? { ...v, secret: 42 } : v,
              ),
            ),
          };
          const clean = decode(dirty);
          if (clean && JSON.stringify(clean) !== raw) throw Error(`Undeclared fields in ${game}`);
        }
        if (key !== last) bytes += raw.length + 3;
        last = key;
        samples.push(frame);
      }
      if (phase === "match-end") {
        const score = (i: number) => merit(samples[i]!) - Math.abs(i / samples.length - 0.52);
        const middle =
          samples[samples.reduce((best, _, i) => (score(i) > score(best) ? i : best), 0)]!;
        return { middle, final: frame, bytes: Math.round((bytes * 600) / samples.length) };
      }
    }
    if (phase === "playing") {
      const action = bot?.pick(view, rng, 3);
      if (action && core.isLegal(runner.state().game, "p1", action)) runner.submit("p1", action);
    }
    runner.tick();
  }
  throw Error(`Unfinished match: ${game}`);
}
