import type { Audience, PhoneBoard } from "@repo/duo-protocol/tv";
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

export function tableLabels(v: Audience) {
  const sides = ["Red dot", "Blue ring"];
  const values = v.scores;
  switch (v.game) {
    case "backgammon":
      return {
        label: "Borne off",
        values,
        sides,
        hint: v.roll?.blocked
          ? "Blocked · Turn passed"
          : v.landing === "off"
            ? "Checker borne off"
            : v.remaining.length
              ? "Move a checker"
              : "Roll the dice",
      };
    case "wall-dash":
      return {
        label: "Steps to goal",
        values,
        sides,
        hint: "Walls left · Red " + v.wallsLeft.p1 + " · Blue " + v.wallsLeft.p2,
      };
    case "dot-bloom":
      return {
        label: "Flowers",
        values,
        sides: ["Round petals", "Pointed petals"],
        hint: v.bursts ? v.bursts + " burst" + (v.bursts === 1 ? "" : "s") : "Grow a flower",
      };
    case "pair-flip":
      return {
        label: "Pairs",
        values,
        sides,
        hint:
          v.recent.length === 2
            ? v.cards.some((c) => c.state === "up")
              ? "No match"
              : "Match · Flip again"
            : "Find a pair",
      };
    case "card-chase":
      return {
        label: "Progress",
        values,
        sides,
        hint:
          v.phase === "move"
            ? "Play the card"
            : v.last?.kind === "pass"
              ? "No move · Turn passed"
              : v.extra
                ? "Draw again"
                : v.last?.kind === "swap"
                  ? "Swapped pawns"
                  : v.last?.bumped != null
                    ? "Sent back to base"
                    : "Draw a card",
      };
    case "shut-the-box":
      return {
        label: "Open total",
        values,
        sides: ["Top", "Bottom"],
        hint: v.stuck ? "No tiles fit" : v.phase === "shut" ? "Shut tiles" : "Lowest total wins",
      };
    case "dice-sheet-2":
      return {
        label: "Points",
        values,
        sides: ["Left", "Right"],
        hint: v.rolled ? "Roll " + (3 - v.rollsLeft) + " of 3" : "Ready to roll",
      };
  }
}
