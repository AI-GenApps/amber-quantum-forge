import { FLIP_TICKS } from "@web-games/two-player-core/games/21-flip-runner";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import {
  clingX,
  corridorFrame,
  flightProgress,
  metres,
  RUN_Y,
  runLabel,
  runnerX,
  speedShare,
  VIEW_H,
  yOf,
} from "./corridor";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const all = (selector: string): HTMLElement[] =>
  Array.from(app?.host.querySelectorAll<HTMLElement>(selector) ?? []);

const down = (seat: Seat, id: number): void => {
  q(`zone-${seat}`)?.dispatchEvent(
    new PointerEvent("pointerdown", {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: 9,
      clientY: 9,
    }),
  );
};
const up = (seat: Seat, id: number): void => {
  q(`zone-${seat}`)?.dispatchEvent(
    new PointerEvent("pointerup", {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: 9,
      clientY: 9,
    }),
  );
};
const flip = (seat: Seat, id = 1): void => {
  down(seat, id);
  up(seat, id);
};

const wall = (seat: Seat): number => Number(q(`flip-runner-${seat}`)?.dataset.wall);
const air = (seat: Seat): number => Number(q(`flip-runner-${seat}`)?.dataset.air);
const alive = (seat: Seat): boolean => q(`flip-runner-${seat}`)?.dataset.alive === "true";
const zonesOf = (seat: Seat) =>
  all(`[data-testid^='flip-zone-${seat}-']`).map((z) => ({
    wall: Number(z.dataset.wall),
    ahead: Number(z.dataset.ahead),
    kind: z.dataset.kind,
  }));

/** Boots the game and stops on the first step after the countdown. */
const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(21, "RP", {
    slug: "flip-runner",
    name: "Flip Runner",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "flip-runner", mode, level, seed: 5 });
  await settle();
  await settle();
  for (let i = 0; i < 400 && q("match")?.dataset.phase !== "playing"; i += 1) {
    app.frames(1);
    if (i % 20 === 0) await settle();
  }
  await settle();
  return app;
};

describe("Flip Runner view: corridor maths", () => {
  it("fills the seat height and widens the drawing with the seat", () => {
    const narrow = corridorFrame({ width: 300, height: 480 });
    expect(narrow.scale).toBe(1);
    expect(narrow.inner[1] - narrow.inner[0]).toBe(220);
    const tall = corridorFrame({ width: 390, height: 394 });
    expect(tall.scale).toBeCloseTo(394 / VIEW_H, 5);
    expect(tall.width).toBeGreaterThan(300);
    expect(corridorFrame({ width: 0, height: 0 }).scale).toBeGreaterThan(0);
  });

  it("puts the runner's back at RUN_Y and zones above it by their distance ahead", () => {
    expect(yOf(1000, 1000)).toBe(RUN_Y);
    expect(yOf(1100, 1000)).toBe(RUN_Y - 100);
  });

  it("clings to the inner edge of its wall and crosses in the core's flip time", () => {
    const frame = corridorFrame({ width: 390, height: 394 });
    expect(clingX(frame, 0)).toBeLessThan(clingX(frame, 1));
    expect(runnerX(frame, 1, 0)).toBe(clingX(frame, 1));
    expect(flightProgress(FLIP_TICKS)).toBe(0);
    expect(flightProgress(0)).toBe(1);
    const mid = runnerX(frame, 1, Math.floor(FLIP_TICKS / 2));
    expect(mid).toBeGreaterThan(clingX(frame, 0));
    expect(mid).toBeLessThan(clingX(frame, 1));
  });

  it("counts metres and the speed pips from the core's own constants", () => {
    expect(metres(0)).toBe(0);
    expect(metres(400)).toBe(10);
    expect(speedShare(240)).toBe(0);
    expect(speedShare(480)).toBe(1);
  });
});

