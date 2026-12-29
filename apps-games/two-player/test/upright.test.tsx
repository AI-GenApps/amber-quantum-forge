import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, expect, it, vi } from "vitest";
import { shapes, uprightHint } from "../../two-player-shared/src/online/shape";
import type { StageGame } from "../../two-player-shared/src/online/stage";
import { UprightHint } from "../../two-player-shared/src/online/UprightHint";

afterEach(() => {
  render(null, document.body);
  vi.restoreAllMocks();
});

it("limits orientation guidance to tall fields, away from side controls", () => {
  const games = (Object.keys(shapes) as StageGame[]).filter((game) => uprightHint(game));
  expect(games).toHaveLength(42);
  expect(games.every((game) => ["P", "D"].includes(shapes[game]))).toBe(true);
  for (const game of [
    "chess",
    "quick-math",
    "poker",
    "rag-kick",
    "cab-dash",
    "reel-race",
    "sushi-snatch",
  ] as const)
    expect(uprightHint(game)).toBeNull();
  expect(uprightHint("pool-8")).toBe("right");
  expect(uprightHint("tank-duel")).toBe("upper-right");
  expect(uprightHint("air-hockey")).toBe("left");
});

it("tracks phone rotation live and announces only once through pauses", () => {
  const media = window.matchMedia("(pointer: coarse)");
  let sideways = false;
  Object.defineProperty(media, "matches", { get: () => sideways });
  const query = vi.spyOn(window, "matchMedia").mockReturnValue(media);
  const show = (playing: boolean) =>
    act(() => render(<UprightHint game="air-hockey" playing={playing} />, document.body));
  const rotate = (landscape: boolean) =>
    act(() => {
      sideways = landscape;
      media.dispatchEvent(new Event("change"));
    });
  const visible = () => document.querySelector(".upright-hint");
  const status = () => document.querySelector('[role="status"]')?.textContent;
  show(true);
  expect(query).toHaveBeenCalledWith(expect.stringContaining("(pointer: coarse)"));
  expect(visible()).toBeNull();
  rotate(true);
  expect(visible()?.textContent).toBe("Turn your phone upright");
  expect(status()).toBe("Turn your phone upright");
  show(false);
  expect(visible()).toBeNull();
  show(true);
  expect(visible()).toBeTruthy();
  expect(status()).toBe("");
  rotate(false);
  expect(visible()).toBeNull();
  rotate(true);
  expect(visible()).toBeTruthy();
  expect(status()).toBe("");
});
