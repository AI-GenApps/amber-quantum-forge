import { decode } from "@repo/duo-protocol/stream";
import { expect, it } from "vitest";
import { liveGames, play } from "./stream-match";

it.each(liveGames)("validates sampled %s pictures through the result", async (game) => {
  const { bytes } = await play(game);
  console.log(game, bytes, "bytes/min");
  expect(bytes).toBeLessThan(1300000);
});
it("removes both sights and finger movement before a bow release", async () => {
  const { middle } = await play("bullseye-bow");
  const dirty = {
    ...middle,
    view: {
      ...middle.view,
      press: { dx: 1, dy: 3, held: 99 },
      sight: { x: 1, y: 2 },
      rivalSight: { x: 7, y: 8 },
    },
  };
  expect(decode(dirty)).toEqual(middle);
});
it.each([
  "snow-fight",
  "putt-shot",
  "mini-golf",
  "power-kick-golf",
  "flick-soccer",
  "sling-puck",
  "cannon-duel",
  "critter-stack",
  "wobble-stack",
  "shield-fleet",
  "tank-duel",
  "blade-toss",
] as const)("keeps %s unreleased inputs off the wire", async (game) => {
  const { middle } = await play(game);
  const secret = {
    pull: { dx: 4, dy: 8 },
    shot: { power: 5 },
    power: 1,
    holding: true,
    angle: 42,
    marker: 19,
    charge: 4,
    held: { puck: 3 },
    aim: 4,
    preview: [{ x: 1, y: 2 }],
    hover: { targetX: 55 },
    next: "shell",
    aims: { p1: 5, p2: 6 },
    telegraphs: { p1: null, p2: null },
  };
  const view = { ...middle.view, ...secret };
  expect(decode({ ...middle, view })).toEqual(middle);
});
it("keeps all kick and dive choices identical until reveal", async () => {
  const { middle } = await play("spot-kicks");
  if (middle.game !== "spot-kicks" || !middle.view.current) throw Error("Missing kick");
  const view = { ...middle.view, phase: "commit", locked: { p1: true, p2: true } };
  for (const mine of ["L", "C", "R"])
    expect(decode({ ...middle, view: { ...view, mine, history: [view.current] } })?.view).toEqual({
      ...view,
      current: null,
    });
});
it("hides hit strength and both needle positions until the second strike", async () => {
  const { middle } = await play("hammer-strike");
  if (middle.game !== "hammer-strike") throw Error("Missing strike");
  const { p1, p2 } = middle.view;
  const swing = {
    ...p1,
    phase: "swinging",
    struck: true,
    ownHit: null,
    rivalHit: null,
    angle: null,
  };
  for (const ownHit of [0, 40, 100]) {
    const view = {
      p1: { ...swing, ownHit, angle: ownHit },
      p2: { ...p2, phase: "swinging", struck: false },
    };
    expect(decode({ ...middle, view })?.view).toEqual({
      p1: swing,
      p2: { ...view.p2, ownHit: null, rivalHit: null, angle: null },
    });
  }
});
it.each([
  "fish-dash",
  "spike-flap",
  "cab-dash",
  "hoop-flap",
  "castle-smash",
  "reel-race",
] as const)("omits future items and held targets in both %s lanes", async (game) => {
  const { middle } = await play(game);
  if (!("p1" in middle.view)) throw Error("Missing lanes");
  for (const side of ["p1", "p2"] as const) {
    const v = middle.view[side];
    const change = (fields: Record<string, unknown>) => {
      const frame = decode({ ...middle, view: { ...middle.view, [side]: { ...v, ...fields } } });
      if (!frame) throw Error(`Invalid ${game} fixture for ${side}`);
      return frame;
    };
    if ("waves" in v)
      expect(change({ waves: [{ id: 1, start: v.tick + 1, depth: 80, side: "top" }] })).toEqual(
        change({ waves: [] }),
      );
    if ("hits" in v)
      expect(change({ target: 80, rows: [{ id: 2, ahead: 85, blocks: [] }] })).toEqual(
        change({ rows: [] }),
      );
    if ("finish" in v)
      expect(change({ rows: [{ dist: 413, lanes: [1] }] })).toEqual(change({ rows: [] }));
    if ("ring" in v)
      expect(change({ ring: { active: false, x: 20, y: 31 } })).toEqual(
        change({ ring: { active: false, x: 70, y: 12 } }),
      );
    if ("cannon" in v)
      expect(
        change({ cannon: { ...v.cannon, held: true, power: 1, charge: 4, range: 99 } }),
      ).toEqual(middle);
    if ("hook" in v) {
      const hook = { ...v.hook, phase: "aim" };
      expect(change({ hook: { ...hook, angle: 4, x: 2, y: 8 } })).toEqual(change({ hook }));
    }
  }
});

it("conceals the timing of the first Cannon Duel lock until launch", async () => {
  const { middle } = await play("cannon-duel");
  if (middle.game !== "cannon-duel") throw Error("Missing cannon");
  const waiting = (stage: string, stageAge: number) =>
    decode({ ...middle, view: { ...middle.view, stage, stageAge, shell: null, trail: [] } });
  const aiming = waiting("angle", 60);
  expect(aiming).toBeDefined();
  expect(waiting("power", 12)).toEqual(aiming);
  expect(waiting("power", 35)).toEqual(aiming);
});

it.each([
  "tank-duel",
  "blade-toss",
] as const)("strips nested %s targets for both seats", async (game) => {
  const { middle } = await play(game);
  if (middle.game !== "tank-duel" && middle.game !== "blade-toss") throw Error("Missing players");
  const v = middle.view;
  const own = "own" in v ? "own" : "me";
  for (const key of [own, "rival"] as const) {
    const player = key === "own" && "own" in v ? v.own : key === "me" && "me" in v ? v.me : v.rival;
    const view = { ...v, [key]: { ...player, aimAngle: 42, want: 0.9 } };
    expect(decode({ ...middle, view })).toEqual(middle);
  }
});
