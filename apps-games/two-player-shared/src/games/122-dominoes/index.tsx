import { core } from "@web-games/two-player-core/games/122-dominoes";
import { defineGame } from "../../catalog/module";
import { privateTable } from "../../layout/PrivateTable";
import { DominoesSeat } from "./DominoesSeat";

/** Game 122, Dominoes: the core plus one full screen for the player holding the phone. */
export const game = defineGame({ core, Seat: DominoesSeat, FullTable: privateTable(DominoesSeat) });
