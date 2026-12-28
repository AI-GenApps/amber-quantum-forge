import {
  type BackgammonView,
  core as backgammonCore,
} from "@web-games/two-player-core/games/26-backgammon";
import { render as mount } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Harness, mountApp, settle } from "../../../test/helpers";
import type { GameEntry, SeatProps } from "../../catalog";
import { BackgammonSeat, statusText } from "./BackgammonSeat";
import {
  absOf,
  bgLayout,
  centreOf,
  nearestSpot,
  POINT_COUNT,
  pointBox,
  relOf,
  type Spot,
  spotBox,
} from "./geometry";
import { game } from "./index";
import { diceShown, hasDieChoice, onlyMove, optionsOf, sourcesOf, targetsFor } from "./moves";

const entry: GameEntry = {
  id: 26,
  slug: "backgammon",
  name: "Backgammon",
  archetype: "CD",
  minTouchPoints: 1,
  hasBot: true,
  batch: 3,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

type Seat = "p1" | "p2";
let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

/** Everything that changes state runs inside act(): Preact flushes state and effects on exit. */
const wait = (ms = 30): Promise<void> =>
  act(async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, ms));
  });
const runFrames = (count: number): void => {
  void act(() => {
    app?.frames(count);
  });
};
const click = (el: Element | null | undefined): void => {
  if (!el) throw new Error("element not found");
  void act(() => {
    (el as HTMLElement).click();
  });
};
const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const all = (selector: string): HTMLElement[] => [
  ...(app?.host.querySelectorAll<HTMLElement>(selector) ?? []),
];
const layout = bgLayout({ width: 390, height: 380 });

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: Parameters<typeof mountApp>[0] = {},
): Promise<Harness> => {
  app = await mountApp({ games: [entry], ...options });
  app.services.router.push("play", { slug: "backgammon", mode, level, seed: 7 });
  for (let i = 0; i < 20 && !q("match"); i += 1) await settle();
  await settle();
  runFrames(200);
  await wait();
  return app;
};

const moves = (seat: Seat = "p1"): number => Number(q(`bg-${seat}`)?.dataset.moves);
const enabled = (seat: Seat): boolean => q(`bg-${seat}`)?.dataset.enabled === "true";
const roll = async (seat: Seat): Promise<void> => {
  click(q(`bg-roll-${seat}`));
  await wait();
};
const keys = (seat: Seat): HTMLElement[] => all(`[data-testid^='bg-key-${seat}-']`);

/** Lifts the first movable checker and plays the first ringed landing. */
const playOne = async (seat: Seat): Promise<void> => {
  const [source] = keys(seat);
  click(source);
  await wait();
  const target = keys(seat)[1];
  click(target);
  await wait();
};

/** Rolls and plays until the seat is no longer on turn (or the guard runs out). */
const finishTurn = async (seat: Seat): Promise<void> => {
  for (let i = 0; i < 12 && enabled(seat); i += 1) {
    const rollButton = q(`bg-roll-${seat}`) as HTMLButtonElement | null;
    if (rollButton && !rollButton.disabled) await roll(seat);
    else await playOne(seat);
  }
};

/** happy-dom has no layout: give the seat's zone the real seat size so its touches mirror. */
const fire = (seat: Seat, type: string, point: [number, number], id = 1): void => {
  const zone = q(`zone-${seat}`);
  if (!zone) throw new Error("no zone");
  zone.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 390, bottom: 380, width: 390, height: 380, x: 0, y: 0 }) as DOMRect;
  void act(() => {
    zone.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        clientX: point[0],
        clientY: point[1],
      }),
    );
  });
};
/** The screen point of a spot's centre, as the zone of `seat` would receive it. */
const screenPoint = (seat: Seat, spot: Spot): [number, number] => {
  const c = centreOf(spotBox(layout, seat, spot));
  return seat === "p1" ? [c.x, c.y] : [layout.width - c.x, layout.height - c.y];
};
const touch = async (seat: Seat, spot: Spot): Promise<void> => {
  fire(seat, "pointerdown", screenPoint(seat, spot));
  fire(seat, "pointerup", screenPoint(seat, spot));
  await wait();
};

