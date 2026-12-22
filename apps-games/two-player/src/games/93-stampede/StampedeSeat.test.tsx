import type { StampedeView } from "@web-games/two-player-core/games/93-stampede";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { arrowX, CANVAS, hazardX, labelFor, RUNNER_X } from "./frame";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const all = (selector: string): Element[] => [...(app?.host.querySelectorAll(selector) ?? [])];

const tap = (seat: "p1" | "p2", id = 1): void => {
  for (const type of ["pointerdown", "pointerup"]) {
    q(`zone-${seat}`)?.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: 9,
        clientY: 9,
      }),
    );
  }
};

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean } = {},
): Promise<Harness> => {
  const entry = makeEntry(93, "RT", {
    slug: "stampede",
    name: "Boulder Leap",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "stampede", mode, level, seed: 3 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

const run = async (frames: number): Promise<void> => {
  for (let left = frames; left > 0; left -= 20) {
    app?.frames(Math.min(20, left));
    await settle();
  }
};

/** Runs until `done` holds, at most `limit` frames. */
const runUntil = async (done: () => boolean, limit = 600): Promise<void> => {
  for (let used = 0; used < limit && !done(); used += 10) await run(10);
};

const view = (
  over: Partial<StampedeView["runners"]["p1"]>,
  winner: StampedeView["winner"] = null,
) =>
  ({
    you: "p1",
    tick: 0,
    runners: {
      p1: { alive: true, height: 0, airborne: false, canJump: true, cleared: 0, ...over },
      p2: { alive: true, height: 0, airborne: false, canJump: true, cleared: 0 },
    },
    hazards: [],
    winner,
  }) as StampedeView;

describe("stampede view: maths", () => {
  it("places arrows at the lane edges and hazards by their offset from the runner", () => {
    expect(arrowX("left")).toBeLessThan(RUNNER_X);
    expect(arrowX("right")).toBeGreaterThan(RUNNER_X);
    expect(RUNNER_X).toBe(CANVAS.width / 2);
    expect(hazardX(-100)).toBe(RUNNER_X - 100);
    expect(hazardX(60)).toBe(RUNNER_X + 60);
  });

  it("words the lane for every state", () => {
    expect(labelFor(view({}), "p1", false).text).toBe("Tap to jump");
    expect(labelFor(view({ canJump: false }), "p1", false).text).toBe("Wait for the landing");
    expect(labelFor(view({}), "p1", true).text).toBe("Bot runs here");
    expect(labelFor(view({}, "p1"), "p1", false).tone).toBe("won");
    expect(labelFor(view({ alive: false }, "p2"), "p1", false).text).toBe("Red got hit");
    expect(labelFor(view({}, "draw"), "p1", false).tone).toBe("draw");
  });
});

describe("stampede view: vs Friend", () => {
  it("shows a lane, runner and jump pad in each seat, the top copy turned", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='stampede-p2']"),
    ).not.toBeNull();
    expect(q("stampede-runner-p1")?.dataset.alive).toBe("true");
    expect(q("stampede-label-p1")?.textContent).toBe("Tap to jump");
    expect(q("stampede-cleared-p2")?.dataset.count).toBe("0");
  });

  it("jumps on a tap in one seat only, with a dust ring, and ignores a tap in the air", async () => {
    await play("friend");
    tap("p1");
    await run(6);
    expect(q("stampede-runner-p1")?.dataset.air).toBe("true");
    expect(Number(q("stampede-runner-p1")?.dataset.height)).toBeGreaterThan(0);
    expect(q("stampede-runner-p2")?.dataset.air).toBe("false");
    expect(q("stampede-label-p1")?.textContent).toBe("Wait for the landing");
    expect(q("stampede-ring")).not.toBeNull();
    tap("p1", 2);
    await settle();
    expect(app?.audioPlayed.filter((id) => id === "tap")).toHaveLength(1);
    await run(60);
    expect(q("stampede-runner-p1")?.dataset.air).toBe("false");
    expect(q("stampede-label-p1")?.textContent).toBe("Tap to jump");
    tap("p1", 3);
    await settle();
    expect(app?.audioPlayed.filter((id) => id === "tap")).toHaveLength(2);
  });

  it("warns at the lane edge before a hazard comes in, the same in both seats", async () => {
    await play("friend");
    await runUntil(() => all("[data-testid='stampede-warning']").length > 0);
    const sides = (seat: string) =>
      all(`[data-testid='stampede-${seat}'] [data-testid='stampede-warning']`).map((el) =>
        el.getAttribute("data-side"),
      );
    expect(sides("p1").length).toBeGreaterThan(0);
    expect(sides("p2")).toEqual(sides("p1"));
    await runUntil(() => all("[data-testid='stampede-hazard']").length > 0);
    expect(all("[data-testid='stampede-hazard']").length).toBeGreaterThan(0);
  });

  it("draws the round when both runners are hit on the same step", async () => {
    await play("friend");
    await runUntil(() => q("match")?.dataset.phase === "round-end");
    expect(q("stampede-p1")?.dataset.state).toBe("draw");
    expect(q("stampede-p2")?.dataset.state).toBe("draw");
    expect(q("stampede-runner-p1")?.dataset.alive).toBe("false");
    expect(q("stampede-label-p1")?.textContent).toBe("Both hit. Run it again");
    expect(app?.audioPlayed).toContain("hit");
  });
});

describe("stampede view: vs Bot", () => {
  it("leaves the top seat to the bot, which jumps and outlasts a human who never taps", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("stampede-label-p2")?.textContent).toBe("Bot runs here");
    let jumped = false;
    await runUntil(() => {
      jumped = jumped || q("stampede-runner-p2")?.dataset.air === "true";
      return q("match")?.dataset.phase === "round-end";
    });
    expect(jumped).toBe(true);
    expect(q("stampede-p1")?.dataset.state).toBe("lost");
    expect(q("stampede-p2")?.dataset.state).toBe("won");
    expect(q("stampede-label-p2")?.textContent).toBe("Last one standing!");
    expect(q("stampede-rival-p2")?.dataset.alive).toBe("false");
    expect(q("stampede-rival-p2")?.querySelector(".duo-hud__value")?.textContent).toBe("out");
  });
});

describe("stampede view: reduced motion", () => {
  it("shows no dust ring and keeps the windmill still", async () => {
    await play("friend", null, { reduced: true });
    const sails = () =>
      q("stampede-p1")
        ?.querySelector("[data-testid='stampede-windmill']")
        ?.getAttribute("transform");
    const first = sails();
    tap("p1");
    await run(10);
    expect(q("stampede-runner-p1")?.dataset.air).toBe("true");
    expect(q("stampede-ring")).toBeNull();
    expect(sails()).toBe(first);
    expect(q("stampede-p1")?.dataset.reduced).toBe("true");
  });
});
