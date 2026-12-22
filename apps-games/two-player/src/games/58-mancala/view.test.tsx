import { core } from "@web-games/two-player-core/games/58-mancala";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, mountApp } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { game } from "./index";
import { mancalaLayout, pitCentre, ringCentre, storeCentre } from "./layout";
import { settled, snapshotOf, sowFrames, stepDelay } from "./sowing";

const entry: GameEntry = {
  id: 58,
  slug: "mancala",
  name: "Mancala",
  archetype: "GT",
  minTouchPoints: 1,
  hasBot: true,
  batch: 2,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

/** Everything that changes state runs inside act(): Preact flushes state and effects on exit, so no assertion races a post-paint timer. */
const settle = (): Promise<void> =>
  act(async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, 30));
  });
const runFrames = (count: number): void => {
  void act(() => {
    app?.frames(count);
  });
};

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const tap = (seat: "p1" | "p2", pit: number): void => {
  const target = q(`mancala-tap-${seat}-${pit}`);
  if (!target) throw new Error(`no tap target ${pit} for ${seat}`);
  void act(() => {
    target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
};
const stones = (seat: "p1" | "p2", owner: "own" | "rival", pit: number): number =>
  Number(q(`mancala-board-${seat}-pit-${owner}-${pit}`)?.dataset.stones);
const store = (seat: "p1" | "p2", owner: "own" | "rival"): number =>
  Number(q(`mancala-board-${seat}-store-${owner}`)?.dataset.stones);
const wait = (ms: number): Promise<void> =>
  act(async () => {
    await new Promise<void>((resolve) => setTimeout(resolve, ms));
  });

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: { reduced?: boolean } = {},
) => {
  app = await mountApp({
    games: [entry],
    ...(options.reduced ? { systemReducedMotion: () => true } : {}),
  });
  app.services.router.push("play", { slug: "mancala", mode, level, seed: 4 });
  for (let i = 0; i < 20 && !q("match"); i += 1) await settle();
  await settle();
  runFrames(190);
  await settle();
  return app;
};

const startState = () =>
  core.init({
    seed: 1,
    options: {},
    rng: undefined as never,
    firstSeat: "p1",
    mode: "friend",
    level: null,
  });

describe("mancala view: layout and sowing frames", () => {
  it("places the own row below the rival row, own store on the right", () => {
    const layout = mancalaLayout({ width: 390, height: 380 });
    expect(pitCentre(layout, "own", 0).y).toBeGreaterThan(pitCentre(layout, "rival", 0).y);
    expect(pitCentre(layout, "own", 0).x).toBeLessThan(pitCentre(layout, "own", 5).x);
    expect(storeCentre(layout, "own").x).toBeGreaterThan(pitCentre(layout, "own", 5).x);
    expect(storeCentre(layout, "rival").x).toBeLessThan(pitCentre(layout, "own", 0).x);
    // Facing pits line up: own pit 1 sits under the rival's pit 4.
    expect(pitCentre(layout, "own", 1).x).toBe(pitCentre(layout, "rival", 4).x);
    expect(layout.pitch).toBeGreaterThanOrEqual(40);
    // The sowing continues up the right end into the rival's row, right to left.
    expect(ringCentre(layout, "p1", "p1", 6)).toEqual(storeCentre(layout, "own"));
    expect(ringCentre(layout, "p1", "p1", 7).x).toBeGreaterThan(
      ringCentre(layout, "p1", "p1", 12).x,
    );
    expect(ringCentre(layout, "p1", "p2", 6)).toEqual(storeCentre(layout, "rival"));
  });

  it("ends the sowing animation on exactly the board the core computed", () => {
    const before = startState();
    for (const pit of [0, 2, 5]) {
      const after = core.apply(before, "p1", { pit }, { rng: undefined as never });
      const move = after.last;
      if (!move) throw new Error("no move");
      const frames = sowFrames(snapshotOf(before), move, snapshotOf(after));
      expect(frames).toHaveLength(move.path.length + 2);
      expect(frames[0]?.pits.p1[pit]).toBe(0);
      expect(frames.slice(0, -1).every((f) => f.moving)).toBe(true);
      const last = frames[frames.length - 1];
      expect(last?.moving).toBe(false);
      expect(last?.pits).toEqual(after.pits);
      expect(last?.stores).toEqual(after.stores);
      const total = (f: (typeof frames)[number]) =>
        [...f.pits.p1, ...f.pits.p2].reduce((a, b) => a + b, 0) + f.stores.p1 + f.stores.p2;
      // Stones are never lost on the way: only the lifted stones are in the hand at the first frame.
      expect(total(frames[1] as (typeof frames)[number])).toBe(48 - move.stones + 1);
    }
    expect(settled({ ...startState(), you: "p1" }).moving).toBe(false);
  });

  it("keeps a long sowing under the cap", () => {
    expect(stepDelay(6)).toBe(110);
    expect(stepDelay(30) * 30).toBeLessThanOrEqual(1500);
  });
});

describe("mancala view: vs Friend", () => {
  it("draws the whole tray in both seats, the top one turned, with 4 stones per pit", async () => {
    await play("friend");
    expect(q("match")?.getAttribute("data-phase")).toBe("playing");
    expect(app?.host.querySelector("[data-seat='p2'] .duo-face--p2 .mancala")).not.toBeNull();
    expect(app?.host.querySelector("[data-seat='p1'] .duo-face--p1 .mancala")).not.toBeNull();
    for (const seat of ["p1", "p2"] as const) {
      for (let pit = 0; pit < 6; pit += 1) {
        expect(stones(seat, "own", pit)).toBe(4);
        expect(stones(seat, "rival", pit)).toBe(4);
      }
    }
    expect(q("mancala-status-p1")?.textContent).toContain("Your turn");
    expect(q("mancala-status-p2")?.textContent).toContain("Red's turn");
    expect(q("mancala-p1")?.dataset.enabled).toBe("true");
    expect(q("mancala-p2")?.dataset.enabled).toBe("false");
    expect((q("mancala-tap-p2-0") as HTMLButtonElement).disabled).toBe(true);
  });

  it("sows stone by stone, locks touches meanwhile and ends on the real counts", async () => {
    await play("friend");
    tap("p1", 0);
    await settle();
    expect(q("mancala-p1")?.dataset.busy).toBe("true");
    expect(q("mancala-p1")?.dataset.enabled).toBe("false");
    expect(q("mancala-status-p1")?.textContent).toContain("Sowing");
    // Mid-animation: the pit is lifted and the stones have not all landed yet.
    expect(stones("p1", "own", 0)).toBe(0);
    await wait(900);
    expect(q("mancala-p1")?.dataset.busy).toBe("false");
    expect([1, 2, 3, 4].map((pit) => stones("p1", "own", pit))).toEqual([5, 5, 5, 5]);
    expect(stones("p2", "rival", 0)).toBe(0);
    expect([1, 2, 3, 4].map((pit) => stones("p2", "rival", 5 - pit))).toEqual([5, 5, 5, 5]);
    expect(q("mancala-status-p2")?.textContent).toContain("Your turn");
    expect(q("mancala-p2")?.dataset.enabled).toBe("true");
  });

  it("gives an extra turn when the last stone lands in the store", async () => {
    await play("friend", null, { reduced: true });
    tap("p1", 2);
    await settle();
    expect(store("p1", "own")).toBe(1);
    expect(store("p2", "rival")).toBe(1);
    expect(stones("p1", "own", 2)).toBe(0);
    expect(q("mancala-status-p1")?.textContent).toContain("Go again");
    expect(q("mancala-p1")?.dataset.enabled).toBe("true");
    expect(q("mancala-p2")?.dataset.enabled).toBe("false");
    tap("p2", 1);
    await settle();
    expect(stones("p2", "own", 1)).toBe(4);
  });

  it("alternates seats and lets the top seat sow its own row", async () => {
    await play("friend", null, { reduced: true });
    tap("p1", 0);
    await settle();
    expect(q("mancala-p2")?.dataset.enabled).toBe("true");
    tap("p2", 5);
    await settle();
    expect(stones("p2", "own", 5)).toBe(0);
    expect(store("p2", "own")).toBe(1);
    expect(store("p1", "rival")).toBe(1);
    expect(stones("p1", "rival", 5)).toBe(0);
    // Pit 5 of the top seat sows into the bottom seat's row (its pit 0 was empty, now 1).
    expect(stones("p1", "own", 0)).toBe(1);
    expect(q("mancala-p1")?.dataset.enabled).toBe("true");
    expect(q("mancala-p2")?.dataset.enabled).toBe("false");
  });

  it("ignores an empty pit and plays the sound for a move", async () => {
    await play("friend", null, { reduced: true });
    tap("p1", 2);
    await settle();
    tap("p1", 2);
    await settle();
    expect((q("mancala-tap-p1-2") as HTMLButtonElement).disabled).toBe(true);
    expect(store("p1", "own")).toBe(1);
    expect(app?.audioPlayed).toContain("tap");
  });

  it("drops the pebble animation under reduced motion", async () => {
    await play("friend", null, { reduced: true });
    tap("p1", 0);
    await settle();
    expect(q("mancala-p1")?.classList.contains("mancala--still")).toBe(true);
    expect(q("mancala-p1")?.dataset.busy).toBe("false");
    expect(app?.host.querySelector(".mancala-pit--land")).toBeNull();
    expect(stones("p1", "own", 4)).toBe(5);
  });
});

describe("mancala view: vs Bot", () => {
  it("takes no touches in the top seat and lets the bot answer through the core", async () => {
    await play("bot", 1);
    expect(q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
    expect((q("mancala-tap-p2-0") as HTMLButtonElement).disabled).toBe(true);
    expect(q("mancala-status-p2")?.textContent).toContain("Your turn");
    tap("p1", 0);
    await settle();
    await wait(800);
    expect(q("mancala-status-p2")?.textContent).toContain("thinking");
    runFrames(120);
    await settle();
    await wait(1700);
    const emptied = Array.from({ length: 6 }, (_, pit) => stones("p1", "rival", pit)).filter(
      (n) => n === 0,
    );
    expect(emptied.length).toBeGreaterThan(0);
    const total =
      Array.from(
        { length: 6 },
        (_, pit) => stones("p1", "own", pit) + stones("p1", "rival", pit),
      ).reduce((a, b) => a + b, 0) +
      store("p1", "own") +
      store("p1", "rival");
    expect(total).toBe(48);
    expect(q("mancala-p1")?.dataset.busy).toBe("false");
  });
});
