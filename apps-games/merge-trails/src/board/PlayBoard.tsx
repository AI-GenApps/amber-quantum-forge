import type { Move } from "@web-games/merge-trails-core";
import { useRef } from "preact/hooks";
import { BoardView, type BoardViewProps } from "./BoardView";
import { DIRECTION_NAMES } from "./input";
import { useBoardInput } from "./useBoardInput";

export interface PlayBoardProps extends Omit<BoardViewProps, "boardRef" | "children" | "mini"> {
  readonly enabled: boolean;
  readonly onMove: (move: Move) => void;
  readonly onUndo?: () => void;
  readonly onRestart?: () => void;
}

/**
 * The board you play on: swipe, keyboard and four buttons for people who cannot swipe. The
 * buttons are off screen until they get keyboard focus.
 */
export function PlayBoard({ enabled, onMove, onUndo, onRestart, ...view }: PlayBoardProps) {
  const ref = useRef<HTMLDivElement>(null);
  useBoardInput(ref, {
    enabled,
    onMove,
    ...(onUndo ? { onUndo } : {}),
    ...(onRestart ? { onRestart } : {}),
  });
  return (
    <div class="mt-play">
      <BoardView {...view} boardRef={ref} />
      {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would add form semantics */}
      <div class="mt-pad" role="group" aria-label="Move buttons">
        {DIRECTION_NAMES.map((name, direction) => (
          <button
            key={name}
            type="button"
            class={`mt-pad__btn mt-pad__btn--${name}`}
            disabled={!enabled}
            onClick={() => onMove(direction)}
          >
            Move {name}
          </button>
        ))}
      </div>
    </div>
  );
}
