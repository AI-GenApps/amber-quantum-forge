import { core } from "@web-games/two-player-core/games/124-gomoku";
import { defineGame } from "../../catalog/module";
import { GomokuSeat } from "./GomokuSeat";
import { GomokuTable } from "./GomokuTable";

/** Game 124, Gomoku: one shared board on a phone, the same board and one player's controls online. */
export const game = defineGame({ core, Seat: GomokuSeat, FullTable: GomokuTable });
