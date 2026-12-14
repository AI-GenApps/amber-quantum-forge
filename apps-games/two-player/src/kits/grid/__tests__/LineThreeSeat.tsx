import type { GridView } from "@web-games/two-player-core/kits/grid";
import {
  type CellPickModel,
  type Coord,
  type LineThreeAction,
  type LineThreeState,
  lineMarkAt,
} from "@web-games/two-player-core/kits/grid";
import { type CellHighlight, GridBoard } from "../GridBoard";
import { Piece } from "../Piece";
import { useGridTurn } from "../useGridTurn";

export type LineThreeView = GridView<LineThreeState>;

const model: CellPickModel<LineThreeAction> = { target: (at) => at };

export interface LineThreeSeatProps {
  seat: "p1" | "p2";
  view: LineThreeView;
  actions: readonly LineThreeAction[];
  enabled: boolean;
  submit(action: LineThreeAction): boolean;
}

/** A seat view for the kit's demo game: marks as discs (seat 1) and crosses (seat 2). */
export function LineThreeSeat({ seat, view, actions, enabled, submit }: LineThreeSeatProps) {
  const turn = useGridTurn({ actions, model, enabled, submit });
  const win: CellHighlight[] = (view.line ?? []).map((at: Coord) => ({ at, kind: "win" }));
  return (
    <div data-testid={`seat-view-${seat}`} data-turn={view.turn}>
      <GridBoard
        board={view.board}
        testId={`board-${seat}`}
        label={`Line Three board for ${seat}`}
        highlights={[...win, ...turn.highlights]}
        tappable={turn.tappable}
        onCellTap={turn.onCellTap}
        disabled={!enabled}
        renderCell={(_, at) => {
          const mark = lineMarkAt(view, at);
          if (mark === null) return null;
          return <Piece shape={mark === "p1" ? "disc" : "cross"} tone={mark} />;
        }}
      />
    </div>
  );
}
