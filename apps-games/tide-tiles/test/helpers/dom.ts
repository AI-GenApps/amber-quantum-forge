import { act } from "preact/test-utils";

export const pointer = async (
  target: Element,
  type: "pointerdown" | "pointermove" | "pointerup",
  x: number,
  y: number,
  id = 1,
): Promise<void> => {
  await act(() => {
    target.dispatchEvent(
      new PointerEvent(type, {
        clientX: x,
        clientY: y,
        pointerId: id,
        pointerType: "touch",
        bubbles: true,
      }),
    );
  });
};

/** A touch drag from (100, 100) by (dx, dy). */
export const drag = async (target: Element, dx: number, dy: number): Promise<void> => {
  await pointer(target, "pointerdown", 100, 100);
  await pointer(target, "pointermove", 100 + dx / 2, 100 + dy / 2);
  await pointer(target, "pointerup", 100 + dx, 100 + dy);
};

export const press = async (key: string, init: KeyboardEventInit = {}): Promise<void> => {
  await act(() => {
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }),
    );
  });
};
