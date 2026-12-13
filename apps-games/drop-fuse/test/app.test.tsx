import { createMemoryAdapter } from "@web-games/kit";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  menuButton,
  mountApp,
  mountHome,
  screenName,
  tapColumn,
  waitFor,
} from "./helpers/env";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  document.body.replaceChildren();
  document.documentElement.removeAttribute("data-palette");
});

const text = (root: ParentNode, selector: string): string =>
  root.querySelector(selector)?.textContent ?? "";

describe("first launch", () => {
  it("shows the four-step onboarding once, then home", async () => {
    const test = createTestEnv();
    mounted = await mountApp(test.env);
    const root = mounted.container;
    expect(screenName(root)).toBe("onboarding");
    expect(text(root, ".df-title")).toBe("Drop & Fuse");
    for (let step = 1; step <= 3; step += 1) {
      expect(root.textContent).toContain(`Step ${step} of 4`);
      await click(byText(root, "button", "Next"));
    }
    expect(root.textContent).toContain("Step 4 of 4");
    await click(byText(root, "button", "Start playing"));
    expect(screenName(root)).toBe("home");
    expect(test.env.services.profile.get().app.onboarded).toBe(true);

    mounted.unmount();
    mounted = await mountApp(createTestEnv({ adapter: test.adapter }).env);
    expect(screenName(mounted.container)).toBe("home");
  });

  it("can be skipped", async () => {
    const test = createTestEnv();
    mounted = await mountApp(test.env);
    await click(byText(mounted.container, "button", "Skip"));
    expect(screenName(mounted.container)).toBe("home");
  });
});

describe("home", () => {
  it("offers new game, daily and the tool screens, and no continue without a game", async () => {
    const test = createTestEnv();
    mounted = await mountHome(test);
    const root = mounted.container;
    expect(root.querySelector("h1")?.textContent).toBe("Drop & Fuse");
    expect(byText(root, "button", "New game")).not.toBeNull();
    expect(byText(root, "button", "Daily Drop")?.textContent).toContain("Today's board is waiting");
    expect(byText(root, "button", "Continue")).toBeNull();
    for (const label of ["Statistics", "How to play", "Settings", "Credits"]) {
      expect(byText(root, "button", label)).not.toBeNull();
    }
  });

  it("navigates to every tool screen and back", async () => {
    const test = createTestEnv();
    mounted = await mountHome(test);
    const root = mounted.container;
    const targets: Array<[string, string]> = [
      ["Statistics", "stats"],
      ["How to play", "howto"],
      ["Settings", "settings"],
      ["Credits", "credits"],
      ["Daily Drop", "daily"],
    ];
    for (const [label, screen] of targets) {
      await click(byText(root, "button", label));
      expect(screenName(root)).toBe(screen);
      await click(root.querySelector('button[aria-label="Go back"]'));
      expect(screenName(root)).toBe("home");
    }
  });
});