describe("Flip Runner view: vs Friend", () => {
  it("draws a corridor and a runner in each seat, the top seat in its turned face", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='flip-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(q(`flip-corridor-${seat}`)).not.toBeNull();
      expect(wall(seat)).toBe(0);
      expect(alive(seat)).toBe(true);
      expect(q(`flip-label-${seat}`)?.textContent).toBe("Tap to flip walls");
    }
    expect(q("zone-p2")?.dataset.disabled).toBeUndefined();
    // Both corridors hold the same zones.
    app?.frames(120);
    await settle();
    expect(zonesOf("p1")).toEqual(zonesOf("p2"));
  });

  it("flips the seat that tapped across to the other wall and leaves the other seat clinging", async () => {
    await play("friend");
    app?.frames(5);
    await settle();
    flip("p1");
    app?.frames(2);
    await settle();
    expect(wall("p1")).toBe(1);
    expect(air("p1")).toBeGreaterThan(0);
    expect(q("flip-runner-p1")?.dataset.x).not.toBe(q("flip-runner-p2")?.dataset.x);
    expect(wall("p2")).toBe(0);
    expect(app?.audioPlayed).toContain("tap");
    app?.frames(FLIP_TICKS + 2);
    await settle();
    expect(air("p1")).toBe(0);
    expect(wall("p1")).toBe(1);
  });

  it("ignores a tap in the air and a second finger while the first is down", async () => {
    await play("friend");
    app?.frames(5);
    await settle();
    down("p1", 1);
    down("p1", 2);
    app?.frames(2);
    await settle();
    expect(wall("p1")).toBe(1);
    up("p1", 2);
    up("p1", 1);
    flip("p1", 3);
    app?.frames(1);
    await settle();
    expect(wall("p1")).toBe(1);
    expect(app?.audioPlayed.filter((id) => id === "tap").length).toBe(1);
  });

  it("knocks the seat that never flips out on a zone and gives the round to the one still running", async () => {
    await play("friend");
    for (let i = 0; i < 500 && q("flip-p1")?.dataset.state === "open"; i += 1) {
      // Seat 1 flips away from every zone on its wall; seat 2 never taps.
      const near = zonesOf("p1").some(
        (z) => z.wall === wall("p1") && z.ahead < 70 && z.ahead > -60,
      );
      if (near && air("p1") === 0) flip("p1");
      app?.frames(1);
      if (i % 3 === 0) await settle();
    }
    await settle();
    expect(alive("p2")).toBe(false);
    expect(alive("p1")).toBe(true);
    expect(q("flip-p2")?.dataset.state).toBe("lost");
    expect(q("flip-p1")?.dataset.state).toBe("won");
    expect(q("flip-label-p2")?.textContent).toBe("Knocked out");
    expect(app?.audioPlayed).toContain("hit");
  });
});

describe("Flip Runner view: vs Bot", () => {
  it("leaves the top seat to the bot, which flips through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("flip-label-p2")?.textContent).toBe("Bot runs here");
    let flipped = false;
    for (let i = 0; i < 320 && !flipped; i += 1) {
      app?.frames(1);
      if (i % 4 === 0) await settle();
      flipped = wall("p2") === 1 || air("p2") > 0;
    }
    expect(flipped).toBe(true);
  });

  it("lets the player flip against the bot", async () => {
    await play("bot", 1);
    app?.frames(5);
    await settle();
    flip("p1");
    app?.frames(2);
    await settle();
    expect(wall("p1")).toBe(1);
  });
});

describe("Flip Runner view: reduced motion", () => {
  it("still plays, with still stars and a still pennant", async () => {
    await play("friend", null, true);
    expect(q("flip-p1")?.dataset.reduced).toBe("true");
    const stars = () =>
      all("[data-testid='flip-corridor-p1'] .fr-stars circle").map((c) => c.getAttribute("cy"));
    const before = stars();
    app?.frames(30);
    await settle();
    expect(stars()).toEqual(before);
    flip("p1");
    app?.frames(2);
    await settle();
    expect(wall("p1")).toBe(1);
  });

  it("moves the stars when motion is not reduced", async () => {
    await play("friend");
    const stars = () =>
      all("[data-testid='flip-corridor-p1'] .fr-stars circle").map((c) => c.getAttribute("cy"));
    const before = stars();
    app?.frames(30);
    await settle();
    expect(stars()).not.toEqual(before);
  });
});

describe("Flip Runner hint names", () => {
  const view = (result: "p1" | null, alive: boolean) =>
    ({ you: "p1", result, alive, tick: 200 }) as Parameters<typeof runLabel>[0];

  it("says Red and Blue between friends and You against the bot", () => {
    expect(runLabel(view("p1", true), false, false, "friend")).toBe("Red outruns Blue");
    expect(runLabel(view("p1", true), false, false, "bot")).toBe("You outrun them");
    expect(runLabel(view(null, false), false, false, "friend")).toBe("Red is out");
    expect(runLabel(view(null, false), false, false, "bot")).toBe("You are out");
  });
});
