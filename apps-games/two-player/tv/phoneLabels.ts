import type { Audience, PhoneBoard } from "@repo/duo-protocol/tv";
import { positionName } from "../../two-player-shared/src/games/9-super-tic-tac-toe/layout";
import { fill } from "../../two-player-shared/src/i18n";
import { plural } from "../../two-player-shared/src/i18n/format";
import { tvText } from "../../two-player-shared/src/messages/tv";
import { seatText } from "../../two-player-shared/src/shell/messages/seats";

export function detail(p: PhoneBoard, i: number) {
  switch (p.game) {
    case "four-in-a-row":
    case "reversi":
      return i ? tvText.blueRing : tvText.redDot;
    case "bubble-nim":
      return i ? seatText.blue : seatText.red;
    case "tic-tac-toe":
    case "super-tic-tac-toe":
    case "dots-and-boxes":
      return i ? tvText.blueO : tvText.redX;
    case "mancala":
      return i ? tvText.top : tvText.bottom;
  }
}
export function tally(p: PhoneBoard) {
  switch (p.game) {
    case "super-tic-tac-toe": {
      const owners = p.board.view.owners;
      return {
        label: tvText.boardsWon,
        values: {
          p1: owners.filter((o) => o === "p1").length,
          p2: owners.filter((o) => o === "p2").length,
        },
      };
    }
    case "reversi":
      return { label: tvText.discs, values: p.board.view.counts };
    case "mancala":
      return { label: tvText.seedsStored, values: p.board.view.stores };
    case "dots-and-boxes":
      return { label: tvText.boxes, values: p.board.view.score };
    default:
      return {
        label: fill(tvText.roundOf, { n: p.board.round, total: p.game === "tic-tac-toe" ? 5 : 3 }),
        values: p.board.scores,
      };
  }
}
export function note(p: PhoneBoard) {
  const { winner } = p.board.view;
  if (winner)
    return winner === "draw"
      ? tvText.roundDrawn
      : winner === "p1"
        ? tvText.redWinsRound
        : tvText.blueWinsRound;
  switch (p.game) {
    case "super-tic-tac-toe":
      return p.board.view.forced === null
        ? tvText.anyBoard
        : fill(tvText.nextBoard, { board: positionName(p.board.view.forced) });
    case "mancala":
      return p.board.view.last?.extraTurn
        ? tvText.extraTurn
        : p.board.view.last?.captured
          ? plural(tvText.captured, p.board.view.last.captured)
          : "";
    case "bubble-nim": {
      const { left, last } = p.board.view;
      return last
        ? fill(tvText.justTaken, { left, taken: last.to - last.from + 1 })
        : fill(tvText.lastBubble, { left });
    }
    case "reversi":
      return p.board.view.flipped.length
        ? plural(
            p.board.view.passed ? tvText.flippedPass : tvText.flipped,
            p.board.view.flipped.length,
          )
        : "";
    case "dots-and-boxes":
      return p.board.view.completed.length ? tvText.boxClaimed : "";
    default:
      return "";
  }
}

export function tableLabels(v: Audience) {
  const sides = [tvText.redDot, tvText.blueRing];
  const values = v.scores;
  switch (v.game) {
    case "backgammon":
      return {
        label: tvText.borneOff,
        values,
        sides,
        hint: v.roll?.blocked
          ? tvText.blocked
          : v.landing === "off"
            ? tvText.checkerOff
            : v.remaining.length
              ? tvText.moveChecker
              : tvText.rollDice,
      };
    case "wall-dash":
      return {
        label: tvText.stepsToGoal,
        values,
        sides,
        hint: fill(tvText.wallsLeft, { red: v.wallsLeft.p1, blue: v.wallsLeft.p2 }),
      };
    case "dot-bloom":
      return {
        label: tvText.flowers,
        values,
        sides: [tvText.roundPetals, tvText.pointedPetals],
        hint: v.bursts ? plural(tvText.bursts, v.bursts) : tvText.growFlower,
      };
    case "pair-flip":
      return {
        label: tvText.pairs,
        values,
        sides,
        hint:
          v.recent.length === 2
            ? v.cards.some((c) => c.state === "up")
              ? tvText.noMatch
              : tvText.match
            : tvText.findPair,
      };
    case "card-chase":
      return {
        label: tvText.progress,
        values,
        sides,
        hint:
          v.phase === "move"
            ? tvText.playCard
            : v.last?.kind === "pass"
              ? tvText.noMove
              : v.extra
                ? tvText.drawAgain
                : v.last?.kind === "swap"
                  ? tvText.swapped
                  : v.last?.bumped != null
                    ? tvText.sentBack
                    : tvText.drawCard,
      };
    case "shut-the-box":
      return {
        label: tvText.openTotal,
        values,
        sides: [tvText.top, tvText.bottom],
        hint: v.stuck ? tvText.noTiles : v.phase === "shut" ? tvText.shutTiles : tvText.lowestWins,
      };
    case "dice-sheet-2":
      return {
        label: tvText.pointsLabel,
        values,
        sides: [tvText.left, tvText.right],
        hint: v.rolled ? fill(tvText.rollOf, { n: 3 - v.rollsLeft, total: 3 }) : tvText.readyToRoll,
      };
  }
}
