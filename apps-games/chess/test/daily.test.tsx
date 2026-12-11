import {
  ARCHIVE_DAYS,
  createGame,
  dailyPuzzle,
  dailyTheme,
  formatDate,
  objectiveGoal,
  parseDate,
  squareName,
} from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import { pieceAt } from "./helpers/board";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  removeAnimate,
  TODAY_KEY,
} from "./helpers/env";
import { saveOf } from "./helpers/play";
import { solveBySolution, solved } from "./helpers/puzzles";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const today = parseDate(TODAY_KEY);
if (today === null) throw new Error("bad today");

const openDaily = async (date: string, streak?: { current: number; lastDay: string }) => {
  const test = await createTestEnv({
    save: streak
      ? (base) => ({
          ...base,
          daily: {
            ...base.daily,
            streak: {
              ...base.daily.streak,
              current: streak.current,
              longest: streak.current,
              lastDay: streak.lastDay,
            },
          },
        })
      : undefined,
    route: { name: "dailyPlay", params: { date } },
  });
  mounted = await mountApp(test.env);
  await flush();
  return { test, root: mounted.container };
};

describe("today's puzzle", () => {
  it("is the puzzle chosen by dailyPuzzle(today)", async () => {
    const variant = dailyPuzzle(today);
    const { root } = await openDaily(TODAY_KEY);
    const board = createGame(variant.puzzle.fen).position().board;
    for (let square = 0; square < 64; square += 1) {
      const piece = board[square] ?? 0;
      const found = pieceAt(root, squareName(square));
      expect(found === null).toBe(piece === 0);
    }
    expect(root.querySelector("[data-goal]")?.textContent).toContain(
      objectiveGoal(variant.puzzle.objective),
    );
  });

  it("opens from the daily screen with the same puzzle", async () => {
    const test = await createTestEnv({ route: { name: "daily" } });
    mounted = await mountApp(test.env);
    const root = mounted.container;
    expect(root.querySelector("[data-daily-date]")?.textContent).toBe(TODAY_KEY);
    expect(root.querySelector("[data-daily-theme]")?.textContent).toContain(dailyTheme(today));
    await click(byText(root, "button", "Play today"));
    expect(root.querySelector('[data-screen="dailyPlay"]')).not.toBeNull();
  });

  it("starts the streak and offers a share text when solved", async () => {
    const variant = dailyPuzzle(today);
    const { test, root } = await openDaily(TODAY_KEY);
    await solveBySolution(root, variant.puzzle);
    expect(solved(root)).toBe(true);
    expect(saveOf(test).daily.streak.current).toBe(1);
    expect(saveOf(test).daily.results[TODAY_KEY]?.stars).toBe(3);
    expect(root.querySelector(".ch-solved")?.textContent).toMatch(/1 day streak/);
    await click(byText(root, "button", "Share result"));
    expect(test.shares).toHaveLength(1);
    expect(test.shares[0]?.text).toContain(`Chess Daily ${TODAY_KEY}`);
    expect(test.shares[0]?.text).toContain("3 stars");
    expect(test.shares[0]?.text).toContain("Streak 1");
  });

  it("extends a streak and awards a medallion at three days", async () => {
    const variant = dailyPuzzle(today);
    const { test, root } = await openDaily(TODAY_KEY, { current: 2, lastDay: "2026-12-09" });
    await solveBySolution(root, variant.puzzle);
    expect(saveOf(test).daily.streak.current).toBe(3);
    expect(saveOf(test).daily.streak.medallions).toContain(3);
    expect(root.querySelector(".ch-solved")?.textContent).toMatch(/medallion/);
    expect(test.events).toContain("unlock");
  });

  it("does not double count a second solve on the same day", async () => {
    const variant = dailyPuzzle(today);
    const { test, root } = await openDaily(TODAY_KEY);
    await solveBySolution(root, variant.puzzle);
    await test.router.replace("dailyPlay", { date: TODAY_KEY });
    await flush();
    await solveBySolution(root, variant.puzzle);
    expect(saveOf(test).daily.streak.current).toBe(1);
  });
});

describe("archive", () => {
  const past = formatDate(parseDate("2026-12-05") ?? today);

  it("never changes the streak when an archive puzzle is solved", async () => {
    const variant = dailyPuzzle(parseDate(past) ?? today);
    const { test, root } = await openDaily(past, { current: 4, lastDay: "2026-12-09" });
    const before = saveOf(test).daily.streak;
    await solveBySolution(root, variant.puzzle);
    expect(solved(root)).toBe(true);
    expect(saveOf(test).daily.streak).toEqual(before);
    expect(saveOf(test).daily.results[past]?.stars).toBe(3);
    expect(root.querySelector(".ch-solved")?.textContent).toMatch(/never change your streak/);
  });

  it("lists the archive window and moves solved days to the Solved tab", async () => {
    const test = await createTestEnv({ route: { name: "archive" } });
    mounted = await mountApp(test.env);
    const root = mounted.container;
    expect(root.querySelectorAll("[data-archive-date]").length).toBe(ARCHIVE_DAYS);
    await click(root.querySelector(`[data-archive-date="${past}"]`));
    expect(root.querySelector('[data-screen="dailyPlay"]')).not.toBeNull();
    await solveBySolution(root, dailyPuzzle(parseDate(past) ?? today).puzzle);
    expect(solved(root)).toBe(true);
    await click(root.querySelector("button.ch-icon-btn, header button"));
    await flush();
    expect(root.querySelector('[data-screen="archive"]')).not.toBeNull();
    expect(root.querySelectorAll("[data-archive-date]").length).toBe(ARCHIVE_DAYS - 1);
    await click(byText(root, '[role="tab"]', "Solved"));
    expect(root.querySelector(`[data-archive-date="${past}"]`)).not.toBeNull();
  });

  it("shows an invalid date message", async () => {
    const { root } = await openDaily("not-a-date");
    expect(root.textContent).toMatch(/no puzzle/);
  });
});
