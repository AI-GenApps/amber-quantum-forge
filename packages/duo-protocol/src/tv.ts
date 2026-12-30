import { z } from "zod";
import { boards } from "./boards";
import { contest } from "./contest";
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
export const publicBoard = z.union([boards[0], boards[1]]);
export type PublicBoard = z.infer<typeof publicBoard>;
const seat = z.int().min(1).max(5);
const amount = z.int().nonnegative();
const card = amount.max(51);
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
        reveal: z.strictObject({ pair: z.tuple([card, card]), label: z.string() }).optional(),
      }),
    )
    .min(2)
    .max(5),
});
export const publicFeed = z.discriminatedUnion("game", [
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
        : v.game === "crazy-eights"
          ? v.hand === null && v.drawn === null
          : v.game !== "housie" || v.ticket === null,
  ),
});
export const tvFrame = z.strictObject({
  title: z.string(),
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
  scores: z.array(z.number()).optional(),
  board: publicBoard.optional(),
  last: z
    .strictObject({
      game: choice,
      winner: z.string().nullable(),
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
      board: publicBoard.optional(),
    })
    .optional(),
});
export type TvFrame = z.infer<typeof tvFrame>;
