import { z } from "zod";

const n = z.int().nonnegative(),
  seat = n.min(1).max(5),
  pin = n.max(10),
  rack = z.array(z.boolean()).length(10);
const offset = z.number().min(-4096).max(4096);
const swipe = z.strictObject({
  type: z.literal("roll"),
  x: z.number().min(-15).max(15),
  dx: offset,
  dy: offset.negative(),
  curve: z.number().min(-1).max(1),
  speed: z.number().min(250).max(400000),
});
const dart = z.strictObject({
  type: z.literal("dart"),
  dx: offset,
  dy: offset,
  travel: z.number().min(6).max(6000),
  held: n.max(480),
  age: n.max(5184000),
});
const roll = z.strictObject({ type: z.literal("roll") });
const round = n.min(1).max(5);
export const impostorCategories = [
  "animals",
  "food",
  "places",
  "home",
  "clothes",
  "jobs",
  "travel",
  "nature",
  "sports",
  "tools",
] as const;
const secretWord = z.string().max(16);
export const charadesCategories = [
  "actions",
  "animals",
  "jobs",
  "sports",
  "things",
  "moments",
  "feelings",
] as const;
const number = n.min(1).max(10);
const actedWord = z.string().max(24);
export const contestAction = z.union([
  z.strictObject({ type: z.literal("answer"), question: n.min(1).max(10), choice: n.max(3) }),
  z.strictObject({ type: z.literal("draw") }),
  z.strictObject({ type: z.literal("pass") }),
  z.strictObject({ type: z.literal("play"), card: n.max(51), suit: n.max(3).optional() }),
  z.strictObject({ type: z.literal("claim"), prize: n.max(4) }),
  z.strictObject({ type: z.literal("piece"), piece: n.max(3) }),
  swipe,
  dart,
  roll,
  z.strictObject({ type: z.literal("hold"), die: n.max(4) }),
  z.strictObject({ type: z.literal("score"), row: n.max(12) }),
  z.strictObject({ type: z.literal("seen"), round }),
  z.strictObject({ type: z.literal("said"), round, step: n.max(9) }),
  z.strictObject({ type: z.literal("vote"), round, seat }),
  z.strictObject({ type: z.literal("name"), round, option: n.max(5) }),
  z.strictObject({ type: z.literal("begin"), number }),
  z.strictObject({ type: z.literal("skip"), number, skips: n.max(1) }),
  z.strictObject({ type: z.literal("got"), number }),
  z.strictObject({ type: z.literal("resume"), number }),
  z.strictObject({ type: z.literal("credit"), number, seat: seat.nullable() }),
]);
const seats = z.array(seat).min(2).max(5);
const base = {
  seats,
  turn: seat.nullable(),
  winner: seat.nullable(),
  attempt: n.max(3),
  order: z.array(seat).min(1).max(5),
};
const rows = <T extends z.ZodType>(v: T) => z.array(v).min(2).max(5);
const held = z.array(z.boolean()).length(5),
  dice = z.array(n.max(6)).length(5);
