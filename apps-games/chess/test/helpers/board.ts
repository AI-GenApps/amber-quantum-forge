import { act } from "preact/test-utils";
import { flush } from "./env";

const pointer = (type: string, init: { clientX?: number; clientY?: number } = {}): PointerEvent =>
  new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    pointerType: "touch",
    button: 0,
    clientX: init.clientX ?? 0,
    clientY: init.clientY ?? 0,
  });

export const cell = (root: ParentNode, square: string): SVGElement => {
  const found = root.querySelector<SVGElement>(`[data-square="${square}"]`);
  if (found === null) throw new Error(`square ${square} missing`);
  return found;
};

export const tap = async (root: ParentNode, square: string): Promise<void> => {
  const target = cell(root, square);
  await act(() => {
    target.dispatchEvent(pointer("pointerdown"));
  });
  await act(() => {
    target.dispatchEvent(pointer("pointerup"));
  });
  await flush();
};

export const drag = async (root: ParentNode, from: string, to: string): Promise<void> => {
  const source = cell(root, from);
  const dest = cell(root, to);
  await act(() => {
    source.dispatchEvent(pointer("pointerdown", { clientX: 0, clientY: 0 }));
  });
  await act(() => {
    source.dispatchEvent(pointer("pointermove", { clientX: 40, clientY: 40 }));
  });
  await act(() => {
    dest.dispatchEvent(pointer("pointerup", { clientX: 80, clientY: 80 }));
  });
  await flush();
};

export const tapMove = async (root: ParentNode, from: string, to: string): Promise<void> => {
  await tap(root, from);
  await tap(root, to);
};

export const pieceAt = (root: ParentNode, square: string): string | null =>
  root.querySelector(`[data-piece-square="${square}"] [data-piece]`)?.getAttribute("data-piece") ??
  null;

export const pieceCount = (root: ParentNode): number =>
  root.querySelectorAll("[data-piece-square]").length;

export const legalDots = (root: ParentNode): string[] =>
  Array.from(root.querySelectorAll("[data-legal-dot]"))
    .map((el) => el.closest("[data-mark-square]")?.getAttribute("data-mark-square") ?? "")
    .filter((name) => name !== "")
    .sort();

export const focusedSquare = (root: ParentNode): string =>
  root.querySelector('[data-square][tabindex="0"]')?.getAttribute("data-square") ?? "";

const FILES = "abcdefgh";

export const keyTo = async (root: ParentNode, target: string): Promise<void> => {
  const svg = root.querySelector("svg[data-board]");
  if (svg === null) throw new Error("board missing");
  for (let guard = 0; guard < 20 && focusedSquare(root) !== target; guard++) {
    const now = focusedSquare(root);
    const dx = FILES.indexOf(target.charAt(0)) - FILES.indexOf(now.charAt(0));
    const dy = Number(target.charAt(1)) - Number(now.charAt(1));
    const key = dx > 0 ? "ArrowRight" : dx < 0 ? "ArrowLeft" : dy > 0 ? "ArrowUp" : "ArrowDown";
    await act(() => {
      svg.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    });
    await flush();
  }
};

export const keyPress = async (root: ParentNode, key: string): Promise<void> => {
  const svg = root.querySelector("svg[data-board]");
  if (svg === null) throw new Error("board missing");
  await act(() => {
    svg.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  });
  await flush();
};

export const keyMove = async (root: ParentNode, from: string, to: string): Promise<void> => {
  await keyTo(root, from);
  await keyPress(root, "Enter");
  await keyTo(root, to);
  await keyPress(root, "Enter");
};
