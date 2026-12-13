import { newGame } from "@web-games/tide-tiles-core";
import { afterEach, describe, expect, it } from "vitest";
import { cellLabel, spokenSwipe } from "../src/a11y/labels";
import { gameCss } from "../src/theme/styles";
import { press } from "./helpers/dom";
import {
  button,
  click,
  createTestEnv,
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
  document.documentElement.removeAttribute("data-palette");
});

const startGame = async (test: TestEnv): Promise<HTMLElement> => {
  test.services.meta.update((m) => ({ ...m, onboarded: true }));
  await test.services.flush();
  mounted = await mountApp(test.env);
  await click(button(mounted.container, "New game"));
  return mounted.container;
};

describe("screen reader support", () => {
  it("labels every cell of the board, including empty and under-water ones", () => {
    const state = { ...newGame(4242), tide: 1 };
    const labels = Array.from({ length: 16 }, (_, cell) => cellLabel(state, cell));
    expect(labels).toHaveLength(16);
    expect(labels[0]).toMatch(/^Row 1, column 1: /);
    expect(labels[15]).toMatch(/under water$/);
    expect(labels.some((label) => label.includes("empty"))).toBe(true);
    const tile = newGame(4242).board.findIndex((tier) => tier > 0);
    expect(cellLabel(newGame(4242), tile)).toMatch(/: (Pebble|Twin pebbles), value (2|4)$/);
  });

  it("exposes the board as a labelled group with a 4 by 4 table, and hides the animated tiles", async () => {
    const root = await startGame(createTestEnv());
    const board = root.querySelector("[data-board]") as HTMLElement;
    expect(board.getAttribute("role")).toBe("group");
    expect(board.getAttribute("aria-label")).toBe("Game board");
    const hint = root.querySelector(`#${board.getAttribute("aria-describedby")}`);
    expect(hint?.textContent).toContain("arrow keys");
    const rows = board.querySelectorAll("table tr");
    expect(rows).toHaveLength(4);
    expect(board.querySelectorAll("table td")).toHaveLength(16);
    for (const tile of root.querySelectorAll("[data-tile]"))
      expect(tile.getAttribute("aria-hidden")).toBe("true");
  });

  it("announces each swipe, merges and tide changes in one polite live region", async () => {
    const test = createTestEnv();
    const root = await startGame(test);
    const live = root.querySelector("[data-live-region]") as HTMLElement;
    expect(live.getAttribute("aria-live")).toBe("polite");
    let heard = new Set<string>();
    for (let i = 0; i < 60 && !test.session.view.get()?.over; i += 1) {
      await press(["ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"][i % 4] as string);
      heard.add((live.textContent ?? "").replace("​", ""));
    }
    heard = new Set([...heard].filter(Boolean));
    const all = [...heard].join(" | ");
    expect(all).toMatch(/Swiped (left|right|up|down)\./);
    expect(all).toContain("Score ");
    expect(all).toMatch(/Merged into|merges, highest/);
    expect(all).toContain("The tide rises. 1 row under water.");
    expect(all).toContain("Game over. Final score");
  });

  it("describes a swipe with its merges", () => {
    const state = { ...newGame(1), score: 12, tide: 0 };
    const text = spokenSwipe(1, [{ type: "merge", at: 3, tier: 3, points: 8 }], state, false);
    expect(text).toBe("Swiped right. Merged into Pebble trio, value 8. Score 12.");
  });

  it("gives every control an accessible name", async () => {
    const root = await startGame(createTestEnv());
    const unnamed = [...root.querySelectorAll("button, [role='switch']")].filter(
      (el) => !(el.getAttribute("aria-label") ?? el.textContent ?? "").trim(),
    );
    expect(unnamed).toEqual([]);
    for (const label of ["Menu", "Slide up", "Slide down", "Slide left", "Slide right"]) {
      expect(button(root, label)).toBeTruthy();
    }
    expect(
      root.querySelector("[role='progressbar'][aria-valuetext]")?.getAttribute("aria-valuetext"),
    ).toContain("Tide rises in 8 swipes");
  });

  it("the move buttons swipe too, for keyboard and screen reader users", async () => {
    const test = createTestEnv({ seed: 4242 });
    const root = await startGame(test);
    const view = () => test.session.view.get();
    for (const label of ["Slide left", "Slide down", "Slide right", "Slide up"])
      await click(button(root, label));
    expect(view()?.state.swipes).toBeGreaterThan(0);
  });

  it("sets a language-neutral landmark structure: one h1 and one main per screen", async () => {
    const test = createTestEnv();
    const root = await startGame(test);
    for (const route of ["home", "daily", "stats", "settings", "howto", "credits"] as const) {
      await go(test.router, route);
      expect(root.querySelectorAll("main")).toHaveLength(1);
      expect(root.querySelectorAll("h1")).toHaveLength(1);
    }
  });
});

describe("display settings", () => {
  it("applies reduced motion to the document and the game", async () => {
    const test = createTestEnv();
    const root = await startGame(test);
    expect(document.documentElement.dataset.reducedMotion).toBe("false");
    await test.services.settings.set({ reducedMotion: true });
    await go(test.router, "home");
    expect(document.documentElement.dataset.reducedMotion).toBe("true");
    await click(button(root, "Continue run"));
    await press("ArrowLeft");
    await press("ArrowDown");
    expect(root.querySelectorAll(".tt-tile--ghost")).toHaveLength(0);
    expect(root.querySelectorAll(".tt-burst")).toHaveLength(0);
  });

  it("swaps the tile palette for colour-blind and high contrast modes", async () => {
    const test = createTestEnv();
    await startGame(test);
    const tile1 = (): string => document.documentElement.style.getPropertyValue("--tt-tile-1");
    const sea = tile1();
    expect(sea).toBeTruthy();
    test.services.meta.update((m) => ({ ...m, colourBlind: true }));
    await go(test.router, "home");
    const blind = tile1();
    expect(blind).not.toBe(sea);
    expect(document.documentElement.dataset.palette).toBe("colourBlind");
    await test.services.settings.set({ highContrast: true });
    await go(test.router, "home");
    expect(document.documentElement.dataset.palette).toBe("highContrast");
    expect(document.documentElement.style.getPropertyValue("--wg-color-background")).toBe(
      "#000A10",
    );
  });

  it("shows numbers on tiles when asked", async () => {
    const test = createTestEnv();
    const root = await startGame(test);
    expect(root.querySelector(".tt-tile-num")).toBeNull();
    test.services.meta.update((m) => ({ ...m, showNumbers: true }));
    await go(test.router, "home");
    await click(button(root, "Continue run"));
    const numbers = [...root.querySelectorAll(".tt-tile-num")].map((n) => n.textContent);
    expect(numbers.length).toBeGreaterThan(0);
    expect(numbers.every((n) => /^\d+$/.test(n ?? ""))).toBe(true);
  });
});

describe("layout rules in the stylesheet", () => {
  it("guarantees 44px touch targets, safe areas and no sideways scroll", () => {
    expect(gameCss).toContain("--tt-hit: 44px");
    expect(gameCss).toMatch(/min-height: var\(--tt-hit\); min-width: var\(--tt-hit\)/);
    expect(gameCss).toContain("env(safe-area-inset-bottom");
    expect(gameCss).toContain("overflow-x: hidden");
    expect(gameCss).toContain("touch-action: none");
    expect(gameCss).toContain("(orientation: landscape)");
    expect(gameCss).toContain("(min-width: 1024px)");
  });

  it("honours reduced motion by media query and by the setting", () => {
    expect(gameCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(gameCss).toContain(':root[data-reduced-motion="true"]');
  });
});
