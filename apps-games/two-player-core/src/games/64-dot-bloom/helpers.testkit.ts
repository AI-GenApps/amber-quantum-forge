import type { Seat } from "../../match/seats";
import { type BloomAction, type BloomState, core } from "./index";
import { CELLS, type Owner } from "./rules";

const { createRng } = await import("@web-games/kit");

export const makeRng = createRng;

export const fresh = (firstSeat: Seat = "p1", seed = 1): BloomState =>
  core.init({ seed, options: {}, rng: createRng(seed), firstSeat, mode: "friend", level: null });

/** Plays the cells in order, alternating seats from the state's own turn. */
export const play = (cells: readonly number[], from: BloomState = fresh()): BloomState =>
  cells.reduce(
    (state, cell) => core.apply(state, state.turn, { cell }, { rng: createRng(0) }),
    from,
  );

/**
 * A board from five rows of five characters: `.` empty, `1`..`3` dots of Red, `a`..`c` dots 1..3 of Blue.
 */
export const board = (rows: readonly string[], turn: Seat = "p1", moves = 4): BloomState => {
  const owner: Owner[] = [];
  const dots: number[] = [];
  for (const ch of rows.join("")) {
    if (ch === ".") {
      owner.push(null);
      dots.push(0);
    } else if (ch >= "1" && ch <= "3") {
      owner.push("p1");
      dots.push(Number(ch));
    } else {
      owner.push("p2");
      dots.push(ch.charCodeAt(0) - 96);
    }
  }
  if (owner.length !== CELLS) throw new Error("board: five rows of five cells expected");
  return { ...fresh(turn), owner, dots, moves };
};

export const randomPosition = (seed: number, plies: number): BloomState => {
  const rng = createRng(seed);
  let state = fresh(seed % 2 === 0 ? "p1" : "p2", seed);
  for (let i = 0; i < plies && core.outcome(state) === null; i += 1) {
    const action: BloomAction = rng.pick(core.legalActions?.(state, state.turn) ?? []);
    state = core.apply(state, state.turn, action, { rng });
  }
  return state;
};
