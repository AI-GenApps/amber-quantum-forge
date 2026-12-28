import { createRng } from "@web-games/kit";
import { type ReversiView, core as reversiCore } from "@web-games/two-player-core/games/90-reversi";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { type Harness, mountApp, settle } from "../../../test/helpers";
import type { GameEntry } from "../../catalog";
import { game } from "./index";
import { boardSide, statusText } from "./ReversiSeat";

const entry: GameEntry = {
  id: 90,
  slug: "reversi",
  name: "Reversi",
  archetype: "GT",
  minTouchPoints: 1,
  hasBot: true,
  batch: 2,
  blurb: "test",
  rules: "test",
  load: async () => ({ game }),
};

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

/** Display frames and input run inside act(): Preact flushes state and effects on exit, so no assertion races a post-paint timer. */
const runFrames = (count: number): void => {
  void act(() => {
    app?.frames(count);
  });
};

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const all = (selector: string): number => app?.host.querySelectorAll(selector).length ?? 0;
/** Taps are svg rects: they have no `click()`, so send the event the way a finger's tap would. */
const press = (target: Element | null | undefined): void => {
  if (!target) throw new Error("no tap target");
  void act(() => {
    target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
};
const tap = (seat: "p1" | "p2", x: number, y: number): void =>
  press(q(`rev-board-${seat}-tap-${x}-${y}`));

const play = async (
  mode: "friend" | "bot",
  level: 1 | 2 | 3 | null = null,
  options: Parameters<typeof mountApp>[0] = {},
) => {
  app = await mountApp({ games: [entry], ...options });
  app.services.router.push("play", { slug: "reversi", mode, level, seed: 3 });
  for (let i = 0; i < 20 && !q("match"); i += 1) await settle();
  await settle();
  runFrames(200);
  await settle();
  return app;
};

const fresh = (): ReversiView => ({
  ...reversiCore.init({
    seed: 1,
    options: {},
    rng: createRng(1),
    firstSeat: "p1",
    mode: "friend",
    level: null,
  }),
  you: "p1",
});

describe("90 Reversi view: vs Friend", () => {
  it("draws an upright board in each seat, the top one turned, with the four start discs", async () => {
    await play("friend");
    expect(q("match")?.dataset.phase).toBe("playing");
    expect(app?.host.querySelector("[data-seat='p2'] .duo-face--p2 .rev-board")).not.toBeNull();
    expect(app?.host.querySelector("[data-seat='p1'] .duo-face--p1 .rev-board")).not.toBeNull();
    expect(all("[data-testid='rev-board-p1'] [data-disc]")).toBe(4);
    expect(all("[data-testid='rev-board-p2'] [data-disc]")).toBe(4);
    expect(q("rev-count-p1")?.textContent).toBe("2");
    expect(q("rev-status-p1")?.textContent).toContain("Your move");
    expect(q("rev-status-p2")?.textContent).toContain("Red's turn");
  });

  it("keeps the shell's seat measure clean: no inner element answers to data-seat", async () => {
    await play("friend");
    for (const seat of ["p1", "p2"]) {
      const first = app?.host.querySelector(`[data-seat='${seat}']`);
      expect(first?.classList.contains("duo-seat")).toBe(true);
    }
    expect(app?.host.querySelectorAll(".duo-zone [data-seat]").length).toBe(0);
  });

  it("rings the squares the seat to move may play and none for the waiting seat", async () => {
    await play("friend");
    expect(all("[data-testid^='rev-hint-p1-']")).toBe(4);
    expect(all("[data-testid^='rev-hint-p2-']")).toBe(0);
    expect(q("rev-board-p2-tap-3-2")).toBeNull();
  });

  it("places a disc, flips the bracketed one in both copies and hands the turn over", async () => {
    await play("friend");
    tap("p1", 3, 2);
    await settle();
    expect(q("rev-seat-p1")?.dataset.moves).toBe("1");
    expect(q("rev-count-p1")?.textContent).toBe("4");
    expect(q("rev-seat-p2")?.dataset.turn).toBe("p2");
    expect(
      app?.host
        .querySelector("[data-testid='rev-board-p2-cell-3-3'] [data-flipped='true']")
        ?.getAttribute("data-from"),
    ).toBe("p2");
    expect(all("[data-testid='rev-board-p2'] [data-disc='p1']")).toBe(4);
    expect(q("rev-board-p1-tap-3-2")).toBeNull();
    expect(q("rev-status-p2")?.textContent).toContain("Your move");
    expect(app?.audioPlayed).toContain("tap");
  });

  it("lets the top seat answer through its own copy", async () => {
    await play("friend");
    tap("p1", 3, 2);
    await settle();
    const hint = app?.host.querySelector<HTMLElement>("[data-testid^='rev-hint-p2-']");
    const cell = Number(hint?.dataset.testid?.split("-").pop());
    expect(Number.isInteger(cell)).toBe(true);
    tap("p2", cell % 8, Math.floor(cell / 8));
    await settle();
    expect(q("rev-seat-p1")?.dataset.moves).toBe("2");
    expect(q("rev-status-p1")?.textContent).toContain("Your move");
  });

  it("shakes and changes nothing when a square cannot be played", async () => {
    await play("friend");
    tap("p1", 0, 0);
    await settle();
    expect(q("rev-seat-p1")?.dataset.moves).toBe("0");
    expect(q("rev-shake-p1")).not.toBeNull();
    expect(app?.audioPlayed).toContain("miss");
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(q("rev-shake-p1")).toBeNull();
  });

  it("flips without animation layers under reduced motion", async () => {
    await play("friend", null, { systemReducedMotion: () => true });
    tap("p1", 3, 2);
    await settle();
    expect(q("rev-seat-p1")?.dataset.moves).toBe("1");
    expect(all(".rev-flip")).toBe(0);
    expect(all(".rev-placed")).toBe(0);
    expect(q("rev-seat-p1")?.className).toContain("rev-seat--still");
  });
});

describe("90 Reversi view: vs Bot", () => {
  it("lets the player move and the bot answer through the core", async () => {
    await play("bot", 1);
    expect(q("zone-p2")?.dataset.disabled).toBe("true");
    expect(all("[data-testid^='rev-hint-p2-']")).toBe(0);
    tap("p1", 2, 3);
    await settle();
    expect(q("rev-seat-p1")?.dataset.moves).toBe("1");
    expect(q("rev-status-p2")?.textContent).toContain("Thinking");
    runFrames(120);
    await settle();
    expect(q("rev-seat-p1")?.dataset.moves).toBe("2");
    expect(q("rev-seat-p1")?.dataset.mine).toBe("true");
    expect(q("rev-board-p2-tap-0-0")).toBeNull();
  });

  it("takes no tap on the bot's seat", async () => {
    await play("bot", 3);
    expect(q("rev-board-p2-tap-3-2")).toBeNull();
    expect(q("rev-seat-p2")?.dataset.mine).toBe("false");
  });
});

describe("90 Reversi view: text and sizes", () => {
  const props = (view: ReversiView, seat: "p1" | "p2" = "p1", isBot = false) =>
    ({ seat, view, phase: "playing", isBot, mode: "friend" }) as const;

  it("names a pass, a win and a level game", () => {
    const start = fresh();
    expect(statusText(props(start))).toBe("Your move");
    expect(statusText(props({ ...start, passed: "p2" }, "p2"))).toBe("No move, passing");
    expect(statusText(props({ ...start, passed: "p2" }, "p1"))).toBe("Blue passes, go again");
    expect(statusText(props({ ...start, winner: "p1" }, "p1"))).toBe("More discs, Red wins");
    expect(statusText(props({ ...start, winner: "p1" }, "p2"))).toBe("Red wins");
    expect(statusText(props({ ...start, winner: "draw" }))).toBe("Level on discs");
  });

  it("fits the board inside a seat on a phone", () => {
    const side = boardSide(390, 394);
    expect(side).toBeLessThanOrEqual(390);
    expect(side + 28 + 8).toBeLessThanOrEqual(394);
  });
});
