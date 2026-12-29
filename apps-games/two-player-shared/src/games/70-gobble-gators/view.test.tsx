import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Harness, mountApp, settle } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { game } from "./index";
import { pickBall, poolLayout, stretch, toPixel } from "./layout";

const entry: GameEntry = {
  id: 70,
  slug: "gobble-gators",
  name: "Gobble Gators",
  archetype: "RT",
  minTouchPoints: 2,
  hasBot: true,
  batch: 4,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

const BOX = { width: 390, height: 380 };
let app: Harness | null = null;

beforeEach(() => {
  // jsdom has no layout: give every touch zone the size the shell would give a seat.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({
    left: 0,
    top: 0,
    right: 390,
    bottom: 380,
    x: 0,
    y: 0,
    ...BOX,
    toJSON: () => ({}),
  }));
});
afterEach(() => {
  vi.restoreAllMocks();
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const all = (selector: string): HTMLElement[] =>
  Array.from(app?.host.querySelectorAll<HTMLElement>(selector) ?? []);
const pause = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean; seed?: number } = {},
) => {
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", {
    slug: "gobble-gators",
    mode,
    level,
    seed: options.seed ?? 5,
  });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

const touch = (seat: "p1" | "p2", at: { x: number; y: number }, id = 1): void => {
  const x = seat === "p1" ? at.x : BOX.width - at.x;
  const y = seat === "p1" ? at.y : BOX.height - at.y;
  for (const type of ["pointerdown", "pointerup"]) {
    q(`zone-${seat}`)?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: x,
        clientY: y,
      }),
    );
  }
};

/** Runs frames until a free ball of the wanted colour sits in the seat's half. */
const waitForBall = async (seat: "p1" | "p2", mine: boolean) => {
  for (let i = 0; i < 600; i += 1) {
    const el = all(`[data-testid^='ball-${seat}-']`).find(
      (b) =>
        b.dataset.mine === String(mine) &&
        b.dataset.half === "true" &&
        b.dataset.claimed === "false",
    );
    if (el) return { x: Number(el.dataset.x), y: Number(el.dataset.y) };
    app?.frames(5);
    await pause();
  }
  throw new Error(`no ${mine ? "own" : "rival"} colour ball reached ${seat}`);
};

const eatSteps = async (): Promise<void> => {
  app?.frames(12);
  await settle();
};

describe("gobble gators view: layout", () => {
  const layout = poolLayout({ width: 390, height: 380 });
  it("runs the centre line just below the score bar", () => {
    expect(toPixel(layout, { x: 180, y: 320 }).y).toBe(layout.centre);
    expect(toPixel(layout, { x: 0, y: 640 }).y).toBe(layout.bottom);
    expect(layout.bottom).toBeLessThan(380);
    expect(layout.left).toBeGreaterThanOrEqual(0);
  });

  it("only picks free balls of the seat's own half within the finger radius", () => {
    const base = { moving: false, age: 3 };
    const view = {
      you: "p1" as const,
      tick: 0,
      balls: [
        { id: 1, mine: true, x: 180, y: 500, inMyHalf: true, claimed: false, ...base },
        { id: 2, mine: true, x: 200, y: 500, inMyHalf: true, claimed: true, ...base },
        { id: 3, mine: false, x: 60, y: 200, inMyHalf: false, claimed: false, ...base },
      ],
      scores: { p1: 0, p2: 0 },
      necks: {
        p1: { phase: "idle" as const, cooldown: 0 },
        p2: { phase: "idle" as const, cooldown: 0 },
      },
      flashes: { p1: null, p2: null },
    };
    const at = toPixel(layout, { x: 180, y: 500 });
    expect(pickBall(layout, view, { x: at.x + 6, y: at.y })).toBe(1);
    expect(pickBall(layout, view, toPixel(layout, { x: 60, y: 200 }))).toBeNull();
    expect(pickBall(layout, view, { x: at.x + 200, y: at.y })).toBeNull();
    const room = poolLayout({ width: 844, height: 298 }, true);
    expect(room.top).toBeGreaterThan(0);
    expect(room.bottom).toBeLessThan(256);
    for (const you of ["p1", "p2"] as const) {
      expect(pickBall(room, { ...view, you }, toPixel(room, { x: 180, y: 500 }))).toBe(1);
      expect(pickBall(room, { ...view, you }, toPixel(room, { x: 60, y: 200 }))).toBeNull();
    }
    expect(stretch("idle", 0)).toBe(0);
    expect(stretch("out", 16)).toBeGreaterThan(0);
    expect(stretch("back", 3)).toBeLessThan(0.5);
  });
});

