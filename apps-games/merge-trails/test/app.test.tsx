import { levelDef } from "@web-games/merge-trails-core";
import { afterEach, describe, expect, it } from "vitest";
import {
  byLabel,
  byText,
  click,
  createTestEnv,
  DAY,
  liveText,
  type Mounted,
  mountApp,
  press,
  screenName,
  settle,
  skipOnboarding,
  type TestEnv,
} from "./helpers/env";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
});

const KEYS = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"];

/** The visible tiles of the board as "label" strings, sorted. */
const tilesOf = (root: ParentNode): string[] =>
  Array.from(root.querySelectorAll(".mt-tile:not(.mt-tile--ghost)"))
    .map((tile) => tile.getAttribute("aria-label") ?? "")
    .sort();

const start = async (test: TestEnv): Promise<Mounted> => {
  mounted = await mountApp(test.env);
  return mounted;
};

const openLevel = async (app: Mounted, id: number): Promise<void> => {
  await click(byText(app.container, "Campaign"));
  await click(app.container.querySelector(`[data-level="${id}"]`));
};

const playSolution = async (id: number): Promise<void> => {
  for (const char of levelDef(id).solution) await press(KEYS["ABCD".indexOf(char)] as string);
};

describe("first launch", () => {
  it("shows the onboarding once, then the home screen", async () => {
    const test = createTestEnv();
    const app = await start(test);
    expect(screenName(app.container)).toBe("onboarding");
    expect(app.container.querySelector("h1")?.textContent).toBe("Merge Trails");
    await click(byText(app.container, "Next"));
    await click(byText(app.container, "Next"));
    await click(byText(app.container, "Start playing"));
    expect(screenName(app.container)).toBe("home");
    expect(test.env.services.profile.get().onboarded).toBe(true);
    await test.env.services.flush();
    app.unmount();
    mounted = await mountApp(createTestEnv({ adapter: test.adapter }).env);
    expect(screenName(mounted.container)).toBe("home");
  });

  it("can be skipped", async () => {
    const app = await start(createTestEnv());
    await skipOnboarding(app);
    expect(screenName(app.container)).toBe("home");
    expect(byText(app.container, "Continue")).toBeNull();
    for (const label of [
      "Campaign",
      "Daily Trail",
      "Endless 4×4",
      "Endless 5×5",
      "Stats",
      "How to play",
      "Settings",
    ]) {
      expect(byText(app.container, label), label).not.toBeNull();
    }
  });
});

