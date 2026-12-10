import { evaluate } from "../../src/ai/eval";
import { chooseMove, type Persona } from "../../src/ai/personas";
import { createGame, type GameResultToken } from "../../src/game";
import { WHITE } from "../../src/types";

export const OPENINGS: readonly (readonly string[])[] = [
  ["e4", "e5", "Nf3", "Nc6"],
  ["d4", "d5", "c4", "e6"],
  ["e4", "c5", "Nf3", "d6"],
  ["d4", "Nf6", "c4", "g6"],
  ["c4", "e5", "Nc3", "Nf6"],
  ["Nf3", "d5", "g3", "Nf6"],
  ["e4", "e6", "d4", "d5"],
  ["e4", "c6", "d4", "d5"],
  ["d4", "d5", "Nf3", "Nf6"],
  ["e4", "e5", "Nc3", "Nf6"],
];

export const ADJUDICATION = 300;

export const playMatchGame = (
  white: Persona,
  black: Persona,
  opening: readonly string[],
  seed: number,
  maxPlies: number,
): GameResultToken => {
  const game = createGame();
  for (const san of opening) game.play(san);
  let ply = opening.length;
  while (game.status().kind === "playing" || game.status().kind === "check") {
    if (ply >= maxPlies) {
      const view = evaluate(game.position(), false) * (game.position().turn === WHITE ? 1 : -1);
      if (view >= ADJUDICATION) return "1-0";
      if (view <= -ADJUDICATION) return "0-1";
      return "1/2-1/2";
    }
    const mover = game.position().turn === WHITE ? white : black;
    const move = chooseMove(game.position(), mover, seed * 1009 + ply, undefined, game.hashes());
    if (!move || !game.play(move).ok) break;
    ply++;
  }
  return game.result();
};

export interface MatchScore {
  readonly strongWins: number;
  readonly weakWins: number;
  readonly draws: number;
  readonly games: number;
  readonly points: number;
}

export const playMatch = (
  strong: Persona,
  weak: Persona,
  maxPlies: number,
  seedBase: number,
): MatchScore => {
  let strongWins = 0;
  let weakWins = 0;
  let draws = 0;
  for (const [index, opening] of OPENINGS.entries()) {
    for (const strongIsWhite of [true, false]) {
      const seed = seedBase * 100 + index * 2 + (strongIsWhite ? 0 : 1);
      const result = strongIsWhite
        ? playMatchGame(strong, weak, opening, seed, maxPlies)
        : playMatchGame(weak, strong, opening, seed, maxPlies);
      if (result === "1/2-1/2" || result === "*") draws++;
      else if ((result === "1-0") === strongIsWhite) strongWins++;
      else weakWins++;
    }
  }
  const games = strongWins + weakWins + draws;
  return { strongWins, weakWins, draws, games, points: (strongWins + draws / 2) / games };
};
