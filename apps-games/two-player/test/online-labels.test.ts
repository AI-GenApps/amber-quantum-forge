import { expect, it } from "vitest";
import { matchResult, onlineNames } from "../../two-player-shared/src/online/names";
import {
  seatName,
  showOnlineSeats,
  sidePossessive,
  sideSays,
  turnText,
} from "../../two-player-shared/src/shell/seats";

for (const seat of ["p1", "p2"] as const) {
  it(
    "labels the current player, friend and result for " + seat + " without changing local play",
    () => {
      const other = seat === "p1" ? "p2" : "p1";
      const original = seatName(seat);
      const restore = showOnlineSeats(onlineNames(seat, "River"));
      try {
        expect(sideSays("friend", seat, "win", "wins")).toBe("You win");
        expect(sideSays("friend", other, "win", "wins")).toBe("River wins");
        expect(sidePossessive("friend", seat)).toBe("Your");
        expect(turnText("friend", seat, other)).toBe("River's turn");
        expect(matchResult({ scores: { p1: 3, p2: 1 }, winner: "p1" }, seat, "River")).toBe(
          seat === "p1" ? "You win! 3–1" : "River wins! 1–3",
        );
      } finally {
        restore();
      }
      expect(seatName(seat)).toBe(original);
    },
  );
}
