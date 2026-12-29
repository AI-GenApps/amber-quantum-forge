import { frame, profile, version } from "@repo/duo-protocol";
import { expect, it } from "vitest";
import { Room } from "../../two-player-shared/src/online/room";
import { invitation, scanArea } from "../../two-player-shared/src/online/Scanner";

it("keeps standings per room and counts streaks and draws across games", () => {
  const room = new Room();
  room.record("reversi", "p1");
  room.record("mancala", "p1");
  expect(room.standings.streak).toBe(2);
  room.record("tic-tac-toe", "draw");
  expect(room.standings.streak).toBe(0);
  for (let i = 0; i < 4; i++) room.record("palm-slap", "p2");
  expect(room.standings).toMatchObject({ p1: 2, p2: 4, draws: 1, streak: -4 });
  expect(room.standings.recent).toHaveLength(5);
  expect(new Room().standings.recent).toEqual([]);
});
it("only accepts invitations for this game origin", () => {
  const invite = "a".repeat(64) + "." + "b".repeat(64);
  const valid = location.origin + "/#join=" + invite;
  expect(invitation(valid)).toBe(invite);
  expect(invitation(valid.replace("/#", "/join#"))).toBe(invite);
  expect(invitation(valid.replace("/#", "/other#"))).toBeNull();
  for (const bad of [
    "https://example.org/#join=" + invite,
    valid + "x",
    valid.replace("/#", "/?a=b#"),
    invite,
  ])
    expect(invitation(bad)).toBeNull();
});
it("validates peer profiles and room snapshots before use", () => {
  const me = { name: "Player", avatar: "★", color: "gold" };
  const hello = {
    type: "hello",
    version,
    generation: 0,
    games: ["mancala"],
    profile: me,
    room: { game: null, paused: false, standings: new Room().standings },
  };
  expect(frame.safeParse(hello).success).toBe(true);
  expect(frame.safeParse({ ...hello, room: { ...hello.room, game: "poker" } }).success).toBe(false);
  for (const name of ["", "a".repeat(21), "<img>", "https://bad"])
    expect(profile.safeParse({ ...me, name }).success).toBe(false);
});
it("decodes the square visible inside the camera guide after rotation", () => {
  expect(
    scanArea(
      1920,
      1080,
      { width: 540, height: 540, left: 0, top: 0 },
      { left: 60, top: 120, width: 360 },
    ),
  ).toEqual({ x: 540, y: 240, size: 720 });
  expect(
    scanArea(
      1080,
      1920,
      { width: 540, height: 540, left: 0, top: 0 },
      { left: 120, top: 60, width: 360 },
    ),
  ).toEqual({ x: 240, y: 540, size: 720 });
});