describe("26 Backgammon view: geometry", () => {
  it("reads every seat's board from its own side and round-trips the numbering", () => {
    for (const seat of ["p1", "p2"] as const) {
      for (let i = 0; i < POINT_COUNT; i += 1) {
        expect(absOf(seat, relOf(seat, i))).toBe(i);
      }
    }
    // Home is the bottom six rows of the right column for both seats.
    const home = (seat: Seat, index: number) => pointBox(layout, seat, index);
    expect(home("p1", 0).y).toBeGreaterThan(home("p1", 5).y);
    expect(home("p2", 23).y).toBe(home("p1", 0).y);
    expect(home("p2", 18).y).toBe(home("p1", 5).y);
    expect(home("p1", 0).x).toBe(home("p2", 23).x);
    expect(home("p1", 0).x).toBeGreaterThan(home("p1", 23).x);
    // Facing points are across the bar from each other.
    expect(home("p1", 11).y).toBe(home("p1", 12).y);
    expect(home("p1", 11).x).toBeGreaterThan(home("p1", 12).x);
  });

  it("keeps every point row, the bar and the tray inside the seat", () => {
    for (let i = 0; i < POINT_COUNT; i += 1) {
      const box = pointBox(layout, "p1", i);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.w).toBeLessThanOrEqual(layout.width);
      expect(box.y + box.h).toBeLessThanOrEqual(layout.stripTop);
      expect(box.h).toBeGreaterThanOrEqual(20);
    }
    const tray = spotBox(layout, "p1", "off");
    expect(tray.x + tray.w).toBeLessThanOrEqual(layout.width);
    expect(layout.stripTop + layout.stripH).toBeLessThanOrEqual(380);
  });

  it("snaps a press to the nearest candidate within reach and ignores the rest", () => {
    const c = centreOf(pointBox(layout, "p1", 5));
    expect(nearestSpot(layout, "p1", c, [5, 12])).toBe(5);
    // A press on a row that is not a candidate snaps to the closest one that is.
    const next = centreOf(pointBox(layout, "p1", 4));
    expect(nearestSpot(layout, "p1", next, [5, 12])).toBe(5);
    const far = centreOf(pointBox(layout, "p1", 23));
    expect(nearestSpot(layout, "p1", far, [5])).toBeNull();
    expect(nearestSpot(layout, "p1", c, [])).toBeNull();
    const bar = centreOf(spotBox(layout, "p1", "bar"));
    expect(nearestSpot(layout, "p1", bar, ["bar", 5])).toBe("bar");
  });
});

describe("26 Backgammon view: move helpers", () => {
  const start = (): BackgammonView => {
    const state = backgammonCore.init({
      seed: 1,
      options: {},
      rng: undefined as never,
      firstSeat: "p1",
      mode: "friend",
      level: null,
    });
    return { ...state, you: "p1", phase: "move", remaining: [6, 5] };
  };

  it("lists the legal single-die moves with where they land", () => {
    const options = optionsOf(start(), "p1");
    expect(options.length).toBeGreaterThan(0);
    expect(sourcesOf(options)).toContain(23);
    const from23 = targetsFor(options, 23, false);
    expect(from23.get(17)).toBe(6);
    // Blue holds point 18 with five checkers, so the 5 cannot land there.
    expect(from23.has(18)).toBe(false);
    expect(hasDieChoice(options, 23)).toBe(false);
  });

  it("plays a lone legal move by itself, and only then", () => {
    const options = optionsOf(start(), "p1");
    expect(onlyMove(options)).toBeNull();
    expect(onlyMove(options.slice(0, 1))).toEqual(options[0]);
    expect(onlyMove([])).toBeNull();
  });

  it("offers a die choice when two dice bear off the same checker, lower die by default", () => {
    const view = start();
    const points = Array.from({ length: 24 }, () => 0);
    points[3] = 2;
    const home: BackgammonView = {
      ...view,
      points,
      off: { p1: 13, p2: 0 },
      remaining: [6, 5],
    };
    const options = optionsOf(home, "p1");
    expect(hasDieChoice(options, 3)).toBe(true);
    expect(targetsFor(options, 3, false).get("off")).toBe(5);
    expect(targetsFor(options, 3, true).get("off")).toBe(6);
  });

  it("shows spent dice dim and a count on doubles", () => {
    const view = start();
    const rolled: BackgammonView = { ...view, roll: { seat: "p1", dice: [6, 5], blocked: false } };
    expect(diceShown(rolled, "p1")?.spent).toEqual([false, false]);
    expect(diceShown({ ...rolled, remaining: [5] }, "p1")?.spent).toEqual([true, false]);
    expect(diceShown(rolled, "p2")).toBeNull();
    const doubles: BackgammonView = {
      ...view,
      roll: { seat: "p1", dice: [3, 3], blocked: false },
      remaining: [3, 3, 3],
    };
    expect(diceShown(doubles, "p1")).toEqual({ values: [3, 3], spent: [false, false], left: 3 });
    expect(diceShown({ ...doubles, turn: "p2", phase: "roll" }, "p1")?.spent).toEqual([true, true]);
  });
});

