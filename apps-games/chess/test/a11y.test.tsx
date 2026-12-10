import { PUZZLES, START_FEN } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import { layoutBoard, MIN_SQUARE_PX } from "../src/board/layout";
import type { ChessSave } from "../src/save/types";
import { HIT_SELECTOR } from "../src/theme/styles";
import { HIT_PX } from "../src/theme/tokens";
import {
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  type RouteSpec,
  removeAnimate,
  type TestEnv,
} from "./helpers/env";
import { gameFrom, resumeRoute, withGame } from "./helpers/games";
import { withStars } from "./helpers/puzzles";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const clean = (text: string): string => text.replaceAll("​", "");

const _record = (test: TestEnv): string[] => {
  const heard: string[] = [];
  test.env.announcer.message.subscribe((text) => {
    if (text !== "") heard.push(clean(text));
  });
  return heard;
};

const seeded = (base: ChessSave): ChessSave => ({
  ...withStars(30)(base),
  history: [],
  onboardingDone: true,
});

const ROUTES: readonly RouteSpec[] = [
  { name: "onboarding" },
  { name: "home" },
  { name: "setup", params: { mode: "ai" } },
  { name: "game", params: { mode: "ai", opponent: "pip", side: "white", resume: false } },
  { name: "chapters" },
  { name: "puzzleList", params: { chapter: 1 } },
  { name: "puzzle", params: { id: PUZZLES[0]?.id ?? "" } },
  { name: "daily" },
  { name: "dailyPlay", params: { date: "2026-12-10" } },
  { name: "archive" },
  { name: "stats" },
  { name: "history" },
  { name: "settings" },
  { name: "howto", params: { page: "board" } },
  { name: "about" },
];

const INTERACTIVE =
  'button, [role="button"], [role="switch"], [role="tab"], [role="radio"], [role="gridcell"], a[href], input, select';

const accessibleName = (el: Element): string => {
  const label = el.getAttribute("aria-label");
  if (label !== null && label.trim() !== "") return label.trim();
  const by = el.getAttribute("aria-labelledby");
  if (by !== null) {
    const text = by
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ")
      .trim();
    if (text !== "") return text;
  }
  const title = el.getAttribute("title");
  if (title !== null && title.trim() !== "") return title.trim();
  return (el.textContent ?? "").trim();
};

describe("names and targets", () => {
  for (const route of ROUTES) {
    it(`gives every interactive element on ${route.name} a name and a 44 px rule`, async () => {
      const test = await createTestEnv({ route, save: seeded });
      mounted = await mountApp(test.env);
      await flush();
      const items = Array.from(mounted.container.querySelectorAll(INTERACTIVE));
      expect(items.length).toBeGreaterThan(0);
      for (const item of items) {
        expect(accessibleName(item), `${route.name}: ${item.outerHTML.slice(0, 120)}`).not.toBe("");
        if (item.getAttribute("role") !== "gridcell") {
          expect(item.matches(HIT_SELECTOR), `${route.name}: ${item.outerHTML.slice(0, 120)}`).toBe(
            true,
          );
        }
      }
    });
  }

  it("names the sheet buttons and keeps them inside the 44 px rule", async () => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    await click(mounted.container.querySelector('button[aria-label="Menu"]'));
    const items = Array.from(
      document.querySelector(".wg-sheet")?.querySelectorAll(INTERACTIVE) ?? [],
    );
    expect(items.length).toBeGreaterThan(2);
    for (const item of items) {
      expect(accessibleName(item)).not.toBe("");
      expect(item.matches(HIT_SELECTOR), item.outerHTML.slice(0, 160)).toBe(true);
    }
  });

  it("uses a 44 pixel token and squares of 44 pixels on a 360 by 640 phone", () => {
    expect(HIT_PX).toBeGreaterThanOrEqual(44);
    const cap = Math.min(560, Math.max(8 * MIN_SQUARE_PX, 640 * 0.58));
    expect(layoutBoard(360, cap).square).toBeGreaterThanOrEqual(44);
  });

  it("exposes the board as a labelled grid of 64 named cells", async () => {
    const game = gameFrom(START_FEN);
    const test = await createTestEnv({ save: withGame(game), route: resumeRoute(game) });
    mounted = await mountApp(test.env);
    const grid = mounted.container.querySelector('[role="grid"]');
    expect(grid?.getAttribute("aria-label")).toBe("Chess board");
    expect(grid?.querySelectorAll('[role="gridcell"]')).toHaveLength(64);
    expect(grid?.querySelectorAll('[role="gridcell"][tabindex="0"]')).toHaveLength(1);
    expect(grid?.querySelector('[aria-hidden="true"] [data-piece]')).not.toBeNull();
  });
});
