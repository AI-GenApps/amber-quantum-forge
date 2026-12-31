import { z } from "zod";
import { arenas } from "./arenas";
import { count, type Snapshot, scores, seat, snapshot, token, winner } from "./index";
import { lanes } from "./lanes";
import { shots } from "./shots";
import { sports } from "./sports";

const n = z.number(),
  flag = z.boolean();
const coord = n.transform((v) => Math.round(v * 100) / 100);
const point = z.object({ x: coord, y: coord });
const body = point.extend({ vx: coord, vy: coord });
const team = z.object({ field: body, keeper: body });
const driver = point.extend({ heading: coord, speed: coord, lap: count });
const racer = z.object({ s: n, laps: count, speed: n, spinning: flag });
const base = { you: z.literal("p1"), tick: count };
const table = {
  ...base,
  turn: seat,
  yourTurn: flag,
  stage: z.enum(["aim", "place", "slide", "beat", "roll", "over"]),
  stageAge: count,
  left: scores,
  winner,
  draw: flag,
};
const pick = z.enum(["rock", "paper", "scissors"]).nullable();
const choices = z.object({
  locked: z.tuple([flag, flag]),
  beat: count,
  revealed: z.object({ p1: pick, p2: pick }).nullable(),
});
const games = {
  ...arenas,
  ...sports,
  ...lanes,
  ...shots,
  "air-hockey": z.object({
    ...base,
    puck: body,
    own: point.extend({ held: flag }),
    rival: point,
    serve: seat,
    lastTouch: seat.nullable(),
    scorer: seat.nullable(),
    events: z.array(z.enum(["paddle", "wall", "goal", "reserve"])).max(4),
  }),
  "mini-soccer": z.object({
    ...base,
    ball: body,
    own: team,
    rival: team,
    goals: z.object({ own: count, rival: count }),
    timeLeft: n.transform(Math.ceil),
    overtime: flag,
    paused: flag,
    ended: flag,
    events: z.array(z.enum(["kick", "wall", "goal", "whistle"])).max(4),
  }),
  "circuit-cars": z.object({
    ...base,
    me: driver,
    rival: driver,
    place: count,
    result: winner,
    left: n.transform((ticks) => Math.ceil(ticks / 60) * 60),
  }),
  "track-racers": z.object({
    ...base,
    cars: z.object({ p1: racer, p2: racer }),
    heat: n,
    spin: n,
    throttle: flag,
    winner,
  }),
  "pool-8": z.object({
    ...table,
    shotNo: count,
    balls: z
      .array(
        body.extend({ id: count, group: z.enum(["own", "rival", "cue", "black"]), potted: flag }),
      )
      .length(16),
  }),
  carrom: z.object({
    ...table,
    strikeNo: count,
    pieces: z
      .array(body.extend({ id: count, kind: z.enum(["queen", "puck"]), own: flag, down: flag }))
      .length(19),
    queen: z.object({ status: z.enum(["board", "pending", "covered"]), by: seat.nullable() }),
    striker: body.nullable(),
  }),
  "rock-paper-scissors": choices.refine((v) => !v.revealed || v.beat === 0),
};
export type StreamGame = keyof typeof games;
export function streams(game: unknown): game is StreamGame {
  return typeof game === "string" && Object.hasOwn(games, game);
}
const header = snapshot
  .omit({ revision: true, view: true })
  .extend({ matchId: token, game: z.string(), view: z.unknown() });
type Picture<G extends StreamGame> = Omit<z.infer<typeof header>, "game" | "view"> & {
  game: G;
  view: z.infer<(typeof games)[G]>;
};
export type PictureFrame = { [G in StreamGame]: Picture<G> }[StreamGame];
export function decode(raw: unknown) {
  const result = header.safeParse(raw);
  if (!result.success || !streams(result.data.game)) return;
  const view = games[result.data.game].safeParse(result.data.view);
  if (view.success) return { ...result.data, view: view.data } as PictureFrame;
}
export function project(
  game: StreamGame,
  matchId: string,
  state: Snapshot,
  second?: () => unknown,
) {
  let view = state.view;
  if (game === "rock-paper-scissors") {
    const v = z
      .object({
        own: pick,
        rivalLocked: flag,
        beat: count,
        phase: z.enum(["pick", "reveal", "done"]),
        revealed: choices.shape.revealed,
      })
      .safeParse(view);
    if (!v.success) return;
    const { own, rivalLocked, beat, phase, revealed } = v.data;
    view = {
      locked: [own !== null, rivalLocked],
      beat,
      revealed: phase === "pick" ? null : revealed,
    };
  }
  if (Object.hasOwn(lanes, game)) view = { p1: view, p2: second?.() };
  const { revision: _, ...rest } = state;
  return decode({ ...rest, game, matchId, view });
}

export function pictureKey(frame: PictureFrame) {
  return JSON.stringify({
    ...frame,
    tick: undefined,
    countdown: Math.ceil(frame.countdown / 60),
    view: {
      ...frame.view,
      tick:
        (frame.game === "bag-toss" && frame.view.phase === "slide") ||
        (frame.game === "cup-toss" && frame.view.phase === "flight")
          ? frame.tick
          : undefined,
      stageAge: undefined,
    },
  });
}