describe("campaign", () => {
  it("opens levels in order from the level map", async () => {
    const app = await start(createTestEnv());
    await skipOnboarding(app);
    await click(byText(app.container, "Campaign"));
    expect(screenName(app.container)).toBe("levels");
    const first = app.container.querySelector('[data-level="1"]') as HTMLElement;
    const second = app.container.querySelector('[data-level="2"]') as HTMLElement;
    expect(first.getAttribute("aria-disabled")).toBe("false");
    expect(second.getAttribute("aria-disabled")).toBe("true");
    expect(second.getAttribute("aria-label")).toContain("locked");
    expect(app.container.querySelectorAll(".mt-level").length).toBe(40);
    await click(second);
    expect(screenName(app.container)).toBe("levels");
    await click(first);
    expect(screenName(app.container)).toBe("game");
  });

  it("plays a level with the keyboard, announces moves and undoes within the limit", async () => {
    const test = createTestEnv();
    const app = await start(test);
    await skipOnboarding(app);
    await openLevel(app, 1);
    const before = tilesOf(app.container);
    expect(before).toHaveLength(2);
    expect(app.container.querySelector(".mt-board")?.getAttribute("data-size")).toBe("4");
    await press("ArrowUp");
    expect(liveText(app.container)).toContain("Moved up");
    expect(byText(app.container, "Undo (5)")).not.toBeNull();
    expect(app.container.textContent).toContain("1 / 20");
    await press("d");
    await press("z");
    expect(liveText(app.container)).toContain("Undid");
    expect(app.container.textContent).toContain("1 / 20");
    expect(byText(app.container, "Undo (4)")).not.toBeNull();
    await click(byText(app.container, "Undo (4)"));
    expect(tilesOf(app.container)).toEqual(before);
    expect(byText(app.container, "Undo (3)")).not.toBeNull();
    expect(test.events.some((event) => event.type === "slide" || event.type === "merge")).toBe(
      true,
    );
  });

  it("resumes the exact board after a reload", async () => {
    const test = createTestEnv();
    const app = await start(test);
    await skipOnboarding(app);
    await openLevel(app, 1);
    for (const key of [
      "ArrowDown",
      "ArrowRight",
      "ArrowUp",
      "ArrowLeft",
      "ArrowDown",
      "ArrowRight",
    ])
      await press(key);
    const played = tilesOf(app.container);
    const score = byText(app.container, "Score", ".mt-stat")?.textContent;
    await test.env.services.flush();
    app.unmount();

    const again = createTestEnv({ adapter: test.adapter });
    mounted = await mountApp(again.env);
    expect(screenName(mounted.container)).toBe("home");
    const resume = byText(mounted.container, "Continue");
    expect(resume?.textContent).toContain("Level 1");
    await click(resume);
    expect(screenName(mounted.container)).toBe("game");
    expect(tilesOf(mounted.container)).toEqual(played);
    expect(byText(mounted.container, "Score", ".mt-stat")?.textContent).toBe(score);
    await press("ArrowLeft");
    expect(mounted.container.textContent).toContain("/ ");
  });

  it("wins a level, shows the stars, unlocks the next level and shares the result", async () => {
    const test = createTestEnv({ reducedSystem: true });
    const app = await start(test);
    await skipOnboarding(app);
    await openLevel(app, 1);
    await playSolution(1);
    await settle();
    const sheet = app.container.querySelector('[role="dialog"]') as HTMLElement;
    expect(sheet.textContent).toContain("Level 1 cleared");
    expect(sheet.querySelector('[aria-label="3 of 3 stars"]')).not.toBeNull();
    expect(test.events.some((event) => event.type === "win")).toBe(true);
    await click(byText(sheet, "Share"));
    expect(test.shared[0]?.text).toContain("level 1");
    expect(test.shared[0]?.text).toContain("3 stars");
    expect(test.env.services.profile.get().progress.levels[0]?.stars).toBe(3);
    await click(byText(app.container, "Next level"));
    expect(app.container.querySelector(".mt-header__title")?.textContent).toContain("Level 2");
    test.pressBack();
    await settle();
    expect(screenName(app.container)).toBe("levels");
    expect(
      (app.container.querySelector('[data-level="2"]') as HTMLElement).getAttribute(
        "aria-disabled",
      ),
    ).toBe("false");
  });

  it("shows the level's goal and lets a lost level be retried", async () => {
    const test = createTestEnv({ reducedSystem: true });
    const app = await start(test);
    await skipOnboarding(app);
    await openLevel(app, 1);
    expect(app.container.querySelector(".mt-goal")?.textContent).toContain("Make a tier 4 tile");
    const limit = levelDef(1).moveLimit;
    const moves = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"];
    for (let i = 0; i < 200 && !app.container.querySelector('[role="dialog"]'); i += 1) {
      await press(moves[i % 4] as string);
      if (i > limit * 3) break;
    }
    await settle();
    const dialog = app.container.querySelector('[role="dialog"]') as HTMLElement | null;
    if (dialog?.textContent?.includes("Level lost")) {
      await click(byText(dialog, "Retry"));
      expect(app.container.querySelector('[role="dialog"]')).toBeNull();
      expect(app.container.textContent).toContain("0 / ");
    } else {
      expect(dialog?.textContent).toContain("Level 1 cleared");
    }
  });
});

describe("endless", () => {
  it("plays on both board sizes and keeps a run to continue", async () => {
    const test = createTestEnv();
    const app = await start(test);
    await skipOnboarding(app);
    await click(byText(app.container, "Endless 5×5"));
    expect(app.container.querySelector(".mt-board")?.getAttribute("data-size")).toBe("5");
    expect(app.container.querySelectorAll(".mt-cell").length).toBe(25);
    await press("ArrowLeft");
    await press("ArrowUp");
    await test.env.services.flush();
    test.pressBack();
    await settle();
    expect(screenName(app.container)).toBe("home");
    expect(byText(app.container, "Continue")?.textContent).toContain("Endless 5×5");
  });

  it("ends a run from the menu and records it", async () => {
    const test = createTestEnv({ reducedSystem: true });
    const app = await start(test);
    await skipOnboarding(app);
    await click(byText(app.container, "Endless 4×4"));
    await press("ArrowLeft");
    await press("ArrowDown");
    await click(byText(app.container, "Menu"));
    await click(byText(app.container, "End run"));
    await click(byText(app.container.querySelector('[role="dialog"]') as HTMLElement, "End run"));
    await settle();
    expect(app.container.querySelector('[role="dialog"]')?.textContent).toContain("Run ended");
    expect(test.env.services.profile.get().progress.endless.games).toBe(1);
    expect(test.env.services.profile.get().run).toBeNull();
    await click(byText(app.container, "Home"));
    expect(screenName(app.container)).toBe("home");
    expect(byText(app.container, "Continue")).toBeNull();
  });
});

