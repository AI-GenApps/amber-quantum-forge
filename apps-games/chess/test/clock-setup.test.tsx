import { START_FEN } from "@web-games/chess-core";
import { afterEach, describe, expect, it } from "vitest";
import { pieceAt, tapMove } from "./helpers/board";
import { checked, clockText, setField } from "./helpers/clock";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  removeAnimate,
  type TestEnv,
} from "./helpers/env";
import { savedGame, saveOf } from "./helpers/play";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const openSetup = async (mode: "ai" | "pass") => {
  const test = await createTestEnv({ route: { name: "setup", params: { mode } } });
  mounted = await mountApp(test.env);
  return { test, root: mounted.container };
};

const choices = (root: ParentNode): string[] =>
  Array.from(root.querySelectorAll("[data-time]")).map((el) => el.getAttribute("data-time") ?? "");

const start = async (root: ParentNode): Promise<void> => {
  await click(byText(root, "button", "Start game"));
  await flush();
};

describe("time control picker", () => {
  it.each([
    "ai",
    "pass",
  ] as const)("offers the presets, custom and no clock in %s setup", async (mode) => {
    const { root } = await openSetup(mode);
    expect(choices(root)).toEqual(["1+0", "2+1", "3+2", "5+0", "10+0", "15+10", "custom", "none"]);
    expect(Array.from(root.querySelectorAll(".ch-time-name")).map((el) => el.textContent)).toEqual([
      "Bullet",
      "Blitz",
      "Rapid",
    ]);
  });

  it("defaults to no clock against the computer and 10+0 in pass and play", async () => {
    const ai = await openSetup("ai");
    expect(checked(ai.root, '[data-time="none"]')).toBe(true);
    mounted?.unmount();
    document.body.replaceChildren();
    const pass = await openSetup("pass");
    expect(checked(pass.root, '[data-time="10+0"]')).toBe(true);
    expect(checked(pass.root, '[data-time="none"]')).toBe(false);
  });

  it("selects exactly one choice and starts a game with it", async () => {
    const { test, root } = await openSetup("pass");
    await click(root.querySelector('[data-time="15+10"]'));
    expect(root.querySelectorAll('.ch-time [aria-checked="true"]')).toHaveLength(1);
    expect(checked(root, '[data-time="15+10"]')).toBe(true);
    await start(root);
    expect(clockText(root, "top")).toBe("15:00");
    expect(clockText(root, "bottom")).toBe("15:00");
    expect(savedGame(test)?.clock?.control).toEqual({ baseMs: 900_000, incMs: 10_000 });
  });

  it("starts a vs AI game with the chosen clock", async () => {
    const { test, root } = await openSetup("ai");
    await click(root.querySelector('[data-time="3+2"]'));
    await start(root);
    expect(clockText(root, "bottom")).toBe("3:00");
    expect(savedGame(test)?.clock?.control).toEqual({ baseMs: 180_000, incMs: 2000 });
  });

  it("starts a game without a clock when no clock is chosen", async () => {
    const { test, root } = await openSetup("pass");
    await click(root.querySelector('[data-time="none"]'));
    await start(root);
    expect(clockText(root, "top")).toBe("");
    expect(root.querySelector("[data-clock-slot]")?.hasAttribute("role")).toBe(false);
    expect(savedGame(test)?.clock).toBeNull();
  });

  it("builds a custom control from minutes and increment", async () => {
    const { test, root } = await openSetup("ai");
    expect(root.querySelector("[data-time-custom]")).toBeNull();
    await click(root.querySelector('[data-time="custom"]'));
    expect(checked(root, '[data-time="custom"]')).toBe(true);
    await setField(root, "minutes", "7");
    await setField(root, "increment", "3");
    await start(root);
    expect(clockText(root, "bottom")).toBe("7:00");
    expect(savedGame(test)?.clock?.control).toEqual({ baseMs: 420_000, incMs: 3000 });
  });

  it("clamps custom minutes to 1-180 and increment to 0-60", async () => {
    const { root } = await openSetup("pass");
    await click(root.querySelector('[data-time="custom"]'));
    await setField(root, "minutes", "999");
    expect(root.querySelector<HTMLInputElement>('[data-time-field="minutes"]')?.value).toBe("180");
    await setField(root, "minutes", "0");
    expect(root.querySelector<HTMLInputElement>('[data-time-field="minutes"]')?.value).toBe("1");
    await setField(root, "increment", "75");
    expect(root.querySelector<HTMLInputElement>('[data-time-field="increment"]')?.value).toBe("60");
    await setField(root, "increment", "-4");
    expect(root.querySelector<HTMLInputElement>('[data-time-field="increment"]')?.value).toBe("0");
  });
});

describe("pass and play options", () => {
  const startedBoard = async (root: ParentNode, test: TestEnv) => {
    await start(root);
    await tapMove(root, "e2", "e4");
    return savedGame(test);
  };

  it("turns the board to face the player by default", async () => {
    const { test, root } = await openSetup("pass");
    expect(checked(root, '[data-pass-options] [role="switch"]')).toBe(true);
    expect(saveOf(test).settings.flipBoard).toBe(true);
    await startedBoard(root, test);
    expect(root.querySelector('[data-board][data-flipped="true"]')).not.toBeNull();
    expect(pieceAt(root, "e4")).toBe("wp");
  });

  it("keeps the board fixed, face to face, when the toggle is switched off", async () => {
    const { test, root } = await openSetup("pass");
    await click(root.querySelector('[data-pass-options] [role="switch"]'));
    expect(saveOf(test).settings.flipBoard).toBe(false);
    const saved = await startedBoard(root, test);
    expect(saved?.faceToFace).toBe(true);
    expect(saved?.flipAfterTurn).toBe(false);
    expect(root.querySelector('[data-board][data-flipped="false"]')).not.toBeNull();
    expect(root.querySelector('[data-panel="top"]')?.getAttribute("data-rotated")).toBe("true");
    expect(root.querySelector('[data-panel="bottom"]')?.getAttribute("data-rotated")).toBe("false");
  });

  it("has one seating choice and no separate face to face toggle", async () => {
    const { root } = await openSetup("pass");
    const switches = root.querySelectorAll('[data-pass-options] [role="switch"]');
    expect(switches).toHaveLength(1);
    expect(root.querySelector("[data-pass-options]")?.textContent).toContain(
      "Flip board after each turn",
    );
    expect(root.querySelector("[data-pass-options]")?.textContent).not.toContain("Face to face");
  });

  it("does not rotate any panel in the normal mode", async () => {
    const { test, root } = await openSetup("pass");
    await start(root);
    expect(savedGame(test)?.faceToFace).toBe(false);
    expect(root.querySelector('[data-panel][data-rotated="true"]')).toBeNull();
  });

  it("shows no opponent, side or hint controls in pass and play", async () => {
    const { root } = await openSetup("pass");
    expect(root.querySelector("[data-persona]")).toBeNull();
    expect(root.querySelector(".ch-sides")).toBeNull();
    await start(root);
    expect(root.querySelector('[data-tool="hint"]')).toBeNull();
    expect(root.querySelector('[data-tool="pause"]')).not.toBeNull();
  });

  it("does not start a position other than the standard one", async () => {
    const { test, root } = await openSetup("pass");
    await start(root);
    expect(savedGame(test)?.initialFen).toBe(START_FEN);
  });
});
