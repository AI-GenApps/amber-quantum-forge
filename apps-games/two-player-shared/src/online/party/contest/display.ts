import type { ContestView } from "@repo/duo-protocol/table";
import { CLASSIC_SHEET, sheetScore } from "@web-games/two-player-core/games/10-dice-sheet";
import { nextRoll, totalOf } from "@web-games/two-player-core/games/79-ten-pin-bowling";
import { ludoMoves } from "@web-games/two-player-core/room";
import { lastMove } from "../../../games/119-crazy-eights/display";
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
type TurnView = Exclude<ContestView, { game: "sketch-guess" | "housie" | "quiz-night" }>;
export function detail(v: TurnView) {
  if (v.game === "crazy-eights") return "To play";
  if (v.game === "ludo")
    return v.winner
      ? "All home"
      : v.pending
        ? ludoMoves(v).length > 1
          ? "Pick a piece"
          : ludoMoves(v).length
            ? "Moving"
            : "Pass"
        : v.last?.seat === v.turn
          ? "Roll again"
          : "Roll dice";
  if (v.game === "ten-pin-bowling") {
    const next = nextRoll(v.rows.find((p) => p.seat === v.turn)?.rolls ?? []);
    return v.attempt
      ? "Roll-off " + v.attempt
      : next && v.turn
        ? "Frame " + (next.frame + 1) + " · Ball " + (next.rollNo + 1)
        : "Final frames";
  }
  if (v.game === "dart-board")
    return v.attempt
      ? "Closest to bull · " + v.attempt
      : "Round " +
          v.round +
          " · Dart " +
          (v.turn === v.thrower ? Math.min(3, v.darts.length + 1) : 1);
  return "Rolls left · " + v.hand.rollsLeft;
}
export function recent(v: TurnView, name: (n: number) => string) {
  if (v.game === "crazy-eights") return lastMove(v, name);
  if (v.game === "ludo") {
    const p = v.last;
    if (!p) return "Roll 6 to start · Stars are safe";
    const who = name(p.seat);
    return (
      who +
      " · " +
      p.die +
      " · " +
      (p.triple
        ? "Three sixes!"
        : p.captured.length
          ? "Captured " +
            name(p.captured[0]!) +
            (p.captured.length > 1 ? " ×" + p.captured.length : "")
          : v.pending
            ? ludoMoves(v).length
              ? "Rolled"
              : "No move"
            : p.piece === null
              ? "Passed"
              : p.from < 0
                ? "Left the yard"
                : p.from + p.die === 57
                  ? "Home!"
                  : "Moved " + p.die)
    );
  }
  if (v.game === "ten-pin-bowling") {
    const p = v.last;
    if (!p) return "Four frames";
    const row = v.rows.find((r) => r.seat === p.seat)!;
    const regulation = !v.attempt || (v.attempt === 1 && v.rows.every((r) => r.tie === null));
    const spare =
      regulation &&
      nextRoll(row.rolls.slice(0, -1))?.fresh === false &&
      p.pins === p.before.filter(Boolean).length;
    return name(p.seat) + " · " + (spare ? "Spare!" : p.pins === 10 ? "Strike!" : p.pins + " down");
  }
  if (v.game === "dart-board") {
    const d = v.darts;
    return d.length
      ? name(v.thrower) +
          " · " +
          d.map((p) => p.value).join("  /  ") +
          (d.at(-1)?.bust ? " · Bust" : d.at(-1)?.finish ? " · Out!" : "")
      : "Finish on zero";
  }
  const p = v.choice;
  return p
    ? name(p.seat) + " · " + CLASSIC_SHEET.rows[p.row]?.name + " +" + p.points
    : "Score one row per turn";
}
