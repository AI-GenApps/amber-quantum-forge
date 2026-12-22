import type { ComponentChildren, HTMLAttributes } from "preact";

export type HudProps = HTMLAttributes<HTMLParagraphElement> & {
  class?: string;
  children?: ComponentChildren;
};

const classes = (...names: (string | undefined)[]): string => names.filter(Boolean).join(" ");

/** How to act, along the player's own screen edge (the far side from the score bar). */
export function GameHint({ class: extra, children, ...rest }: HudProps) {
  return (
    <p {...rest} class={classes("duo-hud duo-hud--hint", extra)}>
      {children}
    </p>
  );
}

/** Whose turn it is or what just happened, at the top of the half, next to the score bar. */
export function TurnPrompt({ class: extra, children, ...rest }: HudProps) {
  return (
    <p role="status" {...rest} class={classes("duo-hud duo-hud--prompt", extra)}>
      {children}
    </p>
  );
}

export type GameScoreProps = Omit<HudProps, "label" | "children"> & {
  /** What the number counts, such as "Goals" or "Pins". Never the match score of the bar. */
  label: string;
  value: number | string;
  /** Target or total, shown as "3 / 10". */
  of?: number | string;
  /** Which top corner of the half; the middle top belongs to the turn prompt. */
  corner?: "left" | "right";
};

/** A labelled in-game number in a top corner of the half. */
export function GameScore({
  label,
  value,
  of,
  corner = "left",
  class: extra,
  ...rest
}: GameScoreProps) {
  return (
    <p {...rest} class={classes(`duo-hud duo-hud--score duo-hud--${corner}`, extra)}>
      <span class="duo-hud__label">{label}</span>
      <strong class="duo-hud__value">{value}</strong>
      {of === undefined ? null : <span class="duo-hud__label">/ {of}</span>}
    </p>
  );
}
