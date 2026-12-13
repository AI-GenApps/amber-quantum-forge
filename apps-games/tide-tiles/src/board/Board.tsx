import { CELLS, isFrozenCell, SIZE } from "@web-games/tide-tiles-core";
import type { RefObject } from "preact";
import { cellLabel } from "../a11y/labels";
import type { GameView } from "../game/types";
import { t } from "../strings";
import { BurstView, SweepView } from "./Effects";
import { TileView } from "./TileView";
import { Water } from "./Water";

export interface BoardProps {
  readonly view: GameView;
  readonly showNumbers: boolean;
  readonly boardRef: RefObject<HTMLDivElement | null>;
}

const CELL_INDEXES = Array.from({ length: CELLS }, (_, i) => i);
const ROWS = Array.from({ length: SIZE }, (_, i) => i);

/** The playing field: empty cells, the sea, tiles, celebrations, and a screen-reader grid of the same board. */
export function Board({ view, showNumbers, boardRef }: BoardProps) {
  const { state } = view;
  return (
    <div class="tt-board-wrap">
      {/* biome-ignore lint/a11y/useSemanticElements: the board is one labelled group that also takes the swipes */}
      <div
        class="tt-board"
        ref={boardRef}
        data-board
        data-tide={state.tide}
        role="group"
        aria-label={t("game.board")}
        aria-describedby="tt-board-hint"
      >
        <div class="tt-layer" aria-hidden="true">
          <div class="tt-slots">
            {CELL_INDEXES.map((cell) => (
              <div key={cell} class="tt-slot">
                <div class="tt-slot-face" />
              </div>
            ))}
          </div>
          <Water tide={state.tide} fx={view.tideFx} />
          <div class="tt-tiles">
            {view.tiles.map((tile) => (
              <TileView
                key={tile.id}
                tile={tile}
                frozen={!tile.ghost && isFrozenCell(state.tide, tile.cell)}
                showNumbers={showNumbers}
              />
            ))}
          </div>
          <div class="tt-fx">
            {view.bursts.map((burst) => (
              <BurstView key={burst.id} burst={burst} />
            ))}
            <SweepView fx={view.tideFx} />
          </div>
        </div>
        <p id="tt-board-hint" class="tt-sr">
          {t("game.boardHint")}
        </p>
        <table class="tt-sr" aria-label={t("game.board")}>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row}>
                {ROWS.map((col) => (
                  <td key={col}>{cellLabel(state, row * SIZE + col)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
