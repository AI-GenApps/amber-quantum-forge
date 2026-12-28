import { afterEach, describe, expect, it } from "vitest";
import { type Harness, mountApp, settle } from "../../../test/helpers";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const entry = {
  id: 33,
  slug: "tic-tac-toe",
  name: "Tic Tac Toe",
  archetype: "GT" as const,
  minTouchPoints: 1,
  hasBot: true,
  batch: 1,
  blurb: "Three in a row wins.",
  rules: "Take turns marking a square. Three in a row wins the round.",
  load: () => import("./index"),
};

const q = (id: string): HTMLElement | null =>
  app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const tapCell = (seat: "p1" | "p2", x: number, y: number): void => {
  const target = q(`board-${seat}-tap-${x}-${y}`);
  if (!target) throw new Error(`no tap target ${x},${y} for ${seat}`);
  target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
};
const marks = (seat: "p1" | "p2", mark: "p1" | "p2"): number =>
  app?.host.querySelectorAll(`[data-testid='board-${seat}'] .ttt-mark--${mark}`).length ?? 0;

const play = async (mode: "friend" | "bot", level: 1 | 2 | 3 | null = null) => {
  app = await mountApp({ games: [entry] });
  app.services.router.push("play", { slug: "tic-tac-toe", mode, level, seed: 4 });
  for (let i = 0; i < 20 && !q("match"); i += 1) await settle();
  await settle();
  app.frames(190);
  await settle();
  return app;
};

describe("33 Tic Tac Toe view", () => {
  it("vs Friend: each seat has its own upright board and only the seat to move can place", async () => {
    const harness = await play("friend");
    expect(q("match")?.getAttribute("data-phase")).toBe("playing");
    expect(harness.host.querySelector("[data-seat='p2'] .duo-face--p2 .ttt-board")).not.toBeNull();
    expect(harness.host.querySelector("[data-seat='p1'] .duo-face--p1 .ttt-board")).not.toBeNull();
    expect(q("ttt-status-p1")?.textContent).toContain("Your turn");
    expect(q("ttt-status-p2")?.textContent).toContain("Red's turn");
    expect(q("board-p2-tap-0-0")).toBeNull();

    tapCell("p1", 1, 1);
    await settle();
    expect(marks("p1", "p1")).toBe(1);
    expect(marks("p2", "p1")).toBe(1);
    expect(q("ttt-status-p2")?.textContent).toContain("Your turn");
    expect(q("board-p1-tap-0-0")).toBeNull();

    tapCell("p2", 0, 0);
    await settle();
    expect(marks("p1", "p2")).toBe(1);
  });

  it("answers a tap on a filled cell with a shake and no move", async () => {
    await play("friend");
    tapCell("p1", 1, 1);
    await settle();
    tapCell("p2", 1, 1);
    await settle();
    expect(app?.host.querySelectorAll("[data-testid='board-p2'] .ttt-mark--occupied")).toHaveLength(
      1,
    );
    expect(marks("p2", "p2")).toBe(0);
    expect(q("ttt-status-p2")?.getAttribute("data-active")).toBe("true");
  });

  it("vs Friend: three in a row lights the line and ends the round", async () => {
    await play("friend");
    for (const [x, y, other] of [
      [0, 0, [0, 1]],
      [1, 0, [1, 1]],
    ] as const) {
      tapCell("p1", x, y);
      await settle();
      tapCell("p2", other[0], other[1]);
      await settle();
    }
    tapCell("p1", 2, 0);
    await settle();
    expect(app?.host.querySelectorAll("[data-testid='board-p1'] .grid-hl--win")).toHaveLength(3);
    expect(q("ttt-status-p1")?.textContent).toContain("Red wins the round");
    expect(q("match")?.getAttribute("data-phase")).toBe("round-end");
    expect(q("score-p1")?.textContent).toContain("1");
  });

  it("vs Bot: the top seat takes no touches and the bot answers the player's move", async () => {
    const harness = await play("bot", 3);
    expect(q("zone-p2")?.getAttribute("data-disabled")).toBe("true");
    expect(q("ttt-status-p2")?.textContent).toContain("Bot");
    tapCell("p1", 1, 1);
    await settle();
    expect(marks("p1", "p1")).toBe(1);
    harness.frames(80);
    await settle();
    expect(marks("p1", "p2")).toBe(1);
    expect(q("ttt-status-p1")?.textContent).toContain("Your turn");
    expect(q("board-p2-tap-0-0")).toBeNull();
  });

  it("stops the mark animations when reduced motion is on", async () => {
    app = await mountApp({ games: [entry], systemReducedMotion: () => true });
    app.services.router.push("play", { slug: "tic-tac-toe", mode: "friend", level: null, seed: 4 });
    for (let i = 0; i < 20 && !q("ttt-seat-p1"); i += 1) await settle();
    expect(q("ttt-seat-p1")?.classList.contains("ttt-seat--still")).toBe(true);
    expect(q("ttt-seat-p2")?.classList.contains("ttt-seat--still")).toBe(true);
  });
});
