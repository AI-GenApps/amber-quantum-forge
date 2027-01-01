import { messages } from "../../i18n";

export const text = messages("games/48-cop-and-robber/messages", {
  botRobs: "Bot robs here",
  botPatrols: "Bot patrols here",
  getReady: "Get ready",
  lostNextCop: "Caught! Coins lost. Next you are the Cop",
  wonNextRobber: "Caught! Coins are yours. Next you are the Robber",
  timeNextCop: "Time is up. Next you are the Cop",
  timeNextRobber: "Time is up. Next you are the Robber",
  done: "All done",
  robberGoal: "Robber: grab coins, dodge the light",
  copGoal: "Cop: catch the robber",
  robber: "Robber",
  cop: "Cop",
  yourCoins: "Your coins",
  coinsOf: "{name}'s coins",
  roomRobber:
    "Night room seen by {viewer}: {name} as robber, {own} coins to {rival}, {seconds} seconds left",
  roomCop:
    "Night room seen by {viewer}: {name} as cop, {own} coins to {rival}, {seconds} seconds left",
});