describe("gobble gators view: vs Friend", () => {
  it("draws the pool in both seats, the top copy turned", async () => {
    await play("friend");
    expect(q("gators-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='gators-p2']"),
    ).not.toBeNull();
    expect(q("gators-label-p1")?.textContent).toBe("Tap your colour");
  });

  it("sends the neck out to a ball of the seat's colour and scores 2", async () => {
    await play("friend");
    touch("p1", await waitForBall("p1", true));
    await settle();
    expect(q("gators-p1")?.dataset.neck).toBe("out");
    await eatSteps();
    expect(q("gators-score-p1")?.querySelector(".duo-hud__value")?.textContent).toBe("2");
    expect(q("gators-score-p2")?.querySelector(".duo-hud__value")?.textContent).toBe("0");
    expect(q("gators-rival-p2")?.querySelector(".duo-hud__value")?.textContent).toBe("2");
    expect(app?.audioPlayed).toContain("score");
  });

  it("lets the top seat eat from its own half through the mirrored touch", async () => {
    await play("friend");
    touch("p2", await waitForBall("p2", true));
    await settle();
    await eatSteps();
    expect(q("gators-p2")?.dataset.score).toBe("2");
    expect(q("gators-p1")?.dataset.score).toBe("0");
  });

  it("takes a point off for a ball of the rival's colour but never goes below zero", async () => {
    await play("friend");
    touch("p1", await waitForBall("p1", false));
    await settle();
    await eatSteps();
    expect(q("gators-p1")?.dataset.score).toBe("0");
    expect(q("gators-flash-p1")?.textContent).toBe("-1");
    expect(app?.audioPlayed).toContain("miss");
    touch("p1", await waitForBall("p1", true));
    await settle();
    await eatSteps();
    expect(q("gators-p1")?.dataset.score).toBe("2");
    touch("p1", await waitForBall("p1", false));
    await settle();
    await eatSteps();
    expect(q("gators-p1")?.dataset.score).toBe("1");
  });

  it("ignores a second tap while the neck is out", async () => {
    await play("friend");
    const first = await waitForBall("p1", true);
    touch("p1", first, 1);
    const claimedBefore = all("[data-testid^='ball-p1-'][data-claimed='true']").length;
    expect(claimedBefore).toBe(0);
    await settle();
    expect(all("[data-testid^='ball-p1-'][data-claimed='true']")).toHaveLength(1);
    touch("p1", await waitForBall("p1", true), 2);
    await settle();
    expect(all("[data-testid^='ball-p1-'][data-claimed='true']")).toHaveLength(1);
  });

  it("does nothing for a tap on empty water", async () => {
    await play("friend");
    touch("p1", { x: 4, y: 150 });
    await settle();
    expect(q("gators-p1")?.dataset.neck).toBe("idle");
  });
});

describe("gobble gators view: vs Bot", () => {
  it("leaves the top seat to the bot, which eats through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("gators-label-p2")?.textContent).toBe("Bot gobbles here");
    for (let i = 0; i < 300 && q("gators-p2")?.dataset.score === "0"; i += 1) {
      app?.frames(15);
      await pause();
    }
    expect(Number(q("gators-p2")?.dataset.score)).toBeGreaterThan(0);
  });

  it("still takes the human's taps in the bottom seat", async () => {
    await play("bot", 1);
    touch("p1", await waitForBall("p1", true));
    await settle();
    await eatSteps();
    expect(Number(q("gators-p1")?.dataset.score)).toBeGreaterThanOrEqual(2);
  });
});

describe("gobble gators view: reduced motion", () => {
  it("shows the eaten value without the rising number", async () => {
    await play("friend", null, { reduced: true });
    touch("p1", await waitForBall("p1", true));
    await settle();
    app?.frames(10);
    await settle();
    const flash = q("gators-flash-p1");
    expect(flash?.textContent).toBe("+2");
    const y = flash?.getAttribute("y");
    app?.frames(6);
    await settle();
    expect(q("gators-flash-p1")?.getAttribute("y")).toBe(y);
  });
});
