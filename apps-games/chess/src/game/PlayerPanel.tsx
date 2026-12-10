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
  /** Filled by the clocks (milestone M2). Panels leave room for it when absent. */
  readonly clock?: string | null;
}

export function PlayerPanel(props: PlayerPanelProps) {
  const { color, active } = props;
  return (
    <div
      class={`ch-panel ch-panel-${props.position}`}
      data-panel={props.position}
      data-side={color === WHITE ? "white" : "black"}
      data-active={active ? "true" : "false"}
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
      <span class="ch-clock" data-clock-slot={props.position} aria-hidden="true">
        {props.clock ?? ""}
      </span>
    </div>
  );
}
