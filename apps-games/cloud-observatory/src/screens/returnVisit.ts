import type { Profile, ResumeSummary } from "@web-games/cloud-observatory-core";
import { buyQuote, instrumentViews } from "./derive";

export function suggestInstrument(profile: Profile) {
  const available = instrumentViews(profile).filter(
    (view) => view.unlocked && buyQuote(profile, view.def, 1).affordable,
  );
  return (available.find((view) => view.owned === 0) ?? available.at(-1))?.def;
}

export function returnDetails(summary: ResumeSummary, profile: Profile) {
  const suggestion = suggestInstrument(profile);
  const duration = summary.capped
    ? "over_8h"
    : summary.awaySeconds < 3600
      ? "under_1h"
      : "1h_to_8h";
  const note = summary.capped
    ? "welcome.full"
    : !suggestion
      ? "welcome.saving"
      : summary.awaySeconds < 3600
        ? "welcome.short"
        : "welcome.long";
  return {
    suggestion,
    note,
    fields: { duration, capped: Number(summary.capped), suggested: Number(Boolean(suggestion)) },
  } as const;
}
