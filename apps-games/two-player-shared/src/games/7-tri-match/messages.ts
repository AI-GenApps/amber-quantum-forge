import { messages } from "../../i18n";

export const text = messages("games/7-tri-match/messages", {
  level: "Level on points",
  youWinRace: "You win the race",
  winsRace: "{name} wins the race",
  getReady: "Get ready",
  pickThree: "Pick three cards ({n}/3)",
  youClaimed: "You claimed",
  claimed: "{name} claimed",
  youFound: "You found a trio, +1",
  found: "{name} found a trio, +1",
  youMissed: "You missed, -1",
  missed: "{name} missed, -1",
  notTrio: "Not a trio, wait",
  claimFirst: "Press Claim first",
  pick3: "Pick 3",
  nameClaim: "{name}'s claim",
  wait: "Wait",
  claim: "Claim",
  points: "Points",
  to: "to {points}",
  /** A card read aloud, such as "2 striped teal stars". */
  card: "{count} {fill} {tint} {shape}",
  fills: { outline: "outline", solid: "solid", striped: "striped" },
  tints: { coral: "coral", teal: "teal", violet: "violet" },
  shapes: {
    crescent: { one: "crescent", other: "crescents" },
    hexagon: { one: "hexagon", other: "hexagons" },
    star: { one: "star", other: "stars" },
  },
});
