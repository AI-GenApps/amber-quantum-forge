import type { PublicBoard as Position } from "@repo/duo-protocol/tv";
import type { CheckersView } from "@web-games/two-player-core/games/45-checkers";
import type { ChessView } from "@web-games/two-player-core/games/74-chess";
import { Suspense } from "preact/compat";
import { Board } from "../../games/45-checkers/Board";
import { ChessBoard } from "../../games/74-chess/ChessBoard";
import { lazy } from "../../i18n/lazy";
import { boardText } from "./audience/messages/board";
import "../../games/74-chess/chess.css";
import "../../games/45-checkers/checkers.css";
import "./public-board.css";

const layout = { width: 416, height: 416, left: 8, boardTop: 8 };
const AudienceBoard = lazy(() =>
  import("./audience/Board").then((m) => ({ default: m.AudienceBoard })),
);
export function PublicBoard({
  board: v,
  names = [boardText.red, boardText.blue],
}: {
  board: Position;
  names?: string[];
}) {
  return (
    <div class="public-board">
      {"game" in v ? (
        <Suspense fallback={null}>
          <AudienceBoard board={v} names={names} />
        </Suspense>
      ) : "position" in v ? (
        <ChessBoard
          layout={{ ...layout, square: 50, headTop: 0 }}
          seat="p1"
          bottomWhite={v.white === "p1"}
          selected={null}
          targets={[]}
          captures={new Set()}
          drag={null}
          animate={false}
          view={
            {
              ...v,
              keys: [],
              hashes: [],
              position: {
                ...v.position,
                board: Uint8Array.from(v.position.board),
                kings: Int8Array.from(v.position.kings),
                rooks: Int8Array.from(v.position.rooks),
              },
            } as ChessView
          }
        />
      ) : (
        <Board
          layout={{ ...layout, cell: 50, statusTop: 0, flip: false }}
          active={null}
          targets={[]}
          movable={new Set()}
          hover={null}
          animate={false}
          testId="public-checkers"
          view={v as CheckersView}
        />
      )}
    </div>
  );
}
