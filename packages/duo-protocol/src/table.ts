import { contest, contestAction } from "./contest";
import { contests } from "./games";

export {
  type ContestView,
  charadesCategories,
  contest,
  contestAction,
  impostorCategories,
} from "./contest";

import { z } from "zod";
import { boardActions, boards } from "./boards";
import { tables } from "./games";

const n = z.int().nonnegative(),
  seat = z.enum(["p1", "p2"]),
  no = z.null(),
  bool = z.boolean(),
  player = z.int().min(1).max(5);
const both = <T extends z.ZodType>(value: T) => z.strictObject({ p1: value, p2: value });
const ship = z.strictObject({
  row: n.max(7),
  col: n.max(7),
  length: n.min(2).max(4),
  horizontal: bool,
});
const shot = z.strictObject({ cell: n.max(63), result: z.enum(["hit", "miss", "sunk"]) });
const pair = { you: seat, turn: seat };
const fleet = z.strictObject({
  ...pair,
  phase: z.enum(["placement", "shooting"]),
  winner: seat.nullable(),
  placed: both(bool),
  fleet: z.array(ship).length(4).nullable(),
  incoming: z.array(shot).max(64),
  shots: z.array(shot).max(64),
  sunk: z.array(ship).max(4),
  last: z.strictObject({ seat, shot }).nullable(),
});
const exchange = z.strictObject({ question: n, answer: bool });
const deduction = z
  .strictObject({
    ...pair,
    firstSeat: seat,
    phase: z.enum(["pick", "ask", "answered", "over"]),
    layout: z.array(n),
    secret: n.nullable(),
    rivalPicked: bool,
    asked: z.array(exchange),
    askedOfMe: z.array(exchange),
    candidates: z.array(n),
    guess: z.strictObject({ seat, face: n }).nullable(),
    winner: seat.nullable(),
    reveal: both(n).nullable(),
  })
  .refine((v) => v.phase === "over" || !v.reveal);
const symbol = n.max(9);
export const flip = z.strictObject({
  ...pair,
  cards: z
    .array(
      z.discriminatedUnion("state", [
        z.strictObject({ state: z.literal("down") }),
        z.strictObject({ state: z.literal("up"), symbol }),
        z.strictObject({ state: z.literal("claimed"), symbol, owner: seat }),
      ]),
    )
    .length(20),
  first: n.nullable(),
  mismatch: z.tuple([n, n]).nullable(),
  pairs: both(n),
  pairsLeft: n,
  attempts: n,
  history: z.array(z.strictObject({ pos: n, symbol, attempt: n })),
});
const tile = n.max(27),
  hand = z.array(tile).max(28),
  numbers = z.array(n.max(6)).max(7);
export const dominoes = z.strictObject({
  you: seat,
  turn: seat.nullable(),
  phase: z.enum(["play", "summary", "over"]),
  deal: n.min(1).max(9),
  starter: seat,
  hand,
  rival: hand.nullable(),
  sizes: both(n),
  stock: n.max(14),
  chain: z.array(z.strictObject({ tile, flip: bool })).max(28),
  opening: tile,
  missing: both(numbers),
  scores: both(n),
  last: z
    .strictObject({ seat, kind: z.enum(["lay", "draw", "pass"]), tile: tile.nullable() })
    .nullable(),
  result: z
    .strictObject({
      winner: seat.nullable(),
      points: n,
      reason: z.enum(["out", "blocked"]),
      pips: both(n),
    })
    .nullable(),
  winner: z.union([seat, z.literal("draw"), no]),
});
const tint = n.max(87),
  color = n.max(3),
  tints = z.array(tint).max(88);
export const tintTwist = z.strictObject({
  you: seat,
  turn: seat.nullable(),
  phase: z.enum(["play", "summary", "over"]),
  deal: n.min(1).max(7),
  starter: seat,
  hand: tints,
  rival: tints.nullable(),
  sizes: both(n),
  pile: n.max(87),
  played: tints,
  color,
  drawn: tint.nullable(),
  scores: both(n),
  last: z
    .strictObject({
      seat,
      kind: z.enum(["lay", "draw", "pass"]),
      card: tint.nullable(),
      color: color.nullable(),
      added: n.max(3),
    })
    .nullable(),
  result: z
    .strictObject({
      winner: seat.nullable(),
      points: n,
      reason: z.enum(["out", "stuck"]),
      left: both(n),
    })
    .nullable(),
  winner: z.union([seat, z.literal("draw"), no]),
});
const card40 = n.max(39),
  cards40 = z.array(card40).max(3),
  points = n.max(15),
  envidoWord = z.enum(["envido", "real", "falta"]),
  word = z.enum(["envido", "real", "falta", "truco"]);
