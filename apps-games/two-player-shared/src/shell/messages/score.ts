import { messages } from "../../i18n";

export const scoreText = messages("shell/messages/score", {
  title: "Score",
  note: "Every match between friends counts here. Matches against the bot do not.",
  board: "Tournament scoreboard",
  none: "No matches yet",
  played: { one: "{count} played", other: "{count} played" },
  drawn: { one: "{count} drawn", other: "{count} drawn" },
  playedDrawn: "{played}, {drawn}",
  reset: "Reset",
});
