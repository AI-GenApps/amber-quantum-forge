import type { Translation } from "../../i18n";
import type { text } from "./messages";

export default {
  name: "{rank} de {suit}",
  suits: ["espadas", "paus", "ouros", "copas"],
  ranks: ["ás", "2", "3", "4", "5", "6", "7", "valete", "cavalo", "rei"],
  frenchSuits: ["espadas", "paus", "ouros", "copas"],
  frenchRanks: ["ás", "2", "3", "4", "5", "6", "7", "valete", "dama", "rei"],
} satisfies Translation<typeof text>;
