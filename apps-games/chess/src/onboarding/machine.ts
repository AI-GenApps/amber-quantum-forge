import { type Square, toSquare } from "@web-games/chess-core";

export type OnboardingStep = "welcome" | "move" | "moved" | "mate" | "mated";

export type GuidedId = "move" | "mate";

export interface GuidedBoardSpec {
  readonly id: GuidedId;
  readonly fen: string;
  readonly from: Square;
  readonly to: Square;
}

export const TOTAL_GUIDED = 2;

export const GUIDED_BOARDS: Readonly<Record<GuidedId, GuidedBoardSpec>> = {
  move: {
    id: "move",
    fen: "4k3/8/8/8/8/8/8/R3K3 w - - 0 1",
    from: toSquare(0, 0),
    to: toSquare(0, 4),
  },
  mate: {
    id: "mate",
    fen: "6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1",
    from: toSquare(0, 0),
    to: toSquare(0, 7),
  },
};

export type OnboardingAction = "start" | "solved" | "next";

export const advance = (step: OnboardingStep, action: OnboardingAction): OnboardingStep => {
  if (action === "start" && step === "welcome") return "move";
  if (action === "solved" && step === "move") return "moved";
  if (action === "solved" && step === "mate") return "mated";
  if (action === "next" && step === "moved") return "mate";
  return step;
};

export const isGuided = (step: OnboardingStep): step is "move" | "mate" =>
  step === "move" || step === "mate";

export const guidedIdOf = (step: OnboardingStep): GuidedId | null =>
  step === "move" || step === "moved"
    ? "move"
    : step === "mate" || step === "mated"
      ? "mate"
      : null;

export const stepNumber = (step: OnboardingStep): number => (guidedIdOf(step) === "mate" ? 2 : 1);