describe("game screen", () => {
  const startGame = async (test = createTestEnv()) => {
    mounted = await mountHome(test);
    await click(byText(mounted.container, "button", "New game"));
    return { test, root: mounted.container };
  };

  it("renders a 5 x 7 well with five column buttons and the next two tiles", async () => {
    const { root } = await startGame();
    expect(screenName(root)).toBe("game");
    expect(root.querySelectorAll(".df-column")).toHaveLength(5);
    expect(root.querySelectorAll(".df-cells i")).toHaveLength(35);
    expect(root.querySelectorAll(".df-queue .df-chip")).toHaveLength(3);
    expect(root.querySelector(".df-queue")?.getAttribute("aria-label")).toBe("Next tiles");
  });

  it("drops a tile into the tapped column, updates the HUD and speaks the move", async () => {
    const { test, root } = await startGame();
    const next = test.env.services.runs.resume("classic")?.state.queue[0];
    await tapColumn(root, 2);
    const tiles = root.querySelectorAll(".df-tile");
    expect(tiles).toHaveLength(1);
    expect(tiles[0]?.getAttribute("data-col")).toBe("2");
    expect(tiles[0]?.getAttribute("data-tier")).toBe(String(next));
    expect(text(root, '[data-testid="moves"]')).toBe("1");
    expect(text(root, '[data-testid="score"]')).toBe("1");
    const live = root.querySelector("[data-live-region]");
    expect(live?.getAttribute("aria-live")).toBe("polite");
    expect(live?.textContent).toContain("column 3");
    expect(test.events).toContain("drop");
    expect(test.impacts.length).toBeGreaterThan(0);
  });

  it("labels tiles and columns for screen readers", async () => {
    const { root } = await startGame();
    await tapColumn(root, 0);
    const tile = root.querySelector(".df-tile");
    expect(tile?.getAttribute("aria-label")).toMatch(/^.+, tier \d+, column 1, row 1$/);
    const column = root.querySelectorAll(".df-column")[1];
    expect(column?.getAttribute("aria-label")).toMatch(/^Column 2\. 0 of 7 filled\. Drop \w+ here/);
    expect(root.querySelector(".df-tiles")?.getAttribute("aria-label")).toBe("Tiles");
  });

  it("fuses equal tiles and keeps playing through a chain", async () => {
    const { test, root } = await startGame();
    // Drop the first tile into columns 0 and 1 until two neighbours are equal.
    let guard = 0;
    while (test.events.filter((e) => e === "fuse").length === 0 && guard < 30) {
      guard += 1;
      const run = test.env.services.runs.resume("classic");
      const tier = run?.state.queue[0];
      const cols = run?.state.cols ?? [];
      const match = cols.findIndex((column) => column[column.length - 1] === tier);
      await tapColumn(root, match >= 0 ? match : guard % 5);
      if (screenName(root) !== "game") break;
    }
    expect(test.events).toContain("fuse");
    expect(test.plays.some((play) => play.id === "fuse")).toBe(true);
  });

  it("undoes the last drop once per move and counts down", async () => {
    const { root } = await startGame();
    const undo = (): HTMLButtonElement => root.querySelector(".df-undo") as HTMLButtonElement;
    expect(undo().disabled).toBe(true);
    await tapColumn(root, 0);
    await tapColumn(root, 1);
    expect(undo().disabled).toBe(false);
    expect(undo().getAttribute("aria-label")).toBe("Undo, 3 left");
    await click(undo());
    expect(text(root, '[data-testid="moves"]')).toBe("1");
    expect(undo().disabled).toBe(true);
    expect(undo().getAttribute("aria-label")).toBe("Undo, 2 left");
    await tapColumn(root, 3);
    expect(undo().disabled).toBe(false);
  });

  it("opens the menu with the keyboard and drops with the number keys", async () => {
    const { root } = await startGame();
    const press = async (key: string): Promise<void> => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      await flush(2);
    };
    await press("3");
    expect(root.querySelector(".df-tile")?.getAttribute("data-col")).toBe("2");
    await press("u");
    expect(text(root, '[data-testid="moves"]')).toBe("0");
    await press("Escape");
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain("Paused");
    await press("2");
    expect(text(root, '[data-testid="moves"]')).toBe("0");
  });

  it("shows a landing preview while a column is pressed or focused", async () => {
    const { root } = await startGame();
    const column = root.querySelectorAll(".df-column")[3] as HTMLElement;
    column.dispatchEvent(new Event("focusin"));
    column.focus();
    await flush(2);
    expect(root.querySelector(".df-ghost")).not.toBeNull();
    expect(text(root, '[data-testid="preview-hint"]')).toMatch(/Lands on row 1|Fuses into/);
    column.blur();
    await flush(2);
    expect(root.querySelector(".df-ghost")).toBeNull();
  });

  it("previews on pointer down and clears it on release, and arrows move between columns", async () => {
    const { root } = await startGame();
    const columns = root.querySelectorAll<HTMLElement>(".df-column");
    await act(async () => {
      columns[1]?.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    });
    await flush(2);
    expect(root.querySelector(".df-ghost")?.getAttribute("style")).toContain("--c: 1");
    await act(async () => {
      columns[1]?.dispatchEvent(new Event("pointerleave"));
    });
    await flush(2);
    expect(root.querySelector(".df-ghost")).toBeNull();
    columns[1]?.focus();
    await act(async () => {
      columns[1]?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true }),
      );
    });
    expect(document.activeElement).toBe(columns[2]);
    await act(async () => {
      columns[2]?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true }),
      );
    });
    expect(document.activeElement).toBe(columns[1]);
  });

  it("menu: new game asks first; end of a game shows the result sheet with share", async () => {
    const { test, root } = await startGame();
    await tapColumn(root, 0);
    await click(menuButton(root));
    await click(byText(root, "button", "New game"));
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain("Start a new game?");
    await click(byText(root, "button", "Cancel"));
    expect(root.querySelector('[role="dialog"]')).toBeNull();
    // Give up through a daily run: the sheet shows the result and share.
    await click(menuButton(root));
    await click(byText(root, "button", "Back to home"));
    expect(screenName(root)).toBe("home");
    await click(byText(root, "button", "Daily Drop"));
    await click(byText(root, "button", "Play today's board"));
    await tapColumn(root, 4);
    await click(menuButton(root));
    await click(byText(root, "button", "End this run"));
    await click(byText(root, "button", "Yes"));
    const dialog = await waitFor(() => root.querySelector('[role="dialog"]'));
    expect(dialog.textContent).toContain("Daily result");
    await click(byText(root, "button", "Share"));
    expect(test.shares[0]?.text).toMatch(/^Drop & Fuse daily 2026-12-13: \d+ points/);
    expect(dialog.textContent).not.toContain("Play again");
  });

  it("starts a fresh game after confirming a new game from the menu and counts the old one", async () => {
    const { test, root } = await startGame();
    await tapColumn(root, 0);
    await tapColumn(root, 1);
    await click(menuButton(root));
    await click(byText(root, "button", "New game"));
    await click(byText(root, '[role="dialog"] button', "Yes"));
    expect(screenName(root)).toBe("game");
    expect(text(root, '[data-testid="moves"]')).toBe("0");
    expect(root.querySelector('[role="dialog"]')).toBeNull();
    expect(test.env.services.profile.get().save.gamesPlayed).toBe(1);
  });

  it("plays a whole game to the end: overflow ends it and the result is recorded", async () => {
    const { test, root } = await startGame();
    let guard = 0;
    while (!(root.querySelector(".df-column") as HTMLButtonElement).disabled && guard < 400) {
      guard += 1;
      await tapColumn(root, 0);
    }
    const sheet = await waitFor(() => root.querySelector('[role="dialog"]'));
    expect(sheet.textContent).toContain("Game over");
    expect(test.events).toContain("over");
    expect(test.env.services.profile.get().save.gamesPlayed).toBe(1);
    expect(test.env.services.runs.resume("classic")).toBeNull();
    await click(byText(root, "button", "Play again"));
    expect(text(root, '[data-testid="moves"]')).toBe("0");
  });
});

