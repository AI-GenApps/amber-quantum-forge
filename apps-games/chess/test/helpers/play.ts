import {
  type Color,
  chooseMove,
  createGame,
  getPersona,
  type Move,
  type PersonaId,
  type Position,
  personaBook,
  squareName,
} from "@web-games/chess-core";
import type { ChessSave, GameInProgress } from "../../src/save/types";
import { tapMove } from "./board";
import type { TestEnv } from "./env";
import { byText, click, flush } from "./env";

export const savedGame = (test: TestEnv): GameInProgress | null =>
  test.env.services.state.save.get().game;

export const shadow = (game: GameInProgress) => {
  const copy = createGame(game.initialFen);
  for (const san of game.moves) copy.play(san);
  return copy;
};

export type Picker = (position: Position, hashes: readonly number[], ply: number) => Move | null;

export const strongPicker =
  (id: PersonaId): Picker =>
  (position, hashes, ply) =>
    chooseMove(position, getPersona(id), ply * 31 + 3, personaBook(id), hashes);

export const playToResult = async (
  test: TestEnv,
  root: ParentNode,
  human: Color,
  pick: Picker,
  maxPlies = 400,
): Promise<boolean> => {
  for (let guard = 0; guard < maxPlies; guard += 1) {
    const saved = savedGame(test);
    if (saved === null) return true;
    const game = shadow(saved);
    if (game.position().turn !== human) {
      await flush(6);
      continue;
    }
    const move = pick(game.position(), game.hashes(), game.history().length);
    if (move === null) return false;
    await tapMove(root, squareName(move.from), squareName(move.to));
    await flush(6);
  }
  return savedGame(test) === null;
};

export const saveOf = (test: TestEnv): ChessSave => test.env.services.state.save.get();

export const clickTool = async (root: ParentNode, tool: string): Promise<void> => {
  await click(root.querySelector(`[data-tool="${tool}"]`));
};

export const sheetText = (): string => document.querySelector(".wg-sheet")?.textContent ?? "";

export const clickSheetButton = async (text: string): Promise<void> => {
  await click(byText(document, ".wg-sheet button", text));
};
