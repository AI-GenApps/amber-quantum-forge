import { type Color, type Position, WHITE } from "@web-games/chess-core";
import type { ComponentChildren } from "preact";
import type { BoardStyle } from "../board/themes";
import { SideMedallion } from "../components/SideMedallion";
import { CapturedTray } from "./CapturedTray";

export interface PlayerPanelProps {
  readonly position: "top" | "bottom";
  readonly color: Color;
  readonly name: string;
  readonly sub: string;
  readonly active: boolean;
  readonly captured: { readonly position: Position; readonly style: BoardStyle };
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
  return (
    <div
      class={`ch-panel ch-panel-${props.position}`}
      data-panel={props.position}
      data-side={color === WHITE ? "white" : "black"}
      data-active={active ? "true" : "false"}
      data-rotated={props.rotated ? "true" : "false"}
    >
      <span class="ch-avatar" data-panel-avatar={props.position}>
        {props.avatar ?? <SideMedallion color={color} />}
      </span>
      <div class="ch-panel-text">
        <span class="ch-panel-name">{props.name}</span>
        <span class="ch-panel-meta">
          <span class="ch-panel-sub">{props.sub}</span>
          <CapturedTray
            position={props.captured.position}
            by={props.color}
            style={props.captured.style}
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
    </div>
  );
}
