import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  name: "{rank} de {suit}",
  suits: ["espadas", "bastos", "oros", "copas"],
  ranks: ["as", "2", "3", "4", "5", "6", "7", "sota", "caballo", "rey"],
  frenchSuits: ["picas", "tréboles", "diamantes", "corazones"],
  frenchRanks: ["as", "2", "3", "4", "5", "6", "7", "jota", "reina", "rey"],
} satisfies Translation<typeof text>;
