import { core as tugOfWarCore } from "@web-games/two-player-core/games/31-tug-of-war";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, mountApp, settle } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { game } from "./index";
import { flagY, ropeLayout, strandPath } from "./rope";

const entry: GameEntry = {
  id: 31,
  slug: "tug-of-war",
  name: "Tug of War",
  archetype: "RT",
  minTouchPoints: 2,
  hasBot: true,
  batch: 1,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean } = {},
) => {
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "tug-of-war", mode, level, seed: 9 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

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
/** Taps `count` times, leaving the two steps the rope needs between one seat's taps. */
const mash = async (seat: "p1" | "p2", count: number): Promise<void> => {
  for (let i = 0; i < count; i += 1) {
    tap(seat);
    app?.frames(3);
  }
  await settle();
};

describe("tug of war view: rope maths", () => {
  it("puts the flag on the centre mark at 0 and on the end lines at the target", () => {
    const rope = ropeLayout({ width: 390, height: 380 });
    expect(flagY(rope, 0, 12)).toBeCloseTo(rope.mid);
    expect(flagY(rope, 12, 12)).toBeCloseTo(rope.bottom);
    expect(flagY(rope, -12, 12)).toBeCloseTo(rope.top);
    expect(flagY(rope, 99, 12)).toBeCloseTo(rope.bottom);
    expect(strandPath(rope, 0).startsWith("M")).toBe(true);
  });

  it("uses the core's target of 12 notches", () => {
    const state = tugOfWarCore.init({
      seed: 1,
      options: {},
      rng: undefined as never,
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    expect(tugOfWarCore.view(state, "p1").target).toBe(12);
  });
});

describe("tug of war view: vs Friend", () => {
  it("shows the rope in both seats, the top copy turned", async () => {
    await play("friend");
    expect(q("tug-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='tug-p2']"),
    ).not.toBeNull();
    expect(q("tug-flag-p2")).not.toBeNull();
    expect(q("tug-label-p1")?.textContent).toBe("Tap anywhere!");
  });

  it("moves the flag toward the seat that taps, in each seat's own frame", async () => {
    await play("friend");
    await mash("p1", 3);
    expect(q("tug-taps-p1")?.textContent).toBe("Taps3");
    expect(q("tug-p1")?.dataset.pull).toBe("3");
    expect(q("tug-p2")?.dataset.pull).toBe("-3");
    expect(q("tug-rival-p2")?.textContent).toBe("Red3");
    await mash("p2", 5);
    expect(q("tug-p2")?.dataset.pull).toBe("2");
    expect(q("tug-p1")?.dataset.pull).toBe("-2");
  });

  it("counts two fingers of one seat on the same rope", async () => {
    await play("friend");
    tap("p1", 1);
    tap("p2", 2);
    app?.frames(3);
    tap("p1", 3);
    await settle();
    expect(q("tug-taps-p1")?.textContent).toBe("Taps2");
    expect(q("tug-taps-p2")?.textContent).toBe("Taps1");
  });

  it("drops taps that come faster than the cap", async () => {
    await play("friend");
    tap("p1", 1);
    tap("p1", 2);
    await settle();
    expect(q("tug-taps-p1")?.textContent).toBe("Taps1");
  });

  it("ends the pull at a lead of 12 and shows the winner", async () => {
    await play("friend");
    await mash("p1", 12);
    expect(q("match")?.dataset.phase).toBe("round-end");
    expect(q("tug-p1")?.dataset.state).toBe("won");
    expect(q("tug-p2")?.dataset.state).toBe("lost");
    expect(q("tug-label-p1")?.textContent).toBe("Pulled it!");
    tap("p1", 4);
    await settle();
    expect(q("tug-taps-p1")?.textContent).toBe("Taps12");
  });

  it("plays the tap sound for accepted taps only", async () => {
    await play("friend");
    tap("p1");
    tap("p1", 2);
    await settle();
    expect(app?.audioPlayed.filter((id) => id === "tap")).toHaveLength(1);
  });
});

describe("tug of war view: vs Bot", () => {
  it("leaves the top seat to the bot, which pulls through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("tug-label-p2")?.textContent).toBe("Bot taps here");
    app?.frames(30);
    await settle();
    expect(Number(q("tug-taps-p2")?.textContent?.replace("Taps", ""))).toBeGreaterThan(0);
    expect(Number(q("tug-p1")?.dataset.pull)).toBeLessThan(0);
    expect(Number(q("tug-p2")?.dataset.pull)).toBeGreaterThan(0);
  });

  it("lets a quick player beat the easy bot", async () => {
    await play("bot", 1);
    for (let i = 0; i < 60 && q("match")?.dataset.phase === "playing"; i += 1) {
      tap("p1");
      app?.frames(3);
      await settle();
    }
    expect(q("match")?.dataset.phase).toBe("round-end");
    expect(q("tug-p1")?.dataset.state).toBe("won");
  });
});

describe("tug of war view: reduced motion", () => {
  it("still counts taps without the tap flash", async () => {
    await play("friend", null, { reduced: true });
    tap("p1");
    await settle();
    expect(q("tug-taps-p1")?.textContent).toBe("Taps1");
    expect(app?.host.querySelector("[data-testid='tug-p1'] .tug__pulse--still")).not.toBeNull();
  });
});
