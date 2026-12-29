import { expect, it } from "vitest";
import { lobbyFixture } from "./lobby-fixture";
import { auth, command, event, parse, support } from "./party";
import { savedAuth, savedCommand, savedEvent, savedSupport } from "./saved-party";

it("separates saved clients and rejects unknown fields, oversized frames and fabricated totals", () => {
  const first = lobbyFixture.empty.players[0];
  if (!first) throw Error("Missing host");
  const { id: secret, profile } = first;
  const legacy = { ...support, type: "auth", secret };
  const saved = { ...legacy, ...savedSupport, profile };
  expect(auth.safeParse(legacy).success).toBe(true);
  expect(savedAuth.safeParse(saved).success).toBe(true);
  expect(auth.safeParse(saved).success).toBe(false);
  expect(savedAuth.safeParse(legacy).success).toBe(false);
  for (const fixture of Object.values(lobbyFixture)) {
    expect(savedEvent.parse(fixture)).toEqual(fixture);
    expect(event.safeParse(fixture).success).toBe(false);
  }
  const finish = { type: "finish", game: "tic-tac-toe", matchId: secret, winnerId: null };
  expect(savedCommand.parse(finish)).toEqual(finish);
  expect(command.safeParse(finish).success).toBe(false);
  for (const bad of [
    { ...finish, totals: {} },
    { ...finish, winnerId: "1" },
    { type: "unknown" },
    { type: "leave" },
    { type: "profile", profile, id: secret },
  ])
    expect(savedCommand.safeParse(bad).success).toBe(false);
  expect(parse(savedCommand, JSON.stringify(finish) + " ".repeat(50000), 50000)).toBeNull();
});
