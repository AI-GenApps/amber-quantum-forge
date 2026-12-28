import type { Rng } from "@web-games/kit";
import { rollDie } from "../../kits/card/dice";
import { DIE_SIDES, jumpAt, LAST_SQUARE } from "./board";

export interface PartyBoard {
  seats: number[];
  positions: number[];
  move: number;
  turn: number;
  die: number;
  winner: number | null;
}
export function startParty(seats: number[], round: number): PartyBoard {
  if (
    seats.length < 2 ||
    seats.length > 5 ||
    seats[0] !== 1 ||
    seats.some((s, i) => !Number.isInteger(s) || s > 5 || s <= (seats[i - 1] ?? 0)) ||
    !Number.isSafeInteger(round) ||
    round < 1
  )
    throw Error("Invalid party roster");
  return {
    seats: [...seats],
    positions: seats.map(() => 0),
    move: 0,
    turn: seats[(round - 1) % seats.length] ?? 1,
    die: 0,
    winner: null,
  };
}
export function partyRoll(board: PartyBoard, seat: number, move: number, rng: Rng): PartyBoard {
  if (board.winner !== null || board.turn !== seat || board.move !== move) return board;
  const die = rollDie(rng, DIE_SIDES);
  const positions = [...board.positions];
  const index = board.seats.indexOf(seat);
  const landed = Math.min(LAST_SQUARE, (positions[index] ?? 0) + die);
  positions[index] = jumpAt(landed)?.to ?? landed;
  const winner = landed === LAST_SQUARE ? seat : null;
  return {
    ...board,
    positions,
    die,
    winner,
    turn: winner ?? board.seats[(index + 1) % board.seats.length] ?? 1,
    move: move + 1,
  };
}
