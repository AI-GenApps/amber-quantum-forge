import { messages } from "../../i18n";

/** Shared by the games that play several deals to a target score. */
export const dealText = messages("kits/messages/deal", {
  next: "Next deal",
  deal: "Deal {n}",
  scored: "{name}: +{n}",
  left: "Points left",
  equal: "Equal hands. No points.",
  waiting: "Waiting for {name}",
});
