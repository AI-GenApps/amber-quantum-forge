import { expect, it } from "vitest";
import { lobbyFixture } from "./lobby-fixture";
import { auth, command, event, parse, support } from "./party";
import {
  createOffer,
  offeredCredentials,
  partyOffer,
  savedAuth,
  savedCommand,
  savedEvent,
  savedSupport,
} from "./saved-party";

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
it("requires match identity, consistent status, and scored recent results", () => {
  const saved = lobbyFixture.pair.recent[0];
  if (!saved) throw Error("Missing recent result");
  expect(saved).toMatchObject({
    status: "saved",
    matchId: expect.stringMatching(/^[a-f0-9]{64}$/),
  });
  const page = { type: "historyPage", requestId: saved.matchId, nextBefore: null };
  for (const status of ["pending", "unconfirmed", "disputed"]) {
    const r = { ...saved, status, source: status === "disputed" ? status : "unconfirmed" };
    expect(savedEvent.safeParse({ ...page, results: [r] }).success).toBe(true);
    expect(savedEvent.safeParse({ ...lobbyFixture.pair, recent: [r] }).success).toBe(false);
    expect(savedEvent.safeParse({ ...page, results: [{ ...saved, status }] }).success).toBe(false);
  }
  expect(
    savedEvent.safeParse({ ...page, results: [{ ...saved, matchId: undefined }] }).success,
  ).toBe(false);
});
it("negotiates creation separately from single-version requests", () => {
  expect(createOffer.parse(partyOffer)).toEqual(partyOffer);
  for (const versions of [[], ["party-2", "party-2"], ["party-5"]])
    expect(createOffer.safeParse({ ...partyOffer, versions }).success).toBe(false);
  const id = "a".repeat(64);
  const credentials = { room: id, secret: id, invite: id };
  expect(offeredCredentials.safeParse(credentials).success).toBe(false);
  for (const version of partyOffer.versions)
    expect(offeredCredentials.parse({ ...credentials, version }).version).toBe(version);
});
it("accepts Housie and Ludo selection and suggestions only in saved rooms", () => {
  for (const game of [
    "sketch-guess",
    "quiz-night",
    "crazy-eights",
    "housie",
    "ludo",
    "impostor",
    "charades",
  ])
    for (const type of ["select", "suggest"]) {
      const request = { type, game, revision: 1, generation: 0 };
      expect(savedCommand.safeParse(request).success).toBe(true);
      expect(command.safeParse(request).success).toBe(false);
    }
});
