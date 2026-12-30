import { expect, it } from "vitest";
import { savedAuth, savedCommand } from "./saved-party";
import { tvAction, tvCode, tvFrame, viewAuth } from "./tv";

it("keeps viewer authorization separate from player messages", () => {
  const auth = { type: "view", secret: "a".repeat(64) };
  expect(viewAuth.safeParse(auth).success).toBe(true);
  for (const schema of [savedAuth, savedCommand, tvAction])
    expect(schema.safeParse(auth).success).toBe(false);
  expect(viewAuth.safeParse({ ...auth, invite: auth.secret }).success).toBe(false);
  expect(tvCode.safeParse("Z7K2MJ").success).toBe(true);
  for (const code of ["01IOUL", "AB", "ABCDEF1"])
    expect(tvCode.safeParse(code).success).toBe(false);
});
it("rejects private data even inside viewer frames", () => {
  const frame = {
    title: "Room",
    members: [],
    players: [],
    waiting: [],
    live: true,
    paused: false,
    game: "poker",
    turn: 1,
  };
  expect(tvFrame.parse(frame)).toEqual(frame);
  for (const extra of [
    { secret: "x" },
    { board: { cards: [] } },
    { members: [{ name: "A", seat: 1, ready: true, online: true, wins: 0, hash: "x" }] },
  ])
    expect(tvFrame.safeParse({ ...frame, ...extra }).success).toBe(false);
});