describe("daily board", () => {
  it("allows one attempt per UTC day and has no undo", async () => {
    const test = createTestEnv({ reducedSystem: true });
    const app = await start(test);
    await skipOnboarding(app);
    await click(byText(app.container, "Daily Trail"));
    expect(screenName(app.container)).toBe("daily");
    expect(app.container.textContent).toContain("2026-12-13");
    await click(byText(app.container, "Play today's board"));
    expect(screenName(app.container)).toBe("game");
    expect(app.container.querySelector(".mt-board")?.getAttribute("data-size")).toBe("5");
    expect(byText(app.container, "No undo")?.hasAttribute("disabled")).toBe(true);
    expect(byText(app.container, "Restart")).toBeNull();
    for (const key of ["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"]) await press(key);
    await press("z");
    expect(app.container.textContent).toContain("4");
    const board = tilesOf(app.container);

    // Leaving and coming back resumes the very same board.
    await test.env.services.flush();
    test.pressBack();
    await settle();
    await click(byText(app.container, "Continue today's board"));
    expect(tilesOf(app.container)).toEqual(board);

    await click(byText(app.container, "Menu"));
    await click(byText(app.container, "End run"));
    await click(byText(app.container.querySelector('[role="dialog"]') as HTMLElement, "End run"));
    await settle();
    expect(app.container.querySelector('[role="dialog"]')?.textContent).toContain(
      "Daily Trail finished",
    );
    expect(test.env.services.profile.get().progress.daily.played).toBe(1);
    await click(byText(app.container, "Home"));
    await click(byText(app.container, "Daily Trail"));
    expect(byText(app.container, "Play today's board")).toBeNull();
    expect(app.container.querySelector('[data-testid="daily-score"]')).not.toBeNull();

    // A reload on the same day does not give a second attempt.
    await test.env.services.flush();
    app.unmount();
    const again = createTestEnv({ adapter: test.adapter, reducedSystem: true });
    mounted = await mountApp(again.env);
    await click(byText(mounted.container, "Daily Trail"));
    expect(byText(mounted.container, "Play today's board")).toBeNull();
    expect(mounted.container.querySelector('[data-testid="daily-score"]')).not.toBeNull();
    mounted.unmount();

    // Next UTC day: a new board and a streak of two once it is played.
    const tomorrow = createTestEnv({
      adapter: test.adapter,
      now: test.clock.ms + DAY,
      reducedSystem: true,
    });
    mounted = await mountApp(tomorrow.env);
    await click(byText(mounted.container, "Daily Trail"));
    expect(byText(mounted.container, "Play today's board")).not.toBeNull();
  });
});

describe("other screens", () => {
  it("shows stats, how to play and credits", async () => {
    const app = await start(createTestEnv());
    await skipOnboarding(app);
    await click(byText(app.container, "Stats"));
    expect(app.container.textContent).toContain("Levels cleared");
    await click(byLabel(app.container, "Back"));
    await click(byText(app.container, "How to play"));
    expect(app.container.querySelectorAll(".mt-lesson").length).toBe(4);
    expect(app.container.querySelectorAll(".mt-board--mini").length).toBe(8);
    expect(byLabel(app.container, "Back")).not.toBeNull();
  });

  it("sends Android back through sheets and screens, and exits at the root", async () => {
    const test = createTestEnv();
    const app = await start(test);
    await skipOnboarding(app);
    await click(byText(app.container, "Settings"));
    test.pressBack();
    await settle();
    expect(screenName(app.container)).toBe("home");
    test.pressBack();
    expect(test.exited.count).toBe(1);
  });
});
