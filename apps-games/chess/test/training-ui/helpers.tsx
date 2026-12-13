import {
  generatePosition,
  type Piece,
  parsePlacement,
  pieceColor,
  pieceType,
  squareName,
  WHITE,
} from "@web-games/chess-core";
import { click, createTestEnv, flush, mountApp, type RouteSpec } from "../helpers/env";

export const SEED = 7;

export const useSeed = (seed: number | null): void => {
  history.replaceState(null, "", seed === null ? "/" : `/?tseed=${seed}`);
};

export const easyTarget = () => generatePosition("easy", SEED);

export const targetSquares = (fen: string): Piece[] => parsePlacement(fen) ?? [];

export const openRun = async (
  params: Extract<RouteSpec, { name: "trainingRun" }>["params"],
  options: Parameters<typeof createTestEnv>[0] = {},
) => {
  const test = await createTestEnv({ route: { name: "trainingRun", params }, ...options });
  const mounted = await mountApp(test.env);
  return { test, mounted, root: mounted.container };
};

export const paletteCode = (piece: Piece): string =>
  `${pieceColor(piece) === WHITE ? "w" : "b"}${pieceType(piece)}`;

export const place = async (root: HTMLElement, piece: Piece, square: number): Promise<void> => {
  await click(root.querySelector(`[data-palette-piece="${paletteCode(piece)}"]`));
  await click(root.querySelector(`[data-square="${squareName(square)}"]`));
};

export const erase = async (root: HTMLElement, square: number): Promise<void> => {
  await click(root.querySelector("[data-palette-eraser]"));
  await click(root.querySelector(`[data-square="${squareName(square)}"]`));
};

export const toReconstruct = async (root: HTMLElement): Promise<void> => {
  const ready = Array.from(root.querySelectorAll("button")).find((b) =>
    b.textContent?.includes("I am ready"),
  );
  await click(ready ?? null);
  await flush();
};

export const submit = async (root: HTMLElement): Promise<void> => {
  const button = Array.from(root.querySelectorAll("button")).find((b) =>
    b.textContent?.includes("Submit"),
  );
  await click(button ?? null);
};

export const rebuild = async (root: HTMLElement, squares: readonly Piece[]): Promise<void> => {
  for (let square = 0; square < 64; square++) {
    const piece = squares[square] ?? 0;
    if (piece !== 0) await place(root, piece, square);
  }
};
