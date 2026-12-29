import {
  type ComponentChildren,
  cloneElement,
  createContext,
  type HTMLAttributes,
  isValidElement,
} from "preact";
import { useContext } from "preact/hooks";
import type { StageInfo } from "../online/stage";

export const OnlineHud = createContext<(StageInfo & { finished?: boolean }) | null>(null);

export type HudProps = HTMLAttributes<HTMLParagraphElement> & {
  class?: string;
  children?: ComponentChildren;
};

const classes = (...names: (string | undefined)[]): string => names.filter(Boolean).join(" ");

function redundant(text: string, stage: (StageInfo & { finished?: boolean }) | null) {
  if (stage?.finished && /^(You win|.+ wins|Draw|A draw)[!.]?$/.test(text)) return true;
  return (
    !!stage?.turn &&
    /^(Your (turn|move|shot)|.+'s (turn|shot)|.+ is (throwing|aiming|rolling))$/.test(text)
  );
}

export function useHudText(text: string) {
  const stage = useContext(OnlineHud);
  return redundant(text, stage) ? "" : text;
}

/** How to act, along the player's own screen edge (the far side from the score bar). */
export function GameHint({ class: extra, children, ...rest }: HudProps) {
  const stage = useContext(OnlineHud);
  if (typeof children === "string" && redundant(children, stage)) return null;
  return (
    <p {...rest} class={classes("duo-hud duo-hud--hint", extra)}>
      {children}
    </p>
  );
}

function withoutTurn(child: ComponentChildren): ComponentChildren {
  if (Array.isArray(child)) {
    const parts = child.map(withoutTurn).filter((x) => x != null && x !== false);
    return parts.length ? parts : null;
  }
  if (isValidElement(child)) {
    const props: HudProps = child.props;
    if (
      (child.type === "svg" && props["aria-hidden"] === "true") ||
      /__(name|chip)$/.test(props.class ?? "")
    )
      return null;
  }
  if (isValidElement(child) && child.type === "span" && typeof child.props.children === "string") {
    const text = withoutTurn(child.props.children);
    return text === null ? null : cloneElement(child, {}, text);
  }
  if (typeof child !== "string") return child;
  if (/^(Your (turn|move)|.+'s turn)$/.test(child)) return null;
  if (child === "Check! Your move") return "Check!";
  return child.replace(/^Your turn, /, "");
}

/** Whose turn it is or what just happened, at the top of the half, next to the score bar. */
export function TurnPrompt({ class: extra, children, ...rest }: HudProps) {
  const stage = useContext(OnlineHud);
  if (typeof children === "string" && redundant(children, stage)) return null;
  if (stage?.turn) children = withoutTurn(children);
  if (stage && children === null) return null;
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
  if (useContext(OnlineHud)?.scores) return null;
  return (
    <p {...rest} class={classes(`duo-hud duo-hud--score duo-hud--${corner}`, extra)}>
      <span class="duo-hud__label">{label}</span>
      <strong class="duo-hud__value">{value}</strong>
      {of === undefined ? null : <span class="duo-hud__label">/ {of}</span>}
    </p>
  );
}
