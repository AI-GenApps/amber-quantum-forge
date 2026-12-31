import { z } from "zod";
import { count, seat } from "./index";

export const o = z.object,
  b = z.boolean(),
  n = z.number().transform((v) => Math.round(v * 100) / 100);
export const base = { you: z.literal("p1"), tick: count };
export const pair = <T extends z.ZodType>(item: T) => o({ p1: item, p2: item });
export const points = pair(n),
  relative = o({ own: n, rival: n }),
  personal = o({ you: n, rival: n });
const xy = { x: n, y: n };
export const point = o(xy),
  body = { ...xy, vx: n, vy: n },
  moving = o(body);
export const events = z
  .array(
    z.enum([
      "bump",
      "fall",
      "hit",
      "freeze",
      "reset",
      "jump",
      "flip",
      "paddle",
      "wall",
      "brick",
      "crack",
      "score",
      "respawn",
      "rebuild",
      "net",
      "serve",
      "point",
      "out",
      "stuck",
      "post",
      "flipper",
      "drain",
      "dash",
      "goal",
    ]),
  )
  .max(16);
const hull = z.enum(["puff", "bun", "snail", "cub", "wedge", "shell"]);
export const stack = o({
  ...base,
  phase: z.enum(["turn", "settle", "done"]),
  active: seat,
  top: n,
  pieces: z.array(o({ ...xy, id: n, owner: seat, hull, angle: n })).max(24),
  turn: n,
  turnLeft: n,
  dropped: points,
});
export const pad = o({
  x: n,
  dir: n,
  w: n,
  topX: n,
  height: n,
  landed: n,
  drops: n,
  bounces: n,
  points: n,
  busyUntil: n,
  last: o({ kind: z.enum(["trim", "perfect", "miss"]), at: n }).nullable(),
  speed: n,
  ready: b,
});
export const bike = o({
  a: n,
  w: n,
  phase: z.enum(["flat", "up", "landed", "over", "capped", "missed"]),
  upAt: n.nullable(),
  time: n,
  done: b,
  held: n,
});
export const tank = o({
  ball: moving.nullable(),
  waiting: n,
  cooldown: o({ left: n, right: n }),
  count: n,
});
export const fighter = o({ ...body, hp: n, hull: n, turret: n, reload: n, immune: n });
export const crab = o({ ...xy, speed: n });
export const launcher = o({ ...xy, heading: n, readyIn: n, flashLeft: n });
export const frog = o({
  x: n,
  phase: z.enum(["idle", "out", "hold", "back"]),
  len: n,
  hold: n,
  tip: point,
  cooldown: n,
  stun: n,
  ready: b,
});
export const beetle = o({ ...body, stun: n });
export const rag = o({
  x: n,
  h: n,
  vh: n,
  hop: n.nullable(),
  wdir: n,
  recover: n,
  leg: n,
  swinging: b,
  canHop: b,
});
export const wrestler = o({
  x: n,
  lean: n,
  hop: n,
  recover: n,
  down: z.enum(["fall", "head", "drop"]).nullable(),
  free: b,
});
export const tile = o({ col: n, row: n });
export const hopper = tile.extend({ hop: tile.extend({ left: n }).nullable() });
export const car = o({
  ...body,
  a: n,
  w: n,
  facing: n,
  grounded: b,
  canFlip: b,
  lock: n,
  flip: n,
  headCool: n,
  head: point,
});
export const bumper = beetle.extend({ fallen: b });
const flipper = o({ lift: n, down: b, pivot: point, tip: point });
export const end = o({ left: flipper, right: flipper });
export const catcher = beetle.extend({ immune: n, stars: n });
export const player = moving.extend({ carrying: b });
export const penguin = moving.extend({ out: n, immune: n });
export const beach = moving.extend({ dashLeft: n, dashHeading: point, cooldown: n, dash: n });
export const blade = o({
  hand: point,
  blade: o({
    mode: z.enum(["hand", "flight", "stuck", "dropped"]),
    tip: point,
    tail: point,
    timer: n,
  }),
  guard: o({ x1: n, x2: n, y: n }).nullable(),
  targets: z.array(point).max(4),
});
