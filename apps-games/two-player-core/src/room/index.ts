export {
  actCharades,
  type CharadesWord,
  charadesView,
  newCharades,
  tickCharades,
  validCharades,
} from "./charades";
export { answerQuiz, newQuiz, quizView, tickQuiz, validQuiz } from "./quiz";

import { type EightsAction, newEights, playEight } from "./eights";
import type { newQuiz } from "./quiz";

export { eightsView, matchesEight, validEights } from "./eights";
export {
  actImpostor,
  type ImpostorWord,
  impostorView,
  newImpostor,
  tickImpostor,
  validImpostor,
} from "./impostor";

import { newHousie } from "./housie";

export { callNumber, claim, eligible, housieView, validHousie } from "./housie";

import { newLudo, resolveLudo, rollLudo } from "./ludo";

export { ludoMoves, resolveLudo } from "./ludo";

import type { Rng } from "@web-games/kit";
import { CLASSIC_SHEET, type DiceAction, scoreRow, sheetScore } from "../games/10-dice-sheet";
import {
  applyDart,
  DARTS_PER_TURN,
  initDart,
  MAX_ROUNDS,
  MIN_DRAG,
  START_SCORE,
  SUDDEN_ATTEMPTS,
  suddenStart,
} from "../games/23-dart-board";
import {
  downPins,
  FULL_RACK,
  isRollSwipe,
  nextRoll,
  playRoll,
  ROLL_OFF_ATTEMPTS,
  type RollAction,
  rollParams,
  standingAfter,
  totalOf,
} from "../games/79-ten-pin-bowling";
import { hasRolled, rollHand, startHand, toggleHold } from "../kits/card";

type DartInput = {
  type: "dart";
  dx: number;
  dy: number;
  travel: number;
  held: number;
  age: number;
};
type Dart = { x: number; y: number; value: number; bust: boolean; finish: boolean };
type Shot = { seat: number; before: boolean[]; swipe: RollAction; pins: number };
type Choice = { seat: number; row: number; points: number; dice: number[]; held: boolean[] };
type Game = "crazy-eights" | "housie" | "ludo" | "ten-pin-bowling" | "dart-board" | "dice-sheet";
export function newContest(game: Game, seats: number[], rng: Rng) {
  if (game === "crazy-eights") return newEights(seats, rng);
  if (game === "housie") return newHousie(seats, rng);
  if (game === "ludo") return newLudo(seats);
  const common = {
    seats,
    turn: seats[0] as number | null,
    winner: null as number | null,
    attempt: 0,
    order: [...seats],
  };
  if (game === "ten-pin-bowling")
    return {
      ...common,
      game,
      rows: seats.map((seat) => ({ seat, rolls: [] as number[], tie: null as number | null })),
      standing: Array.from(FULL_RACK),
      last: null as Shot | null,
    } as const;
  if (game === "dart-board")
    return {
      ...common,
      game,
      rows: seats.map((seat) => ({
        seat,
        left: START_SCORE as number,
        finish: null as number | null,
        tie: null as number | null,
      })),
      round: 1 as number,
      start: START_SCORE as number,
      phase: phase(rng),
      darts: [] as Dart[],
      thrower: seats[0]!,
    } as const;
  return {
    ...common,
    game,
    sheetId: "classic",
    rows: seats.map((seat) => ({
      seat,
      entries: CLASSIC_SHEET.rows.map(() => null as number | null),
    })),
    hand: startHand(),
    choice: null as Choice | null,
  } as const;
}
function phase(rng: Rng) {
  return { x: rng.float(0, 2 * Math.PI), y: rng.float(0, 2 * Math.PI) };
}
type Mutable<T> = { -readonly [K in keyof T]: T[K] };

export * from "./sketch";
export type Contest =
  | ReturnType<typeof import("./sketch").newSketch>
  | Mutable<ReturnType<typeof newContest>>
  | ReturnType<typeof newQuiz>
  | ReturnType<typeof import("./impostor").newImpostor>
  | ReturnType<typeof import("./charades").newCharades>;