describe("26 Backgammon view: vs Friend", () => {
  it("keeps the shell's seat measure clean: no inner element answers to data-seat", async () => {
    await play("friend");
    for (const seat of ["p1", "p2"]) {
      expect(app?.host.querySelector(`[data-seat='${seat}']`)?.classList.contains("duo-seat")).toBe(
        true,
      );
    }
    expect(app?.host.querySelectorAll(".duo-zone [data-seat]").length).toBe(0);
  });

  it("draws the whole board in both seats with fifteen checkers each", async () => {
    await play("friend");
    expect(app?.host.querySelector("[data-seat='p2'] .duo-face--p2 .bg-board")).not.toBeNull();
    expect(app?.host.querySelector("[data-seat='p1'] .duo-face--p1 .bg-board")).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      for (const owner of ["p1", "p2"]) {
        const total = all(`[data-testid^='bg-stack-${seat}-'][data-owner='${owner}']`).reduce(
          (sum, el) => sum + Number(el.dataset.count),
          0,
        );
        expect(total).toBe(15);
      }
    }
    // Red starts on core point 23, Blue on core point 0, in both copies.
    expect(q("bg-stack-p1-23")?.dataset.owner).toBe("p1");
    expect(q("bg-stack-p2-23")?.dataset.owner).toBe("p1");
    expect(q("bg-stack-p2-0")?.dataset.owner).toBe("p2");
    // Each seat's own home board is at the bottom right of its own copy.
    expect(q("bg-point-p1-0")?.dataset.side).toBe("right");
    expect(q("bg-point-p1-0")?.dataset.row).toBe("11");
    expect(q("bg-point-p2-23")?.dataset.side).toBe("right");
    expect(q("bg-point-p2-23")?.dataset.row).toBe("11");
    expect(enabled("p1")).toBe(true);
    expect(enabled("p2")).toBe(false);
    expect(q("bg-say-p1")?.textContent).toContain("Your roll");
    expect(q("bg-say-p2")?.textContent).toContain("Red's turn");
  });

  it("lets only the seat on turn press ROLL, then shows the dice and the ringed checkers", async () => {
    await play("friend");
    expect((q("bg-roll-p1") as HTMLButtonElement).disabled).toBe(false);
    expect((q("bg-roll-p2") as HTMLButtonElement).disabled).toBe(true);
    await roll("p1");
    expect((q("bg-roll-p1") as HTMLButtonElement).disabled).toBe(true);
    const values = [0, 1].map((i) => Number(q(`bg-die-p1-${i}`)?.dataset.value));
    expect(values.every((v) => v >= 1 && v <= 6)).toBe(true);
    expect(q("bg-p1")?.dataset.phase).toBe("move");
    expect(q("bg-say-p1")?.textContent).toContain("Play");
    expect(q("bg-p1")?.dataset.movable).not.toBe("");
    expect(app?.audioPlayed).toContain("tap");
    expect(keys("p2")).toHaveLength(0);
  });

  it("lifts a tapped checker, rings its landings with the die, and plays a tapped landing", async () => {
    await play("friend");
    await roll("p1");
    const before = moves();
    const source = Number((q("bg-p1")?.dataset.movable ?? "").split(",")[0]);
    await touch("p1", source);
    expect(q("bg-p1")?.dataset.selected).toBe(String(source));
    const offers = all("[data-testid^='bg-offer-p1-']");
    expect(offers.length).toBeGreaterThan(0);
    expect(Number(offers[0]?.dataset.die)).toBeGreaterThanOrEqual(1);
    const landing = Number(offers[0]?.dataset.testid?.split("-").pop());
    await touch("p1", landing);
    expect(moves()).toBe(before + 1);
    expect(q("bg-p1")?.dataset.selected).toBeUndefined();
  });

  it("drops the lift on a second tap of the same checker and ignores empty rows", async () => {
    await play("friend");
    await roll("p1");
    const source = Number((q("bg-p1")?.dataset.movable ?? "").split(",")[0]);
    await touch("p1", source);
    expect(q("bg-p1")?.dataset.selected).toBe(String(source));
    await touch("p1", source);
    expect(q("bg-p1")?.dataset.selected).toBeUndefined();
    expect(moves()).toBe(moves("p2"));
  });

  it("lets the player slide a checker onto a landing, and puts it back when dropped elsewhere", async () => {
    await play("friend");
    await roll("p1");
    const source = Number((q("bg-p1")?.dataset.movable ?? "").split(",")[0]);
    const before = moves();
    fire("p1", "pointerdown", screenPoint("p1", source));
    await wait();
    expect(q("bg-p1")?.dataset.selected).toBe(String(source));
    const landing = Number(
      all("[data-testid^='bg-offer-p1-']")[0]?.dataset.testid?.split("-").pop(),
    );
    fire("p1", "pointermove", screenPoint("p1", landing));
    await wait();
    expect(q("bg-ghost-p1")).not.toBeNull();
    fire("p1", "pointerup", screenPoint("p1", landing));
    await wait();
    expect(q("bg-ghost-p1")).toBeNull();
    expect(moves()).toBe(before + 1);
    // Slide a second checker and let go far from every landing: nothing moves, the lift ends.
    const next = Number((q("bg-p1")?.dataset.movable ?? "").split(",")[0]);
    fire("p1", "pointerdown", screenPoint("p1", next));
    await wait();
    fire("p1", "pointermove", [10, 372]);
    fire("p1", "pointerup", [10, 372]);
    await wait();
    expect(moves()).toBe(before + 1);
    expect(q("bg-p1")?.dataset.selected).toBeUndefined();
  });

  it("passes the turn to the top seat, whose mirrored touches move its own checkers", async () => {
    await play("friend");
    await finishTurn("p1");
    expect(enabled("p1")).toBe(false);
    expect(enabled("p2")).toBe(true);
    expect(q("bg-say-p2")?.textContent).toContain("Your roll");
    await roll("p2");
    const source = Number((q("bg-p2")?.dataset.movable ?? "").split(",")[0]);
    const before = moves("p2");
    await touch("p2", source);
    expect(q("bg-p2")?.dataset.selected).toBe(String(source));
    const landing = Number(
      all("[data-testid^='bg-offer-p2-']")[0]?.dataset.testid?.split("-").pop(),
    );
    await touch("p2", landing);
    expect(moves("p2")).toBe(before + 1);
    expect(keys("p1")).toHaveLength(0);
  });

  it("moves with the keyboard route and keeps the same board in both copies", async () => {
    await play("friend");
    await roll("p1");
    await playOne("p1");
    for (let i = 0; i < POINT_COUNT; i += 1) {
      const a = q(`bg-stack-p1-${i}`);
      const b = q(`bg-stack-p2-${i}`);
      expect(a?.dataset.count).toBe(b?.dataset.count);
      expect(a?.dataset.owner).toBe(b?.dataset.owner);
    }
  });

  it("draws nothing but a still board under reduced motion", async () => {
    await play("friend", null, { systemReducedMotion: () => true });
    expect(q("bg-p1")?.classList.contains("bg--still")).toBe(true);
    expect(q("bg-p2")?.classList.contains("bg--still")).toBe(true);
  });
});

