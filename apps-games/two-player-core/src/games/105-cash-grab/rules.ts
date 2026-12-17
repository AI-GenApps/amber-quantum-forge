import type { Rng } from "@web-games/kit";
import type { PerSeat, Seat } from "../../match/seats";
import type { RoundOutcome } from "../../match/types";
import { GRIP_STEP, HALF, HEIGHT, MAX_FINGERS, ROUND_TICKS, WIDTH } from "./constants";
import { clampLoot, frame, inMouth, pushOutOfMouth, rivalOf, stepToward } from "./geometry";
import { aimOf, fingerDown, fingerMove, fingerUp, lootValue } from "./grip";
import { firstSpawn, spawnLoot } from "./spawn";
import type { CashAction, CashEvent, CashState, CashView, Finger, Loot, LootView } from "./types";

export const initCash = (rng: Rng): CashState => ({
  tick: 0,
  loot: [],
  fingers: { p1: [], p2: [] },
  banks: { p1: 0, p2: 0 },
  nextSpawn: firstSpawn(rng),
  nextId: 1,
  over: false,
  applied: [],
  events: [],
});

const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

const hasFinger = (state: CashState, seat: Seat, id: number): boolean =>
  state.fingers[seat].some((f) => f.id === id);

/** Whether `seat` may submit `action`: well formed, a finger it can have, and the round still open. */
export const isLegalCash = (state: CashState, seat: Seat, action: CashAction): boolean => {
  if (state.over || typeof action !== "object" || action === null) return false;
  if (!Number.isInteger(action.id) || action.id < 0) return false;
  if (action.type === "up") return hasFinger(state, seat, action.id);
  if (action.type !== "down" && action.type !== "move") return false;
  if (!finite(action.x) || !finite(action.y)) return false;
  if (action.type === "move") return hasFinger(state, seat, action.id);
  // a new finger lands in the seat's own half, on the table, and a seat has two fingers at most
  return (
    state.fingers[seat].length < MAX_FINGERS &&
    !hasFinger(state, seat, action.id) &&
    action.x >= 0 &&
    action.x <= WIDTH &&
    action.y > HALF &&
    action.y <= HEIGHT
  );
};

export const applyCash = (state: CashState, seat: Seat, action: CashAction): CashState => {
  if (!isLegalCash(state, seat, action)) {
    throw new Error(`cash grab: ${seat} cannot do ${JSON.stringify(action)} now`);
  }
  if (action.type === "move") return fingerMove(state, seat, action.id, action);
  const done =
    action.type === "down"
      ? fingerDown(state, seat, action.id, action)
      : fingerUp(state, seat, action.id);
  return { ...done.state, applied: [...state.applied, ...done.events] };
};

/** Moves one held piece toward its fingers; banks it when its centre enters its seat's safe. */
const carry = (
  state: CashState,
  loot: Loot,
): { loot: Loot | null; events: CashEvent[]; banked: number } => {
  const aim = aimOf(state, loot);
  if (aim === null || loot.holder === null) return { loot, events: [], banked: 0 };
  const seat = loot.holder;
  const goal = clampLoot(loot.kind, aim);
  const moved = stepToward(loot, goal, GRIP_STEP);
  const next = pushOutOfMouth(rivalOf(seat), moved);
  if (inMouth(seat, next)) {
    const value = lootValue(loot);
    return {
      loot: null,
      banked: value,
      events: [{ type: "bank", seat, kind: loot.kind, value, x: next.x, y: next.y }],
    };
  }
  return { loot: { ...loot, x: next.x, y: next.y }, events: [], banked: 0 };
};

/** After a bank (or the sweep) no finger stays attached to a piece that is gone. */
const detach = (fingers: readonly Finger[], gone: ReadonlySet<number>): readonly Finger[] =>
  fingers.map((f) => (f.loot !== null && gone.has(f.loot) ? { ...f, loot: null } : f));

export const stepCash = (state: CashState, rng: Rng): CashState => {
  if (state.over) return state;
  const events: CashEvent[] = [...state.applied];
  const banks = { ...state.banks };
  const gone = new Set<number>();
  const loot: Loot[] = [];
  for (const piece of state.loot) {
    const moved = carry(state, piece);
    events.push(...moved.events);
    if (moved.loot) loot.push(moved.loot);
    else {
      gone.add(piece.id);
      banks[piece.holder as Seat] += moved.banked;
    }
  }
  let next: CashState = {
    ...state,
    tick: state.tick + 1,
    loot,
    banks,
    applied: [],
    fingers: { p1: detach(state.fingers.p1, gone), p2: detach(state.fingers.p2, gone) },
    events,
  };
  if (next.tick >= next.nextSpawn) {
    const spawned = spawnLoot(next, rng);
    next = { ...next, loot: spawned.loot, nextId: spawned.nextId, nextSpawn: spawned.nextSpawn };
    next = { ...next, events: [...next.events, ...spawned.events] };
  }
  if (next.tick >= ROUND_TICKS) {
    const all = new Set(next.loot.map((l) => l.id));
    return {
      ...next,
      over: true,
      loot: [],
      fingers: { p1: detach(next.fingers.p1, all), p2: detach(next.fingers.p2, all) },
    };
  }
  return next;
};

export const actorOf = (state: CashState): "both" | null => (state.over ? null : "both");

/** More banked value when the 30 s run out wins the round; equal is a drawn round. */
export const outcomeOf = (state: CashState): RoundOutcome | null => {
  if (!state.over) return null;
  const { p1, p2 } = state.banks;
  return { winner: p1 === p2 ? "draw" : p1 > p2 ? "p1" : "p2" };
};

export const scoreOf = (state: CashState): PerSeat<number> => state.banks;

const lootView = (seat: Seat, l: Loot): LootView => {
  const p = frame(seat, l);
  return {
    id: l.id,
    kind: l.kind,
    x: p.x,
    y: p.y,
    holder: l.holder === null ? null : l.holder === seat ? "you" : "rival",
    lifted: l.lifted,
    dropped: l.dropped,
    droppedAt: l.droppedAt,
  };
};

export const viewOf = (state: CashState, seat: Seat): CashView => ({
  you: seat,
  tick: state.tick,
  ticksLeft: Math.max(0, ROUND_TICKS - state.tick),
  over: state.over,
  banks: state.banks,
  loot: state.loot.map((l) => lootView(seat, l)),
  fingers: state.fingers[seat].map((f) => ({ ...f, ...frame(seat, f) })),
  events: state.events.map((e) => (e.type === "bank" ? { ...e, ...frame(seat, e) } : e)),
});
