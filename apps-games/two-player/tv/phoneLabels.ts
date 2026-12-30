import type { PhoneBoard } from "@repo/duo-protocol/tv";
import { positionName } from "../../two-player-shared/src/games/9-super-tic-tac-toe/layout";

export function detail(p: PhoneBoard, i: number) {
  const color = i ? "Blue" : "Red";
  const mark = i ? "O" : "X";
  switch (p.game) {
    case "four-in-a-row":
      return i ? "Blue ring" : "Red dot";
    case "tic-tac-toe":
      return color + " " + mark;
    case "bubble-nim":
      return color;
    case "super-tic-tac-toe":
    case "dots-and-boxes":
      return color + " " + mark;
    case "reversi":
      return i ? "Blue ring" : "Red dot";
    case "mancala":
      return i ? "Top" : "Bottom";
  }
}
export function tally(p: PhoneBoard) {
  switch (p.game) {
    case "super-tic-tac-toe": {
      const owners = p.board.view.owners;
      return {
        label: "Boards won",
        values: {
          p1: owners.filter((o) => o === "p1").length,
          p2: owners.filter((o) => o === "p2").length,
        },
      };
    }
    case "reversi":
      return { label: "Discs", values: p.board.view.counts };
    case "mancala":
      return { label: "Seeds stored", values: p.board.view.stores };
    case "dots-and-boxes":
      return { label: "Boxes", values: p.board.view.score };
    default:
      return {
        label: "Round " + p.board.round + " of " + (p.game === "tic-tac-toe" ? 5 : 3),
        values: p.board.scores,
      };
  }
}
export function note(p: PhoneBoard) {
  const { winner } = p.board.view;
  if (winner)
    return winner === "draw"
      ? "Round drawn"
      : (winner === "p1" ? "Red" : "Blue") + " wins the round";
  switch (p.game) {
    case "super-tic-tac-toe":
      return p.board.view.forced === null
        ? "Any open board"
        : "Next board · " + positionName(p.board.view.forced);
    case "mancala":
      return p.board.view.last?.extraTurn
        ? "Extra turn"
        : p.board.view.last?.captured
          ? p.board.view.last.captured + " captured"
          : "";
    case "bubble-nim": {
      const { left, last } = p.board.view;
      return (
        left +
        " left" +
        (last ? " · " + (last.to - last.from + 1) + " just taken" : " · Last bubble loses")
      );
    }
    case "reversi":
      return p.board.view.flipped.length
        ? p.board.view.flipped.length +
            " flipped" +
            (p.board.view.passed ? " · Opponent passes" : "")
        : "";
    case "dots-and-boxes":
      return p.board.view.completed.length ? "Box claimed · Draw again" : "";
    default:
      return "";
  }
}
