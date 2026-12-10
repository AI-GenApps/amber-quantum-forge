import type { Haptics, ImpactStyle, NotificationKind } from "@web-games/kit";
import type { FeedbackEvent } from "./events";

export type HapticStep =
  | { readonly kind: "impact"; readonly style: ImpactStyle }
  | { readonly kind: "notify"; readonly type: NotificationKind };

const impact = (style: ImpactStyle): HapticStep => ({ kind: "impact", style });
const notify = (type: NotificationKind): HapticStep => ({ kind: "notify", type });

export const DOUBLE_PULSE_MS = 110;

export const HAPTIC_PLAN: Readonly<Record<FeedbackEvent, readonly HapticStep[]>> = {
  select: [impact("light")],
  move: [impact("light")],
  capture: [impact("medium")],
  check: [impact("heavy"), impact("heavy")],
  castle: [impact("light")],
  promote: [impact("light")],
  illegal: [notify("warning")],
  button: [],
  sheet: [],
  win: [notify("success")],
  lose: [notify("error")],
  draw: [],
  "puzzle-solved": [notify("success")],
  "puzzle-wrong": [notify("warning")],
  star: [],
  unlock: [notify("success")],
};

export type Pulse = (run: () => void) => void;

export const timerPulse: Pulse = (run) => void setTimeout(run, DOUBLE_PULSE_MS);

export const playHaptics = (
  haptics: Pick<Haptics, "impact" | "notify">,
  steps: readonly HapticStep[],
  pulse: Pulse,
): void => {
  steps.forEach((step, index) => {
    const fire = (): void => {
      if (step.kind === "impact") haptics.impact(step.style);
      else haptics.notify(step.type);
    };
    if (index === 0) fire();
    else pulse(fire);
  });
};
