import { Icon } from "../../components/icons";
import { t } from "../../strings";

export interface OnlineToolsProps {
  readonly finished: boolean;
  /** Fewer than two moves were played: aborting is allowed and nothing is lost. */
  readonly canAbort: boolean;
  readonly canOfferDraw: boolean;
  readonly onFlip: () => void;
  readonly onDraw: () => void;
  readonly onChat: () => void;
  readonly onAbort: () => void;
  readonly onResign: () => void;
}

/** The toolbar of an online game: no undo, no hint, no pause. */
export function OnlineTools(props: OnlineToolsProps) {
  return (
    <div class="ch-tools" role="toolbar" aria-label={t("game.tools")}>
      <button type="button" class="ch-tool" onClick={props.onFlip} data-tool="flip">
        <Icon name="flip" />
        <span>{t("game.flip")}</span>
      </button>
      <button type="button" class="ch-tool" onClick={props.onChat} data-tool="chat">
        <Icon name="chat" />
        <span>{t("og.chat")}</span>
      </button>
      <button
        type="button"
        class="ch-tool"
        disabled={props.finished || !props.canOfferDraw}
        onClick={props.onDraw}
        data-tool="draw"
      >
        <Icon name="draw" />
        <span>{t("game.draw")}</span>
      </button>
      {props.canAbort ? (
        <button
          type="button"
          class="ch-tool"
          disabled={props.finished}
          onClick={props.onAbort}
          data-tool="abort"
        >
          <Icon name="close" />
          <span>{t("og.abort")}</span>
        </button>
      ) : (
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
      )}
    </div>
  );
}
