import type { ReactionPhase } from "@web-games/two-player-core/kits/reaction";

export interface CueLightProps {
  phase: ReactionPhase;
  /** True when this seat pressed early: the light shows a stop sign instead. */
  falseStart?: boolean;
  /** True when this seat won the round (shown after the round is decided). */
  won?: boolean;
}

const LABEL: Readonly<Record<ReactionPhase, string>> = {
  idle: "Ready",
  waiting: "Wait for it",
  cued: "Now!",
  decided: "Done",
};

const FILL: Readonly<Record<ReactionPhase, string>> = {
  idle: "var(--wg-color-border, #363a6b)",
  waiting: "var(--duo-red, #ff6b57)",
  cued: "var(--duo-butter, #ffd166)",
  decided: "var(--wg-color-border, #363a6b)",
};

/**
 * One big round light per seat. Dark while idle, red while the player must hold back, bright butter
 * the moment to react. Drawn as SVG; no image files.
 */
export function CueLight({ phase, falseStart = false, won = false }: CueLightProps) {
  const label = falseStart ? "Too early" : phase === "decided" && won ? "Fastest" : LABEL[phase];
  const fill = falseStart
    ? "var(--duo-red, #ff6b57)"
    : won
      ? "var(--duo-butter, #ffd166)"
      : FILL[phase];
  return (
    <figure
      class="cue-light"
      data-testid="cue-light"
      data-phase={phase}
      data-false-start={falseStart ? "true" : "false"}
      data-won={won ? "true" : "false"}
    >
      <svg viewBox="0 0 100 100" width="100%" role="img" aria-label={label}>
        <circle cx="50" cy="50" r="46" fill="var(--duo-ink-raised, #23264a)" />
        <circle cx="50" cy="50" r="36" fill={fill} opacity={phase === "idle" ? 0.5 : 1} />
        {phase === "cued" && (
          <circle cx="50" cy="50" r="44" fill="none" stroke={fill} stroke-width="4" opacity="0.6" />
        )}
        {falseStart && (
          <path
            d="M 32 32 L 68 68 M 68 32 L 32 68"
            stroke="var(--duo-paper, #f4f1fa)"
            stroke-width="8"
            stroke-linecap="round"
          />
        )}
      </svg>
      <figcaption class="cue-light__label" data-testid="cue-label">
        {label}
      </figcaption>
    </figure>
  );
}
