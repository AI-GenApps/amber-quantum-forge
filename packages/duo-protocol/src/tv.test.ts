import { expect, it } from "vitest";
import { savedAuth, savedCommand } from "./saved-party";
import { publicFeed, tvAction, tvCode, tvFrame, viewAuth } from "./tv";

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
it("accepts only public Poker fields and reveals only contested final hands", () => {
  const frame = {
    title: "Room",
    members: [],
    players: [1, 2],
    waiting: [],
    live: true,
    paused: false,
    game: "poker",
    turn: 1,
  };
  const player = { seat: 1, chips: 980, stake: 20, won: 0, last: "Call" };
  const reveal = { pair: [1, 2], label: "One pair" };
  const poker = {
    community: [3, 4, 5, 6, 7],
    pot: 40,
    dealer: 1,
    players: [player, { ...player, seat: 2 }],
  };
  expect(tvFrame.safeParse({ ...frame, poker }).success).toBe(true);
  for (const patch of [
    { deck: [3] },
    { players: [player, { ...player, reveal }] },
    { players: [player, { ...player, cards: [1, 2] }] },
  ])
    expect(tvFrame.safeParse({ ...frame, poker: { ...poker, ...patch } }).success).toBe(false);
  const last = {
    game: "poker",
    winner: "Sun",
    players: [1, 2],
    remaining: 19000,
    poker: {
      ...poker,
      players: [
        { ...player, reveal },
        { ...player, seat: 2, reveal: { ...reveal, pair: [8, 9] } },
      ],
    },
  };
  expect(tvFrame.safeParse({ ...frame, live: false, game: null, last }).success).toBe(true);
  last.poker.players[0]!.last = "Fold";
  expect(tvFrame.safeParse({ ...frame, live: false, game: null, last }).success).toBe(false);
});
it("limits public feeds to complete, public race positions", () => {
  const board = { seats: [1, 3], turn: 3, move: 2, die: 6, winner: null, positions: [2, 8] };
  const feed = { game: "snakes-ladders", board };
  expect(publicFeed.safeParse(feed).success).toBe(true);
  expect(publicFeed.safeParse({ ...feed, game: "poker" }).success).toBe(false);
  for (const extra of [
    { positions: [1] },
    { positions: [-1, 8] },
    { die: 0 },
    { move: 0 },
    { turn: 2 },
    { winner: 1 },
    { positions: [100, 100], winner: 3 },
    { seed: 123 },
  ]) {
    expect(publicFeed.safeParse({ ...feed, board: { ...board, ...extra } }).success).toBe(false);
  }
});

it("allow-lists contest seats, dice and score entries on live and final screens", () => {
  const view = {
    game: "dice-sheet",
    sheetId: "classic",
    order: [1, 3],
    turn: 1,
    winner: null,
    seats: [1, 3],
    attempt: 0,
    rows: [1, 3].map((seat) => ({ seat, entries: Array(13).fill(null) })),
    hand: {
      values: [1, 1, 1, 2, 6],
      held: [true, false, true, false, false],
      rollsLeft: 1,
      sides: 6,
    },
    choice: null,
  };
  const base = {
    title: "Room",
    members: [],
    players: view.seats,
    waiting: [],
    live: true,
    paused: false,
    game: view.game,
    turn: 1,
  };
  const contest = { seq: 3, view };
  expect(tvFrame.safeParse({ ...base, contest }).success).toBe(true);
  for (const patch of [
    { seats: [1, 1] },
    { order: [4, 3] },
    { turn: 2 },
    { hand: { ...view.hand, values: [0, 1, 1, 2, 7] } },
    { rows: view.rows.map((p) => ({ ...p, hash: "private" })) },
  ]) {
    expect(
      tvFrame.safeParse({ ...base, contest: { ...contest, view: { ...view, ...patch } } }).success,
    ).toBe(false);
  }
  const last = {
    game: view.game,
    winner: "Sun",
    remaining: 19999,
    players: view.seats,
    contest: { seq: 125, view: { ...view, order: [1], turn: null, winner: 1 } },
  };
  expect(tvFrame.safeParse({ ...base, game: null, live: false, turn: null, last }).success).toBe(
    true,
  );
  expect(
    tvFrame.safeParse({
      ...base,
      game: null,
      live: false,
      turn: null,
      last: { ...last, contest: { ...last.contest, secret: "private" } },
    }).success,
  ).toBe(false);
});
