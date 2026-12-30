import type { ContestView } from "@repo/duo-protocol/table";
import { CLASSIC_SHEET, sheetScore } from "@web-games/two-player-core/games/10-dice-sheet";
import { nextRoll, totalOf } from "@web-games/two-player-core/games/79-ten-pin-bowling";
export type PlayProps<T extends ContestView = ContestView> = {
  view: T;
  send?: (a: unknown) => boolean;
  seq: number;
};
export function points(row: ContestView["rows"][number]) {
  return "left" in row
    ? row.left
    : "rolls" in row
      ? totalOf(row.rolls)
      : sheetScore(CLASSIC_SHEET, row.entries);
}
export function detail(v: ContestView) {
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
export function recent(v: ContestView, name: (n: number) => string) {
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
