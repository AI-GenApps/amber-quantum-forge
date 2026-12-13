import { t } from "../strings";
import { type Crowns, MAX_GOLD } from "./crowns";

export interface CrownReasonInput {
  readonly crowns: Crowns;
  readonly hintsUsed: number;
  readonly undosUsed: number;
  readonly assisted: boolean;
}

/** Spoken and visible name of an award: "Platinum crown", "2 of 3 gold crowns". */
export const crownLabel = (crowns: Crowns): string => {
  if (crowns.tier === "platinum") return t("crown.platinum");
  if (crowns.tier === "none") return t("crown.none");
  return t("crown.gold", { count: crowns.gold });
};

export const bestCrownLabel = (name: string, crowns: Crowns): string =>
  t("crown.best", { name, crowns: crownLabel(crowns) });

const used = (hints: number, undos: number): string[] => {
  const parts: string[] = [];
  if (hints > 0) {
    parts.push(hints === 1 ? t("crown.reason.hint") : t("crown.reason.hints", { count: hints }));
  }
  if (undos > 0) {
    parts.push(undos === 1 ? t("crown.reason.undo") : t("crown.reason.undos", { count: undos }));
  }
  return parts;
};

/** One line saying why the award is what it is (and how to earn more). */
export const crownReason = (input: CrownReasonInput): string => {
  if (input.assisted) return t("crown.reason.assisted");
  if (input.crowns.tier === "platinum") return t("crown.reason.platinum");
  const [first, second] = used(input.hintsUsed, input.undosUsed);
  if (first === undefined) return t("crown.reason.untimed");
  return second === undefined ? first : t("crown.reason.join", { first, second });
};

/** The three gold crowns as filled (true) or empty (false). */
export const goldSlots = (crowns: Crowns): boolean[] =>
  Array.from({ length: MAX_GOLD }, (_, index) => index < crowns.gold);
