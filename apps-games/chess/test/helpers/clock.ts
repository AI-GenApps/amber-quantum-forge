import { type Color, pauseClock, startClock, type TimeControl, WHITE } from "@web-games/chess-core";
import { act } from "preact/test-utils";
import type { ChessSave } from "../../src/save/types";
import { createTestEnv, flush, type Mounted, mountApp, type TestEnv } from "./env";
import { gameFrom, resumeRoute, withGame } from "./games";

export const text = (root: ParentNode, selector: string): string =>
  root.querySelector(selector)?.textContent?.trim() ?? "";

export const clockText = (root: ParentNode, position: "top" | "bottom"): string =>
  text(root, `[data-clock-slot="${position}"]`);

export const clockOf = (root: ParentNode, side: "white" | "black"): string =>
  text(root, `[data-panel][data-side="${side}"] [data-clock-slot]`);

export const resumeButton = (root: ParentNode): Element | null =>
  root.querySelector("[data-board-hidden] button");

export const setField = async (root: ParentNode, name: string, value: string): Promise<void> => {
  const input = root.querySelector<HTMLInputElement>(`[data-time-field="${name}"]`);
  if (input === null) throw new Error(`field ${name} missing`);
  await act(() => {
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await flush();
};

export const checked = (root: ParentNode, selector: string): boolean =>
  root.querySelector(selector)?.getAttribute("aria-checked") === "true";

export const pausedClock = (
  control: TimeControl,
  spentMs: number,
  turn: Color = WHITE,
  startAt = 0,
) => pauseClock(startClock(control, turn, startAt), startAt + spentMs);

export const savedClockGame = (
  fen: string,
  clock: ReturnType<typeof pausedClock>,
  moves: string[] = [],
) => gameFrom(fen, { clock, moves });

export interface Opened {
  readonly test: TestEnv;
  readonly mounted: Mounted;
  readonly root: HTMLElement;
}

export const openSaved = async (
  game: ReturnType<typeof gameFrom>,
  tweak: (base: ChessSave) => ChessSave = (base) => base,
): Promise<Opened> => {
  const test = await createTestEnv({
    save: (base) => tweak(withGame(game)(base)),
    route: resumeRoute(game),
  });
  const mounted = await mountApp(test.env);
  return { test, mounted, root: mounted.container };
};
