import { core } from "@web-games/two-player-core/games/127-truco";
import { defineGame } from "../../catalog/module";
import { privateTable } from "../../layout/PrivateTable";
import { defaultRules } from "./rules";
import { TrucoSeat } from "./TrucoSeat";

/** Game 127, Truco: the core plus one full screen for the player holding the phone. */
export const game = defineGame({
  core,
  Seat: TrucoSeat,
  FullTable: privateTable(TrucoSeat),
  // Read for each new match, as the language can change after this has loaded.
  get options() {
    return { rules: defaultRules() };
  },
});
