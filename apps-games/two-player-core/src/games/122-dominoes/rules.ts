import type { Rng } from "@web-games/kit";
import { otherSeat, type Seat } from "../../match/seats";
import type { InitContext, RoundOutcome } from "../../match/types";
import { has, pips, TILES } from "./tiles";
import type { DealResult, DominoesAction, DominoesState, DominoesView, End, Link } from "./types";

export const HAND = 7;
export const TARGET = 30;
export const DEALS = 9;

const shuffled = (rng: Rng) => rng.shuffle(TILES.map((_, id) => id));

function dealt(
  rng: Rng,
  carry: Pick<DominoesState, "mode" | "deal" | "starter" | "scores">,
): DominoesState {
  const pile = shuffled(rng);
  return {
    mode: carry.mode,
    phase: "play",
    turn: carry.starter,
    deal: carry.deal,
    starter: carry.starter,
    hands: { p1: pile.slice(0, HAND), p2: pile.slice(HAND, HAND * 2) },
    stock: pile.slice(HAND * 2),
    chain: [],
    opening: 0,
    passes: 0,
    missing: { p1: [], p2: [] },
    scores: { ...carry.scores },
    last: null,
    result: null,
    winner: null,
  };
}

export function initialState(context: InitContext): DominoesState {
  return dealt(context.rng, {
    mode: context.mode,
    deal: 1,
    starter: context.firstSeat,
    scores: { p1: 0, p2: 0 },
  });
}

const leftNumber = (link: Link) => (TILES[link.tile] as [number, number])[link.flip ? 1 : 0];
const rightNumber = (link: Link) => (TILES[link.tile] as [number, number])[link.flip ? 0 : 1];

/** The two open numbers, or null before the opening tile. */
export function openEnds(chain: readonly Link[]): [number, number] | null {
  const first = chain[0],
    last = chain.at(-1);
  return first && last ? [leftNumber(first), rightNumber(last)] : null;
}

/** Every way to lay a tile of this hand. The opening tile only goes "right". */
export function lays(hand: readonly number[], chain: readonly Link[]) {
  const open = openEnds(chain);
  const moves: Extract<DominoesAction, { type: "lay" }>[] = [];
  for (const tile of [...hand].sort((a, b) => a - b)) {
    if (!open) moves.push({ type: "lay", tile, end: "right" });
    else {
      if (has(tile, open[0])) moves.push({ type: "lay", tile, end: "left" });
      if (has(tile, open[1])) moves.push({ type: "lay", tile, end: "right" });
    }
  }
  return moves;
}

export function legalActions(state: DominoesState, seat: Seat): DominoesAction[] {
  if (state.turn !== seat || state.phase === "over") return [];
  if (state.phase === "summary") return [{ type: "next" }];
  const moves = lays(state.hands[seat], state.chain);
  if (moves.length) return moves;
  return state.stock.length ? [{ type: "draw" }] : [{ type: "pass" }];
}

export function isLegal(state: DominoesState, seat: Seat, action: DominoesAction) {
  return legalActions(state, seat).some(
    (legal) =>
      legal.type === action.type &&
      (legal.type !== "lay" ||
        action.type !== "lay" ||
        (legal.tile === action.tile && legal.end === action.end)),
  );
}

/** The chain with one more tile on an end, turned so the touching numbers match. */
export function extend(chain: readonly Link[], tile: number, end: End): Link[] {
  const open = openEnds(chain);
  if (!open) return [{ tile, flip: false }];
  const [low, high] = TILES[tile] as [number, number];
  return end === "right"
    ? [...chain, { tile, flip: low !== open[1] }]
    : [{ tile, flip: high !== open[0] }, ...chain];
}

const total = (hand: readonly number[]) => hand.reduce((sum, tile) => sum + pips(tile), 0);

function endDeal(state: DominoesState, reason: DealResult["reason"], out?: Seat): DominoesState {
  const count = { p1: total(state.hands.p1), p2: total(state.hands.p2) };
  const lower = count.p1 === count.p2 ? null : count.p1 < count.p2 ? "p1" : "p2";
  const winner = out ?? lower;
  const points = !winner ? 0 : out ? count[otherSeat(out)] : Math.abs(count.p1 - count.p2);
  const scores = { ...state.scores };
  if (winner) scores[winner] += points;
  const result = { winner, points, reason, pips: count };
  const over = Math.max(scores.p1, scores.p2) >= TARGET || state.deal >= DEALS;
  if (over)
    return {
      ...state,
      scores,
      result,
      phase: "over",
      turn: null,
      winner: scores.p1 === scores.p2 ? "draw" : scores.p1 > scores.p2 ? "p1" : "p2",
    };
  // The seat that will not start the next deal presses Next, so the starter gets a covered hand.
  // Against the bot that is always the player.
  const turn = state.mode === "bot" ? "p1" : state.starter;
  return { ...state, scores, result, phase: "summary", turn };
}

export function apply(
  state: DominoesState,
  seat: Seat,
  action: DominoesAction,
  rng: Rng,
): DominoesState {
  if (action.type === "next")
    return dealt(rng, {
      mode: state.mode,
      deal: state.deal + 1,
      starter: otherSeat(state.starter),
      scores: state.scores,
    });
  if (action.type === "lay") {
    const hand = state.hands[seat].filter((tile) => tile !== action.tile);
    const next: DominoesState = {
      ...state,
      hands: { ...state.hands, [seat]: hand },
      chain: extend(state.chain, action.tile, action.end),
      opening: state.chain.length && action.end === "left" ? state.opening + 1 : state.opening,
      passes: 0,
      last: { seat, kind: "lay", tile: action.tile },
      turn: otherSeat(seat),
    };
    return hand.length ? next : endDeal(next, "out", seat);
  }
  // Drawing or passing shows that neither open number was in the hand. A drawn tile may hold any
  // number noted earlier, so a draw starts the list again.
  const known = action.type === "draw" ? [] : state.missing[seat];
  const missing = {
    ...state.missing,
    [seat]: [...new Set([...known, ...(openEnds(state.chain) ?? [])])],
  };
  const last = { seat, kind: action.type, tile: null };
  if (action.type === "draw")
    return {
      ...state,
      missing,
      last,
      hands: { ...state.hands, [seat]: [...state.hands[seat], state.stock.at(-1) as number] },
      stock: state.stock.slice(0, -1),
    };
  const next = { ...state, missing, last, passes: state.passes + 1, turn: otherSeat(seat) };
  return next.passes >= 2 ? endDeal(next, "blocked") : next;
}

export const outcome = (state: DominoesState): RoundOutcome | null =>
  state.winner ? { winner: state.winner } : null;

/** Every field is named: a hand, the stock order and the seed must never reach the other seat. */
export function view(state: DominoesState, seat: Seat): DominoesView {
  const rival = otherSeat(seat);
  return {
    you: seat,
    turn: state.turn,
    phase: state.phase,
    deal: state.deal,
    starter: state.starter,
    hand: [...state.hands[seat]],
    rival: state.phase === "play" ? null : [...state.hands[rival]],
    sizes: { p1: state.hands.p1.length, p2: state.hands.p2.length },
    stock: state.stock.length,
    chain: state.chain.map(({ tile, flip }) => ({ tile, flip })),
    opening: state.opening,
    missing: { p1: [...state.missing.p1], p2: [...state.missing.p2] },
    scores: { ...state.scores },
    last: state.last && { ...state.last },
    result: state.result && { ...state.result, pips: { ...state.result.pips } },
    winner: state.winner,
  };
}
