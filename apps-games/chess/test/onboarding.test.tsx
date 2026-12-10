import { createGame, parseFen } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import type { OnboardingStep } from "../src/onboarding/machine";
import { advance, GUIDED_BOARDS, guidedIdOf, stepNumber } from "../src/onboarding/machine";
import { pieceAt, tap, tapMove } from "./helpers/board";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  type RouteSpec,
  removeAnimate,
} from "./helpers/env";
import { saveOf } from "./helpers/play";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const screenName = (root: ParentNode): string | null =>
  root.querySelector("[data-screen]")?.getAttribute("data-screen") ?? null;

const stepOf = (root: ParentNode): string | null =>
  root.querySelector("[data-step]")?.getAttribute("data-step") ?? null;

const launch = async (route: RouteSpec = { name: "onboarding" }, done = false) => {
  const test = await createTestEnv({
    route,
    save: (base) => ({ ...base, onboardingDone: done }),
  });
  mounted = await mountApp(test.env);
  await flush();
  return { test, root: mounted.container };
};

const start = async (root: ParentNode): Promise<void> => {
  await click(byText(root, "button", "Show me how"));
};

describe("onboarding machine", () => {
  it("walks welcome, move, moved, mate, mated", () => {
    let step: OnboardingStep = "welcome";
    const seen: OnboardingStep[] = [step];
    for (const action of ["start", "solved", "next", "solved"] as const) {
      step = advance(step, action);
      seen.push(step);
    }
    expect(seen).toEqual(["welcome", "move", "moved", "mate", "mated"]);
    expect(advance("welcome", "solved")).toBe("welcome");
    expect(advance("move", "next")).toBe("move");
    expect(advance("mated", "next")).toBe("mated");
  });

  it("numbers the two guided boards", () => {
    expect(guidedIdOf("welcome")).toBeNull();
    expect([guidedIdOf("move"), guidedIdOf("moved")]).toEqual(["move", "move"]);
    expect([guidedIdOf("mate"), guidedIdOf("mated")]).toEqual(["mate", "mate"]);
    expect([stepNumber("move"), stepNumber("mated")]).toEqual([1, 2]);
  });

  it("uses legal positions whose target move is legal and the second one mates", () => {
    for (const spec of Object.values(GUIDED_BOARDS)) {
      expect(parseFen(spec.fen).ok).toBe(true);
      const game = createGame(spec.fen);
      const target = game
        .legalMoves()
        .find((move) => move.from === spec.from && move.to === spec.to);
      expect(target, spec.id).toBeDefined();
      if (target) game.play(target);
      expect(game.status().kind).toBe(spec.id === "mate" ? "checkmate" : "playing");
    }
  });
});

describe("onboarding screen", () => {
  it("shows on first launch only", async () => {
    const first = await launch({ name: "boot" });
    expect(screenName(first.root)).toBe("onboarding");
    mounted?.unmount();
    const again = await launch({ name: "boot" }, true);
    expect(screenName(again.root)).toBe("home");
  });

  it("runs both guided boards and sets the flag", async () => {
    const { test, root } = await launch();
    expect(stepOf(root)).toBeNull();
    expect(root.querySelector('[data-board="true"]')).toBeNull();
    await start(root);
    expect(stepOf(root)).toBe("move");
    expect(root.querySelector("[data-onboarding-step]")?.textContent).toBe("Step 1 of 2");
    expect(pieceAt(root, "a1")).toBe("wr");
    await tapMove(root, "a1", "a5");
    expect(stepOf(root)).toBe("moved");
    expect(pieceAt(root, "a5")).toBe("wr");
    expect(saveOf(test).onboardingDone).toBe(false);
    await click(byText(root, "button", "Next"));
    expect(stepOf(root)).toBe("mate");
    expect(root.querySelector("[data-onboarding-step]")?.textContent).toBe("Step 2 of 2");
    await tapMove(root, "a1", "a8");
    expect(stepOf(root)).toBe("mated");
    expect(pieceAt(root, "a8")).toBe("wr");
    await click(byText(root, "button", "Start playing"));
    expect(screenName(root)).toBe("home");
    expect(saveOf(test).onboardingDone).toBe(true);
    expect(test.events).toContain("move");
    expect(test.events).toContain("check");
  });

  it("accepts only the target move on the guided board", async () => {
    const { root, test } = await launch();
    await start(root);
    await tapMove(root, "a1", "a4");
    expect(stepOf(root)).toBe("move");
    expect(pieceAt(root, "a1")).toBe("wr");
    expect(pieceAt(root, "a4")).toBeNull();
    await tapMove(root, "e1", "e2");
    expect(pieceAt(root, "e1")).toBe("wk");
    expect(pieceAt(root, "e2")).toBeNull();
    await tap(root, "a1");
    await tap(root, "b3");
    expect(stepOf(root)).toBe("move");
    expect(test.events).not.toContain("move");
    await tapMove(root, "a1", "a5");
    expect(stepOf(root)).toBe("moved");
  });

  it("highlights the piece and the target with an arrow", async () => {
    const { root } = await launch();
    await start(root);
    expect(root.querySelector("[data-hint-square]")).not.toBeNull();
    expect(root.querySelector("[data-hint-arrow]")).not.toBeNull();
    await tapMove(root, "a1", "a5");
    expect(root.querySelector("[data-hint-arrow]")).toBeNull();
  });

  const skipAt = async (steps: number) => {
    const { test, root } = await launch();
    const script: Array<() => Promise<void>> = [
      () => start(root),
      () => tapMove(root, "a1", "a5"),
      () => click(byText(root, "button", "Next")),
      () => tapMove(root, "a1", "a8"),
    ];
    for (const run of script.slice(0, steps)) await run();
    expect(byText(root, "button", "Skip")).not.toBeNull();
    await click(byText(root, "button", "Skip"));
    expect(screenName(root)).toBe("home");
    expect(saveOf(test).onboardingDone).toBe(true);
  };

  for (const steps of [0, 1, 2, 3, 4]) {
    it(`skips cleanly after ${steps} scripted actions`, async () => {
      await skipAt(steps);
    });
  }

  it("replays from Settings and returns there", async () => {
    const { test, root } = await launch({ name: "settings" }, true);
    await click(byText(root, "button", "Show the welcome screen again"));
    expect(screenName(root)).toBe("onboarding");
    await start(root);
    await tapMove(root, "a1", "a5");
    await click(byText(root, "button", "Skip"));
    expect(screenName(root)).toBe("settings");
    expect(saveOf(test).onboardingDone).toBe(true);
  });
});
