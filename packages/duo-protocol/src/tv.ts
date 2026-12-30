import { z } from "zod";
import { boards } from "./boards";
import { choice } from "./party-v2";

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
  scores: z.array(z.number()).optional(),
  board: publicBoard.optional(),
  last: z
    .strictObject({
      game: choice,
      winner: z.string().nullable(),
      players: z.array(seat.nullable()),
      remaining: z.number(),
      board: publicBoard.optional(),
    })
    .optional(),
});
export type TvFrame = z.infer<typeof tvFrame>;