describe("resume after reload", () => {
  it("restores the board, score and undo count of a game in progress", async () => {
    const adapter = createMemoryAdapter();
    const first = createTestEnv({ adapter });
    mounted = await mountHome(first);
    await click(byText(mounted.container, "button", "New game"));
    for (const column of [0, 1, 2, 3]) await tapColumn(mounted.container, column);
    const before = {
      tiles: [...mounted.container.querySelectorAll(".df-tile")].map((el) =>
        el.getAttribute("aria-label"),
      ),
      score: text(mounted.container, '[data-testid="score"]'),
      moves: text(mounted.container, '[data-testid="moves"]'),
    };
    await first.env.services.profile.flush();
    mounted.unmount();

    const second = createTestEnv({ adapter });
    mounted = await mountApp(second.env);
    const root = mounted.container;
    expect(screenName(root)).toBe("home");
    expect(byText(root, "button", "Continue")?.textContent).toContain(`${before.moves} moves`);
    await click(byText(root, "button", "Continue"));
    const after = {
      tiles: [...root.querySelectorAll(".df-tile")].map((el) => el.getAttribute("aria-label")),
      score: text(root, '[data-testid="score"]'),
      moves: text(root, '[data-testid="moves"]'),
    };
    expect(after.moves).toBe(before.moves);
    expect(after.score).toBe(before.score);
    expect(after.tiles.sort()).toEqual(before.tiles.sort());
    // The restored game keeps going.
    await tapColumn(root, 4);
    expect(text(root, '[data-testid="moves"]')).toBe(String(Number(before.moves) + 1));
  });
});

describe("daily screen", () => {
  it("allows one attempt a day and shows the result afterwards", async () => {
    const test = createTestEnv();
    mounted = await mountHome(test);
    const root = mounted.container;
    await click(byText(root, "button", "Daily Drop"));
    expect(text(root, '[data-testid="daily-date"]')).toBe("Board of 2026-12-13");
    expect(root.textContent).toContain("0 days");
    await click(byText(root, "button", "Play today's board"));
    expect(screenName(root)).toBe("game");
    expect(text(root, ".df-title")).toBe("Daily Drop");
    await tapColumn(root, 1);
    await click(root.querySelector('button[aria-label="Go back"]'));
    expect(byText(root, "button", "Resume today's board")).not.toBeNull();
    await click(byText(root, "button", "Resume today's board"));
    expect(text(root, '[data-testid="moves"]')).toBe("1");
    await click(menuButton(root));
    await click(byText(root, "button", "End this run"));
    await click(byText(root, "button", "Yes"));
    await waitFor(() => root.querySelector('[role="dialog"]'));
    await click(byText(root, '[role="dialog"] button', "Home"));
    await click(byText(root, "button", "Daily Drop"));
    expect(byText(root, "button", "Play today's board")).toBeNull();
    expect(root.querySelector('[data-testid="daily-done"]')?.textContent).toContain("You scored");
    // A one-day streak reads "1 day", not "1 days".
    expect(root.textContent).toContain("1 day");
    expect(root.textContent).not.toContain("1 days");
    expect(screenName(root)).toBe("daily");
  });
});

