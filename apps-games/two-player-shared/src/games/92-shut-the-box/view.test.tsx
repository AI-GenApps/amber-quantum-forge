import { ALL_TILES, subsetsSumming } from "@web-games/two-player-core/games/92-shut-the-box";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import {
  type Harness,
  game as makeEntry,
  mountApp,
  settle as rawSettle,
} from "../../../test/helpers";
import { game } from "./index";

type SeatId = "p1" | "p2";
const SEED = 4;
let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const settle = (): Promise<void> => act(async () => rawSettle());
const frames = (count: number): void => {
  void act(() => {
    app?.frames(count);
  });
};
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const button = (id: string): HTMLButtonElement => {
  const el = q(id);
  if (!el) throw new Error(`no ${id}`);
  return el as HTMLButtonElement;
};
const press = async (id: string): Promise<void> => {
  void act(() => button(id).click());
  await settle();
};
const dice = (seat: SeatId): number[] =>
  [0, 1].map((i) => Number(q(`die-${seat}-${i}`)?.getAttribute("data-value") ?? 0));
const openTiles = (seat: SeatId): number[] =>
  ALL_TILES.filter((t) => q(`tile-${seat}-${t}`)?.getAttribute("data-state") !== "shut");
const turn = (): string | null => q("sb-p1")?.getAttribute("data-turn") ?? null;

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(92, "CD", {
    slug: "shut-the-box",
    name: "Shut the Box",
    load: async () => ({ game }),
  });
  app = await mountApp({
    sandbox: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "shut-the-box", mode, level, seed: SEED });
  await settle();
  await settle();
  frames(200);
  await settle();
  return app;
};

/** Rolls, picks the first matching set from what is on screen and shuts it. */
const shutOnce = async (seat: SeatId): Promise<number[]> => {
  await press(`roll-${seat}`);
  const sum = dice(seat).reduce((a, b) => a + b, 0);
  const set = subsetsSumming(openTiles(seat), sum)[0] ?? [];
  for (const tile of set) await press(`tile-${seat}-${tile}`);
  await press(`shut-${seat}`);
  return set;
};

describe("Shut the Box view, vs Friend", () => {
  it("draws one rail of twelve tiles per seat, the top copy turned half a turn", async () => {
    await play("friend");
    for (const seat of ["p1", "p2"] as const) {
      expect(app?.host.querySelectorAll(`[data-testid^='tile-${seat}-']`)).toHaveLength(12);
      expect(app?.host.querySelectorAll(`[data-testid='mini-${seat}'] [data-state]`)).toHaveLength(
        12,
      );
    }
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='sb-p2']"),
    ).not.toBeNull();
    expect(turn()).toBe("p1");
    expect(button("roll-p1").disabled).toBe(false);
    expect(button("roll-p2").disabled).toBe(true);
    expect(button("shut-p1").disabled).toBe(true);
    expect(q("sb-p2")?.className).toContain("sb--waiting");
  });

  it("rolls the dice into both copies, then shuts tiles that add up to the roll", async () => {
    await play("friend");
    await press("roll-p1");
    const [a, b] = dice("p1");
    expect(a).toBeGreaterThan(0);
    expect(dice("p2")).toEqual([a, b]);
    const sum = (a as number) + (b as number);
    expect(q("sb-status-p1")?.textContent).toContain(`${sum}`);
    expect(button("roll-p1").disabled).toBe(true);

    const set = subsetsSumming(ALL_TILES, sum)[0] as number[];
    // One tile short of the sum keeps Shut off; a tile picked twice is put back.
    const [first, ...rest] = set;
    await press(`tile-p1-${first}`);
    expect(q(`tile-p1-${first}`)?.getAttribute("data-state")).toBe("lifted");
    if (rest.length > 0) expect(button("shut-p1").disabled).toBe(true);
    await press(`tile-p1-${first}`);
    expect(q(`tile-p1-${first}`)?.getAttribute("data-state")).toBe("open");

    for (const tile of set) await press(`tile-p1-${tile}`);
    expect(q("sb-sum-p1")?.textContent).toBe(`${sum} / ${sum}`);
    expect(button("shut-p1").disabled).toBe(false);
    await press("shut-p1");
    for (const tile of set) {
      expect(q(`tile-p1-${tile}`)?.getAttribute("data-state")).toBe("shut");
      expect(q("mini-p1")?.querySelectorAll("[data-state='shut']").length).toBe(set.length);
    }
    expect(turn()).toBe("p1");
    expect(button("roll-p1").disabled).toBe(false);
  });

  it("ignores the rival seat's taps and a second finger", async () => {
    await play("friend");
    await press("roll-p2");
    expect(dice("p1")).toEqual([0, 0]);
    void act(() => {
      q("sb-p1")?.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true, pointerId: 7, isPrimary: false }),
      );
    });
    await press("roll-p1");
    expect(dice("p1")).toEqual([0, 0]);
    await press("roll-p1");
    expect(dice("p1")[0]).toBeGreaterThan(0);
  });
});

describe("Shut the Box view, vs Bot", () => {
  it("gives the bot's seat no controls and lets the bot play its turn through the core", async () => {
    const harness = await play("bot", 3);
    expect(button("roll-p2").disabled).toBe(true);
    expect(q("sb-status-p2")?.textContent).toBe("Bot is rolling");
    // The human rolls and shuts until the turn passes to the bot.
    const playing = (): boolean => q("match")?.getAttribute("data-phase") === "playing";
    for (let i = 0; i < 30 && turn() === "p1" && playing(); i += 1) {
      if (button("roll-p1").disabled) await settle();
      else await shutOnce("p1");
    }
    expect(turn()).toBe("p2");
    for (let i = 0; i < 40 && openTiles("p2").length === 12 && playing(); i += 1) {
      harness.frames(40);
      await settle();
    }
    expect(openTiles("p2").length).toBeLessThan(12);
  });
});

describe("Shut the Box view, settings", () => {
  it("drops the tile animation under reduced motion", async () => {
    await play("friend", null, true);
    expect(q("sb-p1")?.className).toContain("sb--still");
  });
});
