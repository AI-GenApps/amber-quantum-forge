import type { Rng } from "@web-games/kit";
import type { GameCore, Seat } from "../../match";
import { best, rank, suit } from "./hands";
import { type Action, at, deal, finished, limits, play, street, type Table } from "./table";

export type { Action };
export { best, rank, suit };
export const meta = {
  id: 116,
  slug: "poker",
  name: "Midnight Hold’em",
  arch: "CD",
  hasBot: true,
  minTouchPoints: 1,
} as const;
const animals = ["Fox", "Owl", "Lion", "Turtle", "Monkey"];
const index = (seat: Seat) => (seat === "p1" ? 0 : 1);
function actor(t: Table) {
  if (t.settled) return finished(t) ? null : "p1";
  return t.turn === 0 ? "p1" : t.turn === 1 ? "p2" : null;
}
function view(t: Table, you: number) {
  const reveal = t.settled && t.players.filter((p) => !p.folded).length > 1;
  const players = t.players.map((p, i) => ({
    ...p,
    cards: !p.folded && (reveal || (you === i && i === t.turn)) ? p.cards : [],
  }));
  const max = Math.max(...players.map((p) => p.chips));
  return {
    players,
    board: t.board,
    turn: t.turn,
    hand: t.hand,
    limit: t.limit,
    dealer: t.dealer,
    settled: t.settled,
    done: finished(t),
    leaders: players.filter((p) => p.chips === max),
    solo: t.solo,
    serial: t.serial,
    lastSeat: t.lastSeat,
    price: t.price,
    ready: t.wait === 0,
    options: t.turn === you ? limits(t) : null,
  };
}
export type View = ReturnType<typeof view>;
function choose(v: View, rng: Rng, level: number): Action {
  const p = v.players[v.turn],
    o = v.options;
  if (!p || !o) throw new Error("Poker bot has no turn");
  const [a = 0, b = 0] = p.cards;
  const strength = v.board.length
    ? Math.min(1, best([...v.board, ...p.cards]).type * 0.21 + Math.max(rank(a), rank(b)) / 55)
    : rank(a) === rank(b)
      ? 0.63 + rank(a) / 45
      : (rank(a) + rank(b)) / 37 + (suit(a) === suit(b) ? 0.1 : 0);
  const bold =
    p.name === "Lion"
      ? 0.16
      : p.name === "Turtle"
        ? -0.16
        : p.name === "Monkey"
          ? rng.float(-0.32, 0.32)
          : 0;
  const value = strength + bold + rng.float(-1, 1) * (0.35 - 0.09 * level);
  const pot = v.players.reduce((sum, q) => sum + q.paid, 0);
  const pressure = o.call / (pot + o.call);
  const bluff = rng.chance(p.name === "Fox" ? 0.16 : 0.035);
  if (o.canRaise && (bluff || (value > 0.68 && rng.chance(0.62))))
    return Math.min(o.max, Math.max(o.min, v.price + Math.ceil(pot / 20) * 10));
  if (o.call && value < 0.09 + pressure * (p.name === "Owl" ? 1.25 : 1) && !bluff) return "fold";
  return "call";
}
export const core: GameCore<Table, Action, View> = {
  id: "116-poker",
  kind: "realtime",
  match: { maxRounds: 1, pointsToWin: 1, countdownTicks: 1, roundEndTicks: 1 },
  init({ options, rng, mode, level }) {
    const solo = mode === "bot";
    const seats = options.seats === 5 ? 5 : options.seats === 2 && !solo ? 2 : 4;
    const names = solo ? ["You"] : ["Red", "Blue"];
    return deal(
      [...names, ...rng.shuffle(animals).slice(0, seats - names.length)],
      rng,
      solo,
      level ?? Number(options.difficulty ?? 2),
      options.tournament ? Infinity : 5,
    );
  },
  actor,
  isLegal(t, seat, a) {
    if (actor(t) !== seat) return false;
    if (t.settled) return a === "next";
    if (t.wait) return false;
    const o = limits(t);
    return (
      a === "call" ||
      a === "fold" ||
      (typeof a === "number" && Number.isInteger(a) && o.canRaise && a >= o.min && a <= o.max)
    );
  },
  apply: (t, _, a, { rng }) => play(t, a, rng),
  step(t, { rng }) {
    if (t.settled) return t;
    if (t.wait) return { ...t, wait: t.wait - 1 };
    if (t.turn < 0) return street(t);
    if (t.turn < 2) return t;
    return play(t, choose(view(t, t.turn), rng.fork("cpu-" + t.serial), t.level), rng);
  },
  bot: { pick: (v, rng, level) => (v.ready ? choose(v, rng, level) : null) },
  outcome(t) {
    if (!finished(t)) return null;
    const first = at(t, 0),
      second = at(t, 1);
    const leaders = t.players.filter((p) => p.chips === Math.max(...t.players.map((q) => q.chips)));
    return {
      winner:
        leaders.length !== 1
          ? "draw"
          : leaders[0] === first
            ? "p1"
            : leaders[0] === second || t.solo
              ? "p2"
              : "draw",
    };
  },
  view: (t, s) => view(t, index(s)),
};
export { deal, limits, play, street, type Table } from "./table";
