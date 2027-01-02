import type { ContestView } from "@repo/duo-protocol/table";
import { CLASSIC_SHEET, sheetScore } from "@web-games/two-player-core/games/10-dice-sheet";
import { nextRoll, totalOf } from "@web-games/two-player-core/games/79-ten-pin-bowling";
import { ludoMoves } from "@web-games/two-player-core/room";
import { text as sheetText } from "../../../games/10-dice-sheet/messages";
import { lastMove } from "../../../games/119-crazy-eights/display";
import { fill } from "../../../i18n";
import { plural } from "../../../i18n/format";
import { screenText } from "./messages/screen";
export type PlayProps<T extends ContestView = ContestView> = {
  view: T;
  send?: (a: unknown) => boolean;
  seq: number;
};
export function points(row: ContestView["rows"][number]) {
  if ("count" in row) return row.count;
  if ("points" in row) return row.points;
  if ("pieces" in row) return row.pieces.filter((p) => p === 57).length + "/4";
  return "left" in row
    ? row.left
    : "rolls" in row
      ? totalOf(row.rolls)
      : sheetScore(CLASSIC_SHEET, row.entries);
}
type TurnView = Exclude<
  ContestView,
  { game: "sketch-guess" | "housie" | "quiz-night" | "impostor" | "charades" }
>;
export function detail(v: TurnView) {
  if (v.game === "crazy-eights") return screenText.toPlay;
  if (v.game === "ludo")
    return v.winner
      ? screenText.allHome
      : v.pending
        ? ludoMoves(v).length > 1
          ? screenText.pickPiece
          : ludoMoves(v).length
            ? screenText.moving
            : screenText.pass
        : v.last?.seat === v.turn
          ? screenText.rollAgain
          : screenText.rollDice;
  if (v.game === "ten-pin-bowling") {
    const next = nextRoll(v.rows.find((p) => p.seat === v.turn)?.rolls ?? []);
    return v.attempt
      ? fill(screenText.rollOff, { n: v.attempt })
      : next && v.turn
        ? fill(screenText.frameBall, { frame: next.frame + 1, ball: next.rollNo + 1 })
        : screenText.finalFrames;
  }
  if (v.game === "dart-board")
    return v.attempt
      ? fill(screenText.closest, { n: v.attempt })
      : fill(screenText.roundDart, {
          round: v.round,
          dart: v.turn === v.thrower ? Math.min(3, v.darts.length + 1) : 1,
        });
  return fill(screenText.rollsLeft, { n: v.hand.rollsLeft });
}
export function recent(v: TurnView, name: (n: number) => string) {
  if (v.game === "crazy-eights") return lastMove(v, name);
  if (v.game === "ludo") {
    const p = v.last;
    if (!p) return screenText.ludoStart;
    const who = name(p.seat);
    return (
      who +
      " · " +
      p.die +
      " · " +
      (p.triple
        ? screenText.threeSixes
        : p.captured.length
          ? fill(p.captured.length > 1 ? screenText.capturedMany : screenText.captured, {
              name: name(p.captured[0]!),
              n: p.captured.length,
            } as never)
          : v.pending
            ? ludoMoves(v).length
              ? screenText.rolled
              : screenText.noMove
            : p.piece === null
              ? screenText.passed
              : p.from < 0
                ? screenText.leftYard
                : p.from + p.die === 57
                  ? screenText.home
                  : fill(screenText.moved, { n: p.die }))
    );
  }
  if (v.game === "ten-pin-bowling") {
    const p = v.last;
    if (!p) return screenText.fourFrames;
    const row = v.rows.find((r) => r.seat === p.seat)!;
    const regulation = !v.attempt || (v.attempt === 1 && v.rows.every((r) => r.tie === null));
    const spare =
      regulation &&
      nextRoll(row.rolls.slice(0, -1))?.fresh === false &&
      p.pins === p.before.filter(Boolean).length;
    const pins = spare
      ? screenText.spare
      : p.pins === 10
        ? screenText.strike
        : plural(screenText.pinsDown, p.pins);
    return name(p.seat) + " · " + pins;
  }
  if (v.game === "dart-board") {
    const d = v.darts;
    return d.length
      ? name(v.thrower) +
          " · " +
          d.map((p) => p.value).join("  /  ") +
          (d.at(-1)?.bust
            ? " · " + screenText.bust
            : d.at(-1)?.finish
              ? " · " + screenText.out
              : "")
      : screenText.finishZero;
  }
  const p = v.choice;
  return p
    ? name(p.seat) +
        " · " +
        sheetText.rows[CLASSIC_SHEET.rows[p.row]?.key as keyof typeof sheetText.rows] +
        " +" +
        p.points
    : screenText.oneRow;
}
