import { messages } from "../../i18n";

/** Lines that many games share. `{name}` is a side or a player. */
export const playText = messages("games/messages/play", {
  getReady: "Get ready",
  thinking: "Thinking...",
  waiting: "Waiting",
  goAgain: "Go again",
  suddenDeath: "Sudden death",
  deadHeat: "Dead heat",
  gotThereFirst: "{name} got there first",
  levelBell: "Level at the bell: a draw",
  waitForPlayer: "Wait for the player",
  botAiming: "Bot is aiming",
  botThinking: "Bot is thinking",
  points: "Points",
  /** What the bot's board calls the person. */
  player: "Player",
  time: "Time",
  yourPoints: "Your points",
  theirPoints: "{name}'s points",
  botPlays: "Bot plays here",
});