type Bowling = Extract<Contest, { game: "ten-pin-bowling" }>;
type Darts = Extract<Contest, { game: "dart-board" }>;
type Dice = Extract<Contest, { game: "dice-sheet" }>;
function next(c: Contest) {
  return c.order[c.order.indexOf(c.turn!) + 1];
}
function rank(c: Contest, values: number[], attempts: number) {
  const best = Math.max(...values);
  c.order = c.order.filter((_, i) => values[i] === best);
  if (c.order.length === 1 || c.attempt >= attempts) {
    c.turn = null;
    c.winner = c.order.length === 1 ? c.order[0]! : null;
  } else {
    c.attempt++;
    c.turn = c.order[0]!;
    for (const p of c.rows) if ("tie" in p) p.tie = null;
  }
}
export function recordPins(c: Bowling, pins: number, standing: boolean[]) {
  const player = c.rows.find((p) => p.seat === c.turn)!;
  c.standing = [...FULL_RACK];
  if (c.attempt) player.tie = pins;
  else {
    player.rolls.push(pins);
    const roll = nextRoll(player.rolls);
    if (roll?.rollNo) {
      if (!roll.fresh) c.standing = standing;
      return;
    }
  }
  const following = next(c);
  if (following) c.turn = following;
  else if (!c.attempt && nextRoll(player.rolls)) c.turn = c.order[0]!;
  else
    rank(
      c,
      c.order.map((seat) => {
        const p = c.rows.find((v) => v.seat === seat)!;
        return c.attempt ? p.tie! : totalOf(p.rolls);
      }),
      ROLL_OFF_ATTEMPTS,
    );
}
export function aimDart(c: Darts, a: DartInput, rng: Rng) {
  const player = c.rows.find((p) => p.seat === c.turn)!;
  const prior = c.thrower === c.turn ? c.darts : [];
  const base = initDart({
    rng,
    seed: 0,
    firstSeat: "p1",
    mode: "friend",
    level: null,
    options: {},
  });
  const state = applyDart(
    {
      ...base,
      phases: [c.phase],
      phaseTick: a.age,
      press: a,
      turnStart: c.start,
      dartNo: prior.length,
      remaining: { p1: player.left, p2: START_SCORE },
      sudden: c.attempt ? suddenStart(c.attempt) : null,
    },
    "p1",
    { type: "release" },
  );
  const dart = state.throws[0]!;
  const { x, y, value, bust, finish } = dart;
  c.thrower = player.seat;
  c.darts = [...prior, { x, y, value, bust, finish }];
  c.phase = phase(rng);
  player.left = state.remaining.p1;
  if (finish) player.finish = value;
  if (c.attempt) player.tie = dart.dist;
  if (!c.attempt && !bust && !finish && c.darts.length < DARTS_PER_TURN) return;
  const following = next(c);
  if (following) c.turn = following;
  else if (c.attempt || c.rows.some((p) => p.finish !== null)) {
    rank(
      c,
      c.order.map((seat) => {
        const p = c.rows.find((v) => v.seat === seat)!;
        return c.attempt ? -p.tie! : (p.finish ?? -1);
      }),
      SUDDEN_ATTEMPTS,
    );
  } else if (c.round === MAX_ROUNDS)
    rank(
      c,
      c.rows.map((p) => -p.left),
      0,
    );
  else {
    c.round++;
    c.turn = c.order[0]!;
  }
  c.start = c.rows.find((p) => p.seat === c.turn)?.left ?? 0;
}
function dice(c: Dice, a: DiceAction, rng: Rng) {
  const h = c.hand;
  if (a.type === "roll" && h.rollsLeft > 0) {
    c.hand = rollHand(h, rng);
    return true;
  }
  if (!hasRolled(h)) return false;
  if (
    a.type === "hold" &&
    h.rollsLeft > 0 &&
    Number.isInteger(a.die) &&
    a.die >= 0 &&
    a.die < h.values.length
  ) {
    c.hand = toggleHold(h, a.die);
    return true;
  }
  const p = c.rows.find((p) => p.seat === c.turn)!;
  if (a.type !== "score" || p.entries[a.row] !== null) return false;
  const points = scoreRow(CLASSIC_SHEET, a.row, h.values);
  p.entries[a.row] = points;
  c.choice = { seat: p.seat, row: a.row, points, dice: [...h.values], held: [...h.held] };
  c.hand = startHand();
  if (c.rows.every((v) => !v.entries.includes(null)))
    rank(
      c,
      c.rows.map((v) => sheetScore(CLASSIC_SHEET, v.entries)),
      0,
    );
  else c.turn = next(c) ?? c.order[0]!;
  return true;
}
export function playContest(
  c: Contest,
  a: EightsAction | RollAction | DartInput | DiceAction | { type: "piece"; piece: number },
  rng: Rng,
) {
  if (c.turn === null) return false;
  if (a.type === "play" || a.type === "draw" || a.type === "pass")
    return c.game === "crazy-eights" && playEight(c, a, rng);
  if (c.game === "crazy-eights") return false;
  if (c.game === "ludo")
    return a.type === "piece"
      ? resolveLudo(c, a.piece)
      : a.type === "roll" && !("dx" in a) && !c.pending && rollLudo(c, rng.range(1, 6));
  if (a.type === "piece") return false;
  if (c.game === "dice-sheet") return a.type !== "dart" && !("dx" in a) && dice(c, a, rng);
  if (c.game === "dart-board") {
    if (
      a.type !== "dart" ||
      a.travel < MIN_DRAG ||
      a.travel < Math.hypot(a.dx, a.dy) ||
      a.held > a.age
    )
      return false;
    aimDart(c, a, rng);
    return true;
  }
  if (a.type !== "roll" || !("dx" in a) || !isRollSwipe(a)) return false;
  const { sim } = playRoll(c.standing, rollParams(a), rng);
  const pins = downPins(sim).length;
  c.last = { seat: c.turn, before: c.standing, swipe: a, pins };
  recordPins(c, pins, standingAfter(sim));
  return true;
}
export { applyInk, clear, fullCanvas, undo } from "./ink";
