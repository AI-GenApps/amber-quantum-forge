import { core } from "@web-games/two-player-core/games/123-tint-twist";
import { defineGame } from "../../catalog/module";
import { privateTable } from "../../layout/PrivateTable";
import { TintSeat } from "./TintSeat";

/** Game 123, Tint Twist: the core plus one full screen for the player holding the phone. */
export const game = defineGame({ core, Seat: TintSeat, FullTable: privateTable(TintSeat) });
