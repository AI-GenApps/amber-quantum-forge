import { createMemoryAdapter, type MemoryAdapter } from "@web-games/kit";
import { render } from "preact";
import { act } from "preact/test-utils";
import { App } from "../../src/app/App";
import type { AppEnv } from "../../src/app/AppContext";
import { createEnv, type EnvOptions } from "../../src/app/env";
import { silentFeedback } from "../../src/feedback/events";

/** 2026-12-13 12:00 UTC. */
export const NOON = Date.UTC(2026, 11, 13, 12, 0, 0);

export interface TestEnv {
  env: AppEnv;
  adapter: MemoryAdapter;
  host: HTMLElement;
  clock: { now: number };
}

const quietAudio: AppEnv["audio"] = {
  installUnlock: () => () => undefined,
  syncSettings: () => undefined,
  addBuffer: () => undefined,
  play: () => false,
};

/** One app over an in-memory store; `adapter` can be reused to simulate a reload. */
export const makeEnv = (
  options: EnvOptions & { adapter?: MemoryAdapter; seeds?: number[] } = {},
): TestEnv => {
  const adapter = options.adapter ?? createMemoryAdapter();
  const clock = { now: NOON };
  const seeds = [...(options.seeds ?? [])];
  const env = createEnv({
    adapter,
    now: () => clock.now,
    newSeed: () => seeds.shift() ?? 12345,
    audio: quietAudio,
    systemReducedMotion: () => true,
    ...options,
  });
  return { env, adapter, host: document.createElement("div"), clock };
};

export const mount = async (test: TestEnv): Promise<void> => {
  document.body.append(test.host);
  await act(async () => {
    render(<App env={test.env} />, test.host);
  });
  await settle();
};

export const settle = async (): Promise<void> => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await test_flush();
  });
};

const test_flush = async (): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 0));
};

export const unmount = (test: TestEnv): void => {
  render(null, test.host);
  test.host.remove();
};

export { silentFeedback };

export const click = async (element: Element | null): Promise<void> => {
  if (!element) throw new Error("nothing to click");
  await act(async () => {
    (element as HTMLElement).click();
  });
  await settle();
};

export const byText = (host: ParentNode, text: string, selector = "button"): HTMLElement | null =>
  Array.from(host.querySelectorAll<HTMLElement>(selector)).find((el) =>
    el.textContent?.includes(text),
  ) ?? null;

/** Marks the first-launch tour as seen, so a test starts on the home screen. */
export const skipOnboarding = (adapter: MemoryAdapter): void => {
  adapter.entries.set(
    "hex-hive.meta",
    JSON.stringify({
      v: 1,
      data: { onboarded: true, undosLeft: 3, dailyAttempt: null, totalMoves: 0, wins: 0 },
    }),
  );
};

export const press = async (key: string): Promise<void> => {
  await act(async () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
};

const KEY_OF = ["e", "d", "s", "a", "q", "w"] as const;
export const keyOf = (direction: number): string => KEY_OF[direction] ?? "e";

/** A pointer swipe on the board in a direction: down, move out 60px along the sector centre, up. */
export const swipe = async (host: ParentNode, direction: number): Promise<void> => {
  const board = host.querySelector<HTMLElement>("[data-testid='board']");
  if (!board) throw new Error("no board");
  const angle = ([-30, 30, 90, 150, 210, 270][direction] ?? 0) * (Math.PI / 180);
  const dx = Math.cos(angle) * 60;
  const dy = Math.sin(angle) * 60;
  await act(async () => {
    board.dispatchEvent(
      new PointerEvent("pointerdown", {
        clientX: 100,
        clientY: 100,
        pointerId: 1,
        pointerType: "touch",
        bubbles: true,
      }),
    );
    board.dispatchEvent(
      new PointerEvent("pointerup", {
        clientX: 100 + dx,
        clientY: 100 + dy,
        pointerId: 1,
        pointerType: "touch",
        bubbles: true,
      }),
    );
  });
};
