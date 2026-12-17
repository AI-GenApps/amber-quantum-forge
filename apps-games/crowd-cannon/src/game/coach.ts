/** What the first-level coach knows about the battle so far. */
export interface CoachState {
  readonly tick: number;
  /** The player moved the horn by hand. */
  readonly moved: boolean;
  /** A glim has passed through a gate. */
  readonly gateSeen: boolean;
  /** Charge meter, 0..1. */
  readonly charge: number;
}

/** Hints in the order the first level teaches them: aiming, gates, then the charge ring. */
export const COACH_HINTS = {
  aim: "Drag anywhere to slide the horn. Glims cancel Murk one for one.",
  gate: "Steer the stream through a gate to multiply it.",
  charge: "The ring fills with charge from kills and gates. A champion joins you from level 3.",
} as const;

/** The hint to show now, or null when the lesson is over. */
export const coachHint = (state: CoachState): string | null => {
  if (state.tick > 3600) return null;
  if (!state.moved && state.tick < 900) return COACH_HINTS.aim;
  if (!state.gateSeen && state.tick < 1500) return COACH_HINTS.gate;
  if (state.charge >= 0.5 && state.charge < 1) return COACH_HINTS.charge;
  return null;
};
