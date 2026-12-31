import { z } from "zod";
import { boards } from "./boards";
import { chase, flip } from "./table";

const n = z.int().nonnegative();
const seat = z.enum(["p1", "p2"]);
const counts = z.strictObject({ p1: n, p2: n });
const base = { seq: n, scores: counts };
export const audience = z.discriminatedUnion("game", [
  z.strictObject({
    ...base,
    game: z.literal("pair-flip"),
    cards: flip.shape.cards,
    recent: z.array(n.max(19)).max(2),
  }),
  z.strictObject({
    ...base,
    game: z.literal("card-chase"),
    ...chase.pick({
      pawns: true,
      shown: true,
      shownBy: true,
      phase: true,
      extra: true,
      deckLeft: true,
      last: true,
    }).shape,
    played: chase.shape.discard.max(3),
  }),
  z.strictObject({
    ...base,
    game: z.literal("wall-dash"),
    ...boards[2].pick({ pawns: true, walls: true, wallsLeft: true, last: true }).shape,
  }),
  z.strictObject({
    ...base,
    game: z.literal("dot-bloom"),
    ...boards[3].pick({ owner: true, dots: true, last: true }).shape,
    bursts: n,
  }),
  z.strictObject({
    ...base,
    game: z.literal("backgammon"),
    ...boards[4].pick({ points: true, bar: true, remaining: true, roll: true }).shape,
    pips: counts,
    landing: z.union([n.max(23), z.literal("off")]).nullable(),
  }),
  z.strictObject({
    ...base,
    game: z.literal("dice-sheet-2"),
    ...boards[5].pick({ dice: true, held: true, rollsLeft: true, rolled: true, sheets: true })
      .shape,
    scored: z.strictObject({ seat, row: n.max(10) }).nullable(),
    changed: n.max(4).nullable(),
  }),
  z.strictObject({
    ...base,
    game: z.literal("shut-the-box"),
    ...boards[6].pick({ open: true, dice: true, stuck: true, phase: true }).shape,
    shut: z.strictObject({ seat, tiles: z.array(n.max(12)) }).nullable(),
  }),
]);
