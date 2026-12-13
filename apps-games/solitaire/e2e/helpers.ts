import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { applyMove, type GameState, type Move, makeCard, suitOf } from "@web-games/solitaire-core";

export const EVIDENCE = join(
  import.meta.dirname,
  "../../../.agents/resources/2026-12-13/solitaire/M3",
);

export const evidence = (name: string): string => {
  mkdirSync(EVIDENCE, { recursive: true });
  return join(EVIDENCE, name);
};

export interface Profile {
  readonly autoMove?: boolean;
  readonly autoComplete?: boolean;
  readonly reducedMotion?: boolean;
  readonly leftHanded?: boolean;
  readonly largeIndex?: boolean;
  readonly cardFace?: string;
}

/** Seeds the saved profile before the app boots, as a returning player with auto features off. */
export const seedProfile = async (page: Page, profile: Profile = {}): Promise<void> => {
  const settings = {
    autoMove: false,
    autoComplete: false,
    reducedMotion: true,
    ...profile,
  };
  await page.addInitScript(
    ([payload]) => {
      if (!localStorage.getItem("solitaire.profile")) {
        localStorage.setItem("solitaire.profile", payload as string);
      }
    },
    [JSON.stringify({ v: 2, data: { onboardingDone: true, settings } })],
  );
};

const topCard = (cards: readonly number[]): number => cards[cards.length - 1] as number;

/** The card a move picks up, so the test can find it in the page. */
export const movingCardId = (state: GameState, m: Move): number | null => {
  switch (m.kind) {
    case "tt":
      return (state.tableau[m.from] as readonly number[])[
        (state.tableau[m.from] as readonly number[]).length - m.count
      ] as number;
    case "tf":
    case "tc":
      return topCard(state.tableau[m.from] as readonly number[]);
    case "wt":
    case "wf":
      return topCard(state.waste);
    case "ct":
    case "cf":
      return state.cells[m.from] as number;
    case "ft":
      return makeCard(m.from, state.foundation[m.from] as number);
    default:
      return null;
  }
};

export const targetSlot = (state: GameState, m: Move): string => {
  switch (m.kind) {
    case "tt":
    case "wt":
    case "ft":
    case "ct":
      return `t${m.to}`;
    case "tc":
      return `c${m.to}`;
    default:
      return `f${suitOf(movingCardId(state, m) as number)}`;
  }
};

export const advance = (state: GameState, m: Move): GameState => {
  const next = applyMove(state, m);
  if (next === null) throw new Error(`certificate move ${m.kind} is illegal`);
  return next;
};

export interface Point {
  readonly x: number;
  readonly y: number;
}

export const centreOf = async (page: Page, selector: string): Promise<Point> => {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`no box for ${selector}`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

/** A point on the visible strip of a card (the cards below it in a column overlap its lower part). */
export const gripOf = async (page: Page, selector: string): Promise<Point> => {
  const box = await page.locator(selector).first().boundingBox();
  if (!box) throw new Error(`no box for ${selector}`);
  return { x: box.x + box.width / 2, y: box.y + Math.min(box.height / 2, box.height * 0.1 + 4) };
};

export const drag = async (page: Page, from: Point, to: Point): Promise<void> => {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 12, from.y + 12, { steps: 2 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
};
