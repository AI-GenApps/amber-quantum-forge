import { afterEach, describe, expect, it } from "vitest";
import { gameCss } from "../src/theme/styles";
import {
  byText,
  click,
  createTestEnv,
  type Mounted,
  mountApp,
  resetDom,
  shownTiles,
} from "./helpers/env";

let mounted: Mounted | null = null;

afterEach(() => {
  mounted?.unmount();
  mounted = null;
  resetDom();
});

const nameOf = (element: Element): string =>
  (element.getAttribute("aria-label") ?? element.textContent ?? "").trim();

const audit = (root: HTMLElement, screen: string): void => {
  expect(root.querySelectorAll("h1"), `${screen}: one h1`).toHaveLength(1);
  for (const button of root.querySelectorAll("button")) {
    expect(nameOf(button), `${screen}: unnamed button`).not.toBe("");
  }
  for (const image of root.querySelectorAll("img")) {
    expect(image.hasAttribute("alt"), `${screen}: img without alt`).toBe(true);
  }
  for (const svg of root.querySelectorAll("svg")) {
    expect(svg.getAttribute("aria-hidden"), `${screen}: decorative svg`).toBe("true");
  }
  expect(root.querySelector("main"), `${screen}: main landmark`).not.toBeNull();
};

describe("screen reader support", () => {
  it("gives every screen one heading, named controls and a main landmark", async () => {
    const test = createTestEnv();
    mounted = await mountApp(test.env);
    const root = mounted.container;
    await click(byText(root, "button", "Skip"));
    audit(root, "home");
    for (const [entry, back] of [
      ["Daily forge", true],
      ["Collection book", true],
      ["Statistics", true],
      ["How to play", true],
      ["Settings", true],
      ["Credits", true],
    ] as const) {
      await click(byText(root, "button", entry));
      audit(root, entry);
      if (back) await click(root.querySelector('[aria-label="Back"]'));
    }
    await click(byText(root, "button", "New game"));
    audit(root, "game");
  });

  it("labels the board, every tile and the controls on the game screen", async () => {
    const test = createTestEnv();
    mounted = await mountApp(test.env);
    const root = mounted.container;
    await click(byText(root, "button", "Skip"));
    await click(byText(root, "button", "New game"));
    const board = root.querySelector("[data-board]");
    expect(board?.getAttribute("aria-label")).toContain("Swipe or use the arrow keys");
    for (const label of shownTiles(root)) {
      expect(label).toMatch(/^(Pebble|Sand), row [1-4], column [1-4]$/);
    }
    expect(root.querySelector('[aria-label="Open menu"]')).not.toBeNull();
    expect(root.querySelector('[aria-label="Back"]')).not.toBeNull();
    expect(root.querySelector('[role="progressbar"]')?.getAttribute("aria-label")).toBe(
      "Moves until the next catalyst",
    );
    expect(root.querySelector('[role="status"][aria-live="polite"]')).not.toBeNull();
  });

  it("opens sheets as modal dialogs with a title", async () => {
    const test = createTestEnv();
    mounted = await mountApp(test.env);
    const root = mounted.container;
    const dialog = root.querySelector('[role="dialog"]');
    expect(dialog?.getAttribute("aria-modal")).toBe("true");
    expect(dialog?.getAttribute("aria-labelledby")).toBeTruthy();
    await click(byText(root, "button", "Skip"));
    await click(byText(root, "button", "New game"));
    await click(root.querySelector('[aria-label="Open menu"]'));
    const menu = root.querySelector('[role="dialog"]');
    expect(menu?.getAttribute("aria-modal")).toBe("true");
    expect(menu?.querySelector("h2")?.textContent).toBe("Game menu");
  });
});

describe("reduced motion and layout rules in the stylesheet", () => {
  it("switches off every animation and transition when reduced motion is on", () => {
    expect(gameCss).toMatch(/\[data-reduced="true"\] \*[^{]*\{[^}]*animation: none !important/);
    expect(gameCss).toMatch(/\[data-reduced="true"\] \*[^{]*\{[^}]*transition: none !important/);
    expect(gameCss).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("keeps tap targets at 44px or more", () => {
    const heights = [...gameCss.matchAll(/min-height: (\d+)px/g)].map((match) => Number(match[1]));
    expect(heights.length).toBeGreaterThan(0);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    expect(gameCss).toMatch(/\.ef-icon[^{]*\{[^}]*width: 24px/);
  });

  it("handles safe areas through the kit screen and never scrolls sideways", () => {
    expect(gameCss).toContain("overflow-x: hidden");
    expect(gameCss).toContain("min-width: 0");
    expect(gameCss).not.toMatch(/(^|[^-])width: \d{4,}px/);
  });
});
