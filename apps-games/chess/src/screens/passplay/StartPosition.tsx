// biome-ignore-all lint/a11y/useSemanticElements: buttons styled as radio choices
// biome-ignore-all lint/a11y/useAriaPropsSupportedByRole: aria-checked belongs to the radio role
import {
  BLACK,
  type Color,
  chess960Layout,
  type HandicapPreset,
  isHandicapRemovable,
  parseFen,
  START_FEN,
  WHITE,
} from "@web-games/chess-core";
import { Button, Toggle } from "@web-games/kit";
import type { PlayerNames, StartMode } from "../../save/config-types";
import { t } from "../../strings";
import { StartBoard } from "./StartBoard";
import { HANDICAP_PRESETS, presetActive, type RemovedSquares, removedCount } from "./setup-state";
import { startBoardOf } from "./start-boards";

const MODES: readonly StartMode[] = ["standard", "handicap", "chess960"];

const MODE_LABELS = {
  standard: "passplay.start.standard",
  handicap: "passplay.start.handicap",
  chess960: "passplay.start.chess960",
} as const;

const MODE_HELP = {
  standard: "passplay.start.standardHelp",
  handicap: "passplay.start.handicapHelp",
  chess960: "passplay.start.chess960Help",
} as const;

const PRESET_LABELS = {
  noEdgePawns: "passplay.preset.noEdgePawns",
  noRooks: "passplay.preset.noRooks",
  noQueen: "passplay.preset.noQueen",
  noBishopsAndRooks: "passplay.preset.noBishopsAndRooks",
} as const;

const STANDARD_BOARD: readonly number[] = (() => {
  const parsed = parseFen(START_FEN);
  return parsed.ok ? Array.from(parsed.position.board) : [];
})();

const isKing = (square: number): boolean =>
  !isHandicapRemovable(square) && STANDARD_BOARD[square] !== 0;

export interface StartPositionProps {
  readonly names: PlayerNames;
  readonly mode: StartMode;
  readonly onMode: (mode: StartMode) => void;
  readonly removed: RemovedSquares;
  readonly onPreset: (preset: HandicapPreset, color: Color) => void;
  readonly onSquare: (square: number) => void;
  readonly onReset: () => void;
  readonly editing: boolean;
  readonly onEditing: (value: boolean) => void;
  readonly chess960Id: number;
  readonly onShuffle: () => void;
}

function PresetRow(props: StartPositionProps & { readonly color: Color }) {
  const { color } = props;
  const side = color === WHITE ? "white" : "black";
  const name = props.names[color === WHITE ? 0 : 1];
  const heading = t(color === WHITE ? "passplay.handicap.side" : "passplay.handicap.sideBlack", {
    name,
  });
  return (
    <div class="ch-preset-row" role="group" aria-label={heading} data-preset-row={side}>
      <p class="ch-preset-heading">
        <span>{heading}</span>
        <span class="ch-preset-count" data-removed-count={side}>
          {t("passplay.handicap.removed", { name, count: removedCount(props.removed, color) })}
        </span>
      </p>
      <div class="ch-preset-chips">
        {HANDICAP_PRESETS.map((preset) => {
          const on = presetActive(props.removed, preset, color);
          return (
            <button
              key={preset}
              type="button"
              class="ch-chip-button"
              data-preset={preset}
              data-preset-side={side}
              aria-pressed={on}
              aria-label={t("passplay.preset.label", { preset: t(PRESET_LABELS[preset]), name })}
              onClick={() => props.onPreset(preset, color)}
            >
              {t(PRESET_LABELS[preset])}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function HandicapPanel(props: StartPositionProps) {
  const any = props.removed.size > 0;
  return (
    <div class="ch-handicap" data-handicap-panel="true">
      <PresetRow {...props} color={WHITE} />
      <PresetRow {...props} color={BLACK} />
      <Toggle
        label={t("passplay.handicap.edit")}
        checked={props.editing}
        onChange={props.onEditing}
      />
      {props.editing ? <p class="ch-muted ch-help">{t("passplay.handicap.editHelp")}</p> : null}
      <StartBoard
        kind="handicap"
        label={t("passplay.handicap.board")}
        board={STANDARD_BOARD}
        removed={props.removed}
        onSquare={props.editing ? props.onSquare : undefined}
        locked={isKing}
      />
      {any ? (
        <Button variant="ghost" size="small" onClick={props.onReset}>
          {t("passplay.handicap.reset")}
        </Button>
      ) : null}
    </div>
  );
}

function Chess960Panel(props: StartPositionProps) {
  const board = startBoardOf("chess960", props.chess960Id);
  const rank = chess960Layout(props.chess960Id);
  return (
    <div class="ch-chess960" data-chess960-panel="true">
      <div class="ch-chess960-bar">
        <span class="ch-chess960-id" data-chess960-id={props.chess960Id}>
          {t("passplay.chess960.number", { id: props.chess960Id })}
        </span>
        <span class="ch-chess960-rank" data-chess960-rank={rank}>
          {rank}
        </span>
        <Button variant="secondary" size="small" onClick={props.onShuffle}>
          {t("passplay.chess960.shuffle")}
        </Button>
      </div>
      <StartBoard
        kind="chess960"
        label={t("passplay.chess960.board", { id: props.chess960Id })}
        board={board}
      />
    </div>
  );
}

export function StartPosition(props: StartPositionProps) {
  return (
    <>
      <h2 class="ch-eyebrow">{t("passplay.start")}</h2>
      <div class="ch-start-modes" role="radiogroup" aria-label={t("passplay.start")}>
        {MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            role="radio"
            class="ch-side"
            data-start-mode={mode}
            aria-checked={props.mode === mode}
            onClick={() => props.onMode(mode)}
          >
            {t(MODE_LABELS[mode])}
          </button>
        ))}
      </div>
      <p class="ch-muted ch-help">{t(MODE_HELP[props.mode])}</p>
      {props.mode === "handicap" ? <HandicapPanel {...props} /> : null}
      {props.mode === "chess960" ? <Chess960Panel {...props} /> : null}
    </>
  );
}
