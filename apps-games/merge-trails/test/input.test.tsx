import { render } from "preact";
import { act } from "preact/test-utils";
import { describe, expect, it, vi } from "vitest";
import {
  DOWN,
  keyCommand,
  keyDirection,
  LEFT,
  RIGHT,
  swipeDirection,
  swipeThreshold,
  UP,
} from "../src/board/input";
import { PlayBoard } from "../src/board/PlayBoard";

describe("swipe mapping", () => {
  it("maps drags to the four directions with the longer axis winning", () => {
    expect(swipeDirection(60, 5, 24)).toBe(RIGHT);
    expect(swipeDirection(-60, 10, 24)).toBe(LEFT);
    expect(swipeDirection(4, 70, 24)).toBe(DOWN);
    expect(swipeDirection(-9, -70, 24)).toBe(UP);
    expect(swipeDirection(40, -41, 24)).toBe(UP);
    expect(swipeDirection(40, 40, 24)).toBe(RIGHT);
  });

  it("ignores drags shorter than the threshold", () => {
    expect(swipeDirection(10, 12, 24)).toBeNull();
    expect(swipeDirection(0, 0, 24)).toBeNull();
    expect(swipeDirection(23, 0, 24)).toBeNull();
    expect(swipeDirection(24, 0, 24)).toBe(RIGHT);
  });

  it("scales the threshold with the board but never below 24px", () => {
    expect(swipeThreshold(200)).toBe(24);
    expect(swipeThreshold(600)).toBe(48);
  });
});

describe("keyboard mapping", () => {
  it("maps arrows and WASD, in either case", () => {
    expect(keyDirection("ArrowUp")).toBe(UP);
    expect(keyDirection("ArrowRight")).toBe(RIGHT);
    expect(keyDirection("ArrowDown")).toBe(DOWN);
    expect(keyDirection("ArrowLeft")).toBe(LEFT);
    expect(keyDirection("w")).toBe(UP);
    expect(keyDirection("D")).toBe(RIGHT);
    expect(keyDirection("s")).toBe(DOWN);
    expect(keyDirection("A")).toBe(LEFT);
    expect(keyDirection("q")).toBeNull();
    expect(keyDirection("Enter")).toBeNull();
  });

  it("maps Z to undo and R to restart", () => {
    expect(keyCommand("z", false)).toBe("undo");
    expect(keyCommand("Z", true)).toBe("undo");
    expect(keyCommand("r", false)).toBe("restart");
    expect(keyCommand("r", true)).toBeNull();
    expect(keyCommand("x", false)).toBeNull();
  });
});

const pointer = (type: string, x: number, y: number, id = 1): PointerEvent => {
  const event = new MouseEvent(type, { clientX: x, clientY: y, bubbles: true }) as PointerEvent;
  Object.defineProperty(event, "pointerId", { value: id });
  return event;
};

const mountBoard = async (enabled: boolean) => {
  const onMove = vi.fn();
  const onUndo = vi.fn();
  const host = document.createElement("div");
  document.body.appendChild(host);
  await act(async () => {
    render(
      <PlayBoard
        size={4}
        cells={new Array<number>(16).fill(0)}
        tiles={[]}
        palette="normal"
        label="Test board"
        enabled={enabled}
        onMove={onMove}
        onUndo={onUndo}
      />,
      host,
    );
  });
  const board = host.querySelector<HTMLElement>(".mt-board") as HTMLElement;
  board.getBoundingClientRect = () => ({ width: 300, height: 300 }) as DOMRect;
  return { host, board, onMove, onUndo };
};

describe("PlayBoard input", () => {
  it("turns a pointer drag into one move as soon as it passes the threshold", async () => {
    const { board, onMove, host } = await mountBoard(true);
    await act(async () => {
      board.dispatchEvent(pointer("pointerdown", 100, 100));
      board.dispatchEvent(pointer("pointermove", 110, 100));
      board.dispatchEvent(pointer("pointermove", 160, 104));
      board.dispatchEvent(pointer("pointermove", 220, 104));
      board.dispatchEvent(pointer("pointerup", 220, 104));
    });
    expect(onMove).toHaveBeenCalledTimes(1);
    expect(onMove).toHaveBeenCalledWith(RIGHT);
    await act(async () => {
      board.dispatchEvent(pointer("pointerdown", 100, 200));
      board.dispatchEvent(pointer("pointermove", 100, 140));
      board.dispatchEvent(pointer("pointerup", 100, 140));
    });
    expect(onMove).toHaveBeenLastCalledWith(UP);
    host.remove();
  });

  it("does nothing for a tap, or while disabled", async () => {
    const tap = await mountBoard(true);
    await act(async () => {
      tap.board.dispatchEvent(pointer("pointerdown", 50, 50));
      tap.board.dispatchEvent(pointer("pointerup", 52, 50));
    });
    expect(tap.onMove).not.toHaveBeenCalled();
    tap.host.remove();
    const off = await mountBoard(false);
    await act(async () => {
      off.board.dispatchEvent(pointer("pointerdown", 50, 50));
      off.board.dispatchEvent(pointer("pointermove", 200, 50));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft" }));
    });
    expect(off.onMove).not.toHaveBeenCalled();
    off.host.remove();
  });

  it("moves with the keyboard and undoes with Z", async () => {
    const { onMove, onUndo, host } = await mountBoard(true);
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown" }));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "z" }));
    });
    expect(onMove.mock.calls.map((call) => call[0])).toEqual([DOWN, LEFT]);
    expect(onUndo).toHaveBeenCalledTimes(1);
    host.remove();
  });

  it("offers four buttons for people who cannot swipe", async () => {
    const { host, onMove } = await mountBoard(true);
    const buttons = Array.from(host.querySelectorAll<HTMLButtonElement>(".mt-pad__btn"));
    expect(buttons.map((button) => button.textContent)).toEqual([
      "Move up",
      "Move right",
      "Move down",
      "Move left",
    ]);
    await act(async () => {
      buttons[3]?.click();
    });
    expect(onMove).toHaveBeenCalledWith(LEFT);
    host.remove();
  });
});
