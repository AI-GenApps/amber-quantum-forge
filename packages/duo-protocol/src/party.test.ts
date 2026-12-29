import { expect, it } from "vitest";
import { auth, frame, introduction, manifest, parse, support } from "./party";

it("limits party membership and rejects forged or incompatible frames", () => {
  const valid = { ...support, type: "auth", secret: "a".repeat(64) };
  expect(auth.safeParse(valid).success).toBe(true);
  for (const extra of [{ version: "duo-1.2" }, { adapter: 0 }, { game: "poker" }, { seat: 1 }])
    expect(auth.safeParse({ ...valid, ...extra }).success).toBe(false);
  const roll = {
    game: manifest.game,
    type: "roll",
    revision: 1,
    generation: 1,
    epoch: 1,
    seq: 1,
    move: 0,
  };
  for (const extra of [{ die: 6 }, { move: -1 }, { seat: 1 }, { game: "poker" }, { seq: Infinity }])
    expect(frame.safeParse({ ...roll, ...extra }).success).toBe(false);
  expect(parse(frame, " ".repeat(4097))).toBeNull();
  for (let count = 1; count <= 6; count++) {
    const seats = Array.from({ length: count }, (_, i) => i + 1);
    const snapshot = {
      ...roll,
      type: "snapshot",
      you: 1,
      ack: 0,
      board: { seats, turn: 1, positions: seats.map(() => 0), move: 0, die: 0, winner: null },
    };
    const { move, ...view } = snapshot;
    expect(frame.safeParse(view).success).toBe(count >= 2 && count <= 5);
    expect(frame.safeParse({ ...view, you: 6 }).success).toBe(false);
  }
});
it("keeps introductions separate from auth and validates player input", () => {
  const profile = { name: "River", avatar: "★", color: "sky" };
  const msg = { type: "introduce", profile };
  expect(introduction.safeParse(msg).success).toBe(true);
  expect(
    introduction.safeParse({ ...msg, profile: { ...profile, name: "<script>" } }).success,
  ).toBe(false);
  expect(
    auth.safeParse({ ...support, type: "auth", secret: "a".repeat(64), profile }).success,
  ).toBe(false);
});
