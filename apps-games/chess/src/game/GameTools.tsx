import { Icon } from "../components/icons";
import { t } from "../strings";

export interface GameToolsProps {
  readonly vsAi: boolean;
  readonly canUndo: boolean;
  readonly hintsLeft: number;
  readonly canHint: boolean;
  readonly finished: boolean;
  readonly thinking: boolean;
  readonly canPause?: boolean;
  readonly onPause?: () => void;
  readonly onUndo: () => void;
  readonly onHint: () => void;
  readonly onFlip: () => void;
  readonly onDraw: () => void;
  readonly onResign: () => void;
}

/** The game toolbar. Pass and play has no hint button. */
export function GameTools(props: GameToolsProps) {
  return (
    <div class="ch-tools" role="toolbar" aria-label={t("game.tools")} aria-orientation="horizontal">
      <button
        type="button"
        class="ch-tool"
        disabled={!props.canUndo}
        onClick={props.onUndo}
        data-tool="undo"
      >
        <Icon name="undo" />
        <span>{t("game.undo")}</span>
      </button>
      {props.vsAi ? (
        <button
          type="button"
          class="ch-tool"
          disabled={props.hintsLeft <= 0 || !props.canHint}
          onClick={props.onHint}
          data-tool="hint"
        >
          <Icon name="hint" />
          <span>{t("game.hint", { count: props.hintsLeft })}</span>
        </button>
      ) : null}
      {props.canPause ? (
        <button
          type="button"
          class="ch-tool"
          disabled={props.finished}
          onClick={props.onPause}
          data-tool="pause"
        >
          <Icon name="pause" />
          <span>{t("game.pause")}</span>
        </button>
      ) : null}
      <button type="button" class="ch-tool" onClick={props.onFlip} data-tool="flip">
        <Icon name="flip" />
        <span>{t("game.flip")}</span>
      </button>
      <button
        type="button"
        class="ch-tool"
        disabled={props.finished || props.thinking}
        onClick={props.onDraw}
        data-tool="draw"
      >
        <Icon name="draw" />
        <span>{t("game.draw")}</span>
      </button>
      <button
        type="button"
        class="ch-tool"
        disabled={props.finished}
        onClick={props.onResign}
        data-tool="resign"
      >
        <Icon name="flag" />
        <span>{t("game.resign")}</span>
      </button>
    </div>
  );
}