describe("26 Backgammon view: vs Bot", () => {
  it.each([
    1, 2, 3,
  ] as const)("plays the bot at level %i through the same actions", async (level) => {
    await play("bot", level);
    expect((q("bg-roll-p2") as HTMLButtonElement).disabled).toBe(true);
    await finishTurn("p1");
    expect(q("bg-say-p2")?.textContent).toContain("Bot is rolling");
    const before = moves("p2");
    for (let i = 0; i < 12 && !enabled("p1"); i += 1) runFrames(60);
    await wait();
    expect(enabled("p1")).toBe(true);
    expect(moves("p2")).toBeGreaterThan(before);
    expect(keys("p2")).toHaveLength(0);
    expect(q("bg-roll-p1")).not.toBeNull();
  });

  it("takes no touches on the bot's half", async () => {
    await play("bot", 2);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(q("zone-p1")?.dataset.disabled).toBeUndefined();
  });
});

const stubProps = (
  view: BackgammonView,
  submit: (action: never) => boolean = () => true,
  patch: Partial<SeatProps<BackgammonView>> = {},
): SeatProps<BackgammonView, never> =>
  ({
    seat: "p1",
    view,
    phase: "playing",
    mode: "friend",
    isBot: false,
    scores: { p1: 0, p2: 0 },
    submit,
    size: { width: 390, height: 380 },
    feel: { emit: vi.fn(), setLayout: vi.fn() } as never,
    reducedMotion: false,
    ...patch,
  }) as never;

