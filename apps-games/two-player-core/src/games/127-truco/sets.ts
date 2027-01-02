import type { Seat } from "../../match/seats";
import { argentine, brazilian } from "./strength";

/** The rule sets on offer. A new one is added here, with its strength and stakes. */
export type Rules = "ar" | "br";

export interface RuleSet {
  /** The match is won on reaching this. */
  target: number;
  /** What a hand may be worth, in the order it is raised. */
  stakes: readonly number[];
  envido: boolean;
  /** Whether a card is turned up after dealing. */
  turns: boolean;
  /** The score at which nobody may call and a lone holder chooses to play the hand. */
  eleven: number | null;
  /** Higher beats lower; equal ties. */
  strength(card: number, vira: number | null): number;
  /** Who takes a hand in which all three tricks tie. */
  tied(starter: Seat): Seat | null;
}

export const SETS: Record<Rules, RuleSet> = {
  ar: {
    target: 15,
    stakes: [1, 2, 3, 4],
    envido: true,
    turns: false,
    eleven: null,
    strength: argentine,
    tied: (starter) => starter,
  },
  br: {
    target: 12,
    stakes: [1, 3, 6, 9, 12],
    envido: false,
    turns: true,
    eleven: 11,
    strength: brazilian,
    tied: () => null,
  },
};

/** Unknown or missing options play the Argentine rules. */
export const rulesOf = (options: Readonly<Record<string, unknown>>): Rules =>
  typeof options.rules === "string" && Object.hasOwn(SETS, options.rules)
    ? (options.rules as Rules)
    : "ar";

/** The stake one raise above `value`, or null at the top. */
export const nextStake = (rules: Rules, value: number): number | null =>
  SETS[rules].stakes.find((stake) => stake > value) ?? null;
