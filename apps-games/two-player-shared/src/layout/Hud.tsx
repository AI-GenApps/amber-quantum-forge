import {
  type ComponentChildren,
  cloneElement,
  createContext,
  type HTMLAttributes,
  isValidElement,
} from "preact";
import { useContext } from "preact/hooks";
import { language } from "../i18n";
import type { StageInfo } from "../online/stage";
import { seatText } from "../shell/messages/seats";

export const OnlineHud = createContext<(StageInfo & { finished?: boolean }) | null>(null);

export type HudProps = HTMLAttributes<HTMLParagraphElement> & {
  class?: string;
  children?: ComponentChildren;
};

const classes = (...names: (string | undefined)[]): string => names.filter(Boolean).join(" ");

/** Matches any of the messages, with any name in place of `{name}`. */
const anyOf = (messages: readonly string[]) =>
  new RegExp(`^¡?(${messages.join("|").replaceAll("{name}", ".+")})[!.]?$`);
function patterns() {
  const t = seatText;
  return {
    language,
    turn: anyOf([
      t.yourTurn,
      t.yourMove,
      t.yourShot,
      t.turnOf,
      t.shotOf,
      t.throwing,
      t.aiming,
      t.rolling,
      t.bowling,
    ]),
    result: anyOf([t.youWin, t.wins, t.draw, t.aDraw]),
  };
}
let latest: ReturnType<typeof patterns> | undefined;
function known() {
  if (latest?.language !== language) latest = patterns();
  return latest;
}

/** The room's own bar already says whose turn it is or who won, in the same shared messages. */
function redundant(text: string, stage: (StageInfo & { finished?: boolean }) | null) {
  return (
    (!!stage?.finished && known().result.test(text)) || (!!stage?.turn && known().turn.test(text))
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
  if (known().turn.test(child)) return null;
  const { yourTurn, yourMove } = seatText;
  if (child.startsWith(`${yourTurn}, `)) return child.slice(yourTurn.length + 2);
  return child.endsWith(`! ${yourMove}`) ? child.slice(0, -yourMove.length - 1) : child;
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
  label: ComponentChildren;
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