describe("settings screen", () => {
  it("toggles persist, restyle the app and hide the account entry without online config", async () => {
    const test = createTestEnv();
    mounted = await mountHome(test);
    const root = mounted.container;
    await click(byText(root, "button", "Settings"));
    expect(screenName(root)).toBe("settings");
    const labels = [...root.querySelectorAll('[role="switch"]')].map((el) => el.textContent);
    expect(labels).toEqual([
      "Sound effects",
      "Vibration",
      "Reduce motion",
      "High contrast",
      "Colour-blind friendly tiles",
    ]);
    expect(root.querySelector('[data-testid="account-entry"]')).toBeNull();
    expect(root.textContent).not.toContain("Sign in");

    await click(byText(root, '[role="switch"]', "Colour-blind"));
    expect(document.documentElement.dataset.palette).toBe("colorBlind");
    await click(byText(root, '[role="switch"]', "High contrast"));
    expect(document.documentElement.dataset.palette).toBe("highContrast");
    await click(byText(root, '[role="switch"]', "Reduce motion"));
    expect(document.documentElement.dataset.reducedMotion).toBe("true");
    await click(byText(root, '[role="switch"]', "Sound effects"));
    expect(test.env.audio.syncSettings).toHaveBeenLastCalledWith({ sound: false, music: false });

    const reloaded = createTestEnv({ adapter: test.adapter });
    await reloaded.env.services.start();
    expect(reloaded.env.services.settings.get()).toMatchObject({
      sound: false,
      reducedMotion: true,
      highContrast: true,
      colorBlind: true,
    });
  });

  it("resets progress after a confirmation", async () => {
    const test = createTestEnv();
    mounted = await mountHome(test);
    const root = mounted.container;
    await click(byText(root, "button", "New game"));
    await tapColumn(root, 0);
    await click(root.querySelector('button[aria-label="Go back"]'));
    await click(byText(root, "button", "Settings"));
    await click(byText(root, "button", "Reset progress"));
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain("Erase statistics");
    await click(byText(root, '[role="dialog"] button', "Yes"));
    await flush(2);
    expect(root.textContent).toContain("Progress reset");
    expect(test.env.services.runs.resume("classic")).toBeNull();
  });
});

describe("information screens", () => {
  it("statistics lists the totals and the tier ladder", async () => {
    const test = createTestEnv();
    mounted = await mountHome(test);
    const root = mounted.container;
    await click(byText(root, "button", "New game"));
    await tapColumn(root, 0);
    await click(menuButton(root));
    await click(byText(root, "button", "Back to home"));
    await click(byText(root, "button", "Statistics"));
    expect(text(root, ".df-rows")).toContain("Games played");
    expect(root.querySelectorAll(".df-ladder-item")).toHaveLength(12);
    expect(text(root, ".df-ladder")).toContain("Supernova");
  });

  it("how to play explains four rules, the ladder and the keyboard", async () => {
    const test = createTestEnv();
    mounted = await mountHome(test);
    await click(byText(mounted.container, "button", "How to play"));
    const root = mounted.container;
    expect(root.querySelectorAll(".df-step")).toHaveLength(4);
    expect(root.textContent).toContain("Chain reactions");
    expect(root.textContent).toContain("Keyboard: 1 to 5");
    expect(root.querySelectorAll(".df-ladder-item")).toHaveLength(12);
  });

  it("credits shows the version and the offline promise", async () => {
    const test = createTestEnv();
    mounted = await mountHome(test);
    await click(byText(mounted.container, "button", "Credits"));
    expect(mounted.container.textContent).toContain("Version 0.0.0-test");
    expect(mounted.container.textContent).toContain("no network needed");
  });
});

describe("reduced motion", () => {
  it("plays a move without any animated state when the player asks for it", async () => {
    const test = createTestEnv({ reducedMotion: true });
    mounted = await mountHome(test);
    await click(byText(mounted.container, "button", "New game"));
    await tapColumn(mounted.container, 0);
    const tile = mounted.container.querySelector(".df-tile");
    expect(tile?.getAttribute("data-mode")).toBe("rest");
    expect(mounted.container.querySelector(".df-well")?.getAttribute("data-busy")).toBe("false");
  });
});
