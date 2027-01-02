import { messages } from "../../i18n";

/** The card shown before a match. */
export const pregameText = messages("shell/messages/pregame", {
  missing: "This game is not in the catalog.",
  back: "Back",
  rules: "Rules",
  howTo: "How to play",
  gotIt: "Got it",
  fingers: { one: "Uses {count} finger at once.", other: "Uses {count} fingers at once." },
  fewTouches: {
    one: "This device reports {count} touch point; the game may feel limited.",
    other: "This device reports {count} touch points; the game may feel limited.",
  },
  createRoom: "Create room · 2–{n} players",
  opponent: "Opponent",
  play: "Play",
  friend: "vs Friend",
  bot: "vs Bot",
  twoPlayers: "Two players",
  solo: "Solo",
  noBot: "This game has no bot yet.",
  tableSize: "Table size",
  seats: { one: "{count} seat", other: "{count} seats" },
  match: "Match",
  elimination: "Elimination",
  hands: "5 hands",
  computers: {
    one: "{count} computer player · Difficulty",
    other: "{count} computer players · Difficulty",
  },
  ruleSet: "Rules",
  argentine: "Argentine",
  brazilian: "Brazilian",
  botLevel: "Bot level",
  levels: { 1: "Easy", 2: "Medium", 3: "Hard" },
  start: "Start",
  withFriends: "Play with friends",
});
