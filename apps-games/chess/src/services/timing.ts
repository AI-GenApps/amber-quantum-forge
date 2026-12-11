import type { Timing } from "../app/AppContext";

export const realTiming = (): Timing => ({
  aiDelayMs: (strength) =>
    Math.round(300 + ((Math.min(2000, Math.max(600, strength)) - 600) / 1400) * 600),
  replyDelayMs: 380,
  solutionStepMs: 750,
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  nowMs: () => Date.now(),
  every: (run, ms) => {
    const id = setInterval(run, ms);
    return () => clearInterval(id);
  },
});
