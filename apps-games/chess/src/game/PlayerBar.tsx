import { type Color, WHITE } from "@web-games/chess-core";
import { t } from "../strings";
import { ToolButton } from "./GameTools";

/** What this player's bar shows about a draw offer: nothing, their own offer, or the other player's. */
export type DrawPrompt = "none" | "sent" | "incoming";

export interface PlayerBarProps {
  readonly position: "top" | "bottom";
  readonly color: Color;
  /** This player's name and the other player's. */
  readonly name: string;
  readonly rivalName: string;
  readonly canUndo: boolean;
  readonly finished: boolean;
  readonly draw: DrawPrompt;
  readonly onUndo: () => void;
  readonly onPause: () => void;
  readonly onDraw: () => void;
  readonly onResign: () => void;
  readonly onAccept: () => void;
  readonly onDecline: () => void;
  readonly onWithdraw: () => void;
}

/**
 * Face to face: one bar per player, right under that player's name tag. The top player's bar is
 * turned half a turn so Black reads it from their side of the table. A draw offer is answered on
 * the other player's bar.
 */
export function PlayerBar(props: PlayerBarProps) {
  const { draw } = props;
  return (
    <div
      class="ch-tools ch-tools--player"
      role="toolbar"
      aria-label={t("game.playerTools", { name: props.name })}
      aria-orientation="horizontal"
      data-bar={props.position}
      data-bar-side={props.color === WHITE ? "white" : "black"}
      data-rotated={props.position === "top" ? "true" : "false"}
      data-draw={draw}
    >
      {draw === "incoming" ? (
        <>
          <p class="ch-bar-note" role="status" data-draw-prompt="incoming">
            {t("draw.incoming", { name: props.rivalName })}
          </p>
          <button type="button" class="ch-tool" onClick={props.onAccept} data-draw-answer="accept">
            {t("draw.accept")}
          </button>
          <button
            type="button"
            class="ch-tool"
            onClick={props.onDecline}
            data-draw-answer="decline"
          >
            {t("draw.decline")}
          </button>
        </>
      ) : draw === "sent" ? (
        <>
          <p class="ch-bar-note" role="status" data-draw-prompt="sent">
            {t("draw.sent", { name: props.rivalName })}
          </p>
          <button
            type="button"
            class="ch-tool"
            onClick={props.onWithdraw}
            data-draw-answer="withdraw"
          >
            {t("draw.withdraw")}
          </button>
        </>
      ) : (
        <>
          <ToolButton
            tool="undo"
            icon="undo"
            label={t("game.undo")}
            disabled={!props.canUndo}
            onClick={props.onUndo}
          />
          <ToolButton
            tool="pause"
            icon="pause"
            label={t("game.pause")}
            disabled={props.finished}
            onClick={props.onPause}
          />
          <ToolButton
            tool="draw"
            icon="draw"
            label={t("game.draw")}
            disabled={props.finished}
            onClick={props.onDraw}
          />
          <ToolButton
            tool="resign"
            icon="flag"
            label={t("game.resign")}
            disabled={props.finished}
            onClick={props.onResign}
          />
        </>
      )}
    </div>
  );
}
