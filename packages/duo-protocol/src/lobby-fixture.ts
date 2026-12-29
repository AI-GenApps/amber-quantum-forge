import type { LobbyData } from "./saved-party";

const a = "a".repeat(64),
  b = "b".repeat(64),
  c = "c".repeat(64);
const totals = { wins: 0, losses: 0, draws: 0, streak: 0 };
const first = {
  id: a,
  seat: 1,
  profile: { name: "Maya", avatar: "☀", color: "gold" },
  totals,
} as const;
const third = {
  id: c,
  seat: 3,
  profile: { name: "Alex", avatar: "♥", color: "mint" },
  totals,
} as const;
const empty: LobbyData = {
  type: "standings",
  settings: { eligible: [b], seats: { [a]: 1, [b]: 2 } },
  sequence: 1,
  ownerId: a,
  hostId: a,
  lastPlayedAt: null,
  expiresAt: 1800000000000,
  lastGame: null,
  players: [first, { id: b, seat: 2, profile: { name: "Lee", avatar: "★", color: "sky" }, totals }],
  headToHead: { playerIds: [a, b], wins: [0, 0], draws: 0 },
  recent: [],
};
const pair: LobbyData = {
  ...empty,
  sequence: 2,
  lastGame: "chess",
  lastPlayedAt: empty.expiresAt - 7776000000,
  players: empty.players.map((p) => ({ ...p, totals: { ...totals, draws: 1 } })),
  headToHead: { playerIds: [a, b], wins: [0, 0], draws: 1 },
  recent: [
    {
      ordinal: 1,
      matchId: "d".repeat(64),
      status: "saved",
      game: "chess",
      playerIds: [a, b],
      winnerId: null,
      source: "table",
      finishedAt: empty.expiresAt - 7776000000,
    },
  ],
};
const group: LobbyData = {
  ...pair,
  settings: { eligible: [b, c], seats: { [a]: 1, [b]: 2, [c]: 3 } },
  sequence: 3,
  headToHead: null,
  players: [...pair.players, third],
};
const replacement: LobbyData = {
  ...pair,
  settings: { eligible: [c], seats: { [a]: 1, [c]: 2 } },
  sequence: 5,
  players: [first, { ...third, seat: 2 }],
  headToHead: { playerIds: [a, c], wins: [0, 0], draws: 0 },
  recent: [],
};
export const lobbyFixture = { empty, pair, group, replacement };