export const truco = z.strictObject({
  rules: z.enum(["ar", "br"]),
  you: seat,
  turn: seat.nullable(),
  winner: seat.nullable(),
  phase: z.enum(["play", "summary", "over"]),
  step: z.enum(["eleven", "play", "envido", "truco"]),
  // Long matches of one-point hands stay well under this.
  deal: n.min(1).max(60),
  starter: seat,
  target: points,
  hand: cards40,
  sizes: both(n.max(3)),
  table: both(cards40),
  tricks: z.array(z.enum(["p1", "p2", "tie"])).max(3),
  vira: card40.nullable(),
  value: n.min(1).max(12),
  raise: z.strictObject({ by: seat, to: n.max(12) }).nullable(),
  chain: z.array(envidoWord).max(4),
  asker: seat.nullable(),
  can: z.array(word).max(4),
  mine: n.max(33).nullable(),
  envido: z
    .strictObject({
      kind: z.enum(["won", "refused"]),
      winner: seat,
      points,
      said: both(n.max(33).nullable()),
      cards: z.array(card40).max(2),
    })
    .nullable(),
  scores: both(points),
  last: z
    .strictObject({
      seat,
      kind: z.enum(["throw", "say", "yes", "no", "leave"]),
      word: word.nullable(),
      to: n.max(12).nullable(),
    })
    .nullable(),
  result: z.strictObject({ winner: seat.nullable(), points: n.max(12) }).nullable(),
});
const card = z.union([
  z.strictObject({ kind: z.enum(["back", "swap", "launch"]) }),
  z.strictObject({ kind: z.literal("step"), steps: n }),
]);
export const chase = z.strictObject({
  ...pair,
  phase: z.enum(["draw", "move"]),
  pawns: both(z.array(n)),
  shown: card.nullable(),
  shownBy: seat.nullable(),
  deckLeft: n,
  discard: z.array(card),
  extra: bool,
  draws: both(n),
  last: z
    .strictObject({
      seat,
      card,
      kind: z.enum(["move", "swap", "pass"]),
      pawn: n.nullable(),
      from: n,
      to: n,
      bumped: n.nullable(),
    })
    .nullable(),
  winner: z.union([seat, z.literal("draw"), no]),
});
const cards = z.array(n.max(51));
export const poker = z.strictObject({
  board: cards.max(5),
  pot: n,
  players: z
    .array(
      z.strictObject({
        seat: player,
        chips: n,
        paid: n,
        folded: bool,
        cards: cards.max(2),
        won: n,
      }),
    )
    .min(2)
    .max(5),
  bet: z.strictObject({ call: n, canRaise: bool, min: n, max: n }).nullable(),
});
export const rummy = z.strictObject({
  you: seat,
  turn: seat.nullable(),
  winner: z.enum(["p1", "p2", "draw"]).nullable(),
  phase: z.enum(["play", "summary", "over"]),
  step: z.enum(["take", "drop"]),
  deal: n.min(1).max(10),
  starter: seat,
  hand: z.array(card40).max(8),
  sizes: both(n.max(8)),
  stock: n.max(25),
  pile: z.array(card40).max(40),
  taken: card40.nullable(),
  known: z.array(card40).max(8),
  canClose: z.array(card40).max(8),
  turns: n,
  renewed: bool,
  scores: both(n.max(50)),
  last: z
    .strictObject({
      seat,
      kind: z.enum(["stock", "pile", "drop", "close"]),
      card: card40.nullable(),
    })
    .nullable(),
  result: z
    .strictObject({
      closer: seat.nullable(),
      kind: z.enum(["close", "seven", "run", "stock"]),
      groups: both(z.array(z.array(card40).max(7)).max(2)),
      laid: z.array(card40).max(7),
      loose: both(z.array(card40).max(7)),
      change: both(z.number().int().min(-70).max(10)),
    })
    .nullable(),
});
export const tableView = z.strictObject({
  game: z.enum([...tables, ...contests]),
  seq: n,
  turn: player.nullable(),
  winner: player.nullable(),
  view: z.union([
    contest,
    poker,
    flip,
    deduction,
    fleet,
    chase,
    dominoes,
    tintTwist,
    truco,
    rummy,
    ...boards,
  ]),
});
export const move = z.strictObject({
  type: z.literal("move"),
  revision: n,
  generation: n,
  seq: n,
  action: z.union([
    contestAction,
    ...boardActions,
    z.enum(["fold", "call"]),
    n.max(5000),
    z.strictObject({ flip: n.max(19) }),
    z.strictObject({ kind: z.literal("fleet"), ships: z.array(ship).length(4) }),
    z.strictObject({ kind: z.literal("fire"), cell: n.max(63) }),
    z.strictObject({ kind: z.enum(["guess", "pick"]), face: n }),
    z.strictObject({ kind: z.literal("ask"), question: n }),
    z.strictObject({ kind: z.literal("done") }),
    z.strictObject({ type: z.literal("draw") }),
    z.strictObject({ type: z.literal("pass") }),
    z.strictObject({ type: z.literal("next") }),
    z.strictObject({ type: z.literal("lay"), tile, end: z.enum(["left", "right"]) }),
    z.strictObject({ type: z.literal("lay"), card: tint, color: color.optional() }),
    z.strictObject({ type: z.literal("throw"), card: card40 }),
    z.strictObject({ type: z.literal("say"), word }),
    z.strictObject({ type: z.literal("reply"), yes: bool }),
    z.strictObject({ type: z.literal("leave") }),
    z.strictObject({ type: z.literal("take"), from: z.enum(["stock", "pile"]) }),
    z.strictObject({ type: z.literal("drop"), card: card40 }),
    z.strictObject({ type: z.literal("close"), card: card40 }),
    z.strictObject({ type: z.literal("move"), pawn: n }),
    z.strictObject({ type: z.literal("swap"), pawn: n, rival: n }),
  ]),
});
export type Move = z.infer<typeof move>;
export type TableView = z.infer<typeof tableView>;
