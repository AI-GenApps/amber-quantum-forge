import { messages } from "../../i18n";

export const text = messages("games/118-housie/messages", {
  /** In the order of the prizes. */
  prizes: ["Early Five", "Top line", "Middle line", "Bottom line", "Full House"],
  youClaimed: "You claimed {prize}",
  claimedFirst: "{prize} was claimed first.",
  noReload: "Marks won’t survive reload on this device.",
  called: "{count} / 90 called",
  points: { one: "{count} pt", other: "{count} pts" },
  over: "Game over",
  lastCall: "Last call · Claim Full House now",
  tapCalled: "Tap called numbers · Claim a prize below",
  watching: "Watching · Ticket counts above",
  needsCalls: "{prize} needs more calls.",
  reconnecting: "Reconnecting · Try again",
  unclaimed: "Unclaimed",
  claim: "Claim",
  open: "Open",
});
