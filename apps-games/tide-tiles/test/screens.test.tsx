import { emptySave, MAX_TIER } from "@web-games/tide-tiles-core";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { AppContext } from "../src/app/AppContext";
import { WinSheet } from "../src/game/GameSheets";
import { accountEntry } from "../src/online/seam";
import {
  button,
  click,
  createTestEnv,
  flush,
  go,
  type Mounted,
  mountApp,
  type TestEnv,
} from "./helpers/env";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  document.body.replaceChildren();
  document.documentElement.removeAttribute("style");
  document.documentElement.removeAttribute("data-reduced-motion");
});

const open = async (
  test: TestEnv,
  route?: "stats" | "settings" | "howto" | "credits" | "daily",
): Promise<HTMLElement> => {
  test.services.meta.update((m) => ({ ...m, onboarded: true }));
  await test.services.flush();
  mounted = await mountApp(test.env);
  if (route) await go(test.router, route);
  return mounted.container;
};

describe("statistics", () => {
  it("starts empty and then shows the saved numbers", async () => {
    const test = createTestEnv();
    const root = await open(test, "stats");
    expect(root.textContent).toContain("Play a run");
    expect(root.querySelector("[data-stat='find']")?.textContent).toBe("Nothing yet");
    await act(() => {
      test.services.save.update((s) => ({
        ...emptySave(),
        ...s,
        gamesPlayed: 5,
        bestScore: 2048,
        bestTier: 7,
        totalSwipes: 321,
        daily: { "2026-12-12": 400, "2026-12-13": 500 },
      }));
    });
    await flush();
    const value = (id: string): string | null | undefined =>
      root.querySelector(`[data-stat='${id}'] .tt-stat-value`)?.textContent;
    expect(value("played")).toBe("5");
    expect(value("best")).toBe("2,048");
    expect(value("swipes")).toBe("321");
    expect(value("dailies")).toBe("2");
    expect(value("streak")).toBe("2");
    expect(root.querySelector("[data-stat='find']")?.textContent).toBe("Starfish");
  });
});

describe("settings", () => {
  it("toggles each switch, shows it, and stores it", async () => {
    const test = createTestEnv();
    const root = await open(test, "settings");
    const labels = [
      "Sound effects",
      "Haptics",
      "Reduce motion",
      "High contrast",
      "Colour-blind friendly tiles",
      "Show numbers on tiles",
    ];
    for (const label of labels) {
      const toggle = [...root.querySelectorAll<HTMLElement>("[role='switch']")].find((el) =>
        el.textContent?.includes(label),
      );
      expect(toggle, label).toBeTruthy();
    }
    const state = (label: string): string | null | undefined =>
      [...root.querySelectorAll<HTMLElement>("[role='switch']")]
        .find((el) => el.textContent?.includes(label))
        ?.getAttribute("aria-checked");
    expect(state("Sound effects")).toBe("true");
    await click(button(root, "Sound effects"));
    await click(button(root, "Reduce motion"));
    await click(button(root, "Colour-blind friendly tiles"));
    await click(button(root, "Show numbers on tiles"));
    expect(state("Sound effects")).toBe("false");
    expect(state("Reduce motion")).toBe("true");
    expect(state("Colour-blind friendly tiles")).toBe("true");
    expect(state("Show numbers on tiles")).toBe("true");
    expect(test.services.settings.get()).toMatchObject({ sound: false, reducedMotion: true });
    expect(test.services.meta.get()).toMatchObject({ colourBlind: true, showNumbers: true });
  });

  it("keeps the Account entry out of the interface until online play is wired", async () => {
    expect(accountEntry.enabled).toBe(false);
    const root = await open(createTestEnv(), "settings");
    expect(root.querySelector("[data-account-entry]")).toBeNull();
    expect(root.textContent).not.toContain("Account");
  });

  it("asks before it resets progress, and a reset keeps settings", async () => {
    const test = createTestEnv();
    test.services.save.update((s) => ({ ...s, bestScore: 999, gamesPlayed: 2 }));
    await test.services.flush();
    const root = await open(test, "settings");
    await click(button(root, "Reset progress"));
    expect(root.querySelector('[role="dialog"]')?.textContent).toContain("Reset progress?");
    await click(button(root, "Cancel"));
    expect(test.services.save.get().bestScore).toBe(999);
    await click(button(root, "Reset progress"));
    await click(button(root, "Reset"));
    expect(test.services.save.get().bestScore).toBe(0);
    expect(test.services.meta.get().onboarded).toBe(true);
  });
});

describe("how to play, credits and the daily screen", () => {
  it("lists all fifteen finds on the ladder with names and values", async () => {
    const root = await open(createTestEnv(), "howto");
    const items = root.querySelectorAll(".tt-ladder-item");
    expect(items).toHaveLength(MAX_TIER);
    expect(items[0]?.textContent).toContain("Pebble");
    expect(items[0]?.textContent).toContain("2");
    expect(items[MAX_TIER - 1]?.textContent).toContain("Tide pearl");
    expect(items[MAX_TIER - 1]?.textContent).toContain("32768");
    expect(root.textContent).toContain("8th swipe");
  });

  it("credits the code-drawn art and makes no claim of third-party assets", async () => {
    const root = await open(createTestEnv(), "credits");
    expect(root.textContent).toContain("drawn in code");
    expect(root.querySelector("h1")?.textContent).toBe("Credits");
  });

  it("shows a week of days with scores and the countdown once banked", async () => {
    const test = createTestEnv();
    test.services.save.update((s) => ({ ...s, daily: { "2026-12-12": 300, "2026-12-13": 450 } }));
    await test.services.flush();
    const root = await open(test, "daily");
    expect(root.querySelectorAll(".tt-week-row")).toHaveLength(7);
    expect(root.querySelector("[data-day='2026-12-12']")?.textContent).toContain("300");
    expect(root.querySelector("[data-day='2026-12-11']")?.textContent).toContain("No score");
    expect(root.textContent).toContain("Next board in 12 h 0 min");
    expect(root.querySelector("[data-streak='current']")?.textContent).toBe("2");
  });

  it("offers to continue a daily run that is under way", async () => {
    const test = createTestEnv();
    test.services.meta.update((m) => ({
      ...m,
      dailyRun: { date: "2026-12-13", moves: "ABC", finished: false },
    }));
    await test.services.flush();
    const root = await open(test, "daily");
    expect(root.querySelector("[data-daily-status='inProgress']")?.textContent).toContain(
      "3 swipes",
    );
    expect(button(root, "Continue today's board")).toBeTruthy();
  });
});

describe("win sheet", () => {
  it("lets the player keep going or finish", async () => {
    const test = createTestEnv();
    const calls: string[] = [];
    const container = document.createElement("div");
    document.body.appendChild(container);
    await act(() =>
      render(
        <AppContext.Provider value={test.env}>
          <WinSheet onKeep={() => calls.push("keep")} />
        </AppContext.Provider>,
        container,
      ),
    );
    expect(container.textContent).toContain("nautilus");
    await click(button(container, "Keep sliding"));
    expect(calls).toEqual(["keep"]);
    render(null, container);
  });
});
