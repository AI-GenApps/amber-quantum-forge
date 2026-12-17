import { describe, expect, it } from "vitest";
import { createHeuristicBot } from "../../../bot/heuristic";
import type { Bot } from "../../../bot/types";
import { type MatchRules, playBotMatch, tallyBotMatches } from "../../../harness";
import { createMatchRunner } from "../../../match/runner";
import type { Seat } from "../../../match/seats";
import { countCells } from "../board";
import { createGridGame, createGridSearchModel, GRID_WIN_SCORE, type GridView } from "../game";
import {
  lineThreeCore as core,
  LINE_THREE_SIZE,
  type LineThreeAction,
  type LineThreeState,
  lineMarkAt,
  lineThreeSpec,
} from "../toy";

const { createRng } = await import("@web-games/kit");

const context = (seed: number, firstSeat: Seat = "p1") => ({
  seed,
  options: {},
  rng: createRng(seed),
  firstSeat,
  mode: "friend" as const,
  level: null,
});

const specOf = () => lineThreeSpec;

const rules: MatchRules<LineThreeState, LineThreeAction> = {
  initial: (seed) => core.init(context(seed)),
  actor: (state) => state.turn,
  isLegal: (state, action) => core.isLegal(state, state.turn, action),
  apply: (state, action) => core.apply(state, state.turn, action, { rng: createRng(0) }),
  outcome: (state) => core.outcome(state)?.winner ?? null,
};

/** Adapts the core bot (which reads a seat's view) to the harness, which hands bots the full state. */
const botFor = (seat: Seat): Bot<LineThreeState, LineThreeAction> => ({
  pick: (state, rng, level) => {
    const action = core.bot?.pick(core.view(state, seat), rng, level);
    if (!action) throw new Error("no action");
    return action;
  },
});

