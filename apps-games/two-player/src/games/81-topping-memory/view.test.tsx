import { createRng } from "@web-games/kit";
import { core as toppingMemoryCore } from "@web-games/two-player-core/games/81-topping-memory";
import { createMatchRunner } from "@web-games/two-player-core/match";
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
const SEED = 6;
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
const stage = (seat: SeatId): string | null => q(`tm-${seat}`)?.getAttribute("data-stage") ?? null;
const placed = (seat: SeatId): number =>
  Number(q(`tm-pizza-${seat}`)?.getAttribute("data-count") ?? 0);
const toUp = async (seat: SeatId, wanted: string, limit = 60): Promise<void> => {
  for (let i = 0; i < limit && stage(seat) !== wanted; i += 1) {
    frames(20);
    await settle();
  }
  expect(stage(seat)).toBe(wanted);
};

/** The first round's pattern, from a second runner on the same seed (a test may read the whole state). */
const pattern = (): readonly number[] => {
  const runner = createMatchRunner({
    core: toppingMemoryCore,
    seed: SEED,
    mode: "friend",
    level: 3,
    makeRng: createRng,
  });
  runner.begin();
  const state = runner.state().game;
  if (!state) throw new Error("no state");
  return state.pattern;
};

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  reduced = false,
): Promise<Harness> => {
  const entry = makeEntry(81, "OT", {
    slug: "topping-memory",
    name: "Topping Memory",
    minTouchPoints: 2,
    load: async () => ({ game }),
  });
  app = await mountApp({
    sandbox: [entry],
    ...(reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "topping-memory", mode, level, seed: SEED });
  await settle();
  await settle();
  frames(200);
  await settle();
  return app;
};

describe("Topping Memory view, vs Friend", () => {
  it("shows the same demo on both upright pizzas, the top copy turned half a turn", async () => {
    await play("friend");
    expect(stage("p1")).toBe("demo");
    expect(
      app?.host.querySelector("[data-seat='p2'] .duo-face--p2 [data-testid='tm-p2']"),
    ).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      expect(app?.host.querySelectorAll(`[data-testid^='tm-tile-${seat}-']`)).toHaveLength(6);
      expect(q(`tm-pizza-${seat}-spot-1`)?.getAttribute("data-topping")).toBe(
        ["tomato", "mushroom", "basil", "cheese", "anchovy", "salami"][pattern()[0] as number],
      );
    }
    expect(button("tm-bell-p1").disabled).toBe(true);
  });

  it("shakes the tray and ignores a tap before the build phase opens", async () => {
    await play("friend");
    await press("tm-tile-p1-0");
    expect(placed("p1")).toBe(1);
    expect(q("tm-tray-p1")?.className).toContain("tm-tray--shake");
    expect(stage("p1")).toBe("demo");
  });

  it("lets both seats build at once, rings the right pizza first and marks both", async () => {
    await play("friend");
    const target = pattern();
    await toUp("p1", "build");
    expect(q("tm-status-p2")?.textContent).toContain(`0 of ${target.length}`);
    // Both seats place in turn, interleaved: neither waits for the other.
    for (const [index, topping] of target.entries()) {
      await press(`tm-tile-p1-${topping}`);
      await press(`tm-tile-p2-${(topping + 1) % 6}`);
      expect(placed("p1")).toBe(index + 1);
      expect(placed("p2")).toBe(index + 1);
    }
    expect(q("tm-p1")?.getAttribute("data-rival-placed")).toBe(String(target.length));
    // The rival's toppings never show: only the count crossed the table.
    expect(q("tm-p1")?.querySelector("[data-testid^='tm-pizza-p2']")).toBeNull();
    await press("tm-tile-p1-0");
    expect(placed("p1")).toBe(target.length);
    await press("tm-bell-p1");
    expect(button("tm-bell-p1").getAttribute("data-state")).toBe("rung");
    expect(q("tm-p2")?.getAttribute("data-rival-bell")).toBe("rung");
    await press("tm-bell-p2");
    await toUp("p1", "over", 5);
    expect(q("tm-pizza-p1")?.getAttribute("class")).toContain("tm-pizza--right");
    expect(q("tm-pizza-p2")?.getAttribute("class")).toContain("tm-pizza--wrong");
    expect(q("tm-status-p1")?.textContent).toContain("Right");
    expect(q("tm-status-p2")?.textContent).toBe("Not quite");
    expect(app?.host.querySelectorAll("[data-testid='tm-pattern-p1'] li")).toHaveLength(
      target.length,
    );
  });

  it("takes the last topping off with a tap on it and refuses the bell until the pizza is full", async () => {
    await play("friend");
    const target = pattern();
    await toUp("p1", "build");
    await press(`tm-tile-p1-${target[0]}`);
    await press(`tm-tile-p1-${target[1]}`);
    expect(placed("p1")).toBe(2);
    expect(button("tm-bell-p1").disabled).toBe(true);
    await press("tm-undo-p1");
    expect(placed("p1")).toBe(1);
  });
});

describe("Topping Memory view, vs Bot", () => {
  it("gives the bot's seat no taps and lets the bot build and ring through the same actions", async () => {
    const harness = await play("bot", 3);
    expect(button("tm-tile-p2-0").disabled).toBe(true);
    expect(button("tm-tile-p1-0").disabled).toBe(false);
    let mostPlaced = 0;
    let bell = "idle";
    let covered = false;
    for (let i = 0; i < 80 && stage("p1") !== "over"; i += 1) {
      harness.frames(30);
      await settle();
      mostPlaced = Math.max(mostPlaced, Number(q("tm-p1")?.getAttribute("data-rival-placed")));
      if (q("tm-p1")?.getAttribute("data-rival-bell") === "rung") bell = "rung";
      if (stage("p2") === "build" && placed("p2") > 0) {
        covered = q("tm-pizza-p2-spot-1")?.getAttribute("data-topping") === "hidden";
      }
    }
    expect(mostPlaced).toBe(pattern().length);
    expect(bell).toBe("rung");
    expect(covered).toBe(true);
    expect(stage("p1")).toBe("over");
  });
});

describe("Topping Memory view, settings", () => {
  it("drops the topping animation under reduced motion", async () => {
    await play("friend", null, true);
    expect(q("tm-p1")?.className).toContain("tm--still");
    expect(app?.host.querySelector(".tm-placed--drop")).toBeNull();
  });
});
