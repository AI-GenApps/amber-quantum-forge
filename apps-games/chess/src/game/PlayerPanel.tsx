import { type Color, type Position, WHITE } from "@web-games/chess-core";
import type { ComponentChildren } from "preact";
import type { BoardStyle } from "../board/themes";
import { SideMedallion } from "../components/SideMedallion";
import { CapturedTray } from "./CapturedTray";
import type { CapturedPiece } from "./capture-history";

export interface PlayerPanelProps {
  readonly position: "top" | "bottom";
  readonly color: Color;
  readonly name: string;
  readonly sub: string;
  readonly active: boolean;
  readonly captured: { readonly position: Position; readonly style: BoardStyle };
  readonly captures?: readonly CapturedPiece[];
  readonly variant?: "offline";
  /** The portrait of an opponent; humans get a medallion of their colour. */
  readonly avatar?: ComponentChildren;
  /** The formatted time left; panels leave the slot empty when the game has no clock. */
  readonly clock?: string | null;
  readonly clockLabel?: string | undefined;
  readonly low?: boolean;
  readonly rotated?: boolean;
}

export function PlayerPanel(props: PlayerPanelProps) {
  const { color, active } = props;
  const PanelElement = props.variant === "offline" ? "section" : "div";
  return (
    <PanelElement
      class={`ch-panel ch-panel-${props.position}`}
      data-panel={props.position}
      data-side={color === WHITE ? "white" : "black"}
      data-active={active ? "true" : "false"}
      data-rotated={props.rotated ? "true" : "false"}
      aria-label={props.variant === "offline" ? `${props.name}. ${props.sub}` : undefined}
      aria-current={props.variant === "offline" && active ? "true" : undefined}
    >
      <span class="ch-avatar" data-panel-avatar={props.position}>
        {props.avatar ?? <SideMedallion color={color} />}
      </span>
      <div class="ch-panel-text">
        <span class="ch-panel-name">{props.name}</span>
        <span class="ch-panel-meta">
          <span
            class="ch-panel-sub"
            data-current-turn={
              props.variant === "offline" ? (active ? "true" : "false") : undefined
            }
          >
            {props.sub}
          </span>
          <CapturedTray
            position={props.captured.position}
            by={props.color}
            style={props.captured.style}
            {...(props.captures === undefined ? {} : { captures: props.captures })}
            {...(props.variant === undefined ? {} : { variant: props.variant })}
          />
        </span>
      </div>
      {props.clock ? (
        <span
          class="ch-clock"
          data-clock-slot={props.position}
          data-low={props.low ? "true" : "false"}
          role="timer"
          aria-label={props.clockLabel}
        >
          {props.clock}
        </span>
      ) : (
        <span class="ch-clock" data-clock-slot={props.position} aria-hidden="true" />
      )}
    </PanelElement>
  );
}