describe("grid kit demo: Line Three through the kit", () => {
  it("builds a core that the match runner accepts", () => {
    expect(core.kind).toBe("turn");
    expect(core.id).toBe("9101-grid-line-three");
    const state = core.init(context(1, "p2"));
    expect(core.actor(state)).toBe("p2");
    expect(core.legalActions?.(state, "p2")).toHaveLength(LINE_THREE_SIZE ** 2);
    expect(core.view(state, "p1")).toMatchObject({ you: "p1", turn: "p2" });
  });

  it("carries the optional spec settings onto the core", () => {
    const plain = createGridGame(lineThreeSpec);
    expect(plain.passDevice).toBeUndefined();
    expect(plain.score).toBeUndefined();
    const full = createGridGame({
      ...lineThreeSpec,
      passDevice: true,
      botThinkTicks: { 1: 1, 2: 1, 3: 1 },
      score: (state) => ({ p1: countCells(state.board, (m) => m === "p1"), p2: 0 }),
    });
    expect(full.passDevice).toBe(true);
    expect(full.botThinkTicks).toEqual({ 1: 1, 2: 1, 3: 1 });
    expect(full.score?.(full.init(context(1)))).toEqual({ p1: 0, p2: 0 });
  });

  it("rejects moves from the wrong seat, off the board or onto a taken cell", () => {
    let state = core.init(context(1));
    expect(core.isLegal(state, "p2", { x: 0, y: 0 })).toBe(false);
    expect(core.isLegal(state, "p1", { x: 9, y: 0 })).toBe(false);
    state = core.apply(state, "p1", { x: 0, y: 0 }, { rng: createRng(1) });
    expect(core.isLegal(state, "p2", { x: 0, y: 0 })).toBe(false);
    expect(core.isLegal(state, "p2", { x: 1, y: 0 })).toBe(true);
    expect(lineMarkAt(state, { x: 0, y: 0 })).toBe("p1");
  });

  it("ends the round on three in a line and stops accepting moves", () => {
    let state = core.init(context(1));
    const play = (seat: Seat, x: number, y: number) => {
      state = core.apply(state, seat, { x, y }, { rng: createRng(1) });
    };
    play("p1", 0, 0);
    play("p2", 0, 3);
    play("p1", 1, 0);
    play("p2", 1, 3);
    play("p1", 2, 0);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(state.line).toHaveLength(3);
    expect(core.actor(state)).toBeNull();
    expect(core.isLegal(state, "p2", { x: 3, y: 3 })).toBe(false);
    expect(core.legalActions?.(state, "p2")).toEqual([]);
  });

  it("scores terminal positions for the search model", () => {
    const model = createGridSearchModel({ ...specOf(), result: () => "p1" });
    const view = { ...core.init(context(1)), you: "p1" } as GridView<LineThreeState>;
    expect(model.terminal(view, "p1")).toBe(GRID_WIN_SCORE);
    expect(model.terminal(view, "p2")).toBe(-GRID_WIN_SCORE);
    const draw = createGridSearchModel({ ...specOf(), result: () => "draw" });
    expect(draw.terminal(view, "p1")).toBe(0);
    const open = createGridSearchModel({ ...specOf(), result: () => null });
    expect(open.terminal(view, "p1")).toBeNull();
    const { evaluate: _drop, ...bare } = specOf();
    const plain = createGridSearchModel(bare);
    expect(plain.evaluate(view, "p1")).toBe(0);
    expect(model.seatOf(view)).toBe("p1");
    expect(model.turnOf(view)).toBe("p1");
    expect(model.actions(view)).toHaveLength(16);
    const next = model.play(view, { x: 1, y: 1 });
    expect(next.you).toBe("p1");
    expect(next.turn).toBe("p2");
  });

  it("the hard bot takes a win when it has one", () => {
    const bot = core.bot;
    if (!bot) throw new Error("no bot");
    // p2 to move with marks on (2,2) and (1,3): (3,1) completes the diagonal.
    let state = core.init(context(1));
    const put = (seat: Seat, x: number, y: number) => {
      state = core.apply(state, seat, { x, y }, { rng: createRng(1) });
    };
    put("p1", 1, 0);
    put("p2", 2, 2);
    put("p1", 2, 0);
    put("p2", 1, 3);
    put("p1", 0, 1);
    const move = bot.pick(core.view(state, "p2"), createRng(3), 3);
    expect([move?.x, move?.y]).toEqual([3, 1]);
  });

  it("the hard bot never leaves an immediate loss that it could avoid", () => {
    const bot = core.bot;
    if (!bot) throw new Error("no bot");
    const rng = createRng(77);
    let checked = 0;
    for (let game = 0; game < 40; game += 1) {
      let state = core.init(context(game));
      for (let i = 0, plies = 3 + rng.int(4); i < plies && core.outcome(state) === null; i += 1) {
        state = core.apply(
          state,
          state.turn,
          rng.pick(core.legalActions?.(state, state.turn) ?? []),
          {
            rng,
          },
        );
      }
      if (core.outcome(state) !== null) continue;
      const seat = state.turn;
      const losesAt = (from: LineThreeState): boolean =>
        core.outcome(from) === null &&
        (core.legalActions?.(from, from.turn) ?? []).some(
          (reply) =>
            core.outcome(core.apply(from, from.turn, reply, { rng }))?.winner === from.turn,
        );
      const moves = core.legalActions?.(state, seat) ?? [];
      const safe = moves.filter((m) => !losesAt(core.apply(state, seat, m, { rng })));
      const wins = moves.some(
        (m) => core.outcome(core.apply(state, seat, m, { rng }))?.winner === seat,
      );
      if (safe.length === 0 || safe.length === moves.length || wins) continue;
      const pick = bot.pick(core.view(state, seat), createRng(game), 3);
      expect(losesAt(core.apply(state, seat, pick as LineThreeAction, { rng }))).toBe(false);
      checked += 1;
    }
    expect(checked).toBeGreaterThanOrEqual(3);
  });

  it("plays a whole match through the runner, the bot answering by the same submit path", () => {
    const runner = createMatchRunner({
      core,
      seed: 5,
      mode: "bot",
      level: 3,
      makeRng: createRng,
    });
    runner.begin();
    let guard = 0;
    while (runner.state().match.phase !== "match-end" && guard < 20_000) {
      guard += 1;
      runner.tick();
      const { game, match } = runner.state();
      if (match.phase === "playing" && game && core.actor(game) === "p1") {
        const view = runner.view("p1");
        const free = core.legalActions?.(game, "p1") ?? [];
        expect(view).not.toBeNull();
        // The player always plays the first free cell; the runner refuses anything illegal.
        expect(runner.submit("p1", { x: -1, y: -1 })).toBe(false);
        expect(runner.submit("p1", free[0] as LineThreeAction)).toBe(true);
      }
    }
    const { match } = runner.state();
    expect(match.phase).toBe("match-end");
    expect(match.winner).not.toBeNull();
    expect(runner.log().some((entry) => entry.bot)).toBe(true);
    expect(runner.log().every((entry) => core.legalActions !== undefined || entry.seat)).toBe(true);
  });

  it("runs bot against bot to completion with the harness", () => {
    const result = playBotMatch(
      rules,
      { p1: botFor("p1"), p2: botFor("p2") },
      { seed: 11, rng: createRng(11), levels: { p1: 3, p2: 3 } },
    );
    expect(result.winner).not.toBe("unfinished");
    expect(result.plies).toBeGreaterThanOrEqual(5);
  });

  it("lets the hard bot beat the easy bot more often than not", () => {
    const tally = tallyBotMatches(
      rules,
      { p1: botFor("p1"), p2: botFor("p2") },
      { seed: 100, rng: createRng(100), levels: { p1: 3, p2: 1 }, matches: 24 },
    );
    expect(tally.unfinished).toBe(0);
    expect(tally.wins.p1).toBeGreaterThan(tally.wins.p2);
  });

  it("works with a heuristic bot too, since the kit only fixes the rules", () => {
    const heuristic = createHeuristicBot<LineThreeState, LineThreeAction>({
      candidates: (state) => core.legalActions?.(state, state.turn) ?? [],
      score: (_state, at) => -Math.abs(at.x - 1.5) - Math.abs(at.y - 1.5),
    });
    const result = playBotMatch(
      rules,
      { p1: heuristic, p2: botFor("p2") },
      { seed: 3, rng: createRng(3), levels: { p1: 2, p2: 3 } },
    );
    expect(result.winner).not.toBe("unfinished");
  });
});
