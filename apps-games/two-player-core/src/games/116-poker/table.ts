import type { Rng } from "@web-games/kit";
import { best } from "./hands";

export interface Player {
  name: string;
  chips: number;
  bet: number;
  paid: number;
  acted: number;
  folded: boolean;
  cards: number[];
  last: string;
  won: number;
}
export interface Table {
  players: Player[];
  board: number[];
  deck: number[];
  dealer: number;
  turn: number;
  price: number;
  raise: number;
  hand: number;
  limit: number;
  level: number;
  solo: boolean;
  wait: number;
  serial: number;
  lastSeat: number;
  settled: boolean;
}
export type Action = "fold" | "call" | "next" | number;
export function at(t: Table, i: number) {
  const p = t.players[i];
  if (!p) throw new Error("Missing poker seat " + i);
  return p;
}
function after(t: Table, i: number, test: (p: Player) => boolean) {
  for (let j = 1; j <= t.players.length; j++) {
    const n = (i + j) % t.players.length;
    if (test(at(t, n))) return n;
  }
  return -1;
}
function pay(p: Player, amount: number) {
  const paid = Math.min(amount, p.chips);
  p.chips -= paid;
  p.bet += paid;
  p.paid += paid;
}
const active = (p: Player) => !p.folded && p.chips > 0;
export const finished = (t: Table) =>
  t.settled && (t.hand >= t.limit || t.players.filter((p) => p.chips).length === 1);
export function limits(t: Table) {
  const p = at(t, t.turn);
  const max = p.chips + p.bet;
  const call = Math.min(p.chips, t.price - p.bet);
  const min = Math.min(max, t.price + t.raise);
  const canRaise =
    max > t.price &&
    (p.acted < 0 || t.price - p.acted >= t.raise) &&
    t.players.some((q) => q !== p && active(q));
  return { max, min, call, canRaise };
}
function settle(t: Table) {
  t.settled = true;
  t.turn = -1;
  t.wait = 0;
  const live = t.players.filter((p) => !p.folded);
  const hands = t.players.map((p) => best([...p.cards, ...t.board]));
  const levels = [...new Set(t.players.map((p) => p.paid))].sort((a, b) => a - b);
  let prior = 0;
  for (const level of levels) {
    const paid = t.players.filter((p) => p.paid >= level);
    const amount = paid.length * (level - prior);
    prior = level;
    if (!amount) continue;
    if (paid.length === 1) {
      const p = paid[0];
      if (p) {
        p.chips += amount;
        p.paid -= amount;
      }
      continue;
    }
    const eligible = live.length === 1 ? live : live.filter((p) => p.paid >= level);
    const score = (p: Player) => hands[t.players.indexOf(p)]?.score ?? 0;
    const top = Math.max(...eligible.map(score));
    const winners = eligible.filter((p) => score(p) === top);
    let odd = amount % winners.length;
    for (let j = 1; j <= t.players.length; j++) {
      const p = at(t, (t.dealer + j) % t.players.length);
      if (winners.includes(p)) {
        const win = Math.floor(amount / winners.length) + (odd-- > 0 ? 1 : 0);
        p.won += win;
        p.chips += win;
      }
    }
  }
}
function advance(t: Table, from: number) {
  if (t.players.filter((p) => !p.folded).length === 1) {
    settle(t);
    return;
  }
  const many = t.players.filter(active).length > 1;
  t.turn = after(t, from, (p) => active(p) && (p.bet < t.price || (many && p.acted < 0)));
  if (t.turn >= 0) {
    t.wait = 42;
    return;
  }
  if (t.board.length === 5) {
    settle(t);
    return;
  }
  t.wait = 50;
}
export function street(t: Table): Table {
  const n = t.board.length ? 1 : 3;
  const next = {
    ...t,
    board: [...t.board, ...t.deck.slice(1, n + 1)],
    deck: t.deck.slice(n + 1),
    price: 0,
    raise: 20,
    lastSeat: -1,
    serial: t.serial + 1,
    players: t.players.map((p) => ({ ...p, bet: 0, acted: -1, last: active(p) ? "" : p.last })),
  };
  advance(next, next.dealer);
  return next;
}
export function deal(
  names: string[],
  rng: Rng,
  solo: boolean,
  level: number,
  limit: number,
  previous?: Table,
): Table {
  const deck = rng.shuffle(Array.from({ length: 52 }, (_, i) => i));
  const players = names.map((name, i) => {
    const chips = previous?.players[i]?.chips ?? 1000;
    return {
      name,
      chips,
      bet: 0,
      paid: 0,
      acted: -1,
      folded: !chips,
      cards: chips ? deck.splice(0, 2) : [],
      last: chips ? "" : "Out",
      won: 0,
    };
  });
  const t: Table = {
    players,
    deck,
    board: [],
    dealer: 0,
    turn: 0,
    price: 20,
    raise: 20,
    hand: (previous?.hand ?? 0) + 1,
    limit,
    solo,
    level,
    settled: false,
    wait: 0,
    serial: (previous?.serial ?? 0) + 1,
    lastSeat: -1,
  };
  t.dealer = after(t, previous?.dealer ?? -1, active);
  const small = players.filter(active).length === 2 ? t.dealer : after(t, t.dealer, active);
  const big = after(t, small, active);
  pay(at(t, small), 10);
  pay(at(t, big), 20);
  at(t, small).last = "SB";
  at(t, big).last = "BB";
  if (players.filter(active).length <= 1) t.price = Math.max(...players.map((p) => p.bet));
  advance(t, big);
  return t;
}
export function play(t: Table, action: Action, rng: Rng) {
  if (action === "next")
    return deal(
      t.players.map((p) => p.name),
      rng,
      t.solo,
      t.level,
      t.limit,
      t,
    );
  const next = {
    ...t,
    players: t.players.map((p) => ({ ...p })),
    serial: t.serial + 1,
    lastSeat: t.turn,
  };
  const p = at(next, t.turn);
  if (action === "fold") {
    p.folded = true;
    p.last = "Fold";
  } else {
    const amount = action === "call" ? limits(t).call : action - p.bet;
    pay(p, amount);
    p.last = !p.chips
      ? "All in"
      : action === "call"
        ? amount
          ? "Call"
          : "Check"
        : t.price
          ? "Raise"
          : "Bet";
    if (p.bet > t.price) {
      next.raise = Math.max(t.raise, p.bet - t.price);
      next.price = p.bet;
    }
    p.acted = next.price;
  }
  advance(next, t.turn);
  return next;
}
