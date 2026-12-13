import {
  type Color,
  formatClock,
  LOW_TIME_MS,
  type Persona,
  remainingMs,
  spokenClock,
  WHITE,
} from "@web-games/chess-core";
import { colorTitle } from "../a11y/labels";
import { ArtImage } from "../art/ArtImage";
import { PORTRAIT_SLOTS } from "../art/slots";
import type { BoardStyle } from "../board/themes";
import { t } from "../strings";
import { PlayerPanel } from "./PlayerPanel";
import type { GameSetup, GameView } from "./view-types";

export interface GamePanelProps {
  readonly view: GameView;
  readonly setup: GameSetup;
  readonly persona: Persona | null;
  readonly position: "top" | "bottom";
  readonly color: Color;
  readonly style: BoardStyle;
  readonly now: number;
}

const subLine = (view: GameView, color: Color): string => {
  const side = colorTitle(color);
  if (view.finished !== null) return t("panel.over", { side });
  if (view.turn !== color) return t("panel.waiting", { side });
  return view.thinking ? t("panel.thinking", { side }) : t("panel.toMove", { side });
};

export function GamePanel({ view, setup, persona, position, color, style, now }: GamePanelProps) {
  const vsAi = setup.mode === "ai" && persona !== null;
  const isOpponent = vsAi && color !== setup.playerColor;
  const label = isOpponent
    ? (persona?.name ?? "")
    : vsAi
      ? t("panel.you")
      : (setup.names?.[color === WHITE ? 0 : 1] ??
        t(color === WHITE ? "panel.player1" : "panel.player2"));
  const left = view.clock === null ? null : remainingMs(view.clock, color, now);
  const finishedNow = view.finished !== null;
  return (
    <PlayerPanel
      position={position}
      color={color}
      name={label}
      sub={subLine(view, color)}
      active={!finishedNow && view.turn === color}
      captured={{ position: view.position, style }}
      captures={view.captures}
      variant="offline"
      rotated={setup.faceToFace && position === "top"}
      clock={left === null ? null : formatClock(left)}
      clockLabel={
        left === null
          ? undefined
          : t("clock.label", { side: colorTitle(color), time: spokenClock(left) })
      }
      low={left !== null && left < LOW_TIME_MS}
      avatar={
        isOpponent && persona ? (
          <span data-game-portrait={persona.id}>
            <ArtImage slot={PORTRAIT_SLOTS[persona.id]} fill />
          </span>
        ) : undefined
      }
    />
  );
}
