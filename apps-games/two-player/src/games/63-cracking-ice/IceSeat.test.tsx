import type { IceView } from "@web-games/two-player-core/games/63-cracking-ice";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { game } from "./index";
import {
  captionFor,
  crackProgress,
  heading,
  iceLayout,
  STRIP_HALF,
  tileState,
  toPixel,
  visibleRows,
} from "./layout";

const BOX = { width: 390, height: 380 };
let app: Harness | null = null;

beforeEach(() => {
  // happy-dom has no layout: give every region the size the shell gives a seat.
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({
    left: 0,
    top: 0,
    right: BOX.width,
    bottom: BOX.height,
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
const num = (id: string, key: string): number => Number(q(id)?.getAttribute(key));

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean; seed?: number } = {},
): Promise<Harness> => {
  const entry = makeEntry(63, "RP", {
    slug: "cracking-ice",
    name: "Cracking Ice",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", {
    slug: "cracking-ice",
    mode,
    level,
    seed: options.seed ?? 3,
  });
  await settle();
  await settle();
  return app;
};

/** A pointer at a point of the seat's own frame (the top seat's region is turned half a turn). */
const touch = (
  seat: "p1" | "p2",
  type: "pointerdown" | "pointermove" | "pointerup",
  id: number,
  at: { x: number; y: number },
): void => {
  const x = seat === "p1" ? at.x : BOX.width - at.x;
  const y = seat === "p1" ? at.y : BOX.height - at.y;
  q(`zone-${seat}`)?.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      pointerId: id,
      clientX: x,
      clientY: y,
    }),
  );
};

/** Runs the countdown out so the round is on. */
const live = async (): Promise<void> => {
  app?.frames(185);
  await settle();
};
const run = async (frames: number): Promise<void> => {
  for (let i = 0; i < frames; i += 15) {
    app?.frames(15);
    await settle();
  }
};
/** Plants a thumb and pushes it straight up the screen. */
const slideUp = (seat: "p1" | "p2", id = 1): void => {
  touch(seat, "pointerdown", id, { x: 200, y: 300 });
  touch(seat, "pointermove", id, { x: 200, y: 250 });
};

const baseView = (patch: Partial<IceView> = {}): IceView => ({
  you: "p1",
  tick: 0,
  over: false,
  skaters: {
    p1: { x: 40, y: 136, vx: 0, vy: 0, fallen: false },
    p2: { x: 40, y: 136 - 128, vx: 0, vy: 0, fallen: false },
  },
  tiles: [],
  reach: { p1: 54, p2: 54 },
  ...patch,
});

describe("cracking ice view: layout and wording", () => {
  const layout = iceLayout(BOX);

  it("runs the middle of the floor through the middle of the strip and fits the width", () => {
    expect(toPixel(layout, { x: 0, y: 72 }).y).toBeCloseTo(-STRIP_HALF);
    expect(toPixel(layout, { x: 96, y: 144 }).y).toBe(layout.bottom);
    expect(toPixel(layout, { x: 0, y: 0 }).x).toBeGreaterThanOrEqual(0);
    expect(toPixel(layout, { x: 96, y: 0 }).x).toBeLessThanOrEqual(BOX.width);
    expect(layout.bottom).toBeLessThan(BOX.height);
  });

  it("draws only the rows that show below the strip", () => {
    const rows = visibleRows(layout);
    expect(rows[rows.length - 1]).toBe(8);
    expect(rows).not.toContain(0);
    expect(rows.length).toBeGreaterThanOrEqual(4);
  });

  it("reads tile values as whole, cracked and broken", () => {
    expect(tileState(-1)).toBe("whole");
    expect(tileState(0)).toBe("broken");
    expect(tileState(20)).toBe("cracked");
    expect(crackProgress(-1)).toBe(0);
    expect(crackProgress(36)).toBe(0);
    expect(crackProgress(9)).toBeCloseTo(0.75, 5);
  });

  it("faces a still seal toward the middle of the floor and a moving one along its slide", () => {
    expect(heading(0, 0, 1)).toBeCloseTo(-Math.PI / 2, 5);
    expect(heading(0, 0, -1)).toBeCloseTo(Math.PI / 2, 5);
    expect(heading(30, 0, 1)).toBe(0);
  });

  it("words the countdown, the round and who fell", () => {
    expect(captionFor(baseView(), "p1", "countdown", false).text).toBe("Get ready");
    expect(captionFor(baseView(), "p1", "playing", true).text).toBe("Bot slides here");
    const mineFell = baseView({
      over: true,
      skaters: { ...baseView().skaters, p1: { x: 0, y: 0, vx: 0, vy: 0, fallen: true } },
    });
    expect(captionFor(mineFell, "p1", "round-end", false).tone).toBe("bad");
    expect(captionFor(mineFell, "p2", "round-end", false).tone).toBe("good");
    expect(captionFor(baseView({ over: true }), "p1", "round-end", false).text).toBe(
      "Drawn: no point",
    );
  });
});

