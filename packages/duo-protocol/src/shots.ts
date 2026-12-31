import { z } from "zod";
import { seat, winner } from "./index";
import { b, base, moving, n, o, pair, point, points } from "./stream-fields";

const turn = { ...base, turn: seat, yourTurn: b };
const trail = z.array(point).transform((path) => path.slice(-10));
const ridge = o({ center: n, height: n, halfWidth: n });
const landscape = { ...turn, stageAge: n, own: point, rival: point, trail, winner, draw: b };
const details = { name: z.string().max(48), width: n, height: n };
const hill = o({
  ...details,
  plane: z.literal("side"),
  tee: n,
  cup: n,
  heights: z.array(n).max(100),
});
const green = o({
  ...details,
  plane: z.literal("top"),
  tee: point,
  hole: point,
  walls: z.array(o({ a: point, b: point })).max(20),
  bumpers: z.array(point.extend({ r: n })).max(10),
  sand: z.array(point.extend({ w: n, h: n })).max(8),
  gate: o({ y: n, halfWidth: n, thickness: n, minX: n, maxX: n, period: n }).nullable(),
});
const golf = {
  ...turn,
  stage: z.enum(["aim", "flight", "beat", "card", "over"]),
  stageAge: n,
  timeLeft: n,
  holeNo: n,
  holeCount: n,
  suddenDeath: b,
  balls: pair(point.extend({ holed: b })),
  used: points,
  holed: pair(b),
  gateX: n.nullable(),
  trail,
  score: points,
  winner,
};
const putt = o({ ...golf, course: hill });
const zone = z.enum(["L", "C", "R"]).nullable();
const kick = o({
  n,
  kicker: seat,
  kick: zone,
  dive: zone,
  diveInKickerFrame: zone,
  result: z.enum(["goal", "saved", "miss"]),
});
const slide = z.enum(["aim", "slide", "beat", "over"]);
export const shots = {
  "snow-fight": o({
    ...landscape,
    stage: z.enum(["aim", "flight", "beat", "over"]),
    throwNo: n,
    health: points,
    frame: o({ mound: ridge, ownY: n, rivalY: n, rivalX: n }),
    ball: point.nullable(),
    marks: z.array(point.extend({ byYou: b })).max(32),
  }),
  "putt-shot": putt,
  "power-kick-golf": putt,
  "mini-golf": o({ ...golf, course: green }),
  "cannon-duel": o({
    ...landscape,
    stage: z.enum(["angle", "power", "flight", "beat", "over"]),
    shotNo: n,
    ridge,
    wind: n,
    shell: point.nullable(),
    craters: z.array(n).max(32),
  }).transform((v) =>
    v.stage === "angle" || v.stage === "power" ? { ...v, stage: "angle" as const, stageAge: 0 } : v,
  ),
  "flick-soccer": o({
    ...base,
    phase: slide,
    turn: seat,
    myTurn: b,
    aimLeft: n,
    me: z.array(moving).length(5),
    rival: z.array(moving).length(5),
    ball: moving,
    goals: points,
    flicks: points,
    over: b,
  }),
  "sling-puck": o({
    ...turn,
    stage: slide,
    stageAge: n,
    flicks: points,
    pucks: z.array(moving.extend({ id: n, own: b, across: b })).length(8),
    home: points,
    across: points,
    winner,
    draw: b,
  }),
  "spot-kicks": o({
    ...base,
    phase: z.enum(["commit", "reveal", "result"]),
    elapsed: n,
    kickIndex: n,
    replay: b,
    kicker: seat,
    locked: pair(b),
    current: kick.nullable(),
    goals: points,
    winner,
  }).transform((v) => (v.phase === "commit" ? { ...v, current: null } : v)),
};
