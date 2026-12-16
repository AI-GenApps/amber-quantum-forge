import { BASE_SPIKE, SKY_HEIGHT, type Wave } from "@web-games/two-player-core/games/82-spike-flap";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { game } from "./index";
import { skyFrame, stripPath, TELEGRAPH_TICKS, telegraphOn, zigzag } from "./sky";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

type Seat = "p1" | "p2";
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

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
const flap = (seat: Seat, id = 1): void => {
  down(seat, id);
  up(seat, id);
};

const birdY = (seat: Seat): number => Number(q(`spike-bird-${seat}`)?.dataset.y);

/** Boots the game and stops on the first step after the countdown, so every test starts at tick 1. */
const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(82, "RT", {
    slug: "spike-flap",
    name: "Spike Flap",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "spike-flap", mode, level, seed: 5 });
  await settle();
  await settle();
  for (let i = 0; i < 400 && q("match")?.dataset.phase !== "playing"; i += 1) {
    app.frames(1);
    if (i % 20 === 0) await settle();
  }
  await settle();
  return app;
};

describe("Spike Flap view: sky maths", () => {
  it("fills the seat height and widens the sky with the seat", () => {
    expect(skyFrame({ width: 390, height: 320 })).toEqual({ scale: 1, width: 390 });
    expect(skyFrame({ width: 360, height: 640 })).toEqual({ scale: 2, width: 180 });
    expect(skyFrame({ width: 0, height: 0 }).scale).toBeGreaterThan(0);
  });

  it("finds the telegraph from the core's own depth curve and only inside its window", () => {
    expect(TELEGRAPH_TICKS).toBe(36);
    const wave: Wave = { id: 0, side: "top", depth: 100, start: 100 };
    expect(telegraphOn([wave], "top", 99)).toBeNull();
    expect(telegraphOn([wave], "top", 100)).toEqual({ depth: 100, progress: 0 });
    expect(telegraphOn([wave], "bottom", 110)).toBeNull();
    expect(telegraphOn([wave], "top", 100 + TELEGRAPH_TICKS)).toBeNull();
  });

  it("draws spike tips at the collision depth", () => {
    const tips = zigzag(100, 80, 0)
      .split(" ")
      .map((p) => Number(p.split(",")[1]));
    expect(Math.max(...tips)).toBe(80);
    expect(stripPath(100, BASE_SPIKE, 0).startsWith("M0,0 L")).toBe(true);
    expect(SKY_HEIGHT).toBe(320);
  });
});

describe("Spike Flap view: vs Friend", () => {
  it("draws a sky, a bird and two spike strips in each seat, the top seat in its turned face", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='spike-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(q(`spike-bird-${seat}`)?.dataset.alive).toBe("true");
      expect(Number(q(`spike-ceiling-${seat}`)?.dataset.depth)).toBe(BASE_SPIKE);
      expect(Number(q(`spike-floor-${seat}`)?.dataset.depth)).toBe(BASE_SPIKE);
    }
    expect(q("spike-label-p1")?.textContent).toBe("Tap anywhere");
    expect(q("zone-p2")?.dataset.disabled).toBeUndefined();
  });

  it("lifts the bird of the seat that flapped and leaves the other falling", async () => {
    await play("friend");
    app?.frames(14);
    await settle();
    const before = { p1: birdY("p1"), p2: birdY("p2") };
    expect(before.p1).toBeGreaterThan(160);
    flap("p1");
    app?.frames(6);
    await settle();
    expect(birdY("p1")).toBeLessThan(before.p1);
    expect(birdY("p2")).toBeGreaterThan(before.p2);
    expect(app?.audioPlayed).toContain("tap");
  });

  it("ignores a second finger while the first is down, then reads the next tap", async () => {
    await play("friend");
    down("p1", 1);
    down("p1", 2);
    app?.frames(2);
    await settle();
    const rising = birdY("p1");
    up("p1", 2);
    up("p1", 1);
    app?.frames(1);
    await settle();
    // One flap only: a speed of -330 with the second finger ignored, not two flaps stacked.
    expect(birdY("p1")).toBeLessThan(rising);
    const taps = app?.audioPlayed.filter((id) => id === "tap").length ?? 0;
    expect(taps).toBe(1);
    flap("p1", 3);
    await settle();
    expect(app?.audioPlayed.filter((id) => id === "tap").length).toBe(2);
  });

  it("puts a bird out on the floor spikes and gives the round to the one still flying", async () => {
    await play("friend");
    for (let i = 0; i < 80 && q("spike-p1")?.dataset.state === "open"; i += 1) {
      if (birdY("p1") > 190) flap("p1");
      app?.frames(1);
      await settle();
    }
    expect(q("spike-bird-p2")?.dataset.alive).toBe("false");
    expect(q("spike-p2")?.dataset.state).toBe("lost");
    expect(q("spike-p1")?.dataset.state).toBe("won");
    expect(q("spike-label-p2")?.textContent).toBe("Out of the sky");
    expect(app?.audioPlayed).toContain("hit");
    expect(q("spike-score-p1")?.textContent).toContain("1");
  });
});

describe("Spike Flap view: vs Bot", () => {
  it("leaves the top seat to the bot, which flaps through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("spike-label-p2")?.textContent).toBe("Bot flies here");
    let low = 1000;
    let high = 0;
    for (let i = 0; i < 70; i += 1) {
      app?.frames(1);
      if (i % 5 === 0) {
        await settle();
        low = Math.min(low, birdY("p2"));
        high = Math.max(high, birdY("p2"));
      }
    }
    expect(q("spike-bird-p2")?.dataset.alive).toBe("true");
    // The bot flapped to stay up: its bird rose as well as fell.
    expect(high - low).toBeGreaterThan(5);
    expect(birdY("p2")).toBeLessThan(260);
  });

  it("lets the player flap against the bot", async () => {
    await play("bot", 1);
    app?.frames(14);
    await settle();
    const before = birdY("p1");
    flap("p1");
    app?.frames(4);
    await settle();
    expect(birdY("p1")).toBeLessThan(before);
  });
});

describe("Spike Flap view: reduced motion", () => {
  it("still plays, with a still sky and a still wing", async () => {
    await play("friend", null, true);
    expect(q("spike-p1")?.dataset.reduced).toBe("true");
    app?.frames(14);
    await settle();
    const before = birdY("p1");
    flap("p1");
    app?.frames(4);
    await settle();
    expect(birdY("p1")).toBeLessThan(before);
    expect(app?.host.querySelector(".spk-wing")?.getAttribute("transform")).toBe("rotate(8 -8 3)");
  });
});
