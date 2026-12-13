import { CELL_COUNT, cellCenter, type Direction } from "@web-games/hex-hive-core";
import type { Motion } from "@web-games/kit";
import { useRef } from "preact/hooks";
import type { BurstView } from "../game/session";
import type { GhostView, TileView } from "../game/tiles";
import type { PaletteName } from "../theme/palette";
import { Bursts } from "./Bursts";
import { BOARD_ASPECT, BOARD_HEIGHT_UNITS, BOARD_WIDTH_UNITS, scaledHexPoints } from "./geometry";
import { Ghost, Tile } from "./Tile";
import { useSwipe } from "./useSwipe";

export interface BoardProps {
  readonly tiles: readonly TileView[];
  readonly ghosts: readonly GhostView[];
  readonly bursts: readonly BurstView[];
  readonly seq: number;
  readonly palette: PaletteName;
  readonly motion: Motion;
  readonly onSwipe: (direction: Direction) => void;
  readonly files?: ReadonlyMap<string, string> | undefined;
}

const SLOTS = Array.from({ length: CELL_COUNT }, (_, cell) => {
  const { x, y } = cellCenter(cell);
  return { cell, points: scaledHexPoints(0.95, x, y) };
});

/** The honeycomb: 19 slots, the tiles on them, and the swipe surface. */
export function Board({ tiles, ghosts, bursts, seq, palette, motion, onSwipe, files }: BoardProps) {
  const surface = useRef<HTMLDivElement>(null);
  useSwipe(surface, onSwipe);
  return (
    <div class="hh-board-wrap">
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be the swipe surface */}
      <div
        ref={surface}
        class="hh-board"
        data-testid="board"
        role="group"
        aria-label="Hive board, 19 cells. Swipe in six directions or press Q W E A S D."
        // biome-ignore lint/a11y/noNoninteractiveTabindex: the board takes keyboard focus for Q W E A S D
        tabIndex={0}
        style={{ aspectRatio: String(BOARD_ASPECT) }}
      >
        <svg
          class="hh-slots"
          viewBox={`${-BOARD_WIDTH_UNITS / 2} ${-BOARD_HEIGHT_UNITS / 2} ${BOARD_WIDTH_UNITS} ${BOARD_HEIGHT_UNITS}`}
          aria-hidden="true"
          focusable="false"
        >
          {SLOTS.map((slot) => (
            <polygon key={slot.cell} points={slot.points} class="hh-slot" />
          ))}
        </svg>
        {ghosts.map((ghost) => (
          <Ghost
            key={`g${ghost.id}`}
            ghost={ghost}
            seq={seq}
            motion={motion}
            palette={palette}
            files={files}
          />
        ))}
        {tiles.map((tile) => (
          <Tile
            key={tile.id}
            tile={tile}
            seq={seq}
            motion={motion}
            palette={palette}
            files={files}
          />
        ))}
        <Bursts bursts={bursts} seq={seq} motion={motion} />
      </div>
    </div>
  );
}