const spot = z.number().min(-55).max(55);
export const contest = z
  .discriminatedUnion("game", [
    z.strictObject({
      ...base,
      game: z.literal("sketch-guess"),
      turn: z.null(),
      round: n.min(1).max(10),
      drawer: seat,
      phase: z.enum(["waiting", "pick", "draw", "reveal", "result"]),
      remaining: n,
      choices: z.array(z.string().max(18)).max(3),
      word: z.string().max(18).nullable(),
      mask: z.string().max(18),
      skipped: z.boolean(),
      rows: rows(
        z.strictObject({ seat, points: n.max(10000), gain: n.max(1000), solved: z.boolean() }),
      ),
    }),
    z
      .strictObject({
        ...base,
        game: z.literal("quiz-night"),
        turn: z.null(),
        question: n.min(1).max(10),
        phase: z.enum(["ready", "open", "reveal", "result"]),
        duration: n.max(15000),
        remaining: n,
        category: z.string().max(16),
        q: z.string().max(90).nullable(),
        options: z.array(z.string().max(28)).max(4),
        answer: n.max(3).nullable(),
        mine: n.max(3).nullable(),
        rows: rows(
          z.strictObject({
            seat,
            points: n.max(10000),
            answered: z.boolean(),
            choice: n.max(3).nullable(),
            gain: n.max(1000),
          }),
        ),
      })
      .refine(
        (v) =>
          (v.phase === "ready"
            ? v.q === null && !v.options.length
            : v.q !== null && v.options.length === 4) &&
          (v.phase === "reveal" || v.phase === "result"
            ? v.answer !== null
            : v.answer === null && v.rows.every((r) => r.choice === null && !r.gain)),
      ),
    z
      .strictObject({
        ...base,
        game: z.literal("impostor"),
        turn: z.null(),
        phase: z.enum(["waiting", "look", "clues", "vote", "guess", "reveal", "result"]),
        round,
        rounds: n.min(4).max(5),
        category: z.enum(impostorCategories),
        duration: n.max(60000),
        remaining: n.max(60000),
        speaker: seat.nullable(),
        lap: n.min(1).max(2).nullable(),
        outcome: z.enum(["escaped", "named", "missed", "void"]).nullable(),
        impostor: seat.nullable(),
        word: secretWord.nullable(),
        rows: rows(
          z.strictObject({
            seat,
            points: n.max(15),
            gain: n.max(3),
            seen: z.boolean(),
            voted: z.boolean(),
            vote: seat.nullable(),
          }),
        ),
        /** The viewer's own card. A null word means the viewer is the impostor. */
        card: z.strictObject({ word: secretWord.nullable() }).nullable(),
        mine: seat.nullable(),
        options: z.array(secretWord).max(6),
      })
      .refine((v) => {
        const open = v.phase === "look" || v.phase === "clues" || v.phase === "vote";
        const shown = v.phase === "reveal" || v.phase === "result";
        const told = shown || v.phase === "guess";
        return (
          (v.impostor !== null) === told &&
          (v.word !== null) === shown &&
          (v.outcome !== null) === shown &&
          (v.speaker !== null) === (v.phase === "clues") &&
          (v.lap !== null) === (v.phase === "clues") &&
          (open || v.card === null) &&
          (v.mine === null || told || v.phase === "vote") &&
          (v.options.length === 0 || (v.phase === "guess" && v.options.length === 6)) &&
          v.rows.every((r) => (shown || !r.gain) && (told || r.vote === null))
        );
      }),
    z
      .strictObject({
        ...base,
        game: z.literal("charades"),
        turn: z.null(),
        phase: z.enum(["waiting", "ready", "act", "credit", "reveal", "result"]),
        number,
        turns: n.min(8).max(10),
        actor: seat,
        next: seat.nullable(),
        category: z.enum(charadesCategories),
        skips: n.max(2),
        duration: n.max(60000),
        remaining: n.max(60000),
        outcome: z.enum(["guessed", "missed", "absent"]).nullable(),
        guesser: seat.nullable(),
        word: actedWord.nullable(),
        rows: rows(z.strictObject({ seat, points: n.max(20), gain: n.max(2) })),
        /** Only the actor's own copy has the word before the reveal. */
        card: z.strictObject({ word: actedWord }).nullable(),
      })
      .refine((v) => {
        const revealed = v.phase === "reveal";
        const secret = v.phase === "ready" || v.phase === "act" || v.phase === "credit";
        return (
          (v.word !== null) === (revealed && v.outcome !== "absent") &&
          (v.outcome !== null) === revealed &&
          (v.guesser !== null) === (v.outcome === "guessed") &&
          (revealed || (v.next === null && v.rows.every((r) => !r.gain))) &&
          (secret || v.card === null)
        );
      }),
    z.strictObject({
      ...base,
      game: z.literal("crazy-eights"),
      top: n.max(51),
      suit: n.max(3),
      stock: n.max(51),
      hand: z.array(n.max(51)).max(51).nullable(),
      drawn: n.max(51).nullable(),
      last: z.strictObject({ seat, type: z.enum(["draw", "pass", "play"]) }).nullable(),
      rows: rows(z.strictObject({ seat, count: n.max(51), value: n.max(508).nullable() })),
    }),
    z.strictObject({
      ...base,
      game: z.literal("housie"),
      turn: z.null(),
      ended: z.boolean(),
      calls: z.array(n.min(1).max(90)).max(90),
      ticket: z.array(n.max(90)).length(27).nullable(),
      prizes: z.array(seat.nullable()).length(5),
      rows: rows(z.strictObject({ seat, points: n.max(7), hits: n.max(15) })),
    }),
    z.strictObject({
      ...base,
      game: z.literal("ludo"),
      seats: seats.max(4),
      pending: z.boolean(),
      rows: rows(
        z.strictObject({
          seat,
          corner: n.max(3),
          pieces: z.array(z.int().min(-1).max(57)).length(4),
        }),
      ),
      last: z
        .strictObject({
          seat,
          die: n.min(1).max(6),
          piece: n.max(3).nullable(),
          from: z.int().min(-1).max(56),
          captured: z.array(seat).max(12),
          triple: z.boolean(),
        })
        .nullable(),
    }),
    z.strictObject({
      ...base,
      game: z.literal("ten-pin-bowling"),
      rows: rows(z.strictObject({ seat, rolls: z.array(pin).max(9), tie: pin.nullable() })),
      standing: rack,
      last: z.strictObject({ seat, before: rack, swipe, pins: pin }).nullable(),
    }),
    z.strictObject({
      ...base,
      game: z.literal("dart-board"),
      rows: rows(
        z.strictObject({
          seat,
          left: n.max(301),
          finish: n.max(60).nullable(),
          tie: z.number().min(0).max(56).nullable(),
        }),
      ),
      round: n.min(1).max(12),
      start: n.max(301),
      phase: z.strictObject({ x: spot, y: spot }),
      thrower: seat,
      darts: z
        .array(
          z.strictObject({
            x: spot,
            y: spot,
            value: n.max(60),
            bust: z.boolean(),
            finish: z.boolean(),
          }),
        )
        .max(3),
    }),
    z.strictObject({
      ...base,
      game: z.literal("dice-sheet"),
      sheetId: z.literal("classic"),
      rows: rows(z.strictObject({ seat, entries: z.array(n.max(50).nullable()).length(13) })),
      hand: z.strictObject({ values: dice, held, rollsLeft: n.max(3), sides: z.literal(6) }),
      choice: z.strictObject({ seat, row: n.max(12), points: n.max(50), dice, held }).nullable(),
    }),
  ])
  .refine(
    (c) =>
      new Set(c.seats).size === c.seats.length &&
      c.rows.map((p) => p.seat).join() === c.seats.join() &&
      new Set(c.order).size === c.order.length &&
      c.order.every((v) => c.seats.includes(v)) &&
      (c.turn === null
        ? c.winner === (c.order.length === 1 ? c.order[0] : null)
        : c.order.includes(c.turn) && c.winner === null),
  );
export type ContestView = z.infer<typeof contest>;
