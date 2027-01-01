import { messages } from "../../i18n";

export const text = messages("games/36-pool-8/messages", {
  fouls: {
    scratch: "Cue ball potted",
    "wrong-ball": "Wrong ball first",
    "no-cushion": "No cushion touched",
    timeout: "Out of time",
  },
  level: "Level on balls: a draw",
  blackYouWin: "Black ball potted: You win",
  blackWins: "Black ball potted: {name} wins",
  pottedBlack: "{name} potted the black",
  fewerYouWin: "Fewer balls left: You win",
  fewerWins: "Fewer balls left: {name} wins",
  hasFewer: "{name} has fewer balls left",
  lostBlack: "{name} lost the black ball",
  tooSoon: "The black ball went down too soon",
  foul: "Foul: {reason}",
  shootsAgain: "{name} potted: shoots again",
  missed: "{name} missed",
  rolling: "Balls rolling",
  places: "{name} places the cue ball",
  botPlays: "Bot plays here",
  dragCue: "Drag the cue ball, lift to place it",
  lift: "Lift to shoot",
  pullFurther: "Pull back further",
  pullFromCue: "Pull back from the cue ball",
  table: {
    one: "Pool table seen by {viewer}: {name} {count} ball left",
    other: "Pool table seen by {viewer}: {name} {count} balls left",
  },
});