const emptyState = (patch: Partial<BackgammonView>): BackgammonView => ({
  points: Array.from({ length: 24 }, () => 0),
  bar: { p1: 0, p2: 0 },
  off: { p1: 0, p2: 0 },
  turn: "p1",
  phase: "move",
  remaining: [6, 5],
  roll: { seat: "p1", dice: [6, 5], blocked: false },
  moves: 10,
  winner: null,
  capped: false,
  you: "p1",
  ...patch,
});

const host = (): HTMLElement => {
  const el = document.createElement("div");
  document.body.append(el);
  return el;
};
const render = (node: Parameters<typeof mount>[0], el: HTMLElement): void =>
  void act(() => {
    mount(node, el);
  });

describe("26 Backgammon view: positions", () => {
  it("rings the bear-off tray with the die, and lets a tap on the dice swap it", async () => {
    const points = Array.from({ length: 24 }, () => 0);
    points[3] = 2;
    points[20] = -2;
    const submit = vi.fn(() => true);
    const el = host();
    render(
      <BackgammonSeat
        {...stubProps(emptyState({ points, off: { p1: 13, p2: 13 } }), submit as never)}
      />,
      el,
    );
    await wait();
    click(el.querySelector("[data-testid='bg-key-p1-3']"));
    await wait();
    const offer = () => el.querySelector<HTMLElement>("[data-testid='bg-offer-p1-off']");
    expect(offer()?.dataset.die).toBe("5");
    click(el.querySelector("[data-testid='bg-die-p1-0']"));
    await wait();
    expect(offer()?.dataset.die).toBe("6");
    click(el.querySelector("[data-testid='bg-key-p1-off']"));
    expect(submit).toHaveBeenCalledWith({ type: "move", from: 3, die: 6 });
    expect(el.querySelector("[data-testid='bg-off-p1-p1']")?.getAttribute("data-count")).toBe("13");
  });

  it("makes a checker on the bar the only one to lift, and shows both bars", async () => {
    const points = Array.from({ length: 24 }, () => 0);
    points[10] = 3;
    points[4] = -2;
    const el = host();
    render(
      <BackgammonSeat
        {...stubProps(emptyState({ points, bar: { p1: 1, p2: 2 }, remaining: [3, 2] }))}
      />,
      el,
    );
    await wait();
    expect(el.querySelector("[data-testid='bg-p1']")?.getAttribute("data-movable")).toBe("bar");
    expect(el.querySelector("[data-testid='bg-bar-p1-p1']")?.getAttribute("data-count")).toBe("1");
    expect(el.querySelector("[data-testid='bg-bar-p1-p2']")?.getAttribute("data-count")).toBe("2");
  });

  it("plays a lone legal move by itself after a pause", async () => {
    const points = Array.from({ length: 24 }, () => 0);
    points[10] = 1;
    points[2] = -2;
    const submit = vi.fn(() => true);
    const el = host();
    render(
      <BackgammonSeat
        {...stubProps(
          emptyState({
            points,
            remaining: [3],
            roll: { seat: "p1", dice: [3, 3], blocked: false },
          }),
          submit as never,
        )}
      />,
      el,
    );
    expect(submit).not.toHaveBeenCalled();
    await wait(700);
    expect(submit).toHaveBeenCalledWith({ type: "move", from: 10, die: 3 });
  });

  it("announces a win, a loss, a pip-count decision, a draw and a lost turn", () => {
    const base = { seat: "p1", phase: "playing", isBot: false, mode: "friend" } as const;
    const say = (view: BackgammonView, extra: Partial<typeof base> = {}) =>
      statusText({ ...base, ...extra, view });
    expect(say(emptyState({ winner: "p1" }))).toBe("Red wins!");
    expect(say(emptyState({ winner: "p2" }))).toBe("Blue wins");
    expect(say(emptyState({ winner: "p2" }), { mode: "bot" } as never)).toBe("Bot wins");
    expect(say(emptyState({ winner: "p1", capped: true }))).toBe("Red wins on pips!");
    expect(say(emptyState({ winner: "draw", capped: true }))).toBe("Draw on pips");
    expect(
      say(
        emptyState({
          turn: "p2",
          phase: "roll",
          roll: { seat: "p1", dice: [2, 1], blocked: true },
        }),
      ),
    ).toBe("No legal move");
    expect(say(emptyState({ phase: "roll" }), { phase: "countdown" } as never)).toBe("Get ready");
  });
});
