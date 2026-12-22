import { afterEach, describe, expect, it } from "vitest";
import { type Harness, game as makeEntry, mountApp, settle } from "../../../test/helpers";
import { hexPoints, rangeLayout, rowY, yOf } from "./geometry";
import { game } from "./index";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const all = (selector: string): HTMLElement[] => [
  ...(app?.host.querySelectorAll<HTMLElement>(selector) ?? []),
];

type Seat = "p1" | "p2";
const REGION = { width: 390, height: 380 };

/** happy-dom has no layout: give a seat's touch zone the rectangle the shell would measure. */
const sizeZone = (seat: Seat): HTMLElement => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error(`no zone for ${seat}`);
  zone.getBoundingClientRect = () => new DOMRect(0, 0, REGION.width, REGION.height);
  return zone;
};

const tap = (seat: Seat, id = 1): void => {
  for (const type of ["pointerdown", "pointerup"]) {
    sizeZone(seat).dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: 100,
        clientY: 100,
      }),
    );
  }
};

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null, reduced = false) => {
  const entry = makeEntry(20, "AS", {
    slug: "quick-shot",
    name: "Quick Shot",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    sandbox: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "quick-shot", mode, level, seed: 3 });
  await settle();
  await settle();
  app.frames(200);
  await settle();
  return app;
};

const run = async (frames: number): Promise<void> => {
  app?.frames(frames);
  await settle();
};

const marker = (seat: Seat): number => Number(q(`shot-${seat}`)?.dataset.marker);
const score = (seat: Seat): number =>
  Number(q(`shot-score-${seat}`)?.querySelector(".duo-hud__value")?.textContent ?? Number.NaN);

interface Target {
  x: number;
  height: number;
}
/** The biggest board in a seat's range, as the page shows it. */
const bigBoard = (seat: Seat): Target => {
  const board = all(`[data-testid^='board-${seat}-'][data-small='false']`)[0];
  if (!board) throw new Error("no big board");
  return { x: Number(board.dataset.x), height: Number(board.dataset.height) };
};

/** Steps one frame at a time and taps when the sweeping marker passes `want`. */
const tapWhenAt = async (seat: Seat, stage: "1" | "2", want: () => number): Promise<void> => {
  for (let i = 0; i < 400; i += 1) {
    await run(1);
    const root = q(`shot-${seat}`);
    if (root?.dataset.stage === stage && Math.abs(marker(seat) - want()) < 14) {
      tap(seat);
      await settle();
      return;
    }
  }
  throw new Error("the marker never reached the board");
};

describe("Quick Shot view: range maths", () => {
  it("fits the range into the seat at phone sizes and flips heights upward", () => {
    for (const size of [REGION, { width: 320, height: 300 }]) {
      const layout = rangeLayout(size);
      expect(layout.scale).toBeGreaterThan(0.3);
      expect(layout.left).toBeGreaterThanOrEqual(0);
      expect(layout.top + 300 * layout.scale).toBeLessThan(size.height);
    }
    expect(yOf(0)).toBe(300);
    expect(rowY(3)).toBeLessThan(rowY(0));
    expect(hexPoints(10).split(" ")).toHaveLength(6);
  });
});

describe("Quick Shot view: vs Friend", () => {
  it("draws a range with four tiles in each seat, the top seat in its turned face", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='shot-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(all(`[data-testid^='board-${seat}-']`)).toHaveLength(4);
      expect(all(`[data-testid^='board-${seat}-'][data-small='true']`)).toHaveLength(1);
      expect(q(`shot-label-${seat}`)?.textContent).toBe("Tap to lock sideways");
    }
    expect(q("shot-p1")?.dataset.stage).toBe("1");
  });

  it("moves the sideways line on its own and locks it with the first tap, the height with the second", async () => {
    await play("friend");
    const first = marker("p1");
    await run(10);
    expect(marker("p1")).not.toBe(first);
    tap("p1");
    await settle();
    expect(q("shot-p1")?.dataset.stage).toBe("2");
    expect(q("shot-label-p1")?.textContent).toBe("Tap to fire");
    expect(q("shot-p2")?.dataset.stage).toBe("1");
    tap("p1");
    await settle();
    expect(q("shot-p1")?.dataset.stage).toBe("1");
    expect(q("shot-mark-p1")).not.toBeNull();
  });

  it("scores points for a tile hit, in the seat that shot", async () => {
    await play("friend");
    const target = bigBoard("p1");
    await tapWhenAt("p1", "1", () => bigBoard("p1").x);
    await tapWhenAt("p1", "2", () => target.height);
    await run(1);
    expect(q("shot-mark-p1")?.dataset.hit).toBe("hit");
    expect(score("p1")).toBeGreaterThanOrEqual(1);
    expect(score("p2")).toBe(0);
    expect(q("shot-rival-p2")?.querySelector(".duo-hud__value")?.textContent).toBe(
      String(score("p1")),
    );
    expect(app?.audioPlayed).toContain("score");
    expect(q("shot-puff")?.dataset.hit).toBe("true");
  });

  it("costs a miss a reload pause that dims the lines and refuses taps", async () => {
    await play("friend");
    tap("p1");
    await run(1);
    // Fire at once: the height line is at the bottom, where no tile hangs.
    tap("p1");
    await run(1);
    expect(q("shot-mark-p1")?.dataset.hit).toBe("miss");
    expect(q("shot-p1")?.dataset.recovering).toBe("true");
    expect(q("shot-label-p1")?.textContent).toBe("Reloading");
    expect(app?.audioPlayed).toContain("miss");
    tap("p1");
    await settle();
    expect(q("shot-p1")?.dataset.stage).toBe("1");
    expect(q("shot-puff")?.dataset.hit).toBe("false");
    await run(40);
    expect(q("shot-p1")?.dataset.recovering).toBe("false");
    expect(score("p1")).toBe(0);
  });

  it("lets both seats shoot at once, one finger each", async () => {
    await play("friend");
    tap("p1", 1);
    tap("p2", 2);
    await settle();
    expect(q("shot-p1")?.dataset.stage).toBe("2");
    expect(q("shot-p2")?.dataset.stage).toBe("2");
  });

  it("locks a line by itself when it is left for three seconds", async () => {
    await play("friend");
    await run(190);
    expect(q("shot-p1")?.dataset.stage).toBe("2");
  });
});

describe("Quick Shot view: vs Bot", () => {
  it("leaves the top seat to the bot, which locks and fires through the core", async () => {
    await play("bot", 3);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("shot-label-p2")?.textContent).toBe("Bot shoots here");
    await run(900);
    expect(q("shot-mark-p2")).not.toBeNull();
    expect(q("shot-rival-p1")?.querySelector(".duo-hud__value")?.textContent).toBe(
      String(score("p2")),
    );
  });

  it("lets the player lock a line against the bot", async () => {
    await play("bot", 1);
    tap("p1");
    await settle();
    expect(q("shot-p1")?.dataset.stage).toBe("2");
  });
});

describe("Quick Shot view: reduced motion", () => {
  it("still plays, without the puff", async () => {
    await play("friend", null, true);
    tap("p1");
    await run(1);
    tap("p1");
    await run(1);
    expect(q("shot-mark-p1")).not.toBeNull();
    expect(q("shot-puff")).toBeNull();
  });
});
