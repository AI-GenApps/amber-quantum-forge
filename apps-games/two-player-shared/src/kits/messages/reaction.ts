import { messages } from "../../i18n";

export const reactionText = messages("kits/messages/reaction", {
  phases: { idle: "Ready", waiting: "Wait for it", cued: "Now!", decided: "Done" },
  tooEarly: "Too early",
  fastest: "Fastest",
  ratings: { lightning: "Lightning", sharp: "Sharp", steady: "Steady", slow: "Slow" },
});
