import { core } from "@web-games/two-player-core/games/128-rummy";
import { defineGame } from "../../catalog/module";
import { privateTable } from "../../layout/PrivateTable";
import { RummySeat } from "./RummySeat";

/** Game 128, Rummy: the core plus one full screen for the player holding the phone. */
export const game = defineGame({ core, Seat: RummySeat, FullTable: privateTable(RummySeat) });
