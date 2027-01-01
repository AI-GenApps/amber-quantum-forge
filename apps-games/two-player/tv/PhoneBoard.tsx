import type { PhoneBoard as Position } from "@repo/duo-protocol/tv";
import { useLayoutEffect, useRef } from "preact/hooks";
import { superLayout } from "../../two-player-shared/src/games/9-super-tic-tac-toe/layout";
import { SuperBoard } from "../../two-player-shared/src/games/9-super-tic-tac-toe/SuperBoard";
import { MarkGlyph } from "../../two-player-shared/src/games/33-tic-tac-toe/MarkGlyph";
import { Sheet } from "../../two-player-shared/src/games/55-bubble-nim/Sheet";
import { mancalaLayout } from "../../two-player-shared/src/games/58-mancala/layout";
import { MancalaBoard } from "../../two-player-shared/src/games/58-mancala/MancalaBoard";
import { settled } from "../../two-player-shared/src/games/58-mancala/sowing";
import { DotsBoard } from "../../two-player-shared/src/games/84-dots-and-boxes/DotsBoard";
import { DiscFace } from "../../two-player-shared/src/games/90-reversi/Disc";
import { FourBoard } from "../../two-player-shared/src/games/103-four-in-a-row/FourBoard";
import { tvText } from "../../two-player-shared/src/messages/tv";
import "../../two-player-shared/src/games/103-four-in-a-row/fourInARow.css";
import "../../two-player-shared/src/games/55-bubble-nim/bubbleNim.css";
import "../../two-player-shared/src/games/58-mancala/mancala.css";
import "../../two-player-shared/src/games/84-dots-and-boxes/dots.css";
import "../../two-player-shared/src/games/9-super-tic-tac-toe/superTicTacToe.css";

const size = { width: 400, height: 400, statusTop: 0 };
const common = { seat: "p1", testId: "tv-board" } as const;
function draw(p: Position, lastCell: number | undefined, drop: boolean) {
  switch (p.game) {
    case "four-in-a-row":
      return (
        <FourBoard
          {...common}
          view={{ ...p.board.view, you: "p1" }}
          layout={{ ...size, cell: 54, left: 11, boardTop: 38, ghostTop: 0 }}
          ghost={null}
          animate={drop}
        />
      );
    case "super-tic-tac-toe":
      return (
        <SuperBoard
          {...common}
          view={{ ...p.board.view, you: "p1" }}
          layout={superLayout(size)}
          aim={p.board.view.last && { at: p.board.view.last, legal: true }}
        />
      );
    case "mancala": {
      const v = { ...p.board.view, you: "p1" as const };
      return (
        <MancalaBoard
          {...common}
          layout={mancalaLayout(size)}
          frame={{ ...settled(v), hot: v.last }}
          playable={[]}
        />
      );
    }
    case "bubble-nim":
      return (
        <Sheet
          {...common}
          layout={{ ...size, cell: 62, left: 14, sheetTop: 14 }}
          state={p.board.view}
          pending={p.board.view.last}
          animate={false}
        />
      );
    case "dots-and-boxes":
      return (
        <DotsBoard
          {...common}
          layout={{ ...size, spacing: 72, left: 20, top: 20, reach: 12 }}
          view={{ ...p.board.view, you: "p1" }}
          preview={null}
          animate
        />
      );
    case "reversi":
    case "tic-tac-toe": {
      const rev = p.game === "reversi" ? p.board.view : null;
      const line = p.game === "tic-tac-toe" ? p.board.view.line : null;
      const { width: n, cells } = p.board.view.board;
      const x = (i: number) => (i % n) * 100;
      const y = (i: number) => Math.floor(i / n) * 100;
      return (
        <svg
          viewBox={`-6 -6 ${n * 100 + 12} ${n * 100 + 12}`}
          role="img"
          aria-label={rev ? tvText.reversiBoard : tvText.ticTacToeBoard}
        >
          <rect
            x="-6"
            y="-6"
            width={n * 100 + 12}
            height={n * 100 + 12}
            rx={n * 5}
            fill="#201a35"
          />
          {cells.map((seat, i) => {
            const recent = i === (rev ? rev.last : lastCell);
            const flipped = rev?.flipped.includes(i);
            return (
              <g
                key={i}
                transform={`translate(${x(i)} ${y(i)})`}
                data-mark={seat ?? "empty"}
                data-last={recent}
                data-flipped={flipped}
              >
                <rect
                  x="4"
                  y="4"
                  width="92"
                  height="92"
                  rx="10"
                  fill={flipped ? "#69562d" : "#383d72"}
                  stroke={recent ? "#ffcd35" : flipped ? "#ffe69c" : "none"}
                  stroke-width={recent ? 6 : 3}
                />
                {seat && (rev ? <DiscFace seat={seat} /> : <MarkGlyph seat={seat} />)}
              </g>
            );
          })}
          {line && (
            <line
              x1={x(line[0]!) + 50}
              y1={y(line[0]!) + 50}
              x2={x(line[2]!) + 50}
              y2={y(line[2]!) + 50}
              stroke="#ffcd35"
              stroke-width="7"
              stroke-linecap="round"
            />
          )}
        </svg>
      );
    }
  }
}
export function PhoneBoard({
  position: p,
  lastCell,
}: {
  position: Position;
  lastCell: number | undefined;
}) {
  const { round, move } = p.board;
  const previous = useRef(p);
  const before = previous.current;
  const drop =
    p.game === "four-in-a-row" &&
    before.game === p.game &&
    before.board.round === round &&
    before.board.move + 1 === move &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches;
  useLayoutEffect(() => {
    previous.current = p;
  }, [p]);
  return (
    <div class="tv-phone" data-round={round} data-move={move}>
      {draw(p, lastCell, drop)}
    </div>
  );
}
