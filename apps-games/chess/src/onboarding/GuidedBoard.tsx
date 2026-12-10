import { createGame, type Game, type Move } from "@web-games/chess-core";
import { useRef, useState } from "preact/hooks";
import { useApp } from "../app/AppContext";
import { PlayBoard } from "../board/PlayBoard";
import type { GuidedBoardSpec } from "./machine";

export interface GuidedBoardProps {
  readonly spec: GuidedBoardSpec;
  readonly onSolved: () => void;
}

export function GuidedBoard({ spec, onSolved }: GuidedBoardProps) {
  const { feedback } = useApp();
  const game = useRef<Game | null>(null);
  if (game.current === null) game.current = createGame(spec.fen);
  const [version, setVersion] = useState(0);
  const [solved, setSolved] = useState(false);
  const live = game.current;
  const target = live.legalMoves().filter((move) => move.from === spec.from && move.to === spec.to);
  const status = live.status();
  const play = (move: Move): void => {
    if (solved || move.from !== spec.from || move.to !== spec.to) return;
    if (!live.play(move).ok) return;
    const mated = live.status().kind === "checkmate";
    feedback.emit(mated ? "check" : "move");
    setSolved(true);
    setVersion(version + 1);
    onSolved();
  };
  return (
    <PlayBoard
      position={live.position()}
      legal={solved ? [] : target}
      selectableColor={solved ? null : live.position().turn}
      flipped={false}
      lastMove={solved ? { from: spec.from, to: spec.to } : null}
      checkSquare={
        status.kind === "check" || status.kind === "checkmate"
          ? (live.position().kings[live.position().turn] ?? null)
          : null
      }
      hintFrom={solved ? null : spec.from}
      hintArrow={solved ? null : { from: spec.from, to: spec.to }}
      slide={solved ? { from: spec.from, to: spec.to, key: version } : null}
      resetKey={`${spec.id}:${version}`}
      onMove={play}
    />
  );
}
