import { buildHandicapFen, chess960Fen } from "@web-games/chess-core";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { pieceAt } from "../helpers/board";
import { checked, clockText, setField } from "../helpers/clock";
import {
  byText,
  click,
  createTestEnv,
  flush,
  type Mounted,
  mountApp,
  removeAnimate,
  type TestEnv,
} from "../helpers/env";
import { savedGame } from "../helpers/play";

let mounted: Mounted | null = null;
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  document.body.replaceChildren();
});

const openSetup = async (): Promise<{ test: TestEnv; root: HTMLElement }> => {
  const test = await createTestEnv({ route: { name: "setup", params: { mode: "pass" } } });
  mounted = await mountApp(test.env);
  return { test, root: mounted.container };
};

const nameField = (root: ParentNode, side: "white" | "black"): HTMLInputElement => {
  const input = root.querySelector<HTMLInputElement>(`[data-name-field="${side}"]`);
  if (input === null) throw new Error(`name field ${side} missing`);
  return input;
};

const typeName = async (root: ParentNode, side: "white" | "black", value: string) => {
  const input = nameField(root, side);
  await act(() => {
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await flush();
};

const startGame = async (root: ParentNode) => click(byText(root, "button", "Start game"));
const pickMode = async (root: ParentNode, mode: string) =>
  click(root.querySelector(`[data-start-mode="${mode}"]`));
const chip = (root: ParentNode, preset: string, side: "white" | "black") =>
  root.querySelector(`[data-preset="${preset}"][data-preset-side="${side}"]`);
const removedAt = (root: ParentNode, square: string): boolean =>
  root
    .querySelector(`[data-start-board] [data-square="${square}"]`)
    ?.getAttribute("data-removed") === "true";

describe("player names", () => {
  it("offers two inputs with the default names and a 16 character limit", async () => {
    const { root } = await openSetup();
    expect(nameField(root, "white").value).toBe("Player 1");
    expect(nameField(root, "black").value).toBe("Player 2");
    expect(nameField(root, "white").maxLength).toBe(16);
    expect(nameField(root, "black").getAttribute("aria-label")).toBe("Player 2 (Black)");
  });

  it("starts with the typed names, trimmed, and falls back to the defaults when empty", async () => {
    const { test, root } = await openSetup();
    await typeName(root, "white", "  Asha  ");
    await typeName(root, "black", "");
    await startGame(root);
    expect(savedGame(test)?.playerNames).toEqual(["Asha", "Player 2"]);
    expect(root.querySelector('[data-panel][data-side="white"] .ch-panel-name')?.textContent).toBe(
      "Asha",
    );
  });

  it("keeps a long name to sixteen characters", async () => {
    const { test, root } = await openSetup();
    await typeName(root, "black", "A very long player name indeed");
    await startGame(root);
    expect(savedGame(test)?.playerNames?.[1]).toHaveLength(16);
  });
});

describe("balance game", () => {
  it("lists the four presets per side and previews the result", async () => {
    const { root } = await openSetup();
    await pickMode(root, "handicap");
    for (const side of ["white", "black"] as const) {
      for (const preset of ["noEdgePawns", "noRooks", "noQueen", "noBishopsAndRooks"]) {
        expect(chip(root, preset, side)).not.toBeNull();
      }
    }
    await click(chip(root, "noQueen", "white"));
    expect(chip(root, "noQueen", "white")?.getAttribute("aria-pressed")).toBe("true");
    expect(chip(root, "noQueen", "black")?.getAttribute("aria-pressed")).toBe("false");
    expect(removedAt(root, "d1")).toBe(true);
    expect(removedAt(root, "d8")).toBe(false);
    expect(root.querySelector('[data-removed-count="white"]')?.textContent).toBe(
      "Player 1 loses 1",
    );
    await click(chip(root, "noQueen", "white"));
    expect(removedAt(root, "d1")).toBe(false);
  });

  it("starts from the handicap position, with No Queen for White", async () => {
    const { test, root } = await openSetup();
    await pickMode(root, "handicap");
    await click(chip(root, "noQueen", "white"));
    await startGame(root);
    const game = savedGame(test);
    expect(game?.initialFen).toBe(buildHandicapFen([3]));
    expect(game?.startMode).toBe("handicap");
    expect(pieceAt(root, "d1")).toBeNull();
    expect(pieceAt(root, "d8")).toBe("bq");
  });

  it("edits single pieces by tapping, never a king", async () => {
    const { test, root } = await openSetup();
    await pickMode(root, "handicap");
    expect(root.querySelector('[data-start-board][data-editable="true"]')).toBeNull();
    await click(byText(root, "button", "Edit board"));
    expect(root.querySelector('[data-start-board][data-editable="true"]')).not.toBeNull();
    const tap = (square: string) =>
      click(root.querySelector(`[data-start-board] [data-square="${square}"]`));
    await tap("g8");
    await tap("e1");
    expect(removedAt(root, "g8")).toBe(true);
    expect(removedAt(root, "e1")).toBe(false);
    await tap("a2");
    await tap("a2");
    expect(removedAt(root, "a2")).toBe(false);
    expect(removedAt(root, "g8")).toBe(true);
    await startGame(root);
    expect(savedGame(test)?.initialFen).toBe(buildHandicapFen([62]));
    expect(pieceAt(root, "g8")).toBeNull();
  });
});

describe("chess960 start", () => {
  it("shows the position number and shuffles to another one", async () => {
    const { root } = await openSetup();
    await pickMode(root, "chess960");
    const idOf = () =>
      Number(root.querySelector("[data-chess960-id]")?.getAttribute("data-chess960-id"));
    const first = idOf();
    expect(root.querySelector("[data-chess960-id]")?.textContent).toBe(`Position #${first}`);
    expect(root.querySelectorAll('[data-start-board="chess960"] [data-start-piece]')).toHaveLength(
      32,
    );
    await click(byText(root, "button", "Shuffle"));
    expect(idOf()).not.toBe(first);
  });

  it("starts from exactly the position on screen", async () => {
    const { test, root } = await openSetup();
    await pickMode(root, "chess960");
    await click(byText(root, "button", "Shuffle"));
    const id = Number(root.querySelector("[data-chess960-id]")?.getAttribute("data-chess960-id"));
    await startGame(root);
    expect(savedGame(test)?.initialFen).toBe(chess960Fen(id));
    expect(savedGame(test)?.startMode).toBe("chess960");
  });
});

describe("separate clocks", () => {
  it("offers the toggle only for a custom clock", async () => {
    const { root } = await openSetup();
    expect(byText(root, "button", "Separate clocks")).toBeNull();
    await click(root.querySelector('[data-time="custom"]'));
    expect(byText(root, "button", "Separate clocks")).not.toBeNull();
    await click(root.querySelector('[data-time="5+0"]'));
    expect(byText(root, "button", "Separate clocks")).toBeNull();
  });

  it("gives each player their own minutes and increment", async () => {
    const { test, root } = await openSetup();
    await typeName(root, "white", "Asha");
    await typeName(root, "black", "Ben");
    await click(root.querySelector('[data-time="custom"]'));
    await click(byText(root, "button", "Separate clocks"));
    expect(root.querySelector('[data-time-player="white"] legend')?.textContent).toBe(
      "Asha · White",
    );
    expect(root.querySelector('[data-time-player="black"] legend')?.textContent).toBe(
      "Ben · Black",
    );
    await setField(root, "minutes", "10");
    await setField(root, "increment", "2");
    await setField(root, "minutes-black", "3");
    await setField(root, "increment-black", "5");
    await startGame(root);
    expect(clockText(root, "bottom")).toBe("10:00");
    expect(clockText(root, "top")).toBe("3:00");
    const clock = savedGame(test)?.clock;
    expect(clock?.control).toEqual({ baseMs: 600_000, incMs: 2000 });
    expect(clock?.blackControl).toEqual({ baseMs: 180_000, incMs: 5000 });
  });

  it("shares one control again when switched off or equal", async () => {
    const { test, root } = await openSetup();
    await click(root.querySelector('[data-time="custom"]'));
    await click(byText(root, "button", "Separate clocks"));
    expect(checked(root, '[role="switch"][aria-checked="true"]')).toBe(true);
    await click(byText(root, "button", "Separate clocks"));
    await startGame(root);
    expect(savedGame(test)?.clock?.blackControl).toBeUndefined();
  });
});