describe("cracking ice view: vs Friend", () => {
  it("shows the floor and both seals in each seat, the top copy turned", async () => {
    await play("friend");
    expect(q("ice-p1")).not.toBeNull();
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='ice-p2']"),
    ).not.toBeNull();
    expect(q("ice-seal-me-p1")).not.toBeNull();
    expect(q("ice-seal-rival-p1")).not.toBeNull();
    expect(q("ice-seal-me-p2")).not.toBeNull();
    expect(q("ice-pad-p1")).not.toBeNull();
    expect(all("[data-testid='ice-p1'] [data-state='whole']").length).toBeGreaterThanOrEqual(20);
    expect(num("ice-seal-me-p1", "data-x")).toBeCloseTo(40, 0);
    expect(num("ice-seal-me-p1", "data-y")).toBeCloseTo(136, 0);
    // Seat 2 starts at the bottom of its own frame, same as seat 1.
    expect(num("ice-seal-me-p2", "data-x")).toBeCloseTo(40, 0);
    expect(num("ice-seal-me-p2", "data-y")).toBeCloseTo(136, 0);
    expect(q("ice-caption-p1")?.textContent).toBe("Get ready");
  });

  it("slides each seal up its own screen with a floating stick, and stops when the thumb lifts", async () => {
    await play("friend");
    await live();
    slideUp("p1");
    slideUp("p2", 5);
    await run(15);
    expect(q("ice-stick-p1")).not.toBeNull();
    expect(num("ice-seal-me-p1", "data-y")).toBeLessThan(130);
    expect(num("ice-seal-me-p2", "data-y")).toBeLessThan(130);
    touch("p1", "pointerup", 1, { x: 200, y: 250 });
    await settle();
    expect(q("ice-stick-p1")).toBeNull();
    expect(q("ice-seal-me-p1")?.dataset.moving).toBe("true");
    await run(15);
    expect(q("ice-seal-me-p1")?.dataset.moving).toBe("false");
    expect(q("ice-seal-me-p2")?.dataset.moving).toBe("true");
  });

  it("cracks the tile a seal steps on and breaks it after 0.6 s", async () => {
    await play("friend");
    await live();
    slideUp("p1");
    slideUp("p2", 5);
    await run(15);
    expect(all("[data-testid='ice-p1'] [data-state='cracked']").length).toBeGreaterThanOrEqual(1);
    await run(45);
    expect(all("[data-testid='ice-p1'] [data-state='broken']").length).toBeGreaterThanOrEqual(1);
  });

  it("ends the round when a seal that stands still falls, and says so in both seats", async () => {
    await play("friend");
    await live();
    slideUp("p1");
    for (let i = 0; i < 12 && q("match")?.dataset.phase === "playing"; i += 1) {
      await run(15);
    }
    expect(q("match")?.dataset.phase).toBe("round-end");
    expect(q("ice-p1")?.dataset.result).toBe("won");
    expect(q("ice-p2")?.dataset.result).toBe("lost");
    expect(q("ice-seal-me-p2")?.dataset.fallen).toBe("true");
    expect(q("ice-seal-rival-p1")?.dataset.fallen).toBe("true");
    expect(q("ice-caption-p1")?.textContent).toBe("Blue fell in!");
    expect(q("ice-caption-p2")?.textContent).toBe("Blue fell in!");
    expect(app?.audioPlayed).toContain("lose");
  });

  it("counts the tiles each seal can still reach", async () => {
    await play("friend");
    await live();
    expect(num("ice-p1", "data-reach-mine")).toBeGreaterThan(40);
    expect(q("ice-p1")?.dataset.reachMine).toBe(q("ice-p2")?.dataset.reachMine);
    expect(q("ice-reach-p1")?.textContent).toContain("tiles");
  });

  it("uses one finger per seat: a second thumb in the same seat is ignored", async () => {
    await play("friend");
    await live();
    touch("p1", "pointerdown", 1, { x: 200, y: 300 });
    touch("p1", "pointerdown", 2, { x: 100, y: 300 });
    touch("p1", "pointermove", 2, { x: 100, y: 250 });
    await run(15);
    expect(num("ice-seal-me-p1", "data-x")).toBeCloseTo(40, 0);
  });
});

describe("cracking ice view: vs Bot", () => {
  it("leaves the top seat to the bot, which steers through the core", async () => {
    await play("bot", 3);
    await live();
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("ice-caption-p2")?.textContent).toBe("Bot slides here");
    const x = num("ice-seal-me-p2", "data-x");
    const y = num("ice-seal-me-p2", "data-y");
    slideUp("p1");
    await run(15);
    expect(
      Math.hypot(num("ice-seal-me-p2", "data-x") - x, num("ice-seal-me-p2", "data-y") - y),
    ).toBeGreaterThan(1);
    expect(num("ice-seal-me-p1", "data-y")).toBeLessThan(130);
  });

  it("lets a human who never moves fall in against the bot", async () => {
    await play("bot", 2);
    await live();
    for (let i = 0; i < 12 && q("match")?.dataset.phase === "playing"; i += 1) {
      await run(15);
    }
    expect(q("ice-p1")?.dataset.result).toBe("lost");
    expect(q("ice-p2")?.dataset.result).toBe("won");
  });
});

describe("cracking ice view: reduced motion", () => {
  it("keeps the cracks but not the shaking", async () => {
    await play("friend", null, { reduced: true });
    await live();
    slideUp("p1");
    await run(15);
    expect(q("ice-p1")?.dataset.reduced).toBe("true");
    expect(all("[data-testid='ice-p1'] [data-state='cracked']").length).toBeGreaterThanOrEqual(1);
    expect(all("[data-testid='ice-p1'] .ice-tile--shake")).toHaveLength(0);
  });
});
