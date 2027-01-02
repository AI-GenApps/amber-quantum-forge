import { z } from "zod";
import { audience } from "./audience";
import { boards } from "./boards";
import { contest } from "./contest";
import { scores, views } from "./index";
import { board, choice } from "./party-v2";

export const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const tvCode = z.string().regex(/^[2-9A-HJKMNP-Z]{6}$/);
const id = z.string().regex(/^[a-f0-9]{64}$/);
export const viewAuth = z.strictObject({ type: z.literal("view"), secret: id });
export const tvAction = z.union([
  z.strictObject({ code: tvCode, replace: id.optional() }),
  z.strictObject({ disconnect: id }),
  z.strictObject({ check: z.literal(true) }),
]);
export const publicBoard = z.union([boards[0], boards[1], audience]);
export type Audience = z.infer<typeof audience>;
export type PublicBoard = z.infer<typeof publicBoard>;
const seat = z.int().min(1).max(5);
const amount = z.int().nonnegative();
const card = amount.max(51);
/** Codes for a shown hand. Each screen says them in its own language. */
export const pokerHands = [
  "High card",
  "One pair",
  "Two pair",
  "Three of a kind",
  "Straight",
  "Flush",
  "Full house",
  "Four of a kind",
  "Straight flush",
  "Royal flush",
] as const;
const poker = z.strictObject({
  community: z.array(card).max(5),
  pot: amount,
  dealer: seat,
  players: z
    .array(
      z.strictObject({
        seat,
        chips: amount,
        stake: amount,
        won: amount,
        last: z.enum(["", "SB", "BB", "Fold", "Call", "Check", "Raise", "Bet", "All in"]),
        reveal: z
          .strictObject({ pair: z.tuple([card, card]), label: z.enum(pokerHands) })
          .optional(),
      }),
    )
    .min(2)
    .max(5),
});
const pair = {
  seats: z.tuple([seat, seat]).refine(([a, b]) => a !== b),
  move: amount,
  round: amount.min(1).max(5),
  scores,
};
export const phoneBoard = z.discriminatedUnion("game", [
  z.strictObject({
    game: z.literal("tic-tac-toe"),
    board: z.strictObject({
      ...pair,
      lastCell: amount.max(8).optional(),
      view: views["tic-tac-toe"].omit({ you: true }),
    }),
  }),
  z.strictObject({
    game: z.literal("four-in-a-row"),
    board: z.strictObject({ ...pair, view: views["four-in-a-row"].omit({ you: true }) }),
  }),
  z.strictObject({
    game: z.literal("super-tic-tac-toe"),
    board: z.strictObject({ ...pair, view: views["super-tic-tac-toe"].omit({ you: true }) }),
  }),
  z.strictObject({
    game: z.literal("reversi"),
    board: z.strictObject({ ...pair, view: views["reversi"].omit({ you: true }) }),
  }),
  z.strictObject({
    game: z.literal("mancala"),
    board: z.strictObject({ ...pair, view: views["mancala"].omit({ you: true }) }),
  }),
  z.strictObject({
    game: z.literal("dots-and-boxes"),
    board: z.strictObject({ ...pair, view: views["dots-and-boxes"].omit({ you: true }) }),
  }),
  z.strictObject({
    game: z.literal("bubble-nim"),
    board: z.strictObject({ ...pair, view: views["bubble-nim"].omit({ you: true }) }),
  }),
]);
export type PhoneBoard = z.infer<typeof phoneBoard>;
export const publicFeed = z.discriminatedUnion("game", [
  ...phoneBoard.options,
  z.strictObject({
    game: z.literal("snakes-ladders"),
    board: board.refine(
      (b) =>
        b.move > 0 &&
        b.die > 0 &&
        b.positions.filter((n) => n === 100).length === Number(b.winner !== null),
    ),
  }),
]);
export type PublicFeed = z.infer<typeof publicFeed>;
const publicContest = z.strictObject({
  seq: amount,
  view: contest.refine((v) =>
    v.game === "sketch-guess"
      ? !v.choices.length && (v.phase === "reveal" || v.phase === "result" || v.word === null)
      : v.game === "quiz-night"
        ? v.mine === null
        : v.game === "impostor"
          ? v.card === null && v.mine === null && !v.options.length
          : v.game === "charades"
            ? v.card === null
            : v.game === "crazy-eights"
              ? v.hand === null && v.drawn === null
              : v.game !== "housie" || v.ticket === null,
  ),
});
export const tvFrame = z.strictObject({
  title: z.string(),
  stream: z.string().optional(),
  members: z
    .array(
      z.strictObject({
        seat,
        name: z.string(),
        online: z.boolean(),
        ready: z.boolean(),
        wins: z.int(),
      }),
    )
    .max(5),
  players: z.array(seat),
  waiting: z.array(seat),
  game: choice.nullable(),
  live: z.boolean(),
  paused: z.boolean(),
  turn: seat.nullable(),
  poker: poker.refine((p) => p.players.every((m) => !m.reveal && !m.won)).optional(),
  contest: publicContest.optional(),
  race: board.optional(),
  phone: phoneBoard.optional(),
  lastCell: amount.max(8).optional(),
  scores: z.array(z.number()).optional(),
  board: publicBoard.optional(),
  last: z
    .strictObject({
      game: choice,
      winner: z.string().nullable(),
      /** The winner has left the room, so there is no name: not a draw. */
      formerWinner: z.boolean().optional(),
      players: z.array(seat.nullable()),
      remaining: z.number(),
      poker: poker
        .refine((p) => {
          const live = p.players.filter((m) => m.last !== "Fold");
          const show = live.length > 1;
          return (
            (!show || p.community.length === 5) &&
            p.players.every((m) => !!m.reveal === (show && m.last !== "Fold"))
          );
        })
        .optional(),
      contest: publicContest.optional(),
      race: board.optional(),
      phone: phoneBoard.optional(),
      lastCell: amount.max(8).optional(),
      board: publicBoard.optional(),
    })
    .optional(),
});
export type TvFrame = z.infer<typeof tvFrame>;
