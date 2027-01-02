import { type ContestGame, isContest, isTurnless, type TableGame } from "@repo/duo-protocol/games";
import type { ContentLanguage, TrucoRules } from "@repo/duo-protocol/saved-party";
import { contestAction, type Move, tableView } from "@repo/duo-protocol/table";
import { createRng } from "@web-games/kit/rng";
import { core as chase } from "@web-games/two-player-core/games/1-card-chase";
import { core as faces } from "@web-games/two-player-core/games/2-mystery-faces";
import { core as g6 } from "@web-games/two-player-core/games/6-wall-dash";
import { core as g10 } from "@web-games/two-player-core/games/10-dice-sheet";
import { destination, core as g26 } from "@web-games/two-player-core/games/26-backgammon";
import { core as flip } from "@web-games/two-player-core/games/35-pair-flip";
import { core as g45 } from "@web-games/two-player-core/games/45-checkers";
import { core as g64 } from "@web-games/two-player-core/games/64-dot-bloom";
import { core as g74 } from "@web-games/two-player-core/games/74-chess";
import { core as g89 } from "@web-games/two-player-core/games/89-dice-sheet-2";
import { core as g92 } from "@web-games/two-player-core/games/92-shut-the-box";
import { core as fleet } from "@web-games/two-player-core/games/96-fleet-hunt";
import { core as animals } from "@web-games/two-player-core/games/97-animal-quiz";
import { deal, limits, play, street, type Table } from "@web-games/two-player-core/games/116-poker";
import { core as dominoes } from "@web-games/two-player-core/games/122-dominoes";
import { core as tintTwist } from "@web-games/two-player-core/games/123-tint-twist";
import { core as gomoku } from "@web-games/two-player-core/games/124-gomoku";
import { core as truco } from "@web-games/two-player-core/games/127-truco";
import { core as rummy } from "@web-games/two-player-core/games/128-rummy";
import type { GameCore } from "@web-games/two-player-core/match";
import {
  actCharades,
  actImpostor,
  answerQuiz,
  type Contest,
  charadesView,
  claim,
  eightsView,
  housieView,
  impostorView,
  newCharades,
  newContest,
  newImpostor,
  newQuiz,
  newSketch,
  playContest,
  quizView,
  sketchView,
} from "@web-games/two-player-core/room";
import charadesWords from "./charades-words.json";
import impostorWords from "./impostor-words.json";
import questions from "./questions.generated.json";
import words from "./sketch-words.generated.json";
import type { Highlight } from "./tv-table";
export const cores: Record<Exclude<TableGame, "poker">, GameCore<unknown, unknown, unknown>> = {
  "wall-dash": g6,
  "dice-sheet": g10,
  backgammon: g26,
  checkers: g45,
  "dot-bloom": g64,
  chess: g74,
  "dice-sheet-2": g89,
  "shut-the-box": g92,
  "pair-flip": flip,
  "mystery-faces": faces,
  "animal-quiz": animals,
  "fleet-hunt": fleet,
  "card-chase": chase,
  dominoes,
  "tint-twist": tintTwist,
  gomoku,
  truco,
  rummy,
};
function random(max: number) {
  const bound = 2 ** 32 - (2 ** 32 % max);
  const word = new Uint32Array(1);
  do {
    crypto.getRandomValues(word);
  } while (word[0]! >= bound);
  return word[0]! % max;
}
function shuffle<T>(input: readonly T[]) {
  const result = [...input];
  for (let i = result.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
function generator() {
  return { ...createRng(random(2 ** 32)), shuffle };
}
export type Round = {
  highlight?: Highlight;
  seq: number;
  seats: number[];
  winner: number | null;
  turn: number | null;
} & (
  | { game: ContestGame; state: Contest; contest: true; autoAt?: number }
  | { game: "poker"; state: Table }
  | { game: Exclude<TableGame, "poker">; state: unknown }
);
export function start(
  game: TableGame | ContestGame,
  seats: number[],
  generation: number,
  saved = false,
  used: string[] = [],
  content: ContentLanguage = "en",
  truco: TrucoRules = "ar",
): Round {
  const rng = generator();
  const first = (generation - 1) % seats.length;
  const base = { seq: 0, seats, winner: null, turn: seats[first]! };
  if (isContest(game) && (saved || game !== "dice-sheet")) {
    const order = seats.slice(first).concat(seats.slice(0, first));
    return {
      ...base,
      turn: isTurnless(game) ? null : base.turn,
      game,
      seats: order,
      state:
        game === "sketch-guess"
          ? newSketch(order, rng, words, used)
          : game === "quiz-night"
            ? newQuiz(order, rng, questions, used)
            : game === "impostor"
              ? newImpostor(order, rng, impostorWords, used, content)
              : game === "charades"
                ? newCharades(order, rng, charadesWords, used, content)
                : newContest(game, order, rng),
      contest: true,
    };
  }
  if (game === "poker") {
    const order = seats.slice(first).concat(seats.slice(0, first));
    const state = deal(order.map(String), rng, false, 0, 1);
    return { ...base, game, state, seats: order, turn: order[state.turn]! };
  }
  const state = cores[game].init({
    rng,
    seed: random(2 ** 32),
    mode: "friend",
    level: null,
    options: game === "truco" ? { rules: truco } : {},
    firstSeat: first ? "p2" : "p1",
  });
  return { ...base, game, state };
}
function boundedFlip(state: unknown) {
  const flipState = state as ReturnType<typeof flip.init>;
  return { ...flipState, history: flipState.history.slice(-128) };
}
/** Keeps the alarm on the deadline that the state holds itself. */
export function settle(t: Extract<Round, { contest: true }>) {
  const deadline = "deadline" in t.state ? t.state.deadline : undefined;
  if (deadline) t.autoAt = deadline;
  else delete t.autoAt;
}
export function advance(t: Round, seat: number, c: Move, arrival = Date.now()) {
  if ("contest" in t && t.state.game === "impostor") {
    const a = contestAction.safeParse(c.action).data;
    if (
      (a?.type !== "seen" && a?.type !== "said" && a?.type !== "vote" && a?.type !== "name") ||
      c.seq > t.seq ||
      !actImpostor(t.state, seat, a, arrival)
    )
      return false;
    settle(t);
    t.seq++;
    return true;
  }
  if ("contest" in t && t.state.game === "charades") {
    const a = contestAction.safeParse(c.action).data;
    if (
      (a?.type !== "begin" &&
        a?.type !== "skip" &&
        a?.type !== "got" &&
        a?.type !== "resume" &&
        a?.type !== "credit") ||
      c.seq > t.seq ||
      !actCharades(t.state, seat, a, arrival)
    )
      return false;
    settle(t);
    t.seq++;
    return true;
  }
  if ("contest" in t && t.state.game === "quiz-night") {
    const a = contestAction.safeParse(c.action).data;
    if (
      a?.type !== "answer" ||
      c.seq > t.seq ||
      !t.autoAt ||
      !answerQuiz(t.state, seat, a.question, a.choice, t.autoAt - arrival)
    )
      return false;
    t.seq++;
    return true;
  }
  if ("contest" in t && t.state.game === "housie") {
    const a = contestAction.safeParse(c.action).data;
    if (a?.type !== "claim" || c.seq > t.seq || !claim(t.state, seat, a.prize)) return false;
    t.winner = t.state.winner;
    if (t.state.ended) delete t.autoAt;
    t.seq++;
    return true;
  }
  if (t.turn !== seat || c.seq !== t.seq) return false;
  const rng = generator();
  const a = c.action;
  if (typeof a === "object" && "type" in a && a.type === "shut") a.tiles.sort((a, b) => a - b);
  if ("contest" in t) {
    const action = contestAction.safeParse(a).data;
    if (
      !action ||
      action.type === "answer" ||
      action.type === "claim" ||
      action.type === "seen" ||
      action.type === "said" ||
      action.type === "vote" ||
      action.type === "name" ||
      action.type === "begin" ||
      action.type === "skip" ||
      action.type === "got" ||
      action.type === "resume" ||
      action.type === "credit" ||
      !playContest(t.state, action, rng)
    )
      return false;
    t.turn = t.state.turn;
    t.winner = t.state.winner;
  } else if (t.game === "poker") {
    if (typeof a === "number") {
      const bet = limits(t.state);
      if (!bet.canRaise || a < bet.min || a > bet.max) return false;
    } else if (a !== "fold" && a !== "call") return false;
    t.state = play(t.state, a, rng);
    while (!t.state.settled && t.state.turn < 0) t.state = street(t.state);
    t.turn = t.seats[t.state.turn] ?? null;
    if (t.state.settled) {
      const best = Math.max(...t.state.players.map((p) => p.chips));
      const leaders = t.state.players.filter((p) => p.chips === best);
      t.winner = leaders.length === 1 ? Number(leaders[0]?.name) : null;
    }
  } else {
    const core = cores[t.game],
      who = seat === t.seats[0] ? "p1" : "p2";
    if (core.actor(t.state) !== who || typeof a !== "object") return false;
    if (t.game === "fleet-hunt") {
      if (!("kind" in a) || !(a.kind === "fleet" || a.kind === "fire")) return false;
    } else if (t.game === "card-chase") {
      if (
        !("type" in a) ||
        !(a.type === "draw" || a.type === "swap" || (a.type === "move" && "pawn" in a))
      )
        return false;
    } else if (
      !core.legalActions?.(t.state, who).some((x) => JSON.stringify(x) === JSON.stringify(a))
    )
      return false;
    if (!core.isLegal(t.state, who, a)) return false;
    if ("type" in a && ["backgammon", "dice-sheet-2", "shut-the-box"].includes(t.game)) {
      if (t.game === "backgammon" && a.type === "move" && "from" in a)
        t.highlight = { landing: destination(who, a.from, a.die) ?? "off" };
      if (t.game === "dice-sheet-2" && a.type === "score")
        t.highlight = { scored: { seat: who, row: a.row } };
      if (t.game === "dice-sheet-2" && a.type === "hold") t.highlight = { changed: a.die };
      if (t.game === "shut-the-box" && a.type === "shut")
        t.highlight = { shut: { seat: who, tiles: a.tiles } };
      if (a.type === "roll") delete t.highlight;
    }
    t.state = core.apply(t.state, who, a, { rng });
    if (t.game === "pair-flip") t.state = boundedFlip(t.state);
    const result = core.outcome(t.state),
      next = core.actor(t.state);
    t.turn = result ? null : t.seats[next === "p1" ? 0 : 1]!;
    if (result && result.winner !== "draw") t.winner = t.seats[result.winner === "p1" ? 0 : 1]!;
  }
  t.seq++;
  return true;
}
export function contestView(t: Extract<Round, { contest: true }>, seat?: number) {
  if (t.state.game === "sketch-guess") return sketchView(t.state, seat);
  if (t.state.game === "quiz-night") return quizView(t.state, t.autoAt, seat);
  if (t.state.game === "crazy-eights") return eightsView(t.state, seat);
  if (t.state.game === "impostor") return impostorView(t.state, seat);
  if (t.state.game === "charades") return charadesView(t.state, seat);
  return t.state.game === "housie" ? housieView(t.state, seat) : t.state;
}
export function project(t: Round, seat?: number) {
  if ("contest" in t && seat === undefined)
    return tableView.parse({
      game: t.game,
      turn: t.turn,
      winner: t.winner,
      seq: t.seq,
      view: contestView(t),
    });
  if (!seat) throw Error("Not seated");
  if (!t.seats.includes(seat)) throw Error("Not seated");
  const { game, turn, winner, seq } = t;
  const base = { game, turn, winner, seq };
  if ("contest" in t) return tableView.parse({ ...base, view: contestView(t, seat) });
  if (t.game !== "poker") {
    if (t.game === "chess") {
      const { position, keys, hashes, ...rest } = g74.view(
        t.state as ReturnType<typeof g74.init>,
        seat === t.seats[0] ? "p1" : "p2",
      );
      return tableView.parse({
        ...base,
        view: {
          ...rest,
          plies: keys.length,
          position: {
            ...position,
            board: Array.from(position.board),
            kings: Array.from(position.kings),
            rooks: Array.from(position.rooks),
          },
        },
      });
    }
    const view = cores[t.game].view(
      t.game === "pair-flip" ? boundedFlip(t.state) : t.state,
      seat === t.seats[0] ? "p1" : "p2",
    );
    return tableView.parse({ ...base, view });
  }
  const { board, settled, players } = t.state;
  const show = settled && players.filter((p) => !p.folded).length > 1;
  return tableView.parse({
    ...base,
    view: {
      board,
      pot: players.reduce((sum, p) => sum + p.paid, 0),
      bet: turn === seat ? limits(t.state) : null,
      players: players.map(({ chips, folded, cards, paid, won }, i) => ({
        seat: t.seats[i],
        chips,
        folded,
        paid,
        won,
        cards: t.seats[i] === seat || (show && !folded) ? cards : [],
      })),
    },
  });
}
export function promoteSeat(t: Round, prior: number) {
  const replace = (n: number) => (n === prior ? 1 : n);
  t.seats = t.seats.map(replace);
  if (t.turn === prior) t.turn = 1;
  if (t.winner === prior) t.winner = 1;
  if (!("contest" in t)) return;
  const c = t.state;
  c.seats = t.seats;
  c.order = c.order.map(replace);
  if (c.game === "housie") c.prizes = c.prizes.map((n) => (n === null ? null : replace(n)));
  else if (
    c.game !== "sketch-guess" &&
    c.game !== "quiz-night" &&
    c.game !== "impostor" &&
    c.game !== "charades"
  )
    c.turn = t.turn;
  c.winner = t.winner;
  for (const row of c.rows) row.seat = replace(row.seat);
  if (c.game === "dart-board") c.thrower = replace(c.thrower);
  else if (c.game === "dice-sheet") {
    if (c.choice) c.choice.seat = replace(c.choice.seat);
  } else if ("last" in c && c.last) {
    c.last.seat = replace(c.last.seat);
    if (c.game === "ludo") c.last.captured = c.last.captured.map(replace);
  }
}
