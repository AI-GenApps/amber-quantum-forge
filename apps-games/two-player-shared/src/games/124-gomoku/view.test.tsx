import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import {
  type Harness,
  game as makeEntry,
  mountApp,
  settle as rawSettle,
} from "../../../test/helpers";
import { GridBoard } from "../../kits/grid/GridBoard";
import { game } from "./index";
import { segments } from "./lines";

let app: Harness | null = null;
afterEach(() => {
  app = null;
  document.body.replaceChildren();
});

const settle = (): Promise<void> => act(async () => rawSettle());
const frames = async (count: number) => {
  void act(() => {
    app?.frames(count);
  });
  await settle();
};
const q = (id: string) => app?.host.querySelector<HTMLElement>(`[data-testid='${id}']`) ?? null;
const all = (selector: string) => [...(app?.host.querySelectorAll<HTMLElement>(selector) ?? [])];
const press = async (id: string) => {
  const el = q(id);
  if (!el) throw Error(`missing ${id}`);
  void act(() => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
  await settle();
};
const disabled = (id: string) => (q(id) as HTMLButtonElement | null)?.disabled;
const picked = () => q("gomoku-aim")?.getAttribute("data-cell");

async function play(mode: "friend" | "bot") {
  const entry = makeEntry(124, "GT", {
    slug: "gomoku",
    name: "Gomoku",
    load: async () => ({ game }),
  });
  app = await mountApp({ sandbox: [entry] });
  app.services.router.push("play", {
    slug: "gomoku",
    mode,
    level: mode === "bot" ? 2 : null,
    seed: 4,
  });
  await settle();
  await settle();
  await frames(200);
}

/** Picks a point and places it with the button of the player to move. */
async function place(seat: "p1" | "p2", x: number, y: number) {
  await press(`gomoku-tap-${x}-${y}`);
  await press(`gomoku-place-${seat}`);
}

describe("gomoku on one phone", () => {
  it("picks a point first and places it only when asked", async () => {
    await play("friend");
    expect(disabled("gomoku-place-p1")).toBe(true);
    expect(q("gomoku-status-p1")?.textContent).toBe("Tap a point");
    await press("gomoku-tap-7-7");
    expect(picked()).toBe("112");
    expect(all("[data-stone]")).toHaveLength(0);
    expect(disabled("gomoku-place-p1")).toBe(false);
    expect(disabled("gomoku-place-p2")).toBe(true);
    await press("gomoku-place-p1");
    expect(all("[data-stone='p1']")).toHaveLength(1);
    expect(q("gomoku-aim")).toBeNull();
    // Tapping the picked point again also places it.
    await press("gomoku-tap-8-8");
    await press("gomoku-tap-8-8");
    expect(all("[data-stone='p2']")).toHaveLength(1);
  });

  it("refuses a taken point and says so", async () => {
    await play("friend");
    await place("p1", 7, 7);
    await press("gomoku-tap-7-7");
    expect(q("gomoku-status-p2")?.textContent).toBe("That point is taken.");
    expect(disabled("gomoku-place-p2")).toBe(true);
    await press("gomoku-tap-7-7");
    expect(all("[data-stone]")).toHaveLength(1);
  });

  it("moves the picked point by each player's own sides, and stops at the edge", async () => {
    await play("friend");
    await press("gomoku-tap-7-7");
    await press("gomoku-left-p1");
    await press("gomoku-up-p1");
    expect(picked()).toBe(String(6 * 15 + 6));
    await press("gomoku-place-p1");
    // Blue sits across the table: their left is the board's right, their up is its bottom.
    await press("gomoku-left-p2");
    expect(picked()).toBe(String(6 * 15 + 7));
    await press("gomoku-up-p2");
    expect(picked()).toBe(String(7 * 15 + 7));
    await press("gomoku-tap-14-0");
    await press("gomoku-left-p2");
    await press("gomoku-down-p2");
    expect(picked()).toBe("14");
  });

  it("names the board and its points, with one tab stop", async () => {
    await play("friend");
    await place("p1", 3, 4);
    expect(q("gomoku")?.getAttribute("aria-label")).toBe("Board, 15 by 15");
    expect(q("gomoku-tap-3-4")?.getAttribute("aria-label")).toBe("Row 5, column 4, Red");
    expect(q("gomoku-tap-0-0")?.getAttribute("aria-label")).toBe("Row 1, column 1, empty");
    expect(all(".grid-tap[tabindex='0']")).toHaveLength(1);
    expect(q("gomoku-said")?.textContent).toBe("Red: row 5, column 4");
    expect(q("gomoku-said")?.getAttribute("aria-live")).toBe("polite");
  });

  it("wins with five, marks the line and starts a rematch with Blue", async () => {
    await play("friend");
    for (let x = 0; x < 4; x++) {
      await place("p1", x, 0);
      await place("p2", x, 1);
    }
    await place("p1", 4, 0);
    expect(q("match")?.getAttribute("data-phase")).not.toBe("playing");
    expect(all("[data-testid='gomoku-win']")).toHaveLength(1);
    await frames(300);
    expect(q("match")?.getAttribute("data-phase")).toBe("match-end");
    expect(q("overlay-p1")?.textContent).toContain("Red wins");
    await press("rematch-p1");
    await frames(200);
    expect(all("[data-stone]")).toHaveLength(0);
    expect(q("gomoku-table")?.getAttribute("data-turn")).toBe("p2");
  });

  it("gives the bot's side no buttons and lets the bot answer", async () => {
    await play("bot");
    expect(q("gomoku-place-p2")).toBeNull();
    expect(q("gomoku-status-p2")?.textContent).toBe("Waiting");
    expect(q("gomoku-said")?.textContent).toBe("");
    await press("gomoku-tap-7-7");
    q("gomoku-tap-7-7")?.focus();
    await press("gomoku-place-p1");
    expect(disabled("gomoku-place-p1")).toBe(true);
    // The board keeps its buttons and the focus while the bot moves.
    expect(q("gomoku-tap-7-7")?.getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(q("gomoku-tap-7-7"));
    await press("gomoku-tap-0-0");
    expect(q("gomoku-aim")).toBeNull();
    await frames(60);
    expect(all("[data-stone='p2']")).toHaveLength(1);
    expect(q("gomoku-tap-7-7")?.getAttribute("aria-disabled")).toBeNull();
    expect(document.activeElement).toBe(q("gomoku-tap-7-7"));
    expect(q("gomoku-said")?.textContent).toMatch(/^Bot: row \d+, column \d+$/);
    expect(q("pass-device")).toBeNull();
  });
});

describe("the winning line", () => {
  it("draws one stroke for a long line and one for each of two lines", () => {
    expect(segments([0, 1, 2, 3, 4, 5])).toEqual([[0, 5]]);
    const row = [105, 106, 107, 108, 109];
    const column = [49, 64, 79, 94];
    expect(segments([...column, ...row].sort((a, b) => a - b))).toEqual([
      [49, 109],
      [105, 109],
    ]);
  });
});

describe("a roving board", () => {
  it("moves its one tab stop with the arrow keys", async () => {
    const host = document.body.appendChild(document.createElement("div"));
    void act(() =>
      render(
        <GridBoard
          board={{ width: 3, height: 3, cells: Array(9).fill(0) }}
          roving
          onCellTap={() => undefined}
        />,
        host,
      ),
    );
    const at = (x: number, y: number) =>
      host.querySelector(`[data-testid='grid-board-tap-${x}-${y}']`) as SVGElement;
    const stops = () => [...host.querySelectorAll("[tabindex='0']")];
    expect(stops()).toEqual([at(1, 1)]);
    void act(() => at(1, 1).focus());
    void act(() => {
      at(1, 1).dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    });
    await settle();
    expect(document.activeElement).toBe(at(2, 1));
    expect(stops()).toEqual([at(2, 1)]);
    render(null, host);
  });
});
