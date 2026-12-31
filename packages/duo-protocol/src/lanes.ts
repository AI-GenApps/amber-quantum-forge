import { z } from "zod";
import { seat, winner } from "./index";
import { b, moving, n, o, pair, point, points } from "./stream-fields";

const lane = { you: seat, tick: n };
const side = z.enum(["left", "right"]);
const fish = point.extend({ vx: n });
const hook = point
  .extend({
    phase: z.enum(["aim", "flying", "reel", "return", "locked"]),
    angle: n,
    r: n,
    reel: o({ big: b, pulls: n, need: n }).nullable(),
    lockLeft: n,
  })
  .transform((v) => (v.phase === "aim" ? { ...v, angle: 0, x: 0, y: 0 } : v));
const ring = point
  .extend({ active: b })
  .transform((v) => (v.active ? v : { active: false, x: 0, y: 0 }));
const pad = o({
  lockedFor: n,
  flash: o({
    judgement: z.enum(["perfect", "good", "early", "late", "miss", "wrong"]),
    tick: n,
  }).nullable(),
});
const row = o({ id: n, ahead: n, blocks: z.array(o({ x0: n, x1: n })).max(8) });
const wave = o({ id: n, side: z.enum(["top", "bottom"]), depth: n, start: n });
const hammer = o({
  ...lane,
  swing: n,
  phase: z.enum(["swinging", "result", "done"]),
  struck: b,
  ownHit: n.nullable(),
  rivalHit: n.nullable(),
  angle: n.nullable(),
  totals: points,
}).transform((v) =>
  v.phase === "swinging" ? { ...v, angle: null, ownHit: null, rivalHit: null } : v,
);
export const lanes = {
  "hammer-strike": pair(hammer),
  "flip-runner": pair(
    o({
      ...lane,
      wall: n,
      air: n,
      cool: n,
      alive: b,
      distance: n,
      speed: n,
      zones: z
        .array(
          o({
            id: n,
            wall: n,
            kind: z.enum(["spike", "gap"]),
            start: n,
            end: n,
            ahead: z.number().max(360),
          }),
        )
        .max(8),
      rival: o({ distance: n, alive: b }),
      result: winner,
    }),
  ),
  "mole-pop": pair(
    o({
      ...lane,
      scores: points,
      moles: z
        .array(
          o({
            id: n,
            hole: n,
            kind: z.enum(["mine", "rival"]),
            bornAt: n,
            life: n,
            hitAt: n.nullable(),
          }),
        )
        .max(12),
      winner,
    }),
  ),
  "fish-dash": pair(
    o({
      ...lane,
      x: n,
      stun: n,
      gap: n,
      distance: n,
      hits: n,
      alive: b,
      rows: z
        .array(row)
        .max(10)
        .transform((rows) => rows.filter((r) => r.ahead <= 84)),
      rival: o({ distance: n, gap: n, alive: b }),
      result: winner,
    }),
  ),
  "timber-tap": pair(
    o({
      ...lane,
      segments: z.array(z.enum(["none", "left", "right"])).max(6),
      side,
      chopped: points,
      stun: n,
      ready: b,
      winner,
    }),
  ),
  "cab-dash": pair(
    o({
      ...lane,
      finish: n,
      own: o({ distance: n, speed: n, lane: n, lanePos: n, air: n, rest: n, stumble: n }),
      rows: z
        .array(o({ dist: n, lanes: z.array(n).max(3) }))
        .max(8)
        .transform((rows) => rows.filter((r) => r.dist <= 412)),
      rival: o({ distance: n, speed: n }),
      winner,
    }),
  ),
  "reel-race": pair(
    o({
      ...lane,
      points,
      ready: b,
      fish: z.array(fish.extend({ id: n, big: b })).max(12),
      jelly: z.array(fish).max(4),
      hook,
      result: winner,
    }),
  ),
  "castle-smash": pair(
    o({
      ...lane,
      points,
      goal: n,
      incoming: z
        .array(o({ id: n, type: z.enum(["grunt", "runner", "heavy"]), dist: n, hp: n, wobble: n }))
        .max(24),
      cannon: o({
        reload: n,
        ball: o({ landing: n, eta: n }).nullable(),
        shots: n,
        lastLanding: n.nullable(),
      }),
      rivalReload: n,
      timeLeft: n,
      suddenDeath: b,
    }),
  ),
  "spike-flap": pair(
    o({
      ...lane,
      y: n,
      vy: n,
      alive: b,
      flapAt: n.nullable(),
      ceiling: n,
      floor: n,
      waves: z.array(wave).max(10),
      survival: points,
      result: winner,
    }).transform((v) => ({
      ...v,
      waves: v.waves.filter((w) => w.start <= v.tick && v.tick - w.start < 36),
    })),
  ),
  "hoop-flap": pair(o({ ...lane, ball: moving, ring, baskets: points, winner })),
  "road-dodge": pair(
    o({
      ...lane,
      speed: n,
      lane: n,
      from: n,
      moving: b,
      crashed: b,
      rows: z.array(o({ id: n, mask: n, ticks: z.number().max(90), distance: n })).max(8),
      survival: points,
      result: winner,
    }),
  ),
  "beat-match": pair(
    o({
      ...lane,
      endTick: n,
      notes: z.array(o({ id: n, lane: n, at: n, eta: z.number().max(96) })).max(16),
      lanes: z.tuple([pad, pad]),
      streak: n,
      points,
      result: winner,
    }),
  ),
};
