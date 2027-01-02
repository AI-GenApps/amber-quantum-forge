import { rank40, suit40 } from "@web-games/two-player-core/kits/deck40";
import { fill } from "../../i18n";
import { text } from "./messages";

export type Skin = "spanish" | "french";

/** A card in words, such as "7 of coins". */
export const cardName = (id: number, skin: Skin) =>
  fill(text.name, {
    rank: (skin === "spanish" ? text.ranks : text.frenchRanks)[rank40(id)] as string,
    suit: (skin === "spanish" ? text.suits : text.frenchSuits)[suit40(id)] as string,
  });
