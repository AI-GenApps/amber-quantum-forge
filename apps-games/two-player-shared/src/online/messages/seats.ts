import { messages } from "../../i18n";

/** The names seats have until players choose their own, in seat order. */
export const seatWords = messages("online/messages/seats", {
  names: ["Sun", "Star", "Moon", "Heart", "Gem"],
  /** The name of a profile that was never edited. */
  player: "Player",
});

/** A player's name as this screen words it: the default is stored in English. */
export const shownName = (name: string) => (name === "Player" ? seatWords.player : name);
