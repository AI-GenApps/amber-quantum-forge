import type { Summary } from "@repo/duo-protocol/party";
import { expect, it } from "vitest";
import {
  displayName,
  outcome,
  peerLobby,
  ranked,
  roomStatus,
  roomTitle,
} from "../../two-player-shared/src/online/party/lobby/data";

const member = (seat: number) => ({
  seat,
  id: String(seat),
  epoch: 1,
  ready: false,
  online: true,
  until: 0,
});
const roster = { members: [member(1), member(3)], limit: 5 };
const summary: Summary = {
  cards: [
    {
      seat: 3,
      profile: { name: "WillowMoonlightRiver", avatar: "★", color: "sky" },
      wins: 3,
      losses: 5,
      draws: 1,
      streak: 1,
    },
    {
      seat: 1,
      profile: { name: "Maya", avatar: "☀", color: "coral" },
      wins: 5,
      losses: 3,
      draws: 1,
      streak: 0,
    },
  ],
  recent: [
    { game: "chess", winner: 3 },
    { game: "tic-tac-toe", winner: null },
  ],
};
it("maps seats to player IDs and keeps the newest result first", () => {
  const data = peerLobby(roster, summary);
  expect(data.headToHead).toEqual({ playerIds: ["1", "3"], wins: [5, 3], draws: 1 });
  expect(data.lastGame).toBe("chess");
  expect(data.recent.map((r) => outcome(r, data, "3"))).toEqual(["You won", "Draw"]);
  expect(roomTitle(data, "1")).toBe("You & WillowMoonlightRiver");
  expect(roomTitle(data, "3")).toBe("You & Maya");
});
it("handles an empty room and a guest waiting for profiles", () => {
  const empty = { cards: [], recent: [] };
  const alone = peerLobby({ members: [member(1)] }, empty);
  expect(roomTitle(alone, "1")).toBe("New room");
  expect(alone.headToHead).toBeNull();
  const data = peerLobby(roster, empty);
  expect(data.players.map(displayName)).toEqual(["Sun", "Moon"]);
  expect(data.lastGame).toBeNull();
  expect(data.recent).toEqual([]);
});
it("ranks by wins, ties by seat without reordering the roster", () => {
  const data = peerLobby(
    { members: [member(3), member(1), member(2), member(4), member(5)] },
    summary,
  );
  expect(data.headToHead).toBeNull();
  expect(ranked(data).map((p) => p.seat)).toEqual([1, 3, 2, 4, 5]);
  expect(data.players[0]?.seat).toBe(3);
  expect(roomStatus(data, { members: roster.members, limit: 5 }, false)).toBe("Room full");
});
it("preserves offline players and handles expired results and unconfirmed games", () => {
  const data = peerLobby(roster, summary);
  expect(roomStatus(data, roster, false)).toBe("");
  expect(roomStatus(data, roster, true)).toMatch(/Reconnecting/);
  expect(
    roomStatus(data, { ...roster, members: [member(1), { ...member(3), online: false }] }, false),
  ).toBe("WillowMoonlightRiver is reconnecting…");
  expect(roomStatus(data, { ...roster, ended: true }, false)).toMatch(/Match ended/);
  expect(outcome({ game: "chess", source: "disputed", winnerId: null }, data, "1")).toBe(
    "Disputed",
  );
  expect(peerLobby({ members: [member(1)] }, summary).recent).toHaveLength(1);
});
