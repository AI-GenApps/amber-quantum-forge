import type { PerSeat, Seat } from "../../match/seats";
import { COIN_VALUE, NOTE_FINGERS, NOTE_VALUE } from "./constants";
import { clampPoint, frame, hits, inOwnHalf, type Pt } from "./geometry";
import type { CashEvent, CashState, Finger, Loot } from "./types";

export const lootValue = (loot: Loot): number => (loot.kind === "coin" ? COIN_VALUE : NOTE_VALUE);

const setLoot = (state: CashState, id: number, patch: Partial<Loot>): readonly Loot[] =>
  state.loot.map((l) => (l.id === id ? { ...l, ...patch } : l));

const setFingers = (
  state: CashState,
  seat: Seat,
  fingers: readonly Finger[],
): PerSeat<readonly Finger[]> => ({ ...state.fingers, [seat]: fingers });

/** The nearest free piece of `seat`'s half under a finger at `p`, lowest id on a tie. */
const grabbable = (state: CashState, seat: Seat, p: Pt): Loot | null => {
  let best: Loot | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const l of state.loot) {
    if (l.holder !== null || !inOwnHalf(seat, l) || !hits(l, p)) continue;
    const d = Math.hypot(l.x - p.x, l.y - p.y);
    if (d < bestDist) {
      best = l;
      bestDist = d;
    }
  }
  return best;
};

/** A note this seat has put one finger on and not yet lifted, under a second finger at `p`. */
const claimedNote = (state: CashState, seat: Seat, p: Pt): Loot | null =>
  state.loot.find((l) => l.kind === "note" && l.holder === seat && !l.lifted && hits(l, p)) ?? null;

const attach = (fingers: readonly Finger[], id: number, loot: number): readonly Finger[] =>
  fingers.map((f) => (f.id === id ? { ...f, loot } : f));

/** A finger lands. A coin lifts at once; a note is claimed, and lifts when its second finger lands. */
export const fingerDown = (
  state: CashState,
  seat: Seat,
  id: number,
  at: Pt,
): { state: CashState; events: CashEvent[] } => {
  const p = clampPoint(frame(seat, at));
  const finger: Finger = { id, x: p.x, y: p.y, loot: null };
  let fingers: readonly Finger[] = [...state.fingers[seat], finger];
  let loot = state.loot;
  const events: CashEvent[] = [];
  const second = claimedNote(state, seat, p);
  const target = second ?? grabbable(state, seat, p);
  if (target) {
    fingers = attach(fingers, id, target.id);
    const lifts = target.kind === "coin" || second !== null;
    loot = setLoot(state, target.id, { holder: seat, lifted: lifts });
    if (lifts) events.push({ type: "grab", seat, id: target.id });
  }
  return { state: { ...state, loot, fingers: setFingers(state, seat, fingers) }, events };
};

/** A finger slides. A claimed note whose single finger slips off it is let go. */
export const fingerMove = (state: CashState, seat: Seat, id: number, to: Pt): CashState => {
  const p = clampPoint(frame(seat, to));
  const own = state.fingers[seat];
  const finger = own.find((f) => f.id === id);
  if (!finger) throw new Error(`cash grab: ${seat} has no finger ${id}`);
  const moved: Finger = { ...finger, x: p.x, y: p.y };
  const held = finger.loot === null ? null : state.loot.find((l) => l.id === finger.loot);
  const slipped = held !== null && held !== undefined && !held.lifted && !hits(held, p);
  const next: Finger = slipped ? { ...moved, loot: null } : moved;
  return {
    ...state,
    loot: slipped && held ? setLoot(state, held.id, { holder: null }) : state.loot,
    fingers: setFingers(
      state,
      seat,
      own.map((f) => (f.id === id ? next : f)),
    ),
  };
};

/** A finger lifts. A lifted piece drops where it is; a note that loses a finger drops from the other too. */
export const fingerUp = (
  state: CashState,
  seat: Seat,
  id: number,
): { state: CashState; events: CashEvent[] } => {
  const own = state.fingers[seat];
  const finger = own.find((f) => f.id === id);
  if (!finger) throw new Error(`cash grab: ${seat} has no finger ${id}`);
  const rest = own.filter((f) => f.id !== id);
  const held = finger.loot === null ? undefined : state.loot.find((l) => l.id === finger.loot);
  if (!held) return { state: { ...state, fingers: setFingers(state, seat, rest) }, events: [] };
  const events: CashEvent[] = held.lifted ? [{ type: "drop", seat, id: held.id }] : [];
  const patch: Partial<Loot> = held.lifted
    ? { holder: null, lifted: false, dropped: true, droppedAt: state.tick }
    : { holder: null };
  const freed = rest.map((f) => (f.loot === held.id ? { ...f, loot: null } : f));
  return {
    state: {
      ...state,
      loot: setLoot(state, held.id, patch),
      fingers: setFingers(state, seat, freed),
    },
    events,
  };
};

/** Where a lifted piece is headed: its finger, or the midpoint of a note's fingers. */
export const aimOf = (state: CashState, loot: Loot): Pt | null => {
  if (loot.holder === null || !loot.lifted) return null;
  const on = state.fingers[loot.holder].filter((f) => f.loot === loot.id);
  const need = loot.kind === "note" ? NOTE_FINGERS : 1;
  if (on.length < need) return null;
  return {
    x: on.reduce((sum, f) => sum + f.x, 0) / on.length,
    y: on.reduce((sum, f) => sum + f.y, 0) / on.length,
  };
};
