import { messages } from "../../i18n";

export const text = messages("kits/deck40/messages", {
  name: "{rank} of {suit}",
  suits: ["swords", "clubs", "coins", "cups"],
  /** Spanish cards 1 to 7, then 10, 11 and 12. */
  ranks: ["1", "2", "3", "4", "5", "6", "7", "page", "horse", "king"],
  frenchSuits: ["spades", "clubs", "diamonds", "hearts"],
  frenchRanks: ["ace", "2", "3", "4", "5", "6", "7", "jack", "queen", "king"],
});
